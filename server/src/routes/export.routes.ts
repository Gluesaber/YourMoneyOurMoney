import { Router } from "express";
import type { AccountType } from "@prisma/client";
import { getPrisma } from "../prisma.js";
import { asyncHandler } from "../lib/asyncHandler.js";
import { parseTransactionQuery, toOrderBy, toWhere } from "../lib/transactionQuery.js";
import { toDateOnly } from "../lib/validation.js";
import { requireRole, requireUser } from "../middleware/auth.js";
import {
  MAX_EXPORT_TRANSACTIONS,
  assertExportSize,
  csvFilename,
  toCsv,
  type CsvExportRow,
} from "../services/export.js";
import { loadLedger } from "../services/userLedger.js";

// F-13 Data export (CSV and JSON) — docs/sprints/sprint-3/F-13-export.md §2, §3.
export const exportRouter = Router();

exportRouter.use(requireUser, requireRole("USER"));

const TYPE_ORDER: AccountType[] = ["CASH", "LOAN_TAKEN", "LOAN_GIVEN", "INCOME", "EXPENSE"];

exportRouter.get(
  "/transactions.csv",
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const query = parseTransactionQuery(req.query as Record<string, unknown>);

    const transactions = await getPrisma().transaction.findMany({
      where: toWhere(query, userId),
      orderBy: toOrderBy(query.sort),
      take: MAX_EXPORT_TRANSACTIONS + 1,
      include: {
        sourceAccount: { select: { name: true } },
        lines: {
          orderBy: { id: "asc" },
          include: { account: { select: { name: true, type: true } } },
        },
      },
    });
    assertExportSize(transactions.length);

    const rows: CsvExportRow[] = transactions.flatMap((tx) => {
      const date = toDateOnly(tx.date);
      const note = tx.note ?? "";
      const voided = tx.voidedAt !== null;
      return tx.lines.map((line) => ({
        transactionId: tx.id,
        date,
        kind: tx.kind,
        sourceAccount: tx.sourceAccount.name,
        lineAccount: line.account.name,
        lineAccountType: line.account.type,
        amountSatang: line.amount,
        transactionTotalSatang: tx.totalAmount,
        note,
        favorite: tx.isFavorite,
        voided,
      }));
    });

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${csvFilename(query.startDate, query.endDate)}"`,
    );
    res.status(200).send(toCsv(rows));
  }),
);

exportRouter.get(
  "/backup.json",
  asyncHandler(async (req, res) => {
    const userId = req.user!.id;
    const prisma = getPrisma();

    const [user, ledger, transactions] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { username: true } }),
      loadLedger(userId),
      prisma.transaction.findMany({
        where: { userId },
        orderBy: [{ date: "desc" }, { id: "desc" }],
        take: MAX_EXPORT_TRANSACTIONS + 1,
        include: {
          lines: {
            orderBy: { id: "asc" },
            select: { accountId: true, amount: true },
          },
        },
      }),
    ]);
    assertExportSize(transactions.length);

    const accounts = [...ledger.accounts]
      .sort((a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type) || a.name.localeCompare(b.name))
      .map((a) => ({
        id: a.id,
        name: a.name,
        type: a.type,
        subtype: a.subtype,
        openingBalance: a.openingBalance,
        openingDate: a.openingDate ? toDateOnly(a.openingDate) : null,
        archived: a.archivedAt !== null,
        balance: ledger.balances.get(a.id) ?? 0,
      }));

    const payload = {
      format: "ymom-backup",
      version: 1,
      exportedAt: new Date().toISOString(),
      username: user.username,
      accounts,
      transactions: transactions.map((t) => ({
        id: t.id,
        kind: t.kind,
        date: toDateOnly(t.date),
        sourceAccountId: t.sourceAccountId,
        totalAmount: t.totalAmount,
        note: t.note,
        isFavorite: t.isFavorite,
        voidedAt: t.voidedAt ? t.voidedAt.toISOString() : null,
        lines: t.lines.map((l) => ({ accountId: l.accountId, amount: l.amount })),
      })),
    };

    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="ymom-backup.json"');
    res.status(200).send(JSON.stringify(payload, null, 2));
  }),
);
