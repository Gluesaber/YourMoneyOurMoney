import { api } from "./client.js";

// Track B API calls and response shapes — docs/system-sds.md §5.3. All amounts are integer satang.

export type AccountType = "CASH" | "LOAN_TAKEN" | "LOAN_GIVEN" | "INCOME" | "EXPENSE";
export type TransactionKind = "PAYMENT" | "RECEIVE";

export interface Account {
  id: number;
  name: string;
  type: AccountType;
  subtype: "BANK" | "WALLET" | "CREDIT_CARD" | null;
  openingBalance: number;
  openingDate: string | null;
  balance: number;
  // F-06: an archived account keeps its history but takes no new transactions. Absent = active.
  archived?: boolean;
  // F-06 v0.4: the account is the source or a line of a transaction, so it cannot be deleted or change type.
  inUse?: boolean;
}

export type AccountSubtype = NonNullable<Account["subtype"]>;

export interface AccountInput {
  name: string;
  type: AccountType;
  subtype: AccountSubtype | null;
}

export interface Transaction {
  id: number;
  kind: TransactionKind;
  date: string;
  totalAmount: number;
  note: string | null;
  isFavorite: boolean;
  // F-12: ISO time the transaction was voided, or null while it is active.
  voidedAt: string | null;
  updatedAt: string;
  source: { id: number; name: string };
  lines: { accountId: number; name: string; amount: number }[];
}

export interface NewTransaction {
  kind: TransactionKind;
  sourceAccountId: number;
  date: string;
  totalAmount: number;
  note: string | null;
  lines: { accountId: number; amount: number }[];
}

interface SummaryEntry {
  accountId: number;
  name: string;
}

export interface Summary {
  cash: (SummaryEntry & { balance: number })[];
  loansTaken: (SummaryEntry & { outstanding: number })[];
  loansGiven: (SummaryEntry & { outstanding: number })[];
  totals: { income: number; expense: number };
  income: (SummaryEntry & { total: number })[];
  expense: (SummaryEntry & { total: number })[];
}

// BR-09 / BR-10: which accounts each form allows (mirrors server/src/services/ledger.ts).
export const SOURCE_TYPES: Record<TransactionKind, AccountType[]> = {
  PAYMENT: ["CASH", "LOAN_TAKEN"],
  RECEIVE: ["CASH"],
};
export const LINE_TYPES: Record<TransactionKind, AccountType[]> = {
  PAYMENT: ["EXPENSE", "LOAN_TAKEN", "LOAN_GIVEN", "CASH"],
  RECEIVE: ["INCOME", "LOAN_GIVEN", "LOAN_TAKEN", "CASH"],
};
// BR-12.
export const OPENING_BALANCE_TYPES: AccountType[] = ["CASH", "LOAN_TAKEN", "LOAN_GIVEN"];

// F-06 R4: the subtypes each type may have (mirrors server/src/services/accounts.ts).
export const ALLOWED_SUBTYPES: Record<AccountType, AccountSubtype[]> = {
  CASH: ["BANK", "WALLET"],
  LOAN_TAKEN: ["CREDIT_CARD"],
  LOAN_GIVEN: [],
  INCOME: [],
  EXPENSE: [],
};

export async function getAccounts(): Promise<Account[]> {
  return (await api<{ accounts: Account[] }>("/api/accounts")).accounts;
}

export async function setOpeningBalance(
  id: number,
  openingBalance: number,
  openingDate: string,
): Promise<Account> {
  const res = await api<{ account: Account }>(`/api/accounts/${id}/opening-balance`, {
    method: "PUT",
    body: JSON.stringify({ openingBalance, openingDate }),
  });
  return res.account;
}

export function getSummary(): Promise<Summary> {
  return api<Summary>("/api/summary");
}

export type TransactionSort = "date_desc" | "date_asc" | "amount_desc" | "amount_asc";

export interface TransactionFilters {
  startDate?: string;
  endDate?: string;
  accountId?: string;
  kind?: TransactionKind | "";
  q?: string;
  sort?: TransactionSort;
  favorite?: boolean;
  includeVoided?: boolean;
}

export interface TransactionListResult {
  transactions: Transaction[];
  truncated: boolean;
}

