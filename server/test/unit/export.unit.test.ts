import { describe, expect, it } from "vitest";
import { AppError, ErrorCode } from "../../src/lib/errors.js";
import {
  MAX_EXPORT_TRANSACTIONS,
  assertExportSize,
  csvField,
  satangToThbString,
  shouldIncludeExportLine,
  toCsv,
} from "../../src/services/export.js";

// F-13 Data export — pure helpers in docs/sprints/sprint-3/F-13-export.md §2.1, §7.

describe("csvField (T-EXP-UNIT-01)", () => {
  it.each([
    ["a,b", '"a,b"'],
    ['say "hi"', '"say ""hi"""'],
    ["line1\nline2", '"line1\nline2"'],
    ["=1+1", "'=1+1"],
    ["+1+1", "'+1+1"],
    ["-5", "'-5"],
    ["@x", "'@x"],
    ["\tcmd", "'\tcmd"],
    ["\rcmd", '"\'\rcmd"'],
    ["ข้าว", "ข้าว"],
    ["", ""],
  ])("T-EXP-UNIT-01: formats %j -> %j", (input, expected) => {
    expect(csvField(input)).toBe(expected);
  });
});

describe("satangToThbString (T-EXP-UNIT-02)", () => {
  it.each([
    [0, "0.00"],
    [1, "0.01"],
    [150_050, "1500.50"],
    [2_147_483_647, "21474836.47"],
    [-150_000, "-1500.00"],
  ])("T-EXP-UNIT-02: satangToThbString(%d) === %s", (satang, expected) => {
    expect(satangToThbString(satang)).toBe(expected);
  });
});

describe("assertExportSize (T-EXP-UNIT-03)", () => {
  it("T-EXP-UNIT-03: allows count up to limit, rejects above limit, and keeps MAX_EXPORT_TRANSACTIONS at 10,000", () => {
    expect(MAX_EXPORT_TRANSACTIONS).toBe(10_000);
    expect(() => assertExportSize(3, 3)).not.toThrow();

    try {
      assertExportSize(4, 3);
      expect.fail("expected assertExportSize(4, 3) to throw");
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect(err).toMatchObject({
        status: 400,
        code: ErrorCode.VALIDATION_ERROR,
        message: "Narrow the date range.",
      });
    }
  });
});

describe("toCsv formatting", () => {
  it("prepends UTF-8 BOM, writes exact 12-column header with CRLF, and keeps negative numeric columns unguarded", () => {
    const csv = toCsv([
      {
        transactionId: 7,
        date: "2026-11-03",
        kind: "PAYMENT",
        sourceAccount: "=Bank",
        lineAccount: "Dining",
        lineAccountType: "EXPENSE",
        amountSatang: -150_000,
        transactionTotalSatang: -150_000,
        note: 'Dinner, "extra"\nline2',
        favorite: false,
        voided: true,
      },
    ]);

    expect(csv.startsWith("\uFEFF")).toBe(true);
    const lines = csv.slice(1).split("\r\n");
    expect(lines[0]).toBe(
      "transaction_id,date,kind,source_account,line_account,line_account_type,amount_thb,amount_satang,transaction_total_thb,note,favorite,voided",
    );
    expect(lines.slice(1).join("\r\n")).toBe(
      '7,2026-11-03,PAYMENT,\'=Bank,Dining,EXPENSE,-1500.00,-150000,-1500.00,"Dinner, ""extra""\nline2",false,true',
    );
  });
});

describe("shouldIncludeExportLine (#107)", () => {
  it("keeps all lines when unfiltered, only matching line account when filtered by category, and full splits when filtered by source account", () => {
    const creditCard = 2;
    const dining = 5;
    const groceries = 6;

    expect(shouldIncludeExportLine(creditCard, dining, undefined)).toBe(true);
    expect(shouldIncludeExportLine(creditCard, groceries, undefined)).toBe(true);

    expect(shouldIncludeExportLine(creditCard, dining, dining)).toBe(true);
    expect(shouldIncludeExportLine(creditCard, groceries, dining)).toBe(false);

    expect(shouldIncludeExportLine(creditCard, dining, creditCard)).toBe(true);
    expect(shouldIncludeExportLine(creditCard, groceries, creditCard)).toBe(true);
  });
});
