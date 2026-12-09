import { beforeEach, describe, expect, it } from "vitest";
import { getPrisma } from "../../src/prisma.js";
import { accountOf } from "../helpers/accounts.js";
import { agentAs, type SuperAgentTest } from "../helpers/auth.js";
import { resetDb } from "../helpers/db.js";

// S3-06 (#88) hardening, register TD-2: BR-14 and BR-17 hold when requests arrive at the same moment. The save
// transaction locks the affected account rows (and, for edit/void, the transaction row) FOR UPDATE, so the second
// request waits and then sees the first one's effect. Amounts in satang.
const prisma = getPrisma();

beforeEach(async () => {
  await resetDb();
});

async function bankBalance(agent: SuperAgentTest): Promise<number> {
  const accounts = (await agent.get("/api/accounts").expect(200)).body.accounts as {
    name: string;
    balance: number;
  }[];
  return accounts.find((a) => a.name === "Bank")!.balance;
}

describe("Concurrent writes (TD-2)", () => {
  it("BR-14: two parallel payments that only one balance can cover → exactly one 201 and one 400 INSUFFICIENT_FUNDS", async () => {
    const alice = await agentAs("alice");
    const [bank, dining, groceries] = await Promise.all(
      ["Bank", "Dining", "Groceries"].map(async (n) => (await accountOf("alice", n)).id),
    );
    await alice
      .put(`/api/accounts/${bank}/opening-balance`)
      .send({ openingBalance: 100_000, openingDate: "2026-11-01" })
      .expect(200);
    const pay = (line: number) => ({
      kind: "PAYMENT",
      sourceAccountId: bank,
      date: "2026-11-20",
      totalAmount: 60_000,
      lines: [{ accountId: line, amount: 60_000 }],
    });

    const results = await Promise.all([
      alice.post("/api/transactions").send(pay(dining)),
      alice.post("/api/transactions").send(pay(groceries)),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([201, 400]);
    expect(results.find((r) => r.status === 400)!.body.error.code).toBe("INSUFFICIENT_FUNDS");
    expect(await prisma.transaction.count()).toBe(1);
    expect(await bankBalance(alice)).toBe(40_000);
  });

  it("BR-17: two parallel voids of one transaction → exactly one 200 and one 400 TRANSACTION_VOIDED", async () => {
    const alice = await agentAs("alice");
    const [bank, salary] = await Promise.all(
      ["Bank", "Salary"].map(async (n) => (await accountOf("alice", n)).id),
    );
    const id = (
      await alice
        .post("/api/transactions")
        .send({
          kind: "RECEIVE",
          sourceAccountId: bank,
          date: "2026-11-20",
          totalAmount: 50_000,
          lines: [{ accountId: salary, amount: 50_000 }],
        })
        .expect(201)
    ).body.transaction.id as number;

    const results = await Promise.all([
      alice.delete(`/api/transactions/${id}`),
      alice.delete(`/api/transactions/${id}`),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
    expect(results.find((r) => r.status === 400)!.body.error.code).toBe("TRANSACTION_VOIDED");
    expect(await bankBalance(alice)).toBe(0);
  });
});
