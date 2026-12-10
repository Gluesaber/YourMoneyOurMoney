import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { getPrisma } from "../../src/prisma.js";
import { accountOf } from "../helpers/accounts.js";
import { agentAs, type SuperAgentTest } from "../helpers/auth.js";
import { resetDb } from "../helpers/db.js";
import { runDemoJourney } from "../helpers/demo.js";

// F-12 Transaction editing and voiding — docs/sprints/sprint-3/F-12-edit-void.md §6, §7. Amounts in satang.
const prisma = getPrisma();

beforeEach(async () => {
  await resetDb();
});

interface Tx {
  id: number;
  kind: string;
  source: { name: string };
  lines: { name: string; amount: number }[];
}

async function counts() {
  return { transactions: await prisma.transaction.count(), lines: await prisma.transactionLine.count() };
}

async function balances(agent: SuperAgentTest): Promise<Record<string, number>> {
  const accounts = (await agent.get("/api/accounts").expect(200)).body.accounts as {
    name: string;
    balance: number;
  }[];
  return Object.fromEntries(accounts.map((a) => [a.name, a.balance]));
}

async function list(agent: SuperAgentTest, query = ""): Promise<Tx[]> {
  return (await agent.get(`/api/transactions${query}`).expect(200)).body.transactions;
}

// The demo journey's transactions: RECEIVE salary, card purchase, card repayment (system-sds.md §4.3).
async function demoTransactions(agent: SuperAgentTest) {
  const all = await list(agent);
  const find = (kind: string, source: string) =>
    all.find((t) => t.kind === kind && t.source.name === source)!;
  return {
    salary: find("RECEIVE", "Bank"),
    cardPurchase: find("PAYMENT", "Credit Card"),
    repayment: find("PAYMENT", "Bank"),
  };
}

async function ids(username: string, ...names: string[]): Promise<number[]> {
  return Promise.all(names.map(async (n) => (await accountOf(username, n)).id));
}

async function openingBalance(agent: SuperAgentTest, accountId: number, amount: number) {
  await agent
    .put(`/api/accounts/${accountId}/opening-balance`)
    .send({ openingBalance: amount, openingDate: "2026-11-01" })
    .expect(200);
}

function body(
  kind: "PAYMENT" | "RECEIVE",
  sourceAccountId: number,
  lines: [number, number][],
  date = "2026-11-03",
) {
  return {
    kind,
    sourceAccountId,
    date,
    totalAmount: lines.reduce((s, [, a]) => s + a, 0),
    note: null,
    lines: lines.map(([accountId, amount]) => ({ accountId, amount })),
  };
}

async function post(agent: SuperAgentTest, b: object): Promise<number> {
  return (await agent.post("/api/transactions").send(b).expect(201)).body.transaction.id;
}

