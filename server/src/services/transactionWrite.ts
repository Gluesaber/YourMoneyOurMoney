import { Prisma, type Account } from "@prisma/client";
import { z } from "zod";
import { WRITE_TRANSACTION_OPTIONS, getPrisma } from "../prisma.js";
import { AppError, ErrorCode } from "../lib/errors.js";
import { MAX_INT, calendarDate, fromDateOnly } from "../lib/validation.js";
import {
  cashDecreases,
  checkCashCorrection,
  checkCashFunds,
  computeBalances,
  validateTransaction,
} from "./ledger.js";
import { loadLedger } from "./userLedger.js";

// The F-04 validate-and-save pipeline shared by record (POST), edit (PUT) and void (DELETE):
// docs/sprints/sprint-1/F-04-transactions.md §2 and docs/sprints/sprint-3/F-12-edit-void.md §2.
// Every write runs in one database transaction, so a rejected request changes nothing (BR-13).

type Db = Prisma.TransactionClient;

const satang = z.number().int().min(1).max(MAX_INT);
const accountId = z.number().int().min(1).max(MAX_INT);

// Step 1 of F-04 §2: the body of POST /api/transactions, also the body of PUT /api/transactions/:id.
export const transactionBody = z.object({
  kind: z.enum(["PAYMENT", "RECEIVE"]),
  sourceAccountId: accountId,
  date: calendarDate,
  totalAmount: satang,
  // Trimmed before the length check, so surrounding spaces never count towards the 200 characters.
  note: z
    .string()
    .trim()
    .max(200, "Use 200 characters or fewer.")
    .nullish()
    .transform((s) => s || null),
  lines: z
    .array(z.object({ accountId, amount: satang }))
    .min(1)
    .max(20),
});

export type TransactionBody = z.infer<typeof transactionBody>;

export const KIND_CANNOT_CHANGE = "Kind cannot change; void and re-enter instead.";

// F-04 steps 2–6. `kept` are accounts the stored version already uses: an edit may keep an archived one (F-12 §2).
async function checkAccounts(
  db: Db,
  userId: number,
  body: TransactionBody,
  kept: Set<number> = new Set(),
): Promise<Map<number, Account>> {
  // Step 2 — BR-04: every referenced account must exist and be the user's. One message for both cases, so another
  // user's account ids cannot be discovered.
  const ids = [...new Set([body.sourceAccountId, ...body.lines.map((l) => l.accountId)])];
  const accounts = await db.account.findMany({ where: { userId, id: { in: ids } } });
  if (accounts.length !== ids.length) {
    throw new AppError(404, ErrorCode.NOT_FOUND, "Account not found.");
  }
  const accountsById = new Map(accounts.map((a) => [a.id, a]));
  // F-06 R7 (BR-16): an archived account takes no new transactions. Runs after ownership, before the type checks,
  // so another user's archived account is still a plain 404.
  assertNotArchived(body, accountsById, kept);

  // Steps 3–6.
  validateTransaction(body, accountsById);
  return accountsById;
}

function assertNotArchived(body: TransactionBody, accountsById: Map<number, Account>, kept: Set<number>) {
  const archived = (id: number) => accountsById.get(id)!.archivedAt !== null && !kept.has(id);
  const message = (id: number) =>
    `${accountsById.get(id)!.name} is archived. Unarchive it or choose another account.`;
  if (archived(body.sourceAccountId)) {
    throw new AppError(400, ErrorCode.ACCOUNT_ARCHIVED, message(body.sourceAccountId), {
      field: "sourceAccountId",
      accountId: body.sourceAccountId,
    });
  }
  const lineIndex = body.lines.findIndex((l) => archived(l.accountId));
  if (lineIndex !== -1) {
    const accountId = body.lines[lineIndex].accountId;
    throw new AppError(400, ErrorCode.ACCOUNT_ARCHIVED, message(accountId), {
      field: "lines",
      lineIndex,
      accountId,
    });
  }
}

// Locks the user's own account rows in ascending id order, so two requests can never lock the same accounts in
// opposite order (deadlock). A concurrent write on the same accounts — a transaction, an archive or an opening-balance
// change (accounts.routes.ts) — waits here and then sees this one's effect. Other users' ids are skipped: the
// ownership check that follows reports them as 404. Callers lock BEFORE reading archivedAt or balances (TD-6).
export async function lockAccounts(db: Db, userId: number, ids: Iterable<number>) {
  const sorted = [...new Set(ids)].sort((a, b) => a - b);
  if (sorted.length === 0) return;
  await db.$queryRaw`
    SELECT "id" FROM "Account" WHERE "id" IN (${Prisma.join(sorted)}) AND "userId" = ${userId} ORDER BY "id" FOR UPDATE`;
}

const accountIdsOf = (body: TransactionBody) => [body.sourceAccountId, ...body.lines.map((l) => l.accountId)];

// F-12 step 0, with the row locked so a concurrent edit or void of the same transaction waits. Another user's and a
// missing id are the same 404 (BR-04).
async function lockOwnTransaction(db: Db, userId: number, id: number) {
  const locked = await db.$queryRaw<{ id: number }[]>`
    SELECT "id" FROM "Transaction" WHERE "id" = ${id} AND "userId" = ${userId} FOR UPDATE`;
  if (locked.length === 0) throw new AppError(404, ErrorCode.NOT_FOUND, "Transaction not found.");
  return db.transaction.findUniqueOrThrow({ where: { id }, include: { lines: true } });
}

