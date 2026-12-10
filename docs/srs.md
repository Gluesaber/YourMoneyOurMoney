# YourMoneyOurMoney — Software Requirements Specification (SRS)

> **Document Version:** 1.4.0  
> **Date:** 2026-12-09  
> **Status:** Baseline with approved revisions: Sprint 1 accepted (`v0.1.0`); Sprint 2 FRs (FR-ACC-06, FR-TX-03, FR-TX-07…09, FR-HST-03) and BR-15/16 implemented (S2-07); BR-14 approved 2026-11-24 (Lab 7 L7-01, #64) and implemented; FR-SUM-04 (F-11 reports) implemented; both released in `v0.3.0-rc.1` (`65538ae`); FR-TX-10 and BR-17 (F-12) implemented (S3-03, #85); FR-HST-04 (F-13) implemented (S3-04, #86); FR-AUTH-07 (F-14) implemented (S3-05, #87); all requirements verified in the S3-06 final candidate run, with NFR-PERF-01/02 measured below target at the stated load (traceability §5)  
> **Project Theme:** Theme 7 — Personal Money and Expense Logging (CPE 334)  
> **Authors:** Track A (Identity & Administration) & Track B (Ledger & Reporting)

---

## 1. Introduction

### 1.1 Purpose
This Software Requirements Specification (SRS) defines the functional, non-functional, business, and architectural requirements for **YourMoneyOurMoney**, a web-based personal money and expense logging application. This document serves as the authoritative requirements baseline for the entire development lifecycle across Sprint 1, Sprint 2, and Sprint 3.

### 1.2 Scope of the System
**YourMoneyOurMoney** is designed for individuals seeking reliable, transparent personal accounting. The application provides:
- User identity, authentication, and session security.
- Role-based administration and user account governance.
- Multi-category account tracking across Cash (bank accounts, wallets), Liabilities/Debt (credit cards, loans taken), Receivables (loans given), Income categories, and Expense categories.
- Transaction recording (Payment, Receive, Transfer) with multi-line split allocations.
- Real-time dynamic balance and financial summary computations adhering to double-entry bookkeeping principles.
- Search, filtering, favorite transactions, reporting, and data export.

### 1.3 Definitions, Acronyms, and Abbreviations
- **Satang:** The fractional monetary unit of Thailand (1 THB = 100 satang). All internal monetary representation is in integer satang.
- **Split Allocation:** The subdivision of a single financial transaction into multiple line items categorized by distinct expense, income, or debt accounts.
- **FR:** Functional Requirement.
- **BR:** Business Rule.
- **NFR:** Non-Functional Requirement.
- **DL:** Decision Log entry.
- **SDS:** Software Design Specification (`docs/system-sds.md`).

---

## 2. Project Scope and Boundaries

### 2.1 In-Scope Capabilities (Spanning Sprints 1–3)
1. **User Identity & Security:** Credential-based login, secure HTTP-only cookie sessions (24-hour absolute duration), logout, and self-profile query. *(Note: User self-registration is excluded; accounts are provisioned via database seed data).*
2. **System Administration:** Administrator user listing, account activation/deactivation, and access barriers prohibiting administrative viewing of personal finances.
3. **Account & Balance Management:** Configuration of Cash, Loan Taken, Loan Given, Income, and Expense accounts; initial opening balance setup with opening dates.
4. **Transaction Logging:** Execution of Payment and Receive operations supporting multi-line allocations, input validation, and transactional atomicity.
5. **Summaries & Visual Dashboard:** Real-time computed net balances, credit card liabilities, receivables, income/expense totals, and category breakdown.
6. **History & Navigation:** Chronological transaction history, transaction detail inspection, filtering by dates/categories, and favorite transaction flags.
7. **Reports & Data Mobility:** Periodic expense/income comparison and category spending summaries (brief scope), supplemented by visual charts and CSV/JSON data export `[Added by Team]` (see Decision Log DL-09).

### 2.2 Explicit Exclusions (Out of Scope)
To ensure system integrity, timely delivery, and clear scope containment, the following capabilities are explicitly excluded from the product:
1. **Period / Shared Budgets:** The system does not support period-based budget limits (e.g. monthly category budget caps), envelope budgeting, or multi-user shared budgets / joint accounts. All finances are strictly single-user individual ledgers.
2. **Recurring Transactions:** No automated recurring transaction engine, cron-based auto-billing, or scheduled future auto-posting. All transactions are logged manually by the user.
3. **Direct Bank Integration / Open Banking:** No automated bank account scraping, Open Banking API sync, or automated bank statement parsing (OFX/QIF/CSV sync). All opening balances and transactions are user-entered.
4. **Receipt Media / File Uploads:** No image uploads, receipt photo capture, or document attachments (Multer was intentionally removed from project stack to keep attack surface minimal).
5. **Multi-Currency Support:** All monetary values are strictly in Thai Baht (THB) represented as integer satang. No currency conversion or foreign exchange rates.
6. **Investment & Portfolio Tracking:** No stock, mutual fund, crypto, or asset valuation tracking beyond simple cash/debt balances.

---

## 3. Actors and Persona Matrix

The system recognizes three distinct actors:

### 3.1 User (Standard Authenticated User)
A personal user who manages their private financial accounts, transactions, and spending categories.
- **Permissions:**
  - Authenticate (login, logout, query own identity).
  - Manage own accounts (`CASH`, `LOAN_TAKEN`, `LOAN_GIVEN`, `INCOME`, `EXPENSE`).
  - Set opening balance and opening date on own asset/liability accounts.
  - Record, view, and inspect own transactions with multi-line split allocations.
  - Mark favorite transactions and duplicate transactions.
  - View personal financial summaries, category totals, and history.
- **Restrictions:**
  - Strictly limited to own financial records; cannot read, modify, or infer the existence of another user's accounts or transactions (BR-04).
  - Prohibited from accessing administrator endpoints (`/api/admin/*`) (returns 403 `FORBIDDEN`).
  - If deactivated by an Administrator, the user is barred from logging in (returns 403 `ACCOUNT_DISABLED`), and any existing session is revoked on the next request (returns 401 `UNAUTHENTICATED`) (BR-06).

### 3.2 Administrator (System Governance)
An administrative user responsible for system oversight, user account management, and access governance.
- **Permissions:**
  - Authenticate (login, logout, query own identity).
  - List all registered users in the system (`GET /api/admin/users`).
  - Enable or disable user accounts (`PATCH /api/admin/users/:id`).
- **Restrictions:**
  - **Financial Privacy Barrier:** Strictly prohibited from accessing, viewing, creating, or modifying any user's financial accounts, transactions, balances, or summaries (BR-05). All financial routes return 403 `FORBIDDEN` to administrators, and admin API responses never include financial fields.
  - Prohibited from disabling their own administrator account (`SELF_DISABLE_NOT_ALLOWED` 400) (BR-07).
  - Prohibited from creating or logging personal financial transactions under the administrator account.

### 3.3 Anonymous / Unauthenticated Visitor
A client without an active, valid session cookie.
- **Permissions:**
  - View public landing/login interface.
  - Submit login credentials (`POST /api/auth/login`).
  - Query system health status (`GET /api/health`).
- **Restrictions:**
  - Denied access to all protected user and administrator endpoints (returns 401 `UNAUTHENTICATED`).

### 3.4 Actor Permission Matrix

| Capability | Anonymous | User | Administrator | Enforcing Mechanism |
|---|---|---|---|---|
| Health Check (`GET /api/health`) | Allowed | Allowed | Allowed | Public route |
| User Login (`POST /api/auth/login`) | Allowed | — | — | `auth.routes.ts` |
| User Logout (`POST /api/auth/logout`) | Denied (401) | Allowed | Allowed | `requireUser` |
| View Own Identity (`GET /api/auth/me`) | Denied (401) | Allowed | Allowed | `requireUser` |
| Access Own Financial Data (`/api/accounts`, `/api/transactions`, `/api/summary`) | Denied (401) | Allowed | **Denied (403)** | `requireUser`, `requireRole('USER')`, `assertOwned` |
| Access Another User's Financial Records | Denied (401) | **Denied (404)** | **Denied (403)** | `assertOwned` & Composite FKs `(id, userId)` |
| List System Users (`GET /api/admin/users`) | Denied (401) | Denied (403) | Allowed | `requireUser`, `requireRole('ADMIN')` |
| Toggle User Status (`PATCH /api/admin/users/:id`) | Denied (401) | Denied (403) | Allowed (not self) | `requireUser`, `requireRole('ADMIN')` |
| Disable Own Account | Denied (401) | Denied (403) | **Denied (400)** | Business Rule BR-07 |

---

## 4. Business Rules (BR-01 through BR-17)

The system enforces the business rules below across the service layer and database schema. BR-01 … BR-13 come from
Sprint 1; BR-15 and BR-16 were added by F-06 in Sprint 2 (#67). BR-14 was added by the Lab 7 change request L7-01
(#64, approved by the TA on 2026-11-24); it replaces the Sprint 1 decision that a Cash balance may go negative. BR-17 was
added by F-12 in Sprint 3 (#85); BR-14 also applies to edits and voids.

| ID | Rule Statement | Enforcing Layer | Error Code & Status | Rationale |
|---|---|---|---|---|
| **BR-01** | A transaction's allocation lines must sum exactly to its total amount. | Service (`ledger.ts`) | 400 `ALLOCATION_MISMATCH` | Guarantees balanced allocation; prevents mathematical loss or creation of funds across lines. |
| **BR-02** | Total amount and every line amount must be strictly greater than zero (> 0). | Database CHECK constraint & Service | 400 `VALIDATION_ERROR` | Zero or negative amounts are invalid; cancellations or reversals must be handled explicitly. |
| **BR-03** | Money is stored and transmitted as integer satang (THB); no floating-point money anywhere. | Database (`Int`) & API Schemas | 400 `VALIDATION_ERROR` | Prevents binary floating-point roundoff errors (e.g. `0.1 + 0.2 = 0.30000000000000004`). |
| **BR-04** | A User can access only their own accounts, transactions, favorites, and summaries. | Database Composite FKs `(id, userId)` & `assertOwned` | 404 `NOT_FOUND` | Strict multi-tenant isolation. Returning 404 instead of 403 prevents leaking whether an ID exists. |
| **BR-05** | An Administrator cannot read, query, or modify any user's financial data or summaries. | Middleware (`requireRole('USER')`) | 403 `FORBIDDEN` | Absolute financial privacy; administrators manage identities and system flags only. |
| **BR-06** | A disabled user cannot log in, and an existing session stops working on its next request. | Service (`auth.routes.ts`) & Middleware (`auth.ts`) | Login: 403 `ACCOUNT_DISABLED`<br>Session: 401 `UNAUTHENTICATED` | Immediate revocation of access upon administrative account deactivation. |
| **BR-07** | An Administrator cannot disable their own account. | Service (`admin.routes.ts`) | 400 `SELF_DISABLE_NOT_ALLOWED` | Prevents administrative lockout where no active admin remains to govern the system. |
| **BR-08** | Transfers, borrowing, loan repayments, and opening balances are never counted as income or expense. | Service (`ledger.ts`) | Computed Logic | Preserves accounting integrity: asset/liability movements do not reflect true earnings or spend. |
| **BR-09** | Payment source must be `CASH` or `LOAN_TAKEN`; Receive source must be `CASH`. | Service (`ledger.ts`) | 400 `INVALID_ACCOUNT_TYPE` | Payments originate from held funds or credit debt; receipts deposit into held liquid funds. |
| **BR-10** | Allowed line types:<br>• **Payment:** `EXPENSE`, `LOAN_TAKEN`, `LOAN_GIVEN`, `CASH`<br>• **Receive:** `INCOME`, `LOAN_GIVEN`, `LOAN_TAKEN`, `CASH`. | Service (`ledger.ts`) | 400 `INVALID_ACCOUNT_TYPE` | Enforces double-entry classification per transaction flow direction. |
| **BR-11** | The source account cannot appear as one of its own allocation lines. | Service (`ledger.ts`) | 400 `VALIDATION_ERROR` | An account cannot allocate funds to itself within the same transaction. |
| **BR-12** | Only `CASH`, `LOAN_TAKEN`, and `LOAN_GIVEN` accounts have opening balances. | Database CHECK constraint & Service | 400 `INVALID_ACCOUNT_TYPE` | Nominal accounts (`INCOME`, `EXPENSE`) accumulate period transactions only; no initial equity. |
| **BR-13** | A transaction is saved all-or-nothing; a rejected transaction changes no balance. | Database Transaction (`prisma.$transaction`) | Handled via Rollback | Eliminates partial writes or orphaned records upon validation or database failures. |
| **BR-14** | A new transaction must not leave any CASH account it decreases (the PAYMENT source, or a CASH line of a RECEIVE) with a balance below 0; balance = opening balance + every recorded, non-voided transaction, whatever its date. LOAN_TAKEN accounts have no limit. An edit or void must not leave a CASH account it lowers below 0, using the ledger without the old version (F-12). (Lab 7, L7-01) | Service (`ledger.ts` `checkCashFunds`; `checkCashCorrection` for edits and voids) inside the save transaction, affected rows locked | 400 `INSUFFICIENT_FUNDS` | Cash accounts are money the user holds and the product has no overdraft facility; replaces the Sprint 1 "overdraft allowed" decision. |
| **BR-15** | An account's `type` and `subtype` cannot change once any transaction uses it (as source or line). (F-06) | Service (`accounts.routes.ts`) | 400 `CANNOT_CHANGE_ACCOUNT_TYPE_WITH_TRANSACTIONS` | Changing the type would silently change the meaning and balance effect of recorded transactions. |
| **BR-16** | An archived account takes no new transactions and no opening-balance change; a CASH / LOAN account can be archived only when its balance is 0. (F-06) | Service (`accounts.routes.ts`, `transactionWrite.ts`) | 400 `ACCOUNT_ARCHIVED` / `ACCOUNT_NOT_EMPTY` | Archiving hides an account from new entries without losing history, and never hides money or debt. |
| **BR-17** | A voided transaction stays in history (with its void time) but counts towards no balance, summary, report or export total; it cannot be edited, voided again or starred, and it still counts as using its accounts. (F-12) | Service (`computeBalances` skips voided rows; `transactionQuery.ts` and `reports.routes.ts` filter `voidedAt: null`; `transactionWrite.ts`) | 400 `TRANSACTION_VOIDED` | Corrections keep an audit trail instead of deleting what was entered; re-entering is done with Duplicate (F-10). |

---

## 5. Functional Requirements (FR)

### 5.1 Authentication and Session Management (FR-AUTH)

#### FR-AUTH-01: User Login
- **Description:** An anonymous user can authenticate by submitting valid username and password credentials.
- **Actor:** Anonymous / Unauthenticated Visitor.
- **Business Rules:** BR-06.
- **Inputs:** `username` (string), `password` (string).
- **Outputs:** HTTP 200 with user profile `{ id, username, role }` and an HTTP-only session cookie `ymom.sid`.
- **Error Handling:**
  - Missing or blank credentials → 400 `VALIDATION_ERROR`.
  - Non-existent user or incorrect password → 401 `INVALID_CREDENTIALS` (timing-neutral, uniform message).
  - Deactivated user (`isEnabled === false`) → 403 `ACCOUNT_DISABLED`.

#### FR-AUTH-02: User Logout
- **Description:** An authenticated user can terminate their active session.
- **Actor:** User, Administrator.
- **Outputs:** HTTP 204 No Content; session record destroyed in PostgreSQL session table and cookie invalidated.
- **Error Handling:** Unauthenticated request → 401 `UNAUTHENTICATED`.

#### FR-AUTH-03: Current User Identity
- **Description:** An authenticated client can retrieve the active user's identity details (`GET /api/auth/me`).
- **Actor:** User, Administrator.
- **Outputs:** HTTP 200 `{ id, username, role }`.
- **Error Handling:** Unauthenticated or expired session → 401 `UNAUTHENTICATED`.

#### FR-AUTH-04: Continuous Session State Verification
- **Description:** On every incoming request to any protected route, the authentication middleware must verify that the session user exists and remains active (`isEnabled === true`).
- **Actor:** System.
- **Business Rules:** BR-06.
- **Error Handling:** If the user account was disabled during an active session, the session is rejected with 401 `UNAUTHENTICATED`.

#### FR-AUTH-05: Fixed Session Expiration (24-Hour Duration)
- **Description:** User sessions expire 24 hours after login (`rolling: false`, `maxAge: 24 * 60 * 60 * 1000`). Because `express-session` calls `req.session.touch()` on each request and `connect-pg-simple` pushes the PostgreSQL `expire` column forward (`rolling: false` only stops re-sending `Set-Cookie`), server-side absolute expiration is enforced by recording `req.session.loginAt = Date.now()` on login and having `requireUser` reject any session older than 24 hours with 401 `UNAUTHENTICATED`.
- **Actor:** System.
- **Outputs:** Expired sessions return 401 `UNAUTHENTICATED` upon subsequent requests.

#### FR-AUTH-06: Credential Protection
- **Description:** Passwords must be hashed using `bcryptjs` with a cost factor of at least 10 before storage. Plaintext passwords and password hashes must never be returned in any API response or logged in application logs.
- **Actor:** System.

#### FR-AUTH-07: Password Modification and Account Security (Sprint 3) [Added by Team]
- **Description:** An authenticated user or administrator can view their session start/expiry timestamps (`GET /api/auth/me`: `sessionStartedAt`, `sessionExpiresAt`) and update their own account password (`POST /api/auth/change-password`) on `/profile` by verifying their current password and supplying a new password of 8–128 non-whitespace characters different from the current one. On success, `User.passwordHash` is updated (bcryptjs cost 10), every other active session row for that user in PostgreSQL is revoked, and the current session ID is regenerated while preserving `loginAt` (keeping the 24-hour session lifetime). *(Team addition: self-service password change, see Decision Log DL-09; contract `docs/sprints/sprint-3/F-14-password-change.md`).*
- **Actor:** User, Administrator.
- **Business Rules:** BR-06.
- **Target Sprint:** Sprint 3 (Feature F-14, S3-05 #87). Implemented.
- **Outputs:** HTTP 200 `{ id, username, role }` with regenerated session cookie.
- **Error Handling:**
  - Unauthenticated request → 401 `UNAUTHENTICATED`.
  - Incorrect current password → 400 `INVALID_CURRENT_PASSWORD`.
  - Non-conforming new password or equal to current → 400 `VALIDATION_ERROR`.


---

### 5.2 User Administration and Governance (FR-ADM)

#### FR-ADM-01: User Directory Inspection
- **Description:** An Administrator can list all registered users in the system (`GET /api/admin/users`).
- **Actor:** Administrator.
- **Business Rules:** BR-05.
- **Outputs:** HTTP 200 `{ users: [{ id, username, role, isEnabled }] }`.
- **Constraints:** The response must never contain accounts, transactions, balances, or financial summaries.
- **Error Handling:** Invocation by non-admin → 403 `FORBIDDEN`.

#### FR-ADM-02: User Activation and Deactivation
- **Description:** An Administrator can toggle a user account's enabled status (`PATCH /api/admin/users/:id` with `{ isEnabled: boolean }`).
- **Actor:** Administrator.
- **Business Rules:** BR-06, BR-07.
- **Outputs:** HTTP 200 `{ user: { id, username, role, isEnabled } }`.
- **Error Handling:**
  - Target user does not exist → 404 `NOT_FOUND`.
  - Non-boolean `isEnabled` → 400 `VALIDATION_ERROR`.
  - Administrator attempting to disable own account → 400 `SELF_DISABLE_NOT_ALLOWED` (BR-07, see FR-ADM-03).
  - Invocation by non-admin → 403 `FORBIDDEN`.

#### FR-ADM-03: Administrator Self-Disablement Protection
- **Description:** An Administrator is strictly prevented from disabling or deactivating their own administrator account (`PATCH /api/admin/users/:id` where `:id` corresponds to the authenticated administrator).
- **Actor:** Administrator.
- **Business Rules:** BR-07.
- **Outputs:** HTTP 400 with error code `SELF_DISABLE_NOT_ALLOWED`.
- **Rationale:** Guarantees administrative survivability and prevents lockout scenarios where no active administrator exists to govern the system.

#### FR-ADM-04: Financial Boundary Barrier
- **Description:** The system must strictly block administrators from querying or executing any financial endpoint (`/api/accounts`, `/api/transactions`, `/api/summary`). Admin API responses must never contain financial accounts, transactions, or summaries.
- **Actor:** System / Administrator.
- **Business Rules:** BR-05.
- **Outputs:** HTTP 403 `FORBIDDEN`.

---

### 5.3 Account and Opening Balance Management (FR-ACC)

#### FR-ACC-01: Account List Retrieval
- **Description:** A User can retrieve their complete list of financial accounts and categories (`GET /api/accounts`).
- **Actor:** User.
- **Business Rules:** BR-04.
- **Outputs:** HTTP 200 `{ accounts: [{ id, name, type, subtype, openingBalance, openingDate, balance }] }`.
- **Constraints:** Returns only accounts belonging to the authenticated user. Balances are dynamically computed.

#### FR-ACC-02: Account Types and Classification
- **Description:** The system supports five distinct account types and allowable subtypes:
  - `CASH`: Liquid funds held (subtypes: `BANK`, `WALLET`, or null).
  - `LOAN_TAKEN`: Debts owed by the user (subtypes: `CREDIT_CARD` or null).
  - `LOAN_GIVEN`: Money owed to the user (no subtype).
  - `INCOME`: Income categories (no subtype).
  - `EXPENSE`: Expense categories (no subtype).
- **Actor:** User.
- **Constraints:** Subtype must match account type per schema constraints.

#### FR-ACC-03: Unique Account Names
- **Description:** Account names must be unique within a single user's account namespace (composite unique constraint on `(userId, name)`).
- **Actor:** User.

#### FR-ACC-04: Opening Balance Configuration
- **Description:** A User can establish or adjust the opening balance and opening date on their `CASH`, `LOAN_TAKEN`, and `LOAN_GIVEN` accounts (`PUT /api/accounts/:id/opening-balance`).
- **Actor:** User.
- **Business Rules:** BR-03, BR-04, BR-08, BR-12.
- **Inputs:** `openingBalance` (integer satang >= 0), `openingDate` (`YYYY-MM-DD`).
- **Outputs:** HTTP 200 `{ account }`.
- **Error Handling:**
  - Account does not exist or belongs to another user → 404 `NOT_FOUND` (BR-04).
  - Account type is `INCOME` or `EXPENSE` → 400 `INVALID_ACCOUNT_TYPE` (BR-12).
  - Negative opening balance or non-integer satang → 400 `VALIDATION_ERROR`.
  - Malformed date format → 400 `VALIDATION_ERROR`.

#### FR-ACC-05: Non-Income/Expense Opening Balances
- **Description:** The system strictly prevents opening balance amounts from appearing as income or expense in summary calculations.
- **Actor:** System.
- **Business Rules:** BR-08.

#### FR-ACC-06: Custom Account Creation and Management (Sprint 2)
- **Description:** A User can create custom accounts and categories (`POST /api/accounts`), rename them and change their type/subtype while unused (`PATCH /api/accounts/:id`), archive or unarchive them (`PATCH /api/accounts/:id/archive`), and delete an account no transaction has ever used (`DELETE /api/accounts/:id`). Names are unique per user ignoring case (409 `ACCOUNT_NAME_TAKEN`); a type change on a used account returns 400 `CANNOT_CHANGE_ACCOUNT_TYPE_WITH_TRANSACTIONS` (BR-15); archiving needs a balance of 0 for CASH/LOAN accounts and an archived account takes no new transactions or opening-balance change (BR-16); deleting a used account returns 409 `ACCOUNT_IN_USE`. At most 100 accounts per user. Contract: `docs/sprints/sprint-2/F-06-account-management.md`.
- **Actor:** User.
- **Business Rules:** BR-03, BR-04, BR-12, BR-15, BR-16.
- **Target Sprint:** Sprint 2.

---

### 5.4 Transaction Logging and Split Allocations (FR-TX)

#### FR-TX-01: Payment Transaction Recording
- **Description:** A User can record a `PAYMENT` transaction representing an outflow from liquid funds (`CASH`) or an increase in debt (`LOAN_TAKEN`), allocated across one or more line items.
- **Actor:** User.
- **Business Rules:** BR-01, BR-02, BR-03, BR-04, BR-09, BR-10, BR-11, BR-13, BR-14.
- **Inputs:** `kind: 'PAYMENT'`, `sourceAccountId` (integer), `date` (`YYYY-MM-DD`), `totalAmount` (integer satang > 0), optional `note` (string), `lines: [{ accountId, amount }]`.
- **Validation Rules:**
  - Source must belong to user and be `CASH` or `LOAN_TAKEN` (BR-09).
  - Lines must be >= 1 item, all amounts > 0 (BR-02).
  - Line accounts must belong to user and have type `EXPENSE`, `LOAN_TAKEN`, `LOAN_GIVEN`, or `CASH` (BR-10).
  - Lines sum must equal `totalAmount` exactly (BR-01).
  - Source cannot appear as an allocation line (BR-11).
  - If the source is `CASH`, its balance after the payment must be at least 0 (BR-14, L7-01).
- **Outputs:** HTTP 201 `{ transaction: Transaction }`.
- **Target Sprint:** Sprint 1 (Feature F-04).

#### FR-TX-02: Receive Transaction Recording
- **Description:** A User can record a `RECEIVE` transaction representing an inflow deposited into liquid funds (`CASH`), allocated across one or more line items.
- **Actor:** User.
- **Business Rules:** BR-01, BR-02, BR-03, BR-04, BR-09, BR-10, BR-11, BR-13, BR-14.
- **Inputs:** `kind: 'RECEIVE'`, `sourceAccountId` (integer), `date` (`YYYY-MM-DD`), `totalAmount` (integer satang > 0), optional `note` (string), `lines: [{ accountId, amount }]`.
- **Validation Rules:**
  - Source must belong to user and be `CASH` (BR-09).
  - Lines must be >= 1 item, all amounts > 0 (BR-02).
  - Line accounts must belong to user and have type `INCOME`, `LOAN_GIVEN`, `LOAN_TAKEN`, or `CASH` (BR-10).
  - Lines sum must equal `totalAmount` exactly (BR-01).
  - Source cannot appear as an allocation line (BR-11).
  - Each `CASH` line account's balance after the receive must be at least 0 (BR-14, L7-01).
- **Outputs:** HTTP 201 `{ transaction: Transaction }`.
- **Target Sprint:** Sprint 1 (Feature F-04).

#### FR-TX-03: Internal Account Transfer Recording (Sprint 2)
- **Description:** A User can execute transfers between their own liquid cash accounts (e.g. Bank to Wallet). An internal transfer moves funds between two `CASH` accounts owned by the user without altering net cash wealth or affecting income/expense summaries (BR-08). A transfer can be logged as either:
  1. A `PAYMENT` transaction: source account is `CASH` (transferred from, decreases source) and line account is `CASH` (transferred into, increases line balance).
  2. A `RECEIVE` transaction: source account is `CASH` (transferred into, increases source) and line account is `CASH` (transferred from, decreases line balance).
  *(Note: Debt repayments involving `LOAN_TAKEN` accounts are categorized under Debt Lifecycle in FR-TX-01 / FR-TX-09, not internal cash transfers).*
- **Actor:** User.
- **Business Rules:** BR-01, BR-02, BR-03, BR-04, BR-08, BR-09, BR-10, BR-11, BR-13.
- **Inputs:** `kind: 'PAYMENT' | 'RECEIVE'`, `sourceAccountId` (integer, `CASH`), `date` (`YYYY-MM-DD`), `totalAmount` (integer satang > 0), optional `note` (string), `lines: [{ accountId, amount }]` (where each line `accountId` is a distinct `CASH` account).
- **Validation Rules:**
  - Source must belong to user and have type `CASH` (BR-09).
  - Allocation line must belong to user and have type `CASH` (BR-10).
  - Source account cannot appear as an allocation line (BR-11).
  - Lines sum must equal `totalAmount` exactly (BR-01).
  - Archived accounts cannot be used (BR-16, F-06).
- **User interface (F-07):** the Transfer form (`/transfers/new`) always records a transfer as form 1 (`PAYMENT` from → one `CASH` line to). History and detail label any transaction whose source and every line are `CASH` as "Transfer: <from> → <to>", the arrow following the money. Contract: `docs/sprints/sprint-2/F-07-transfers.md`.
- **Outputs:** HTTP 201 `{ transaction: Transaction }`.
- **Target Sprint:** Sprint 2 (Feature F-07). The overdraft case (a transfer may not take the From account below 0) belongs to BR-14 and is verified by L7-01 (#64).

#### FR-TX-04: Multi-Line Split Allocation
- **Description:** The system supports splitting any transaction across multiple categories (e.g. a 1,500 THB credit card charge split into 900 THB Dining and 600 THB Groceries).
- **Actor:** User.
- **Business Rules:** BR-01, BR-02.

#### FR-TX-05: Atomic Transaction Persistence
- **Description:** Transaction header and lines are saved together in a single atomic database transaction (`prisma.$transaction`). If any constraint or line insertion fails, the entire transaction rolls back completely with zero effect on balances.
- **Actor:** System.
- **Business Rules:** BR-13.

#### FR-TX-06: Strict Relational Ownership
- **Description:** Database composite foreign keys on `(id, userId)` ensure transactions and transaction lines can only reference accounts owned by the same user.
- **Actor:** System.
- **Business Rules:** BR-04.

#### FR-TX-07: Favorite Transactions Management and Viewing (Sprint 2)
- **Description:** A User can star or unstar any of their transactions (`PATCH /api/transactions/:id/favorite` with strict `{ isFavorite: boolean }`, returning `{ transaction: Transaction }`), and filter favorite transactions (`GET /api/transactions?favorite=true`, combined with F-09 filters; values other than `"true"` return `400 VALIDATION_ERROR`). Starring is idempotent and never modifies balances, dates, amounts, or lines (BR-13). On the UI, star toggles (`FavoriteToggle`) appear on History rows and the detail page with optimistic rollback on error, History offers a **Favorites only** toggle (`?favorite=true`), and Dashboard displays a **Favorites** card (up to 5 newest favorites, hidden when empty). Contract: `docs/sprints/sprint-2/F-10-favorites-duplicate.md`.
- **Actor:** User.
- **Business Rules:** BR-04, BR-05, BR-13.
- **Target Sprint:** Sprint 2 (Feature F-10).

#### FR-TX-08: Transaction Duplication (Sprint 2)
- **Description:** A User can click **Duplicate** from a transaction's History row, Detail page, or Dashboard Favorites card to open `/transactions/new?kind=<kind>` pre-filled with that transaction's kind, source, lines, amounts, and note, dated today (`toDuplicateDraft`). Nothing is saved until the user submits the normal `POST /api/transactions` flow (enforcing all F-04 / F-06 / BR-14 rules); the new transaction starts with `isFavorite: false` and the original remains unchanged. Any archived or unavailable account in the draft is left blank with a notice (`"<Name> is archived — choose another account."`). Contract: `docs/sprints/sprint-2/F-10-favorites-duplicate.md`.
- **Actor:** User.
- **Business Rules:** BR-04 (+ all F-04 / F-06 / BR-14 rules on the new save).
- **Target Sprint:** Sprint 2 (Feature F-10).

#### FR-TX-09: Debt and Loan Lifecycle Tracking (Sprint 2)
- **Description:** A User can track loans extended to others (`LOAN_GIVEN`) and debts owed (`LOAN_TAKEN`), logging lending outflows, borrowing inflows, and partial or full repayments that adjust outstanding balances without affecting income or expense totals.
- **Actor:** User.
- **Business Rules:** BR-01, BR-02, BR-03, BR-04, BR-08, BR-09, BR-10, BR-12, BR-13, BR-16.
- **User interface (F-08):** The **Loans** page (`/loans`) reads `GET /api/summary` and `GET /api/accounts` (for `subtype` and `archived`), listing `LOAN_GIVEN` ("Money you lent") and `LOAN_TAKEN` ("Money you owe", labelling credit cards via `subtype === "CREDIT_CARD"`) with guided action forms at `/loans/:id/lend|repaid|borrow|repay` (`loanActionToTransaction` → existing `PAYMENT` / `RECEIVE` on `POST /api/transactions`). Repaying more than outstanding triggers a confirmation warning (`overpaid` / `owes you` shown when negative). Contract: `docs/sprints/sprint-2/F-08-loans.md`.
- **Target Sprint:** Sprint 2 (Feature F-08). The overdraft case (lending/repaying more than the Cash balance) belongs to BR-14 and is verified by L7-01 (#64).

#### FR-TX-10: Transaction Modification and Voiding (Sprint 3)
- **Description:** A User can edit a recorded transaction — date, note, total, source and allocation lines, same kind — (`PUT /api/transactions/:id`, full replacement validated like a new transaction) or void it (`DELETE /api/transactions/:id`). A voided transaction stays in history marked Voided (shown with `includeVoided=true`) and leaves every balance, summary and report immediately; it cannot be edited, voided again or starred (400 `TRANSACTION_VOIDED`). Changing the kind is rejected (void and re-enter instead). Another user's, a missing or a non-numeric id → 404; ADMIN 403; anonymous 401. Every change is all-or-nothing. Contract: `docs/sprints/sprint-3/F-12-edit-void.md`.
- **Actor:** User.
- **Business Rules:** BR-01, BR-02, BR-04, BR-05, BR-09, BR-10, BR-11, BR-13, BR-14, BR-16, BR-17.
- **User interface (F-12):** Edit and Void (with a confirmation) on the transaction detail page; the transaction form in edit mode at `/transactions/:id/edit`; "Voided" badge and "Show voided" filter in History.
- **Target Sprint:** Sprint 3 (Feature F-12, S3-03 #85). Implemented.


---

### 5.5 Summaries, Balances, and Reporting (FR-SUM)

#### FR-SUM-01: Dynamic Balance Calculation
- **Description:** The balance of any account is computed dynamically from its opening balance plus the sum of transaction source effects and line effects. Balances are never stored as mutable columns.
- **Actor:** System.
- **Business Rules:** BR-03, BR-04, BR-08.
- **Balance Formulas:**
  - `balance(CASH) = openingBalance - Σ(Payment sources) + Σ(Receive sources) + Σ(Payment lines) - Σ(Receive lines)`
  - `balance(LOAN_TAKEN) = openingBalance + Σ(Payment sources) - Σ(Payment lines) + Σ(Receive lines)`
  - `balance(LOAN_GIVEN) = openingBalance + Σ(Payment lines) - Σ(Receive lines)`
  - `balance(INCOME) = Σ(Receive lines)`
  - `balance(EXPENSE) = Σ(Payment lines)`

#### FR-SUM-02: Consolidated Financial Summary
- **Description:** A User can query their real-time financial summary overview (`GET /api/summary`).
- **Actor:** User.
- **Business Rules:** BR-04, BR-05, BR-08.
- **Outputs:** HTTP 200:
  ```json
  {
    "cash": [{ "accountId": 1, "name": "Bank", "balance": 3850000 }],
    "loansTaken": [{ "accountId": 2, "name": "Credit Card", "outstanding": 0 }],
    "loansGiven": [],
    "totals": { "income": 3000000, "expense": 150000 },
    "income": [{ "accountId": 3, "name": "Salary", "total": 3000000 }],
    "expense": [
      { "accountId": 7, "name": "Dining", "total": 90000 },
      { "accountId": 8, "name": "Groceries", "total": 60000 }
    ]
  }
  ```

#### FR-SUM-03: Strict Accounting Exclusion
- **Description:** Summary calculations must never include transfers, loans, repayments, or opening balances in the `totals.income` or `totals.expense` amounts.
- **Actor:** System.
- **Business Rules:** BR-08.
- **Constraints:**
  - `totals.income` is strictly computed as `Σ(Receive lines on INCOME accounts)`.
  - `totals.expense` is strictly computed as `Σ(Payment lines on EXPENSE accounts)`.
  - Fund movements between cash accounts, debt borrowings, loan repayments, and initial equity opening balances are excluded from income and expense summaries.

#### FR-SUM-04: Periodic Financial Reports & Category Spending Summaries (Sprint 3)
- **Description:** Users can view periodic (e.g. monthly) comparative expense/income breakdowns and category spending summaries (brief scope), supplemented by graphical chart visualizations (`[Added by Team]`, see Decision Log DL-09). Implemented as `GET /api/reports/monthly?from&to` (up to 24 months, zero rows for empty months) and `GET /api/reports/category-breakdown?startDate&endDate&type` (up to 366 days; shares in integer basis points that add to 10,000; average per day rounded half up), and a Reports page (`/reports`) whose period is kept in the URL. Income and expense come only from INCOME / EXPENSE lines by transaction date. Contract: `docs/sprints/sprint-3/F-11-reports.md`.
- **Actor:** User.
- **Business Rules:** BR-03, BR-04, BR-05, BR-08.
- **Target Sprint:** Sprint 3 (implemented in S3-02, #84).

---

### 5.6 History, Filtering, and Data Mobility (FR-HST)

#### FR-HST-01: Transaction History Feed
- **Description:** A User can view their chronological transaction history (`GET /api/transactions`), sorted by newest `date` descending, then newest `id` descending.
- **Actor:** User.
- **Business Rules:** BR-04.
- **Outputs:** HTTP 200 `{ transactions: Transaction[] }` including transaction kind, date, total amount, note, favorite status, source account, and lines.

#### FR-HST-02: Transaction Detail View
- **Description:** A User can retrieve the complete details of an individual transaction (`GET /api/transactions/:id`).
- **Actor:** User.
- **Business Rules:** BR-04.
- **Outputs:** HTTP 200 `{ transaction: Transaction }`.
- **Error Handling:** Transaction not found or owned by another user → 404 `NOT_FOUND`.

#### FR-HST-03: Transaction History Filtering and Search (Sprint 2)
- **Description:** A User can filter transactions by inclusive date range (`startDate`, `endDate`), account (`accountId`, matching either source or any allocation line), kind (`PAYMENT` | `RECEIVE`), case-insensitive literal substring search on `note` (`q`, escaping `%`, `_`, `\`, 1..100 chars), and `sort` (`date_desc` | `date_asc` | `amount_desc` | `amount_asc` with same-direction `id` tie-breaker) on `GET /api/transactions`. Filters combine with AND; foreign or non-existent `accountId` returns an empty list (`200`) so IDs cannot be probed (NFR-SEC-03). Results are capped at 500 rows with `truncated: true` when more match. On the UI (`/transactions`), filters stay synced with URL search parameters alongside quick date-range buttons (*This month*, *Last month*, *This year*) and **Clear**. Contract: `docs/sprints/sprint-2/F-09-search-filter.md`.
- **Actor:** User.
- **Business Rules:** BR-04, BR-05.
- **Target Sprint:** Sprint 2 (Feature F-09).

#### FR-HST-04: Data Export in CSV and JSON Formats (Sprint 3) [Added by Team]
- **Description:** A User can download their own filtered transaction history as an RFC 4180 CSV with UTF-8 BOM (`GET /api/export/transactions.csv`, reusing F-09/F-10/F-12 filters, OWASP formula-injection guard on text cells, both `amount_thb` and `amount_satang`, and a 10,000-transaction limit) or a complete JSON backup (`GET /api/export/backup.json`) of their accounts with current balances, transactions and lines (including voided transactions, excluding credentials and `userId`). Exported in the UI via **Export CSV** on the History page and **Download backup (JSON)** on the Dashboard. Contract: `docs/sprints/sprint-3/F-13-export.md`.
- **Actor:** User.
- **Business Rules:** BR-03, BR-04, BR-05, BR-17.
- **Target Sprint:** Sprint 3 (Feature F-13, S3-04 #86). Implemented.

---

### 5.7 System Infrastructure and Health (FR-SYS)

#### FR-SYS-01: Standardized Error Envelope
- **Description:** All error responses across all API endpoints return a uniform JSON error payload:
  `{ "error": { "code": string, "message": string, "details"?: any } }` with appropriate HTTP status codes.
- **Actor:** System.

#### FR-SYS-02: Health Check
- **Description:** The system exposes a public health probe endpoint (`GET /api/health`) returning operational status for container orchestrators and monitoring.
- **Actor:** Anonymous / System.
- **Outputs:** HTTP 200 `{ "status": "ok" }`.

---

## 6. Measurable Non-Functional Requirements (NFR)

### 6.1 Security Requirements

- **NFR-SEC-01 (Password Hashing):** All user passwords must be hashed using `bcryptjs` with a work factor (salt rounds) >= 10. Passwords must never be stored in plaintext, logged, or returned in any API response.
- **NFR-SEC-02 (Session Security):** Sessions must be managed server-side in PostgreSQL using `connect-pg-simple`. Session cookies (`ymom.sid`) must be configured with `httpOnly: true`, `sameSite: 'lax'`, `rolling: false`, `maxAge: 24 * 60 * 60 * 1000`, and `secure: true` in production environments. Sessions have an absolute lifespan of 24 hours from login enforced on the server via `req.session.loginAt` in `requireUser`.
- **NFR-SEC-03 (Data Isolation & Anti-Enumeration):** Cross-tenant data access attempts must return 404 `NOT_FOUND` rather than 403 `FORBIDDEN`, ensuring unauthorized actors cannot determine the existence of resources owned by other users.
- **NFR-SEC-04 (Role-Based Access Enforcement):** Authorization checks must be enforced at the middleware layer before route handlers execute. Financial routes require `role === 'USER'`; administration routes require `role === 'ADMIN'`.

### 6.2 Performance and Scalability

- **NFR-PERF-01 (API Response Latency):** Under standard load conditions (up to 50 concurrent requests on a single server instance):
  - Read queries (`GET /api/accounts`, `GET /api/transactions`, `GET /api/summary`) must have p95 response times < 200 ms.
  - Transaction creation (`POST /api/transactions`) must have p95 response times < 250 ms.
  - Authentication requests (`POST /api/auth/login`) must complete within 200–500 ms (bounded by intentional bcrypt work factor).
- **NFR-PERF-02 (Database Query Efficiency):** Composite unique `(userId, name)` on Account, `(userId, date)` index on Transaction, and `transactionId` and `accountId` indexes on TransactionLine ensure query execution times remain < 50 ms for datasets up to 100,000 transactions.

### 6.3 Reliability and Data Persistence

- **NFR-REL-01 (Data Persistence Across Restarts):** All financial data, user profiles, and active sessions must persist across application server crashes, container reboots, and database restarts via PostgreSQL disk-backed storage.
- **NFR-REL-02 (Atomicity & Zero Partial State):** 100% of multi-line transaction writes must be atomic. In the event of system crash, connection failure, or validation abort during save, zero partial records or unallocated balances may persist (BR-13).
- **NFR-REL-03 (Zero Floating-Point Drift):** The system must maintain 100% mathematical precision down to exactly 1 satang (0.01 THB) across all calculations and conversions.

### 6.4 Usability and Compatibility

- **NFR-COMP-01 (Cross-Browser Compatibility):** The client interface must render correctly and operate without functional degradation on modern evergreen desktop and mobile browsers: Google Chrome 120+, Mozilla Firefox 120+, and Microsoft Edge 120+ (automated CI testing targets Chromium and Firefox).
- **NFR-COMP-02 (Responsive Viewport Support):** The client user interface must be fully functional across display viewports from mobile smartphones (minimum width 360px) to standard desktop displays (1920x1080px).
- **NFR-COMP-03 (Localized Currency Presentation):** Users must input and view amounts in standard Thai Baht format (e.g. `1,500.00 THB`), while client-side utilities convert accurately to/from integer satang (`150000`).

### 6.5 Maintainability and Code Quality

- **NFR-MAINT-01 (Type Safety & Static Analysis):** Server and client codebases must adhere to TypeScript strict mode with zero compilation errors, zero ESLint errors, and zero Prettier style deviations.
- **NFR-MAINT-02 (Automated Test Coverage):** Core business rules (BR-01 through BR-13) must be verified by automated unit tests and integration tests with 100% test pass rate in CI.

---

## 7. Assumptions and Dependencies

### 7.1 Assumptions
1. **Primary Currency:** All personal financial activities occur in Thai Baht (THB).
2. **Monetary Limits:** The 32-bit signed integer range used for satang (`Int` in Prisma/PostgreSQL) accommodates up to 2,147,483,647 satang (≈ 21.47 million THB) per line item, which is fully sufficient for personal expense tracking.
3. **Date Uniformity:** Financial transactions are recorded with calendar date specificity (`YYYY-MM-DD`). Time-of-day and timezone conversions do not shift transaction dates.
4. **Single-Tenant Database per Deployment:** The application operates against a single PostgreSQL database instance with standard connection pooling.

### 7.2 Dependencies
- **Node.js Runtime:** Node.js version 22 or newer.
- **Relational Database:** PostgreSQL 16 managed via Docker or managed cloud PostgreSQL.
- **ORM & Migrations:** Prisma ORM 5.x.
- **Session Store:** `connect-pg-simple` writing to the `session` table.
- **Client Bundler:** Vite with React 18, React Router v7, and Bootstrap 5.

---

## 8. Architectural Decision Log

| ID | Topic | Decision | Rationale | Alternatives Considered |
|---|---|---|---|---|
| **DL-01** | Monetary Representation | Use integer satang (1 THB = 100 satang) in database and API payloads. | Completely eliminates binary floating-point rounding errors and precision loss (BR-03). | Floating-point `Float` (rejected due to precision drift); `Decimal` strings (rejected for unnecessary overhead in personal finance). |
| **DL-02** | Account Balance Calculation | Compute balances dynamically on-read from opening balance and transaction lines. | Prevents ledger synchronization drift, eliminates cache invalidation race conditions, and guarantees mathematical correctness. | Cached balance column on `Account` (rejected due to race condition risks in concurrent writes). |
| **DL-03** | Session Management | Server-side sessions in PostgreSQL using `express-session` and `connect-pg-simple`. | Enables instantaneous session revocation when an administrator disables an account (BR-06); prevents token theft via XSS. | Stateless JWT in `localStorage` (rejected: cannot immediately revoke disabled users without complex blacklists). |
| **DL-04** | Multi-Tenant Data Isolation | Composite Foreign Keys `(id, userId)` on transactions and lines, coupled with `assertOwned` helper. | Guarantees at the database schema level that a user cannot reference another user's accounts, even in the event of an application bug. | Single-column FKs with application-only checks (rejected: leaves database vulnerable to logic bugs). |
| **DL-05** | Unauthorized Resource Responses | Return HTTP 404 `NOT_FOUND` when attempting to access another user's records. | Prevents resource enumeration and existence discovery attacks across users. | HTTP 403 `FORBIDDEN` (rejected: reveals that an ID exists in the system). |
| **DL-06** | Administrator Financial Privacy Barrier | Block administrators from accessing financial endpoints with HTTP 403 `FORBIDDEN`. Admin APIs never return financial data. | Protects personal privacy; system administration is strictly separated from financial ledger inspection (BR-05). | Allowing admin read-only access (rejected: violates core personal privacy requirement). |
| **DL-07** | Split Transaction Structure | Header-line model (`Transaction` with 1..n `TransactionLine`s) executed in a single atomic transaction. | Accurately models real-world split receipts while maintaining strict atomic balance validation (BR-01, BR-13). | Separate independent single transactions (rejected: loses split receipt context and atomicity). |
| **DL-08** | Elimination of File Uploads | Drop file/receipt image uploads and remove Multer dependency from stack. | Simplifies deployment, minimizes disk/cloud storage complexity, and shrinks security attack surface. | Local disk upload via Multer (rejected: stateful container dependencies). |
| **DL-09** | Scope Additions (Team Additions) | Adopt F-13 (CSV/JSON data export), F-14 (self-service password change via `POST /api/auth/change-password`), and visual spending charts within F-11 as team additions beyond the minimum course brief. | Data export ensures user data portability; self-service password change allows users and admins to rotate credentials; visual charts enhance the brief's periodic spending reports. | Omitting export, password change, and charts (rejected: high user value with self-contained implementation). |

---

## 9. Theme 7 Brief Item Compliance Mapping

### 9.1 Theme 7 Brief Item Compliance Mapping
The table below maps all capabilities (including both Sprint 1 core scope and "Later sprints" scope) and explicit exclusions from the **Theme 7 (Personal Money and Expense Logging)** course brief to our specification:

| Theme 7 Brief Item | Requirement Summary | Status | Mapped Specification / Target Sprint |
|---|---|---|---|
| **User Accounts & Authentication** | Secure credential-based login, session management, and logout | In Scope | FR-AUTH-01 through FR-AUTH-06, NFR-SEC-01, NFR-SEC-02 (Sprint 1, F-01) |
| **Private Multi-User Platform** | User data isolation; each user's financial ledger is strictly private from other users and hidden from administrators | In Scope | FR-ADM-04, NFR-SEC-03, BR-04, BR-05, DL-04, DL-05, DL-06 (Sprint 1, F-01..F-05) |
| **Role-Based Access (User & Admin)** | Separation into User and Administrator roles; administrator governs user access but cannot view finances | In Scope | FR-ADM-01 through FR-ADM-04, BR-05, BR-06, BR-07 (Sprint 1, F-02) |
| **Financial Accounts & Categories** | Taxonomy of accounts: Cash (Bank, Wallet), Credit Card / Debt (`LOAN_TAKEN`), Receivables (`LOAN_GIVEN`), Income, and Expense | In Scope | FR-ACC-01 through FR-ACC-03 (Sprint 1, F-03); FR-ACC-06 (Sprint 2, F-06); BR-03, BR-09, BR-10, BR-12 |
| **Opening Balances with Opening Dates** | Initial starting balance and opening date on asset and liability accounts, excluded from income/expense totals | In Scope | FR-ACC-04, FR-ACC-05, BR-08, BR-12 (Sprint 1, F-03) |
| **Transaction Dates** | Every transaction is logged with a calendar date (`date` column, `YYYY-MM-DD`) | In Scope | FR-TX-01, FR-TX-02, BR-03 (Sprint 1, F-04) |
| **Transaction Logging (Payment & Receive)** | Recording financial outflows (Payment) and inflows (Receive) with source account, amount, and optional note | In Scope | FR-TX-01, FR-TX-02, BR-01, BR-02, BR-09, BR-10, BR-11, BR-13 (Sprint 1, F-04) |
| **Split Allocations (Lines = Total)** | Dividing a transaction across multiple categories/accounts where lines sum exactly to total amount | In Scope | FR-TX-04, BR-01, BR-02 (Sprint 1, F-04) |
| **Outstanding Loans & Card Debt** | Tracking credit card debt in Sprint 1 demo, and personal loans given (`LOAN_GIVEN`) / loans taken (`LOAN_TAKEN`) with repayment logging in Sprint 2 | In Scope | FR-ACC-02, FR-TX-01, FR-SUM-02 (Sprint 1 credit card debt, F-03..F-05); FR-TX-09, FR-SUM-01, BR-08, BR-10 (Sprint 2 loans given/taken, F-08) |
| **Real-Time Balances & Category Summaries** | Dynamic calculation of net cash balance, credit card debt, receivables, and category spending/income totals | In Scope | FR-SUM-01 through FR-SUM-03, BR-03, BR-08, DL-02 (Sprint 1, F-05) |
| **Transaction History & Details** | Reverse chronological history feed and line-by-line transaction inspection | In Scope | FR-HST-01, FR-HST-02 (Sprint 1, F-05) |
| **Internal Account Transfers** *(Later sprints)* | Moving funds between user-owned liquid `CASH` accounts without affecting income/expense summaries | In Scope | FR-TX-03, FR-SUM-03, BR-08, BR-09, BR-10, BR-11 (Sprint 2, F-07) |
| **Duplicate Transaction** *(Later sprints)* | Rapid 1-click duplication to pre-fill entry forms for current date | In Scope | FR-TX-08 (Sprint 2, F-10) |
| **Mark and View Favorites** *(Later sprints)* | Mark frequent transactions as favorites and view/filter them for quick entry | In Scope | FR-TX-07 (Sprint 2, F-10) |
| **Filter and Search Transactions** *(Later sprints)* | Filter transaction history by date range, account/category, and search terms | In Scope | FR-HST-03 (Sprint 2, F-09) |
| **Transaction Corrections (Edit & Void)** *(Later sprints)* | Editing transaction metadata/allocation lines or voiding/deleting recorded transactions with atomic rollback | In Scope | FR-TX-10, BR-01, BR-02, BR-04, BR-11, BR-13 (Sprint 3, F-12) |
| **Reports & Category Spending Summaries** *(Later sprints)* | Periodic income vs expense comparison reports and category spending breakdowns | In Scope | FR-SUM-04, BR-03, BR-04, BR-08 (Sprint 3, F-11) |
| **Envelope / Period Budgets** | Periodic spending limits (e.g. monthly category budget caps) or shared family budgets | **Excluded** | Explicit Exclusion §2.2 Item 1 (Single-user individual ledger focus) |
| **Automated Recurring Transactions** | Background scheduled posting or auto-billing engine | **Excluded** | Explicit Exclusion §2.2 Item 2 (Manual entry model guarantees verification) |
| **Direct Bank Integration / Open Banking** | Automated bank feed sync, screen scraping, or external bank API credentials | **Excluded** | Explicit Exclusion §2.2 Item 3 (Self-contained security, zero third-party dependencies) |

### 9.2 Team-Added Capabilities & Scope Decisions
The following items represent deliberate team additions and architectural scope boundaries beyond the minimum brief:

| Addition Ref | Capability / Scope Item | Category | Target Sprint / Decision Justification |
|---|---|---|---|
| **T7-TEAM-01** | Data Export in CSV and JSON formats (F-13) | **Team Addition** | Sprint 3 (Feature F-13, FR-HST-04, DL-09). Provides user data ownership and portability. |
| **T7-TEAM-02** | Self-Service Password Change (F-14) | **Team Addition** | Sprint 3 (Feature F-14, FR-AUTH-07, DL-09). Allows authenticated users and administrators to change their own password (`POST /api/auth/change-password`). |
| **T7-TEAM-03** | Visual Spending Charts within F-11 Reports | **Team Addition** | Sprint 3 (Feature F-11, FR-SUM-04, DL-09). Supplements the brief's periodic category spending reports with graphical bar and pie charts. |
| **T7-TEAM-04** | Receipt Photo Uploads (Dropped from Stack) | **Scope Boundary** | Explicit Exclusion §2.2 Item 4 (DL-08). Multer dependency eliminated to simplify stateless container deployment. |
| **T7-TEAM-05** | Foreign Currencies & FX (Single-Currency System) | **Scope Boundary** | Explicit Exclusion §2.2 Item 5. Fixed base currency in THB satang eliminates floating-point conversion errors. |