describe("PUT /api/transactions/:id — edit (AC-VOID-01)", () => {
  it("T-VOID-API-01: editing the card purchase to Dining 100,000 + Groceries 60,000 updates every balance and replaces the lines", async () => {
    const agent = await agentAs("alice");
    await runDemoJourney(agent);
    const { cardPurchase } = await demoTransactions(agent);
    const [card, dining, groceries] = await ids("alice", "Credit Card", "Dining", "Groceries");
    const storedBefore = await prisma.transaction.findUniqueOrThrow({ where: { id: cardPurchase.id } });

    const res = await agent.put(`/api/transactions/${cardPurchase.id}`).send({
      ...body("PAYMENT", card, [
        [dining, 100_000],
        [groceries, 60_000],
      ]),
      note: "corrected",
    });

    expect(res.status).toBe(200);
    expect(res.body.transaction).toEqual({
      id: cardPurchase.id,
      kind: "PAYMENT",
      date: "2026-11-03",
      totalAmount: 160_000,
      note: "corrected",
      isFavorite: false,
      voidedAt: null,
      updatedAt: expect.any(String),
      source: { id: card, name: "Credit Card" },
      lines: [
        { accountId: dining, name: "Dining", amount: 100_000 },
        { accountId: groceries, name: "Groceries", amount: 60_000 },
      ],
    });
    const after = await balances(agent);
    expect(after["Credit Card"]).toBe(10_000); // 160,000 − 150,000 repaid
    expect(after.Dining).toBe(100_000);
    expect(after.Groceries).toBe(60_000);
    expect((await agent.get("/api/summary").expect(200)).body.totals.expense).toBe(160_000);

    // The old lines are gone; the row keeps its id and createdAt (R1).
    const stored = await prisma.transaction.findUniqueOrThrow({
      where: { id: cardPurchase.id },
      include: { lines: { orderBy: { id: "asc" } } },
    });
    expect(stored.lines.map((l) => [l.accountId, l.amount])).toEqual([
      [dining, 100_000],
      [groceries, 60_000],
    ]);
    expect(stored.createdAt).toEqual(storedBefore.createdAt);
    expect(stored.updatedAt.getTime()).toBeGreaterThanOrEqual(storedBefore.updatedAt.getTime());
    expect(await counts()).toEqual({ transactions: 3, lines: 4 });
  });

  it("T-VOID-API-01 (R1): a starred transaction stays starred after an edit", async () => {
    const agent = await agentAs("alice");
    await runDemoJourney(agent);
    const { cardPurchase } = await demoTransactions(agent);
    const [card, dining] = await ids("alice", "Credit Card", "Dining");
    await agent.patch(`/api/transactions/${cardPurchase.id}/favorite`).send({ isFavorite: true }).expect(200);

    const res = await agent
      .put(`/api/transactions/${cardPurchase.id}`)
      .send(body("PAYMENT", card, [[dining, 150_000]]));
    expect(res.status).toBe(200);
    expect(res.body.transaction.isFavorite).toBe(true);
  });
});

describe("PUT /api/transactions/:id — rejected edits change nothing (AC-VOID-02)", () => {
  it("T-VOID-API-02: each broken F-04 rule or a kind change → that error; stored row, lines and balances unchanged", async () => {
    const agent = await agentAs("alice");
    await runDemoJourney(agent);
    const { cardPurchase, repayment } = await demoTransactions(agent);
    const [bank, card, salary, dining] = await ids("alice", "Bank", "Credit Card", "Salary", "Dining");
    const [bobsDining] = await ids("bob", "Dining");
    const oldId = (await agent.post("/api/accounts").send({ name: "Old", type: "EXPENSE" }).expect(201)).body
      .account.id as number;
    await agent.patch(`/api/accounts/${oldId}/archive`).send({ archived: true }).expect(200);

    const cases: { name: string; id: number; send: object; status: number; code: string }[] = [
      {
        name: "lines ≠ total",
        id: cardPurchase.id,
        send: { ...body("PAYMENT", card, [[dining, 100_000]]), totalAmount: 160_000 },
        status: 400,
        code: "ALLOCATION_MISMATCH",
      },
      {
        name: "Salary (INCOME) line in a PAYMENT",
        id: cardPurchase.id,
        send: body("PAYMENT", card, [[salary, 150_000]]),
        status: 400,
        code: "INVALID_ACCOUNT_TYPE",
      },
      {
        name: "source as a line",
        id: cardPurchase.id,
        send: body("PAYMENT", card, [[card, 150_000]]),
        status: 400,
        code: "VALIDATION_ERROR",
      },
      {
        name: "bob's account as a line",
        id: cardPurchase.id,
        send: body("PAYMENT", card, [[bobsDining, 150_000]]),
        status: 404,
        code: "NOT_FOUND",
      },
      {
        name: "kind changed to RECEIVE",
        id: cardPurchase.id,
        send: body("RECEIVE", bank, [[salary, 150_000]]),
        status: 400,
        code: "VALIDATION_ERROR",
      },
      {
        name: "archived account newly added",
        id: cardPurchase.id,
        send: body("PAYMENT", card, [
          [dining, 90_000],
          [oldId, 60_000],
        ]),
        status: 400,
        code: "ACCOUNT_ARCHIVED",
      },
      {
        // Bank is 3,850,000 now, 4,000,000 without the repayment; 4,000,001 would overdraw it (BR-14).
        name: "overdraft",
        id: repayment.id,
        send: body("PAYMENT", bank, [[card, 4_000_001]], "2026-11-04"),
        status: 400,
        code: "INSUFFICIENT_FUNDS",
      },
    ];

    const before = {
      counts: await counts(),
      balances: await balances(agent),
      card: (await agent.get(`/api/transactions/${cardPurchase.id}`)).body,
      repayment: (await agent.get(`/api/transactions/${repayment.id}`)).body,
    };
    for (const c of cases) {
      const res = await agent.put(`/api/transactions/${c.id}`).send(c.send);
      expect([c.name, res.status, res.body.error?.code]).toEqual([c.name, c.status, c.code]);
    }
    expect({
      counts: await counts(),
      balances: await balances(agent),
      card: (await agent.get(`/api/transactions/${cardPurchase.id}`)).body,
      repayment: (await agent.get(`/api/transactions/${repayment.id}`)).body,
    }).toEqual(before);
  });

  it("T-VOID-API-02: a kind change names the kind field with the contract message", async () => {
    const agent = await agentAs("alice");
    await runDemoJourney(agent);
    const { cardPurchase } = await demoTransactions(agent);
    const [bank, salary] = await ids("alice", "Bank", "Salary");

    const res = await agent
      .put(`/api/transactions/${cardPurchase.id}`)
      .send(body("RECEIVE", bank, [[salary, 150_000]]));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.details.fieldErrors.kind).toEqual([
      "Kind cannot change; void and re-enter instead.",
    ]);
  });

  it("T-VOID-API-02: keeping an archived account the transaction already uses is allowed", async () => {
    const agent = await agentAs("alice");
    await runDemoJourney(agent);
    const { cardPurchase } = await demoTransactions(agent);
    const [card, dining, groceries] = await ids("alice", "Credit Card", "Dining", "Groceries");
    await agent.patch(`/api/accounts/${groceries}/archive`).send({ archived: true }).expect(200);

    const res = await agent.put(`/api/transactions/${cardPurchase.id}`).send(
      body("PAYMENT", card, [
        [dining, 80_000],
        [groceries, 70_000],
      ]),
    );
    expect(res.status).toBe(200);
    expect((await balances(agent)).Groceries).toBe(70_000);
  });
});

