import { Router } from "express";
import { z } from "zod";
import { getPrisma } from "../prisma.js";
import { AppError, ErrorCode } from "../lib/errors.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { parseId, toDateOnly } from "../lib/validation.js";
import { MAX_TRANSACTION_ROWS, parseTransactionQuery, toOrderBy, toWhere } from "../lib/transactionQuery.js";
import { requireRole, requireUser } from "../middleware/auth.js";
import {
  createTransaction,
  setFavorite,
  updateTransaction,
  voidTransaction,
} from "../services/transactionWrite.js";

// F-04 Record a transaction (POST /) — docs/sprints/sprint-1/F-04-transactions.md.
// F-05 Transaction history (GET /, GET /:id) — docs/sprints/sprint-1/F-05-summary-history.md §3.
// F-12 Edit (PUT /:id) and void (DELETE /:id) — docs/sprints/sprint-3/F-12-edit-void.md §3.
// The validate-and-save steps live in services/transactionWrite.ts, shared by all three writes.
export const transactionsRouter = Router();

transactionsRouter.use(requireUser, requireRole("USER"));

transactionsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const id = await createTransaction(req.user!.id, req.body);
    res.status(201).json({ transaction: await loadTransaction(req.user!.id, id) });
  }),
);

// Another user's, a missing and a non-numeric id are the same 404 (BR-04).
function idParam(raw: string): number {
  const id = parseId(raw);
  if (id === null) throw new AppError(404, ErrorCode.NOT_FOUND, "Transaction not found.");
  return id;
}

transactionsRouter.put(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = idParam(req.params.id);
    await updateTransaction(req.user!.id, id, req.body);
    res.json({ transaction: await loadTransaction(req.user!.id, id) });
  }),
);

transactionsRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = idParam(req.params.id);
    await voidTransaction(req.user!.id, id);
    res.json({ transaction: await loadTransaction(req.user!.id, id) });
  }),
);

// FR-HST-01 / FR-HST-03: filtered & sorted user transactions, capped at MAX_TRANSACTION_ROWS (F-09 R6).
transactionsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = parseTransactionQuery(req.query);
    const rows = await getPrisma().transaction.findMany({
      where: toWhere(query, req.user!.id),
      orderBy: toOrderBy(query.sort),
      take: MAX_TRANSACTION_ROWS + 1,
      include: transactionInclude,
    });
    const truncated = rows.length > MAX_TRANSACTION_ROWS;
    const shown = truncated ? rows.slice(0, MAX_TRANSACTION_ROWS) : rows;
    res.json({ transactions: shown.map(toTransactionResponse), truncated });
  }),
);

// FR-HST-02: one transaction. Another user's, a missing and a non-numeric id are the same 404 (BR-04).
transactionsRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    res.json({ transaction: await loadTransaction(req.user!.id, idParam(req.params.id)) });
  }),
);

// F-10 R1..R5: star or unstar a transaction owned by the current user; idempotent and never alters balances.
// F-12 R6: a voided transaction → 400 TRANSACTION_VOIDED.
const favoriteBody = z.object({ isFavorite: z.boolean() }).strict();

transactionsRouter.patch(
  "/:id/favorite",
  asyncHandler(async (req, res) => {
    const id = idParam(req.params.id);
    const body = favoriteBody.parse(req.body);
    await setFavorite(req.user!.id, id, body.isFavorite);
    res.json({ transaction: await loadTransaction(req.user!.id, id) });
  }),
);

// Shape shared by POST, PUT, DELETE, GET / and GET /:id (system-sds.md §5.3). Lines keep their entry order.
const transactionInclude = {
  sourceAccount: { select: { id: true, name: true } },
  lines: {
    orderBy: { id: "asc" },
    select: { accountId: true, amount: true, account: { select: { name: true } } },
  },
} as const;

type TransactionRow = NonNullable<Awaited<ReturnType<typeof findTransaction>>>;

function findTransaction(userId: number, id: number) {
  return getPrisma().transaction.findFirst({ where: { id, userId }, include: transactionInclude });
}

async function loadTransaction(userId: number, id: number) {
  const row = await findTransaction(userId, id);
  if (!row) throw new AppError(404, ErrorCode.NOT_FOUND, "Transaction not found.");
  return toTransactionResponse(row);
}

export function toTransactionResponse(t: TransactionRow) {
  return {
    id: t.id,
    kind: t.kind,
    date: toDateOnly(t.date),
    totalAmount: t.totalAmount,
    note: t.note,
    isFavorite: t.isFavorite,
    voidedAt: t.voidedAt ? t.voidedAt.toISOString() : null,
    updatedAt: t.updatedAt.toISOString(),
    source: { id: t.sourceAccount.id, name: t.sourceAccount.name },
    lines: t.lines.map((l) => ({ accountId: l.accountId, name: l.account.name, amount: l.amount })),
  };
}