// Serializes active F-09 / F-10 filters; empty fields and default `date_desc` sort are omitted so
// unfiltered calls request plain `/api/transactions`.
export function buildTransactionQueryString(filters: TransactionFilters = {}): string {
  const params = new URLSearchParams();
  if (filters.startDate) params.set("startDate", filters.startDate);
  if (filters.endDate) params.set("endDate", filters.endDate);
  if (filters.accountId) params.set("accountId", filters.accountId);
  if (filters.kind) params.set("kind", filters.kind);
  if (filters.q?.trim()) params.set("q", filters.q.trim());
  if (filters.sort && filters.sort !== "date_desc") params.set("sort", filters.sort);
  if (filters.favorite) params.set("favorite", "true");
  if (filters.includeVoided) params.set("includeVoided", "true");
  return params.toString();
}

export async function setTransactionFavorite(id: number, isFavorite: boolean): Promise<Transaction> {
  const res = await api<{ transaction: Transaction }>(`/api/transactions/${id}/favorite`, {
    method: "PATCH",
    body: JSON.stringify({ isFavorite }),
  });
  return res.transaction;
}

export async function getTransactionList(filters: TransactionFilters = {}): Promise<TransactionListResult> {
  const qs = buildTransactionQueryString(filters);
  const res = await api<{ transactions: Transaction[]; truncated?: boolean }>(
    qs ? `/api/transactions?${qs}` : "/api/transactions",
  );
  return { transactions: res.transactions, truncated: Boolean(res.truncated) };
}

export async function getTransactions(filters: TransactionFilters = {}): Promise<Transaction[]> {
  return (await getTransactionList(filters)).transactions;
}

export async function getTransaction(id: string): Promise<Transaction> {
  return (await api<{ transaction: Transaction }>(`/api/transactions/${encodeURIComponent(id)}`)).transaction;
}

// F-12: full replacement of a transaction (same kind).
export async function updateTransaction(id: number, input: NewTransaction): Promise<Transaction> {
  const res = await api<{ transaction: Transaction }>(`/api/transactions/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
  return res.transaction;
}

// F-12: void — the transaction stays in history but leaves every balance.
export async function voidTransaction(id: number): Promise<Transaction> {
  const res = await api<{ transaction: Transaction }>(`/api/transactions/${id}`, { method: "DELETE" });
  return res.transaction;
}

export async function createTransaction(input: NewTransaction): Promise<Transaction> {
  const res = await api<{ transaction: Transaction }>("/api/transactions", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return res.transaction;
}

// F-06 Custom account & category management — docs/sprints/sprint-2/F-06-account-management.md §3.
export async function createAccount(input: AccountInput): Promise<Account> {
  const res = await api<{ account: Account }>("/api/accounts", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return res.account;
}

export async function updateAccount(id: number, changes: Partial<AccountInput>): Promise<Account> {
  const res = await api<{ account: Account }>(`/api/accounts/${id}`, {
    method: "PATCH",
    body: JSON.stringify(changes),
  });
  return res.account;
}

export async function setArchived(id: number, archived: boolean): Promise<Account> {
  const res = await api<{ account: Account }>(`/api/accounts/${id}/archive`, {
    method: "PATCH",
    body: JSON.stringify({ archived }),
  });
  return res.account;
}

export async function deleteAccount(id: number): Promise<void> {
  await api<void>(`/api/accounts/${id}`, { method: "DELETE" });
}

// F-11 Financial reports — docs/sprints/sprint-3/F-11-reports.md §3. Amounts in satang; `share` in basis points.
export type ReportType = "EXPENSE" | "INCOME";

export interface MonthlyReport {
  months: { month: string; income: number; expense: number; net: number }[];
  totals: { income: number; expense: number; net: number };
}

export interface CategoryBreakdown {
  type: ReportType;
  total: number;
  days: number;
  averageDaily: number;
  categories: { accountId: number; name: string; total: number; share: number }[];
}

export function getMonthlyReport(from: string, to: string): Promise<MonthlyReport> {
  const q = new URLSearchParams({ from, to });
  return api<MonthlyReport>(`/api/reports/monthly?${q}`);
}

export function getCategoryBreakdown(
  startDate: string,
  endDate: string,
  type: ReportType,
): Promise<CategoryBreakdown> {
  const q = new URLSearchParams({ startDate, endDate, type });
  return api<CategoryBreakdown>(`/api/reports/category-breakdown?${q}`);
}

// F-13 Data export — docs/sprints/sprint-3/F-13-export.md §3, §5.
export function exportTransactionsCsvUrl(filters: TransactionFilters = {}): string {
  const qs = buildTransactionQueryString(filters);
  return qs ? `/api/export/transactions.csv?${qs}` : "/api/export/transactions.csv";
}

export function exportBackupJsonUrl(): string {
  return "/api/export/backup.json";
}