describe("DELETE /api/transactions/:id — void (AC-VOID-03)", () => {
  it("T-VOID-API-03: a voided repayment leaves every balance and report, stays in history only with includeVoided, and cannot be edited, voided or starred again", async () => {
    const agent = await agentAs("alice");
    await runDemoJourney(agent);
    const { cardPurchase, repayment } = await demoTransactions(agent);
    const [bank, card] = await ids("alice", "Bank", "Credit Card");
    await agent.patch(`/api/transactions/${repayment.id}/favorite`).send({ isFavorite: true }).expect(200);
    const before = await balances(agent);
    const reportBefore = (await agent.get("/api/reports/monthly?from=2026-11&to=2026-11").expect(200)).body;

    const res = await agent.delete(`/api/transactions/${repayment.id}`);
    expect(res.status).toBe(200);
    expect(res.body.transaction).toMatchObject({ id: repayment.id, isFavorite: false });
    expect(Date.parse(res.body.transaction.voidedAt)).not.toBeNaN();

    // Balances and summary: Bank and Card both +150,000 (the repayment no longer counts).
    const after = await balances(agent);
    expect(after.Bank).toBe(before.Bank + 150_000);
    expect(after["Credit Card"]).toBe(before["Credit Card"] + 150_000);
    const summary = (await agent.get("/api/summary").expect(200)).body;
    expect(summary.cash.find((c: { name: string }) => c.name === "Bank").balance).toBe(after.Bank);
    expect(summary.loansTaken.find((c: { name: string }) => c.name === "Credit Card").outstanding).toBe(
      after["Credit Card"],
    );

    // History: hidden by default, listed with includeVoided=true; the detail is still readable.
    expect((await list(agent)).map((t) => t.id)).not.toContain(repayment.id);
    const withVoided = await list(agent, "?includeVoided=true");
    expect(withVoided.map((t) => t.id)).toContain(repayment.id);
    expect((await agent.get(`/api/transactions/${repayment.id}`).expect(200)).body.transaction.voidedAt).toBe(
      res.body.transaction.voidedAt,
    );
    // A favorite list never shows it again.
    expect((await list(agent, "?favorite=true")).map((t) => t.id)).not.toContain(repayment.id);

    // Edit, void and star again → 400 TRANSACTION_VOIDED, nothing changed.
    const countsBefore = await counts();
    const again = [
      await agent
        .put(`/api/transactions/${repayment.id}`)
        .send(body("PAYMENT", bank, [[card, 100_000]], "2026-11-04")),
      await agent.delete(`/api/transactions/${repayment.id}`),
      await agent.patch(`/api/transactions/${repayment.id}/favorite`).send({ isFavorite: true }),
    ];
    for (const r of again) {
      expect(r.status).toBe(400);
      expect(r.body.error.code).toBe("TRANSACTION_VOIDED");
    }
    expect(await counts()).toEqual(countsBefore);
    expect(await balances(agent)).toEqual(after);

    // Reports (F-11 AC-REP-02 voided case): voiding the card purchase removes its expense from both reports.
    expect(reportBefore.totals.expense).toBe(150_000);
    await agent.delete(`/api/transactions/${cardPurchase.id}`).expect(200);
    const report = (await agent.get("/api/reports/monthly?from=2026-11&to=2026-11").expect(200)).body;
    expect(report.totals).toEqual({ income: 3_000_000, expense: 0, net: 3_000_000 });
    const breakdown = (
      await agent
        .get("/api/reports/category-breakdown?startDate=2026-11-01&endDate=2026-11-30&type=EXPENSE")
        .expect(200)
    ).body;
    expect(breakdown).toMatchObject({ total: 0, categories: [] });
    const final = await balances(agent);
    expect([final.Dining, final.Groceries]).toEqual([0, 0]);
  });

  it("T-VOID-API-03 (R5): an account used only by a voided transaction is still in use", async () => {
    const agent = await agentAs("alice");
    const [bank, dining] = await ids("alice", "Bank", "Dining");
    await openingBalance(agent, bank, 100_000);
    const id = await post(agent, body("PAYMENT", bank, [[dining, 100_000]]));
    await agent.delete(`/api/transactions/${id}`).expect(200);

    const accounts = (await agent.get("/api/accounts").expect(200)).body.accounts as {
      id: number;
      inUse: boolean;
    }[];
    expect(accounts.find((a) => a.id === dining)!.inUse).toBe(true);
    expect((await agent.delete(`/api/accounts/${dining}`)).status).toBe(409);
  });
});

