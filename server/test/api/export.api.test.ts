import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { accountOf } from "../helpers/accounts.js";
import { agentAs, type SuperAgentTest } from "../helpers/auth.js";
import { resetDb } from "../helpers/db.js";

// F-13 Data export — docs/sprints/sprint-3/F-13-export.md §6, §7.
beforeEach(async () => {
  await resetDb();
});

// Minimal RFC 4180 CSV parser for test round-trip verification (F-13 R3).
function parseRfc4180Csv(rawWithBom: string): string[][] {
  const text = rawWithBom.startsWith("\uFEFF") ? rawWithBom.slice(1) : rawWithBom;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r" && text[i + 1] === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      i++;
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

async function seedDemoWithNote(agent: SuperAgentTest, username = "alice") {
  const id = async (name: string) => (await accountOf(username, name)).id;
  const [bank, card, salary, dining, groceries] = await Promise.all(
    ["Bank", "Credit Card", "Salary", "Dining", "Groceries"].map(id),
  );

  await agent
    .put(`/api/accounts/${bank}/opening-balance`)
    .send({ openingBalance: 1_000_000, openingDate: "2026-11-01" })
    .expect(200);

  const salaryTx = (
    await agent
      .post("/api/transactions")
      .send({
        kind: "RECEIVE",
        sourceAccountId: bank,
        date: "2026-11-02",
        totalAmount: 3_000_000,
        lines: [{ accountId: salary, amount: 3_000_000 }],
      })
      .expect(201)
  ).body.transaction;

  const cardTx = (
    await agent
      .post("/api/transactions")
      .send({
        kind: "PAYMENT",
        sourceAccountId: card,
        date: "2026-11-03",
        totalAmount: 150_000,
        note: "Dinner and groceries",
        lines: [
          { accountId: dining, amount: 90_000 },
          { accountId: groceries, amount: 60_000 },
        ],
      })
      .expect(201)
  ).body.transaction;

  const repayTx = (
    await agent
      .post("/api/transactions")
      .send({
        kind: "PAYMENT",
        sourceAccountId: bank,
        date: "2026-11-04",
        totalAmount: 150_000,
        lines: [{ accountId: card, amount: 150_000 }],
      })
      .expect(201)
  ).body.transaction;

  return { bank, card, salary, dining, groceries, salaryTx, cardTx, repayTx };
}

describe("F-13 Data export (CSV and JSON)", () => {
  it("T-EXP-API-01: demo journey CSV includes UTF-8 BOM, attachment header, exact header and 4 line rows", async () => {
    const alice = await agentAs("alice");
    const { salaryTx, cardTx, repayTx } = await seedDemoWithNote(alice);

    const res = await alice.get("/api/export/transactions.csv");
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/^text\/csv;\s*charset=utf-8/i);
    expect(res.headers["content-disposition"]).toBe('attachment; filename="ymom-transactions-all.csv"');
    expect(res.text.startsWith("\uFEFF")).toBe(true);

    const parsed = parseRfc4180Csv(res.text);
    expect(parsed[0]).toEqual([
      "transaction_id",
      "date",
      "kind",
      "source_account",
      "line_account",
      "line_account_type",
      "amount_thb",
      "amount_satang",
      "transaction_total_thb",
      "note",
      "favorite",
      "voided",
    ]);
    expect(parsed.slice(1)).toEqual([
      [
        String(repayTx.id),
        "2026-11-04",
        "PAYMENT",
        "Bank",
        "Credit Card",
        "LOAN_TAKEN",
        "1500.00",
        "150000",
        "1500.00",
        "",
        "false",
        "false",
      ],
      [
        String(cardTx.id),
        "2026-11-03",
        "PAYMENT",
        "Credit Card",
        "Dining",
        "EXPENSE",
        "900.00",
        "90000",
        "1500.00",
        "Dinner and groceries",
        "false",
        "false",
      ],
      [
        String(cardTx.id),
        "2026-11-03",
        "PAYMENT",
        "Credit Card",
        "Groceries",
        "EXPENSE",
        "600.00",
        "60000",
        "1500.00",
        "Dinner and groceries",
        "false",
        "false",
      ],
      [
        String(salaryTx.id),
        "2026-11-02",
        "RECEIVE",
        "Bank",
        "Salary",
        "INCOME",
        "30000.00",
        "3000000",
        "30000.00",
        "",
        "false",
        "false",
      ],
    ]);
  });

  it("T-EXP-API-02: respects F-09/F-12 filters, round-trips RFC 4180 quotes/commas/newlines/Thai and guards formulas", async () => {
    const alice = await agentAs("alice");
    const bank = (await accountOf("alice", "Bank")).id;
    const dining = (await accountOf("alice", "Dining")).id;
    const groceries = (await accountOf("alice", "Groceries")).id;

    await alice
      .put(`/api/accounts/${bank}/opening-balance`)
      .send({ openingBalance: 1_000_000, openingDate: "2026-11-01" })
      .expect(200);

    const trickyNote = 'ข้าว, "ผัด"\nกะเพรา';
    const trickyTx = (
      await alice
        .post("/api/transactions")
        .send({
          kind: "PAYMENT",
          sourceAccountId: bank,
          date: "2026-11-05",
          totalAmount: 12_500,
          note: trickyNote,
          lines: [{ accountId: dining, amount: 12_500 }],
        })
        .expect(201)
    ).body.transaction;

    const formulaTx = (
      await alice
        .post("/api/transactions")
        .send({
          kind: "PAYMENT",
          sourceAccountId: bank,
          date: "2026-11-06",
          totalAmount: 20_000,
          note: "=SUM(A1)",
          lines: [{ accountId: dining, amount: 20_000 }],
        })
        .expect(201)
    ).body.transaction;

    // Non-matching category & voided transaction for filter + includeVoided coverage.
    await alice
      .post("/api/transactions")
      .send({
        kind: "PAYMENT",
        sourceAccountId: bank,
        date: "2026-11-07",
        totalAmount: 30_000,
        note: "Groceries run",
        lines: [{ accountId: groceries, amount: 30_000 }],
      })
      .expect(201);

    const voidedTx = (
      await alice
        .post("/api/transactions")
        .send({
          kind: "PAYMENT",
          sourceAccountId: bank,
          date: "2026-11-08",
          totalAmount: 40_000,
          note: "Mistake ข้าว",
          lines: [{ accountId: dining, amount: 40_000 }],
        })
        .expect(201)
    ).body.transaction;
    await alice.delete(`/api/transactions/${voidedTx.id}`).expect(200);

    // Filter by accountId=Dining + q="ข้าว" + date range -> returns only trickyTx (voidedTx excluded by default).
    const filtered = await alice.get(
      `/api/export/transactions.csv?accountId=${dining}&startDate=2026-11-01&endDate=2026-11-30&q=${encodeURIComponent("ข้าว")}`,
    );
    expect(filtered.status).toBe(200);
    expect(filtered.headers["content-disposition"]).toBe(
      'attachment; filename="ymom-transactions-2026-11-01_2026-11-30.csv"',
    );
    const filteredRows = parseRfc4180Csv(filtered.text);
    expect(filteredRows).toHaveLength(2);
    expect(filteredRows[1][0]).toBe(String(trickyTx.id));
    expect(filteredRows[1][9]).toBe(trickyNote);
    expect(filteredRows[1][11]).toBe("false");

    // With includeVoided=true -> includes voidedTx with voided="true".
    const withVoided = await alice.get(
      `/api/export/transactions.csv?accountId=${dining}&q=${encodeURIComponent("ข้าว")}&includeVoided=true`,
    );
    expect(withVoided.status).toBe(200);
    const withVoidedRows = parseRfc4180Csv(withVoided.text);
    expect(withVoidedRows).toHaveLength(3);
    expect(withVoidedRows[1][0]).toBe(String(voidedTx.id));
    expect(withVoidedRows[1][11]).toBe("true");
    expect(withVoidedRows[2][0]).toBe(String(trickyTx.id));

    // Formula guard: `=SUM(A1)` is exported as `'=SUM(A1)`.
    const formulaRes = await alice.get(`/api/export/transactions.csv?q=${encodeURIComponent("=SUM(A1)")}`);
    expect(formulaRes.status).toBe(200);
    const formulaRows = parseRfc4180Csv(formulaRes.text);
    expect(formulaRows).toHaveLength(2);
    expect(formulaRows[1][0]).toBe(String(formulaTx.id));
    expect(formulaRows[1][9]).toBe("'=SUM(A1)");
  });

  it("T-EXP-API-03: JSON backup matches GET /api/accounts balances, includes voided transactions, and leaks no credentials or bob data", async () => {
    const alice = await agentAs("alice");
    const bob = await agentAs("bob");

    const { bank, dining, salaryTx, cardTx, repayTx } = await seedDemoWithNote(alice);
    // Add one voided transaction for alice so backup includes it with non-null voidedAt while balances ignore it.
    const voidedTx = (
      await alice
        .post("/api/transactions")
        .send({
          kind: "PAYMENT",
          sourceAccountId: bank,
          date: "2026-11-05",
          totalAmount: 50_000,
          note: "Voided coffee",
          lines: [{ accountId: dining, amount: 50_000 }],
        })
        .expect(201)
    ).body.transaction;
    await alice.delete(`/api/transactions/${voidedTx.id}`).expect(200);

    // Seed Bob's own custom account and transaction to verify zero cross-user leakage.
    const bobSecretAccRes = await bob
      .post("/api/accounts")
      .send({ name: "Bob Secret Vault", type: "CASH", subtype: "WALLET" })
      .expect(201);
    const bobSecretAccId = bobSecretAccRes.body.account.id as number;
    const bobSalaryId = (await accountOf("bob", "Salary")).id;
    const bobTxRes = await bob
      .post("/api/transactions")
      .send({
        kind: "RECEIVE",
        sourceAccountId: bobSecretAccId,
        date: "2026-11-05",
        totalAmount: 999_900,
        note: "Bob secret bonus",
        lines: [{ accountId: bobSalaryId, amount: 999_900 }],
      })
      .expect(201);
    const bobTxId = bobTxRes.body.transaction.id as number;

    const accountsRes = await alice.get("/api/accounts").expect(200);
    const backupRes = await alice.get("/api/export/backup.json");
    expect(backupRes.status).toBe(200);
    expect(backupRes.headers["content-type"]).toMatch(/^application\/json/i);
    expect(backupRes.headers["content-disposition"]).toBe('attachment; filename="ymom-backup.json"');

    // No credential fields or Bob's identifiers in serialized JSON text.
    expect(backupRes.text).not.toContain("passwordHash");
    expect(backupRes.text).not.toContain("$2");
    expect(backupRes.text).not.toContain("userId");
    expect(backupRes.text).not.toContain("Bob Secret Vault");
    expect(backupRes.text).not.toContain("Bob secret bonus");
    expect(backupRes.text).not.toContain('"bob"');

    const backup = JSON.parse(backupRes.text) as {
      format: string;
      version: number;
      exportedAt: string;
      username: string;
      accounts: {
        id: number;
        name: string;
        type: string;
        subtype: string | null;
        openingBalance: number;
        openingDate: string | null;
        archived: boolean;
        balance: number;
      }[];
      transactions: {
        id: number;
        kind: string;
        date: string;
        sourceAccountId: number;
        totalAmount: number;
        note: string | null;
        isFavorite: boolean;
        voidedAt: string | null;
        lines: { accountId: number; amount: number }[];
      }[];
    };

    expect(backup.format).toBe("ymom-backup");
    expect(backup.version).toBe(1);
    expect(backup.username).toBe("alice");
    expect(Number.isNaN(Date.parse(backup.exportedAt))).toBe(false);

    expect(backup.accounts).toEqual(
      accountsRes.body.accounts.map((a: Record<string, unknown>) => ({
        id: a.id,
        name: a.name,
        type: a.type,
        subtype: a.subtype,
        openingBalance: a.openingBalance,
        openingDate: a.openingDate,
        archived: a.archived,
        balance: a.balance,
      })),
    );
    expect(backup.accounts.map((a) => a.id)).not.toContain(bobSecretAccId);

    const txIds = backup.transactions.map((t) => t.id);
    expect(txIds).toEqual([voidedTx.id, repayTx.id, cardTx.id, salaryTx.id]);
    expect(txIds).not.toContain(bobTxId);
    const exportedVoided = backup.transactions.find((t) => t.id === voidedTx.id)!;
    expect(exportedVoided.voidedAt).not.toBeNull();
    expect(Number.isNaN(Date.parse(exportedVoided.voidedAt!))).toBe(false);
    const exportedCard = backup.transactions.find((t) => t.id === cardTx.id)!;
    expect(exportedCard.voidedAt).toBeNull();
    expect(exportedCard.lines).toHaveLength(2);
  });

  it("T-EXP-API-04: rejects bad params (400), returns header-only for another user's accountId (200), blocks ADMIN (403) and anonymous (401)", async () => {
    const alice = await agentAs("alice");
    const admin = await agentAs("admin");
    const anon = request(createApp());
    const bobBankId = (await accountOf("bob", "Bank")).id;

    // Seed one Alice transaction so header-only check proves Bob's accountId filters everything out.
    const aliceBankId = (await accountOf("alice", "Bank")).id;
    const aliceDiningId = (await accountOf("alice", "Dining")).id;
    await alice
      .put(`/api/accounts/${aliceBankId}/opening-balance`)
      .send({ openingBalance: 1_000_000, openingDate: "2026-11-01" })
      .expect(200);
    await alice
      .post("/api/transactions")
      .send({
        kind: "PAYMENT",
        sourceAccountId: aliceBankId,
        date: "2026-11-03",
        totalAmount: 5_000,
        lines: [{ accountId: aliceDiningId, amount: 5_000 }],
      })
      .expect(201);

    const invalidDate = await alice.get("/api/export/transactions.csv?startDate=2026-02-30");
    expect(invalidDate.status).toBe(400);
    expect(invalidDate.body.error.code).toBe("VALIDATION_ERROR");

    const foreignAccountCsv = await alice.get(`/api/export/transactions.csv?accountId=${bobBankId}`);
    expect(foreignAccountCsv.status).toBe(200);
    expect(parseRfc4180Csv(foreignAccountCsv.text)).toHaveLength(1); // header row only

    for (const route of ["/api/export/transactions.csv", "/api/export/backup.json"]) {
      const adminRes = await admin.get(route);
      expect(adminRes.status).toBe(403);
      expect(adminRes.body.error.code).toBe("FORBIDDEN");

      const anonRes = await anon.get(route);
      expect(anonRes.status).toBe(401);
      expect(anonRes.body.error.code).toBe("UNAUTHENTICATED");
    }
  });

  it("T-EXP-API-05 (#107): CSV filtered by Dining excludes sibling Groceries lines, while filtering by Credit Card keeps full split", async () => {
    const alice = await agentAs("alice");
    const card = (await accountOf("alice", "Credit Card")).id;
    const dining = (await accountOf("alice", "Dining")).id;
    const groceries = (await accountOf("alice", "Groceries")).id;

    const splitTx = (
      await alice
        .post("/api/transactions")
        .send({
          kind: "PAYMENT",
          sourceAccountId: card,
          date: "2026-11-03",
          totalAmount: 150_000,
          note: "Split meal",
          lines: [
            { accountId: dining, amount: 90_000 },
            { accountId: groceries, amount: 60_000 },
          ],
        })
        .expect(201)
    ).body.transaction;

    // Filtering by line account (Dining): only the Dining line is exported (no Groceries row).
    const diningOnlyRes = await alice.get(`/api/export/transactions.csv?accountId=${dining}`);
    expect(diningOnlyRes.status).toBe(200);
    const diningRows = parseRfc4180Csv(diningOnlyRes.text);
    expect(diningRows).toEqual([
      [
        "transaction_id",
        "date",
        "kind",
        "source_account",
        "line_account",
        "line_account_type",
        "amount_thb",
        "amount_satang",
        "transaction_total_thb",
        "note",
        "favorite",
        "voided",
      ],
      [
        String(splitTx.id),
        "2026-11-03",
        "PAYMENT",
        "Credit Card",
        "Dining",
        "EXPENSE",
        "900.00",
        "90000",
        "1500.00",
        "Split meal",
        "false",
        "false",
      ],
    ]);

    // Filtering by source account (Credit Card): both split lines stay in the CSV.
    const bySourceRes = await alice.get(`/api/export/transactions.csv?accountId=${card}`);
    expect(bySourceRes.status).toBe(200);
    const bySourceRows = parseRfc4180Csv(bySourceRes.text);
    expect(bySourceRows).toHaveLength(3);
    expect(bySourceRows.slice(1).map((r) => r[4])).toEqual(["Dining", "Groceries"]);

    // Unfiltered: both split lines stay in the CSV.
    const unfilteredRes = await alice.get("/api/export/transactions.csv");
    expect(unfilteredRes.status).toBe(200);
    expect(parseRfc4180Csv(unfilteredRes.text)).toHaveLength(3);
  });
});
