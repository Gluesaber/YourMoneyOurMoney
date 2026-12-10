import type { Prisma, PrismaClient } from "@prisma/client";
import { getPrisma } from "../prisma.js";
import { computeBalances } from "./ledger.js";

// Loads one user's accounts and transactions and computes every balance. Both GET /api/accounts and
// GET /api/summary use this, so the two can never disagree (F-05 §2.1). The arithmetic itself stays in
// the pure ledger.ts; this module only reads the database.
// `client` lets the BR-14 check (L7-01, F-12) read inside the save transaction, after its row locks; reads use the default.
export async function loadLedger(
  userId: number,
  client: PrismaClient | Prisma.TransactionClient = getPrisma(),
) {
  const prisma = client;
  // Two flat queries joined here instead of a nested `lines` select: Prisma loads nested rows with one
  // `transactionId IN (…every id…)` list, which PostgreSQL rejected from about 10,000 transactions ("stack depth limit
  // exceeded", T-VOL-API-01, S3-06 #88). Lines carry their own userId, so no id list is needed.
  const [accounts, rows, lines] = await Promise.all([
    prisma.account.findMany({ where: { userId } }),
    prisma.transaction.findMany({
      where: { userId },
      select: { id: true, voidedAt: true, kind: true, sourceAccountId: true, totalAmount: true },
    }),
    prisma.transactionLine.findMany({
      where: { userId },
      select: { transactionId: true, accountId: true, amount: true },
      orderBy: { id: "asc" },
    }),
  ]);
  const linesOf = new Map<number, { accountId: number; amount: number }[]>();
  for (const l of lines) {
    const list = linesOf.get(l.transactionId) ?? [];
    list.push({ accountId: l.accountId, amount: l.amount });
    linesOf.set(l.transactionId, list);
  }
  const transactions = rows.map((t) => ({ ...t, lines: linesOf.get(t.id) ?? [] }));
  // Voided transactions are loaded too (F-12): computeBalances skips them, and an edit needs the full list to
  // compute the balances with and without its old version.
  return { accounts, transactions, balances: computeBalances(accounts, transactions) };
}