function assertNotVoided(t: { voidedAt: Date | null }) {
  if (t.voidedAt !== null) {
    throw new AppError(
      400,
      ErrorCode.TRANSACTION_VOIDED,
      "This transaction is voided. Record a new one instead.",
    );
  }
}

// BR-14 for an edit or void: compare every balance now with the balances once the old version is replaced by
// `replacement` (nothing, for a void).
async function checkCorrectionFunds(db: Db, userId: number, id: number, replacement: TransactionBody | null) {
  const { accounts, transactions, balances } = await loadLedger(userId, db);
  const after = computeBalances(accounts, replacement ? [...transactions, replacement] : transactions, {
    excludeTransactionId: id,
  });
  checkCashCorrection(new Map(accounts.map((a) => [a.id, a])), balances, after);
}

const linesOf = (userId: number, transactionId: number, body: TransactionBody) =>
  body.lines.map((l) => ({ transactionId, userId, accountId: l.accountId, amount: l.amount }));

// POST /api/transactions — F-04 steps 1–8. Returns the new transaction's id.
export async function createTransaction(userId: number, raw: unknown): Promise<number> {
  const body = transactionBody.parse(raw);
  return getPrisma().$transaction(async (tx) => {
    // Lock every account the transaction uses before reading them, so an archive or a balance change of the same
    // accounts cannot slip in between the checks and the save (BR-14, BR-16; TD-6).
    await lockAccounts(tx, userId, accountIdsOf(body));
    const accountsById = await checkAccounts(tx, userId, body);

    // Step 7 — BR-14 (Lab 7 L7-01): no CASH account this transaction decreases may end below 0. The balances are read
    // inside this transaction, after the locks.
    const decreased = [...cashDecreases(body, accountsById).keys()];
    if (decreased.length > 0) {
      const { balances } = await loadLedger(userId, tx);
      checkCashFunds(body, accountsById, balances);
    }

    // Step 8 — save the transaction and its lines. Lines are created separately because the composite (id, userId)
    // foreign keys do not allow userId in a nested create.
    const transaction = await tx.transaction.create({
      data: {
        userId,
        kind: body.kind,
        sourceAccountId: body.sourceAccountId,
        date: fromDateOnly(body.date),
        totalAmount: body.totalAmount,
        note: body.note,
      },
    });
    await tx.transactionLine.createMany({ data: linesOf(userId, transaction.id, body) });
    return transaction.id;
  }, WRITE_TRANSACTION_OPTIONS);
}

// PUT /api/transactions/:id — F-12 §2 steps 0–8: full replacement of the transaction and its lines, same kind.
export async function updateTransaction(userId: number, id: number, raw: unknown): Promise<void> {
  await getPrisma().$transaction(async (tx) => {
    const stored = await lockOwnTransaction(tx, userId, id); // step 0
    const body = transactionBody.parse(raw); // step 1
    if (body.kind !== stored.kind) {
      throw new AppError(400, ErrorCode.VALIDATION_ERROR, "Invalid request.", {
        formErrors: [],
        fieldErrors: { kind: [KIND_CANNOT_CHANGE] },
      });
    }
    assertNotVoided(stored); // step 2

    // Lock every account either version touches before reading them (TD-6).
    const kept = new Set([stored.sourceAccountId, ...stored.lines.map((l) => l.accountId)]);
    await lockAccounts(tx, userId, [...kept, ...accountIdsOf(body)]);

    // Steps 3–6; an archived account the stored version already uses may stay.
    await checkAccounts(tx, userId, body, kept);

    // Step 7 — BR-14 using the ledger without the old version.
    await checkCorrectionFunds(tx, userId, id, body);

    // Step 8 — replace the row and all its lines. isFavorite and createdAt are kept (R1); updatedAt moves.
    await tx.transaction.update({
      where: { id },
      data: {
        sourceAccountId: body.sourceAccountId,
        date: fromDateOnly(body.date),
        totalAmount: body.totalAmount,
        note: body.note,
      },
    });
    await tx.transactionLine.deleteMany({ where: { transactionId: id } });
    await tx.transactionLine.createMany({ data: linesOf(userId, id, body) });
  }, WRITE_TRANSACTION_OPTIONS);
}

// DELETE /api/transactions/:id — F-12 §2: step 0 → step 2 → BR-14 → set voidedAt. Voiding clears isFavorite (R1).
export async function voidTransaction(userId: number, id: number): Promise<void> {
  await getPrisma().$transaction(async (tx) => {
    const stored = await lockOwnTransaction(tx, userId, id);
    assertNotVoided(stored);
    await lockAccounts(tx, userId, [stored.sourceAccountId, ...stored.lines.map((l) => l.accountId)]);
    await checkCorrectionFunds(tx, userId, id, null);
    await tx.transaction.update({ where: { id }, data: { voidedAt: new Date(), isFavorite: false } });
  }, WRITE_TRANSACTION_OPTIONS);
}

// PATCH /api/transactions/:id/favorite — F-10, plus F-12 R6: a voided transaction cannot be starred or unstarred.
export async function setFavorite(userId: number, id: number, isFavorite: boolean): Promise<void> {
  const prisma = getPrisma();
  const updated = await prisma.transaction.updateMany({
    where: { id, userId, voidedAt: null },
    data: { isFavorite },
  });
  if (updated.count > 0) return;
  const stored = await prisma.transaction.findFirst({ where: { id, userId }, select: { voidedAt: true } });
  if (!stored) throw new AppError(404, ErrorCode.NOT_FOUND, "Transaction not found.");
  assertNotVoided(stored);
}