describe("BR-14 on corrections (AC-VOID-04)", () => {
  async function setup(
    steps: (agent: SuperAgentTest, bank: number, salary: number, dining: number) => Promise<void>,
  ) {
    const agent = await agentAs("alice");
    const [bank, salary, dining] = await ids("alice", "Bank", "Salary", "Dining");
    await steps(agent, bank, salary, dining);
    const receive = (await list(agent)).find((t) => t.kind === "RECEIVE")!;
    return { agent, receive };
  }

  it("T-VOID-API-04 (a): voiding the salary after it was all spent → 400 INSUFFICIENT_FUNDS, shortfall 100,000; nothing changed", async () => {
    const { agent, receive } = await setup(async (agent, bank, salary, dining) => {
      await post(agent, body("RECEIVE", bank, [[salary, 100_000]]));
      await post(agent, body("PAYMENT", bank, [[dining, 100_000]]));
    });
    const before = { counts: await counts(), balances: await balances(agent) };

    const res = await agent.delete(`/api/transactions/${receive.id}`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INSUFFICIENT_FUNDS");
    expect(res.body.error.details.shortfall).toBe(100_000);
    expect({ counts: await counts(), balances: await balances(agent) }).toEqual(before);
    expect((await agent.get(`/api/transactions/${receive.id}`)).body.transaction.voidedAt).toBeNull();
  });

  it("T-VOID-API-04 (b): voiding the salary after 40,000 was spent → 400, shortfall 40,000", async () => {
    const { agent, receive } = await setup(async (agent, bank, salary, dining) => {
      await post(agent, body("RECEIVE", bank, [[salary, 100_000]]));
      await post(agent, body("PAYMENT", bank, [[dining, 40_000]]));
    });

    const res = await agent.delete(`/api/transactions/${receive.id}`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INSUFFICIENT_FUNDS");
    expect(res.body.error.details.shortfall).toBe(40_000);
  });

  it("T-VOID-API-04 (c): voiding an unspent salary is accepted and leaves Bank at exactly 0", async () => {
    const { agent, receive } = await setup(async (agent, bank, salary) => {
      await post(agent, body("RECEIVE", bank, [[salary, 100_000]]));
    });

    const res = await agent.delete(`/api/transactions/${receive.id}`);
    expect(res.status).toBe(200);
    expect((await balances(agent)).Bank).toBe(0);
  });

  it("T-VOID-API-05: editing a payment to exactly the available Bank balance is accepted; 1 satang more → 400", async () => {
    const agent = await agentAs("alice");
    const [bank, salary, dining] = await ids("alice", "Bank", "Salary", "Dining");
    await post(agent, body("RECEIVE", bank, [[salary, 100_000]]));
    const paymentId = await post(agent, body("PAYMENT", bank, [[dining, 60_000]]));

    const over = await agent
      .put(`/api/transactions/${paymentId}`)
      .send(body("PAYMENT", bank, [[dining, 100_001]]));
    expect(over.status).toBe(400);
    expect(over.body.error.code).toBe("INSUFFICIENT_FUNDS");
    expect(over.body.error.details.shortfall).toBe(1);
    expect((await balances(agent)).Bank).toBe(40_000);

    const exact = await agent
      .put(`/api/transactions/${paymentId}`)
      .send(body("PAYMENT", bank, [[dining, 100_000]]));
    expect(exact.status).toBe(200);
    expect((await balances(agent)).Bank).toBe(0);
  });

  it("T-VOID-API-05: lowering a salary below what was already spent → 400 INSUFFICIENT_FUNDS", async () => {
    const agent = await agentAs("alice");
    const [bank, salary, dining] = await ids("alice", "Bank", "Salary", "Dining");
    const receiveId = await post(agent, body("RECEIVE", bank, [[salary, 100_000]]));
    await post(agent, body("PAYMENT", bank, [[dining, 100_000]]));

    const res = await agent
      .put(`/api/transactions/${receiveId}`)
      .send(body("RECEIVE", bank, [[salary, 50_000]]));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INSUFFICIENT_FUNDS");
    expect(res.body.error.details.shortfall).toBe(50_000);
  });
});

describe("Access (AC-VOID-05)", () => {
  it("T-VOID-API-06: bob's, a missing and a non-numeric id → 404 and bob's row unchanged; ADMIN 403; anonymous 401", async () => {
    const bob = await agentAs("bob");
    const [bobBank, bobSalary] = await ids("bob", "Bank", "Salary");
    const bobsId = await post(bob, body("RECEIVE", bobBank, [[bobSalary, 100_000]]));
    const bobsRow = (await bob.get(`/api/transactions/${bobsId}`)).body;

    const alice = await agentAs("alice");
    const [bank, salary] = await ids("alice", "Bank", "Salary");
    const valid = body("RECEIVE", bank, [[salary, 100_000]]);
    for (const id of [String(bobsId), "999999", "abc"]) {
      const put = await alice.put(`/api/transactions/${id}`).send(valid);
      const del = await alice.delete(`/api/transactions/${id}`);
      for (const r of [put, del]) {
        expect([id, r.status, r.body.error?.code]).toEqual([id, 404, "NOT_FOUND"]);
      }
    }
    expect((await bob.get(`/api/transactions/${bobsId}`)).body).toEqual(bobsRow);

    const admin = await agentAs("admin");
    const anon = request(createApp());
    for (const [agent, status, code] of [
      [admin, 403, "FORBIDDEN"],
      [anon, 401, "UNAUTHENTICATED"],
    ] as const) {
      const put = await agent.put(`/api/transactions/${bobsId}`).send(valid);
      const del = await agent.delete(`/api/transactions/${bobsId}`);
      for (const r of [put, del]) expect([r.status, r.body.error?.code]).toEqual([status, code]);
    }
    expect((await bob.get(`/api/transactions/${bobsId}`)).body).toEqual(bobsRow);
  });
});
