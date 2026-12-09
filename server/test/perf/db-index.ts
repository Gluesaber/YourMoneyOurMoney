// T-DB-INDEX-01 — NFR-PERF-02 database query efficiency (S3-06, #88).
// Usage (from server/, Docker database running): npx tsx test/perf/db-index.ts [transactions]
// Loads one user with 100,000 transactions (default) into its own database (ymom_perf), then times the queries the
// app really runs (median of 5 after one warm-up) and shows which index PostgreSQL uses for the history page.
import { performance } from "node:perf_hooks";
import { BULK_SQL, ms, percentile, preparePerfDatabase } from "./perfDb.js";

preparePerfDatabase();
const { resetDb } = await import("../helpers/db.js");
const { getPrisma } = await import("../../src/prisma.js");
const { loadLedger } = await import("../../src/services/userLedger.js");
const { toOrderBy, toWhere, MAX_TRANSACTION_ROWS } = await import("../../src/lib/transactionQuery.js");
const { fromDateOnly } = await import("../../src/lib/validation.js");

const COUNT = Number(process.argv[2] ?? 100_000);
const LIMIT_MS = 50;
const prisma = getPrisma();

await resetDb();
const alice = await prisma.user.findUniqueOrThrow({ where: { username: "alice" } });
const acc = async (name: string) =>
  (await prisma.account.findUniqueOrThrow({ where: { userId_name: { userId: alice.id, name } } })).id;
const [card, dining] = await Promise.all(["Credit Card", "Dining"].map(acc));
await prisma.$executeRawUnsafe(BULK_SQL, alice.id, card, dining, COUNT);
await prisma.$executeRawUnsafe(`ANALYZE`);

// Same include as GET /api/transactions (transactions.routes.ts).
const include = {
  sourceAccount: { select: { id: true, name: true } },
  lines: {
    orderBy: { id: "asc" },
    select: { accountId: true, amount: true, account: { select: { name: true } } },
  },
} as const;

const queries: [string, string, () => Promise<unknown>][] = [
  [
    "History page, newest 501 (GET /api/transactions)",
    "Transaction (userId, date)",
    () =>
      prisma.transaction.findMany({
        where: toWhere({ sort: "date_desc" }, alice.id),
        orderBy: toOrderBy("date_desc"),
        take: MAX_TRANSACTION_ROWS + 1,
        include,
      }),
  ],
  [
    "History filtered to one month",
    "Transaction (userId, date)",
    () =>
      prisma.transaction.findMany({
        where: toWhere({ sort: "date_desc", startDate: "2026-11-01", endDate: "2026-11-30" }, alice.id),
        orderBy: toOrderBy("date_desc"),
        take: MAX_TRANSACTION_ROWS + 1,
        include,
      }),
  ],
  [
    "History filtered by account (Dining)",
    "TransactionLine (accountId)",
    () =>
      prisma.transaction.findMany({
        where: toWhere({ sort: "date_desc", accountId: dining }, alice.id),
        orderBy: toOrderBy("date_desc"),
        take: MAX_TRANSACTION_ROWS + 1,
        include,
      }),
  ],
  [
    "One transaction by id (GET /api/transactions/:id)",
    "Transaction primary key",
    () => prisma.transaction.findFirst({ where: { userId: alice.id, id: 50_000 }, include }),
  ],
  [
    "Account by name (unique (userId, name))",
    "Account (userId, name)",
    () => prisma.account.findUnique({ where: { userId_name: { userId: alice.id, name: "Dining" } } }),
  ],
  [
    "Monthly report lines, 12 months (F-11)",
    "Transaction (userId, date)",
    () =>
      prisma.transactionLine.findMany({
        where: {
          userId: alice.id,
          account: { type: { in: ["INCOME", "EXPENSE"] } },
          transaction: {
            date: { gte: fromDateOnly("2025-12-01"), lt: fromDateOnly("2026-12-01") },
            voidedAt: null,
          },
        },
        select: { accountId: true, amount: true, transaction: { select: { date: true } } },
      }),
  ],
  [
    "All balances (loadLedger: GET /api/accounts, /api/summary, every save's BR-14 check)",
    "Transaction (userId, date) — reads every row",
    () => loadLedger(alice.id),
  ],
];

const rows: string[] = [];
for (const [name, index, run] of queries) {
  try {
    await run(); // warm-up
  } catch (err) {
    // A query that fails at this volume is a result too: record it instead of stopping the run.
    const code = (err as { code?: string; message?: string }).code ?? "";
    const pg = /code: "(\w+)", message: "([^"]+)"/.exec((err as Error).message ?? "");
    rows.push(
      `| ${name} | ${index} | — | — | ERROR ${code}${pg ? ` (PostgreSQL ${pg[1]}: ${pg[2]})` : ""} |`,
    );
    continue;
  }
  const times: number[] = [];
  for (let i = 0; i < 5; i++) {
    const t0 = performance.now();
    await run();
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  const median = percentile(times, 50);
  rows.push(
    `| ${name} | ${index} | ${ms(median)} | ${ms(times[times.length - 1])} | ${median < LIMIT_MS ? "PASS" : "FAIL"} |`,
  );
}

const plan = await prisma.$queryRawUnsafe<{ "QUERY PLAN": string }[]>(
  `EXPLAIN (ANALYZE, COSTS OFF) SELECT "id" FROM "Transaction" WHERE "userId" = $1 AND "voidedAt" IS NULL ORDER BY "date" DESC, "id" DESC LIMIT 501`,
  alice.id,
);
await prisma.$disconnect();

console.log(
  `\nT-DB-INDEX-01 — ${new Date().toISOString()} — one user with ${COUNT.toLocaleString("en-US")} transactions ` +
    `(${COUNT.toLocaleString("en-US")} lines), PostgreSQL 16 in Docker, Node ${process.version}, ${process.platform}. ` +
    `Time = Prisma call incl. result mapping, median of 5 after a warm-up; target < ${LIMIT_MS} ms.\n`,
);
console.log("| Query | Index used | Median | Max | Result |");
console.log("|---|---|---|---|---|");
for (const r of rows) console.log(r);
console.log("\nEXPLAIN ANALYZE — history page query:");
for (const p of plan) console.log("  " + p["QUERY PLAN"]);
