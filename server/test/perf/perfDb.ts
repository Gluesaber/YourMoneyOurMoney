import { execSync } from "node:child_process";

// Shared setup for the S3-06 (#88) measurement scripts (NFR-PERF-01 / NFR-PERF-02). They use their own database,
// never the dev, test or E2E one, and must be imported before anything that creates a Prisma client.
export const PERF_DATABASE_URL =
  process.env.PERF_DATABASE_URL ?? "postgresql://ymom:ymom@localhost:5434/ymom_perf?schema=public";

process.env.DATABASE_URL = PERF_DATABASE_URL;
process.env.SESSION_SECRET ??= "perf-only-session-secret";
// Development mode: the session cookie is not `Secure`, so it works over plain HTTP; the code paths are the same.
process.env.NODE_ENV = "development";

// Creates the perf database if missing and brings it to the latest migration (same as e2e/db.ts).
export function preparePerfDatabase() {
  const env = { ...process.env, DATABASE_URL: PERF_DATABASE_URL };
  execSync("npx tsx test/helpers/ensure-db.cli.ts", { env, stdio: "inherit" });
  execSync("npx prisma migrate deploy", { env, stdio: "ignore" });
}

// Inserts `count` PAYMENT transactions (one line each) for `userId`, dated across 2020-01-01 … 2026-11-30, straight in
// SQL. The source is a LOAN_TAKEN (card) account, so no Cash balance rule is involved.
export const BULK_SQL = `
  WITH t AS (
    INSERT INTO "Transaction" ("userId", "kind", "sourceAccountId", "date", "totalAmount", "note", "updatedAt")
    SELECT $1, 'PAYMENT'::"TransactionKind", $2, DATE '2020-01-01' + (g % 2526), 100 + (g % 900), 'bulk ' || g, now()
    FROM generate_series(1, $4::int) AS g
    RETURNING "id", "totalAmount"
  )
  INSERT INTO "TransactionLine" ("transactionId", "userId", "accountId", "amount")
  SELECT "id", $1, $3, "totalAmount" FROM t`;

export function percentile(sorted: number[], p: number): number {
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
}

export const ms = (n: number) => `${n.toFixed(1)} ms`;
