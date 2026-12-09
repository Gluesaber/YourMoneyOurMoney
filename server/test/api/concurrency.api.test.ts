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
  it("T-CONC-API-01 (BR-14): two parallel payments that only one balance can cover → exactly one 201 and one 400 INSUFFICIENT_FUNDS", async () => {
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

  it("T-CONC-API-02 (BR-17): two parallel voids of one transaction → exactly one 200 and one 400 TRANSACTION_VOIDED", async () => {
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

  // Register TD-6 (review of #98): archiving checks the balance without locking the account, and a transaction reads
  // `archivedAt` before it locks anything. A transfer into a Wallet at the moment the Wallet is archived could then
  // leave an archived Cash account holding money (BR-16: archive only at balance 0). Repeated, because a race does not
  // happen on every attempt.
  it("T-CONC-API-03 (BR-16, TD-6): archiving a Wallet while a transfer into it is saved never leaves an archived account with money", async () => {
    const alice = await agentAs("alice");
    const bank = (await accountOf("alice", "Bank")).id;
    await alice
      .put(`/api/accounts/${bank}/opening-balance`)
      .send({ openingBalance: 10_000_000, openingDate: "2026-11-01" })
      .expect(200);

    const broken: string[] = [];
    for (let i = 0; i < 25; i++) {
      const wallet = (
        await alice
          .post("/api/accounts")
          .send({ name: `Wallet ${i}`, type: "CASH", subtype: "WALLET" })
          .expect(201)
      ).body.account.id as number;

      const [archive, transfer] = await Promise.all([
        alice.patch(`/api/accounts/${wallet}/archive`).send({ archived: true }),
        alice.post("/api/transactions").send({
          kind: "PAYMENT",
          sourceAccountId: bank,
          date: "2026-11-20",
          totalAmount: 100,
          lines: [{ accountId: wallet, amount: 100 }],
        }),
      ]);

      const accounts = (await alice.get("/api/accounts").expect(200)).body.accounts as {
        id: number;
        archived: boolean;
        balance: number;
      }[];
      const w = accounts.find((a) => a.id === wallet)!;
      if (w.archived && w.balance !== 0) {
        broken.push(
          `attempt ${i}: archive ${archive.status}, transfer ${transfer.status}, archived with ${w.balance}`,
        );
      }
    }
    expect(broken).toEqual([]);
  });

  // NFR-PERF-01 measurement (S3-06): with 50 payments from one Bank at once, the saves queue on the Bank row lock while
  // each holds a pooled database connection; past Prisma's default 2 s wait the rest failed with 500 INTERNAL_ERROR
  // (P2028). Every request must instead get a real answer: saved, or refused by BR-14. 3,000 existing transactions make
  // each save hold its lock long enough for the queue to build, as in the measurement.
  it("T-CONC-API-04 (NFR-PERF-01): 50 parallel payments from one Bank: every response is 201 or 400 INSUFFICIENT_FUNDS (never 500), and exactly the affordable ones are saved", async () => {
    const alice = await agentAs("alice");
    const user = await prisma.user.findUniqueOrThrow({ where: { username: "alice" } });
    const [bank, card, dining] = await Promise.all(
      ["Bank", "Credit Card", "Dining"].map(async (n) => (await accountOf("alice", n)).id),
    );
    await prisma.$executeRawUnsafe(
      `WITH t AS (
         INSERT INTO "Transaction" ("userId", "kind", "sourceAccountId", "date", "totalAmount", "updatedAt")
         SELECT $1, 'PAYMENT'::"TransactionKind", $2, DATE '2026-01-01' + (g % 300), 100, now()
         FROM generate_series(1, 3000) AS g
         RETURNING "id")
       INSERT INTO "TransactionLine" ("transactionId", "userId", "accountId", "amount")
       SELECT "id", $1, $3, 100 FROM t`,
      user.id,
      card,
      dining,
    );
    await alice
      .put(`/api/accounts/${bank}/opening-balance`)
      .send({ openingBalance: 2_500, openingDate: "2026-11-01" })
      .expect(200);

    const results = await Promise.all(
      Array.from({ length: 50 }, () =>
        alice.post("/api/transactions").send({
          kind: "PAYMENT",
          sourceAccountId: bank,
          date: "2026-11-20",
          totalAmount: 100,
          lines: [{ accountId: dining, amount: 100 }],
        }),
      ),
    );

    const answers = results.map((r) => `${r.status} ${r.body.error?.code ?? ""}`.trim());
    const counts = answers.reduce<Record<string, number>>((m, a) => ({ ...m, [a]: (m[a] ?? 0) + 1 }), {});
    expect(counts).toEqual({ "201": 25, "400 INSUFFICIENT_FUNDS": 25 });
    expect(await bankBalance(alice)).toBe(0);
  }, 60_000);
});
