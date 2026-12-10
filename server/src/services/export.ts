import { AppError, ErrorCode } from "../lib/errors.js";

// F-13 Data export — docs/sprints/sprint-3/F-13-export.md §2, §3.
export const MAX_EXPORT_TRANSACTIONS = 10_000;

export const CSV_HEADERS = [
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
] as const;

export interface CsvExportRow {
  transactionId: number;
  date: string;
  kind: string;
  sourceAccount: string;
  lineAccount: string;
  lineAccountType: string;
  amountSatang: number;
  transactionTotalSatang: number;
  note: string;
  favorite: boolean;
  voided: boolean;
}

// F-13 R7: bounded response size to prevent unbounded exports.
export function assertExportSize(count: number, limit: number = MAX_EXPORT_TRANSACTIONS): void {
  if (count > limit) {
    throw new AppError(400, ErrorCode.VALIDATION_ERROR, "Narrow the date range.");
  }
}

// F-13 R5: integer satang to dot-decimal THB string with no thousands separator.
export function satangToThbString(satang: number): string {
  const neg = satang < 0;
  const abs = Math.abs(satang);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  return `${neg ? "-" : ""}${whole}.${frac}`;
}

// F-13 R3 + R4: OWASP CSV formula-injection guard on text cells followed by RFC 4180 quoting.
export function csvField(value: string): string {
  const guarded = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[,"\r\n]/.test(guarded)) {
    return `"${guarded.replace(/"/g, '""')}"`;
  }
  return guarded;
}

// F-13 R3: UTF-8 BOM + header + CRLF-terminated rows. Only text columns pass through csvField
// so negative numeric amounts are never prefixed with `'`.
export function toCsv(rows: CsvExportRow[]): string {
  const lines = [
    CSV_HEADERS.join(","),
    ...rows.map((row) =>
      [
        String(row.transactionId),
        row.date,
        row.kind,
        csvField(row.sourceAccount),
        csvField(row.lineAccount),
        row.lineAccountType,
        satangToThbString(row.amountSatang),
        String(row.amountSatang),
        satangToThbString(row.transactionTotalSatang),
        csvField(row.note),
        String(row.favorite),
        String(row.voided),
      ].join(","),
    ),
  ];
  return `\uFEFF${lines.join("\r\n")}`;
}

export function csvFilename(startDate?: string, endDate?: string): string {
  if (!startDate && !endDate) return "ymom-transactions-all.csv";
  return `ymom-transactions-${startDate ?? "all"}_${endDate ?? "all"}.csv`;
}

// F-13 (#107): when filtering CSV by accountId, keep a line if it belongs to that account or if
// the transaction's source account is that account (preserves full splits for Bank/Card filters
// while keeping category filters like Dining free of sibling split lines).
export function shouldIncludeExportLine(
  sourceAccountId: number,
  lineAccountId: number,
  filterAccountId?: number,
): boolean {
  return (
    filterAccountId === undefined || sourceAccountId === filterAccountId || lineAccountId === filterAccountId
  );
}
