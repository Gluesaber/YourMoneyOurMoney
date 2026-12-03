import { describe, expect, it } from "vitest";
import type { AccountType } from "@prisma/client";
import { AppError } from "../../src/lib/errors.js";
import { checkCashCorrection, computeBalances, type LedgerTransaction } from "../../src/services/ledger.js";

// F-12 — docs/sprints/sprint-3/F-12-edit-void.md §2 (BR-14 on corrections), §2.1, T-VOID-UNIT-01.
const accounts = [
  { id: 1, type: "CASH" as AccountType, openingBalance: 0, name: "Bank" },
  { id: 2, type: "INCOME" as AccountType, openingBalance: 0, name: "Salary" },
  { id: 3, type: "EXPENSE" as AccountType, openingBalance: 0, name: "Dining" },
];

const salary: LedgerTransaction = {
  id: 10,
  kind: "RECEIVE",
  sourceAccountId: 1,
  totalAmount: 100_000,
  lines: [{ accountId: 2, amount: 100_000 }],
};
const dinner: LedgerTransaction = {
  id: 11,
  kind: "PAYMENT",
  sourceAccountId: 1,
  totalAmount: 40_000,
  lines: [{ accountId: 3, amount: 40_000 }],
};

describe("T-VOID-UNIT-01: computeBalances skips voided and excluded transactions", () => {
  it("a voided transaction contributes nothing", () => {
    const balances = computeBalances(accounts, [
      salary,
      { ...dinner, voidedAt: new Date("2026-12-02T10:15:00Z") },
    ]);
    expect([...balances]).toEqual([
      [1, 100_000],
      [2, 100_000],
      [3, 0],
    ]);
  });

  it("excludeTransactionId leaves that transaction out (the ledger without the old version of an edit)", () => {
    const balances = computeBalances(accounts, [salary, dinner], { excludeTransactionId: 10 });
    expect([...balances]).toEqual([
      [1, -40_000],
      [2, 0],
      [3, 40_000],
    ]);
  });

  it("voidedAt: null counts as active", () => {
    const balances = computeBalances(accounts, [{ ...salary, voidedAt: null }]);
    expect(balances.get(1)).toBe(100_000);
  });
});

describe("T-VOID-UNIT-01: checkCashCorrection (BR-14 on edits and voids)", () => {
  const byId = new Map(accounts.map((a) => [a.id, a]));
  const errorOf = (fn: () => void) => {
    try {
      fn();
    } catch (e) {
      return e as AppError;
    }
    throw new Error("expected an error");
  };

  it("rejects a Cash account that goes down and ends below 0, reporting the shortfall", () => {
    const before = computeBalances(accounts, [salary, dinner]);
    const after = computeBalances(accounts, [salary, dinner], { excludeTransactionId: 10 });
    const err = errorOf(() => checkCashCorrection(byId, before, after));
    expect(err).toBeInstanceOf(AppError);
    expect(err.status).toBe(400);
    expect(err.code).toBe("INSUFFICIENT_FUNDS");
    expect(err.message).toBe("This would overdraw Bank.");
    expect(err.details).toEqual({ accountId: 1, balance: 60_000, required: 100_000, shortfall: 40_000 });
  });

  it("accepts a Cash account that ends at exactly 0", () => {
    const before = computeBalances(accounts, [salary]);
    const after = computeBalances(accounts, [salary], { excludeTransactionId: 10 });
    expect(() => checkCashCorrection(byId, before, after)).not.toThrow();
  });

  it("ignores a Cash account that does not go down, even if it is already below 0", () => {
    const before = new Map([
      [1, -5_000],
      [2, 0],
      [3, 0],
    ]);
    expect(() => checkCashCorrection(byId, before, new Map(before))).not.toThrow();
    expect(() => checkCashCorrection(byId, before, new Map([...before, [1, -1_000]]))).not.toThrow();
  });

  it("ignores non-Cash accounts", () => {
    const before = new Map([
      [1, 0],
      [2, 0],
      [3, 0],
    ]);
    expect(() => checkCashCorrection(byId, before, new Map([...before, [3, -50]]))).not.toThrow();
  });
});
