import { beforeAll, describe, expect, it } from "vitest";
import { getPrisma } from "../../src/prisma.js";
import { accountOf } from "../helpers/accounts.js";
import { agentAs, type SuperAgentTest } from "../helpers/auth.js";
import { resetDb } from "../helpers/db.js";

// T-VOL-API-01 (S3-06 #88, found by the NFR-PERF-02 measurement T-DB-INDEX-01): with 10,000 transactions, loading the
// ledger and the report lines made Prisma fetch related rows with one huge `IN (…)` list; PostgreSQL failed with
// "stack depth limit exceeded" / P2035, so balances, summary, reports and every payment's BR-14 check broke for that
// user. 10,000 card purchases of 1.00 THB on Dining, spread over Dec 2025 – Nov 2026. Correctness only, no timing.
const COUNT = 10_000;
const prisma = getPrisma();
let alice: SuperAgentTest;
let ids: Record<string, number>;

beforeAll(async () => {
  await resetDb();
  const user = await prisma.user.findUniqueOrThrow({ where: { username: "alice" } });
  ids = Object.fromEntries(
    await Promise.all(
      ["Bank", "Credit Card", "Dining"].map(async (n) => [n, (await accountOf("alice", n)).id] as const),
    ),
  );
  await prisma.$executeRawUnsafe(
    `WITH t AS (
       INSERT INTO "Transaction" ("userId", "kind", "sourceAccountId", "date", "totalAmount", "updatedAt")
       SELECT $1, 'PAYMENT'::"TransactionKind", $2, DATE '2025-12-01' + (g % 365), 100, now()
       FROM generate_series(1, $4::int) AS g
       RETURNING "id")
     INSERT INTO "TransactionLine" ("transactionId", "userId", "accountId", "amount")
     SELECT "id", $1, $3, 100 FROM t`,
    user.id,
    ids["Credit Card"],
    ids.Dining,
    COUNT,
  );
  alice = await agentAs("alice");
}, 60_000);

describe("T-VOL-API-01: one user with 10,000 transactions", () => {
  it("balances and summary load and add up", async () => {
    const accounts = await alice.get("/api/accounts");
    expect(accounts.status).toBe(200);
    const balance = (name: string) =>
      (accounts.body.accounts as { name: string; balance: number }[]).find((a) => a.name === name)!.balance;
    expect([balance("Dining"), balance("Credit Card")]).toEqual([COUNT * 100, COUNT * 100]);

    const summary = await alice.get("/api/summary");
    expect(summary.status).toBe(200);
    expect(summary.body.totals).toEqual({ income: 0, expense: COUNT * 100 });
  });

  it("both reports cover all 10,000 transactions", async () => {
    const monthly = await alice.get("/api/reports/monthly?from=2025-12&to=2026-11");
    expect(monthly.status).toBe(200);
    expect(monthly.body.totals).toEqual({ income: 0, expense: COUNT * 100, net: -COUNT * 100 });

    const breakdown = await alice.get(
      "/api/reports/category-breakdown?startDate=2025-12-01&endDate=2026-11-30&type=EXPENSE",
    );
    expect(breakdown.status).toBe(200);
    expect(breakdown.body.total).toBe(COUNT * 100);
  });

  it("CSV and JSON exports at the 10,000-transaction limit (F-13 R7) contain every transaction", async () => {
    const csv = await alice.get("/api/export/transactions.csv");
    expect(csv.status).toBe(200);
    expect(csv.text.trim().split(/\r?\n/)).toHaveLength(COUNT + 1); // header + one row per line

    const backup = await alice.get("/api/export/backup.json");
    expect(backup.status).toBe(200);
    expect(JSON.parse(backup.text).transactions).toHaveLength(COUNT);
  });

  it("a payment from Bank (BR-14 reads the whole ledger) is saved, and one more than the balance is refused", async () => {
    await alice
      .put(`/api/accounts/${ids.Bank}/opening-balance`)
      .send({ openingBalance: 5_000, openingDate: "2025-12-01" })
      .expect(200);
    const pay = (amount: number) => ({
      kind: "PAYMENT",
      sourceAccountId: ids.Bank,
      date: "2026-11-20",
      totalAmount: amount,
      lines: [{ accountId: ids.Dining, amount }],
    });

    expect((await alice.post("/api/transactions").send(pay(5_000))).status).toBe(201);
    const over = await alice.post("/api/transactions").send(pay(1));
    expect([over.status, over.body.error?.code]).toEqual([400, "INSUFFICIENT_FUNDS"]);
  });
});
