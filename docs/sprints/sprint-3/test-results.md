# Sprint 3 — Build and Test Results (S3-06, final release candidate)

> **Run:** 2026-12-09, 22:28–22:32 (UTC+7) on `Sprint-3/staging` @ `bf3d0ef` plus the S3-06 docs branch (documents and test
> titles only). An earlier run on `bf3d0ef` itself (22:20–22:24) gave the same counts.
> **Environment:** Windows 11 Pro, Node.js 25.8.0, PostgreSQL 16.14 (Docker, `localhost:5434`), Playwright 1.64.1 with
> Chromium. CI on PR #101 (run 48333511118, Ubuntu): `test-and-docker` and `e2e` both pass.

## 1. Summary

| Check | Command | Result |
|---|---|---|
| Lint | `npm run lint` | exit 0 |
| Format | `npm run format:check` | exit 0 — all files use Prettier style |
| Type check | `npm --prefix server run typecheck`, `npm --prefix client run typecheck` | exit 0, exit 0 |
| Client build | `npm --prefix client run build` | built |
| Server unit + API/DB tests | `npm --prefix server test` | **373 / 373 passed** (35 files), 0 failed, 0 skipped |
| Client component tests | `npm --prefix client test` | **128 / 128 passed** (21 files), 0 failed, 0 skipped |
| End to end | `npm run test:e2e` | **17 / 17 passed**, 0 failed, 0 skipped, 0 flaky |

Growth since the Deliverable 2 candidate (`65538ae`: server 307, client 114, E2E 13): F-12 (#98), F-13 (#99), F-14 (#100),
S3-06 hardening (#101: extended access suite, T-CONC-API-01…04, T-VOL-API-01, T-E2E-RESPONSIVE-01) and the UI update (#102,
no new tests; every existing test kept). No test is skipped or disabled.

## 2. Tests per file

Generated from the Vitest JSON reports of this run. "Test IDs in the file" lists the IDs named in the test titles; the
traceability matrix (`docs/traceability.md` §6) maps each ID to its requirement.

### 2.1 Server (`server/test/`)

| File | Tests | Passed | Failed | Skipped | Test IDs in the file |
|---|---|---|---|---|---|
| `test/api/access.api.test.ts` | 6 | 6 | 0 | 0 | T-ADM-API-04 |
| `test/api/accountManagement.api.test.ts` | 20 | 20 | 0 | 0 | T-ACC-API-11, T-ACC-API-12, T-ACC-API-13, T-ACC-API-14, T-ACC-API-15, T-ACC-API-16, T-ACC-API-17, T-ACC-API-18, T-ACC-API-19, T-ACC-API-20, T-ACC-API-21, T-ACC-DB-01 |
| `test/api/accounts.api.test.ts` | 23 | 23 | 0 | 0 | T-ACC-API-01, T-ACC-API-02, T-ACC-API-03, T-ACC-API-04, T-ACC-API-05, T-ACC-API-06, T-ACC-API-07, T-ACC-API-08, T-ACC-API-09, T-ACC-API-10, T-ACC-SEED-01 |
| `test/api/admin.api.test.ts` | 4 | 4 | 0 | 0 | T-ADM-API-01, T-ADM-API-02, T-ADM-API-03 |
| `test/api/auth.api.test.ts` | 19 | 19 | 0 | 0 | T-AUTH-API-01, T-AUTH-API-02, T-AUTH-API-03, T-AUTH-API-04, T-AUTH-SEC-01 |
| `test/api/concurrency.api.test.ts` | 4 | 4 | 0 | 0 | T-CONC-API-01, T-CONC-API-02, T-CONC-API-03, T-CONC-API-04 |
| `test/api/export.api.test.ts` | 4 | 4 | 0 | 0 | T-EXP-API-01, T-EXP-API-02, T-EXP-API-03, T-EXP-API-04 |
| `test/api/favorites.api.test.ts` | 3 | 3 | 0 | 0 | T-FAV-API-01, T-FAV-API-02, T-FAV-API-03 |
| `test/api/harness.api.test.ts` | 11 | 11 | 0 | 0 | — |
| `test/api/history.api.test.ts` | 5 | 5 | 0 | 0 | T-HST-API-01, T-HST-API-02, T-HST-API-03 |
| `test/api/historySearch.api.test.ts` | 6 | 6 | 0 | 0 | T-HST-API-04, T-HST-API-05, T-HST-API-06, T-HST-API-07, T-HST-API-08, T-HST-API-09 |
| `test/api/insufficientFunds.api.test.ts` | 9 | 9 | 0 | 0 | T-FUND-API-01, T-FUND-API-02, T-FUND-API-03, T-FUND-API-04, T-FUND-API-05, T-FUND-API-06, T-FUND-API-07, T-FUND-API-08, T-FUND-API-09 |
| `test/api/loans.api.test.ts` | 3 | 3 | 0 | 0 | T-DEBT-API-01, T-DEBT-API-02, T-DEBT-API-04 |
| `test/api/profile.api.test.ts` | 12 | 12 | 0 | 0 | T-PROF-API-01, T-PROF-API-02, T-PROF-API-03, T-PROF-API-04, T-PROF-API-05, T-PROF-SEC-01 |
| `test/api/reports.api.test.ts` | 16 | 16 | 0 | 0 | T-REP-API-01, T-REP-API-02, T-REP-API-03, T-REP-API-04 |
| `test/api/schema.db.test.ts` | 22 | 22 | 0 | 0 | — |
| `test/api/summary.api.test.ts` | 6 | 6 | 0 | 0 | T-SUM-API-01, T-SUM-API-02, T-SUM-API-03, T-SUM-API-04, T-SUM-API-05 |
| `test/api/transactions.api.test.ts` | 25 | 25 | 0 | 0 | T-TX-API-01, T-TX-API-02, T-TX-API-03, T-TX-API-04, T-TX-API-05, T-TX-API-06, T-TX-API-07, T-TX-API-08, T-TX-API-09, T-TX-API-10 |
| `test/api/transfers.api.test.ts` | 3 | 3 | 0 | 0 | T-TX-API-11, T-TX-API-12, T-TX-API-14 |
| `test/api/voidMigration.db.test.ts` | 1 | 1 | 0 | 0 | T-VOID-DB-01 |
| `test/api/voids.api.test.ts` | 13 | 13 | 0 | 0 | T-VOID-API-01, T-VOID-API-02, T-VOID-API-03, T-VOID-API-04, T-VOID-API-05, T-VOID-API-06 |
| `test/api/volume.api.test.ts` | 4 | 4 | 0 | 0 | T-VOL-API-01 |
| `test/unit/accounts.unit.test.ts` | 21 | 21 | 0 | 0 | T-ACC-UNIT-01 |
| `test/unit/admin.unit.test.ts` | 2 | 2 | 0 | 0 | T-ADM-UNIT-01 |
| `test/unit/auth.unit.test.ts` | 13 | 13 | 0 | 0 | T-AUTH-SEC-01, T-AUTH-UNIT-01, T-AUTH-UNIT-02, T-AUTH-UNIT-03 |
| `test/unit/checkCashFunds.unit.test.ts` | 4 | 4 | 0 | 0 | T-FUND-UNIT-01, T-FUND-UNIT-02, T-FUND-UNIT-03 |
| `test/unit/errors.unit.test.ts` | 5 | 5 | 0 | 0 | — |
| `test/unit/export.unit.test.ts` | 18 | 18 | 0 | 0 | T-EXP-UNIT-01, T-EXP-UNIT-02, T-EXP-UNIT-03 |
| `test/unit/ledger.unit.test.ts` | 17 | 17 | 0 | 0 | T-SUM-UNIT-01, T-SUM-UNIT-02, T-SUM-UNIT-03, T-SUM-UNIT-04 |
| `test/unit/ownership.unit.test.ts` | 3 | 3 | 0 | 0 | — |
| `test/unit/reports.unit.test.ts` | 13 | 13 | 0 | 0 | T-REP-UNIT-01, T-REP-UNIT-02, T-REP-UNIT-03 |
| `test/unit/requireRole.unit.test.ts` | 3 | 3 | 0 | 0 | — |
| `test/unit/transactionQuery.unit.test.ts` | 25 | 25 | 0 | 0 | T-HST-UNIT-01 |
| `test/unit/validateTransaction.unit.test.ts` | 23 | 23 | 0 | 0 | T-TX-UNIT-01, T-TX-UNIT-02, T-TX-UNIT-03, T-TX-UNIT-04, T-TX-UNIT-05, T-TX-UNIT-06 |
| `test/unit/voids.unit.test.ts` | 7 | 7 | 0 | 0 | T-VOID-UNIT-01 |
| **Total (35 files)** | **373** | **373** | **0** | **0** | |

### 2.2 Client (`client/test/`)

| File | Tests | Passed | Failed | Skipped | Test IDs in the file |
|---|---|---|---|---|---|
| `test/RequireRole.test.tsx` | 6 | 6 | 0 | 0 | — |
| `test/accountsPage.test.tsx` | 1 | 1 | 0 | 0 | T-ACC-UI-05 |
| `test/adminUsers.test.tsx` | 3 | 3 | 0 | 0 | T-ADM-UI-01 |
| `test/apiClient.test.ts` | 5 | 5 | 0 | 0 | — |
| `test/auth.test.tsx` | 9 | 9 | 0 | 0 | T-AUTH-UI-01 |
| `test/dashboard.test.tsx` | 5 | 5 | 0 | 0 | T-SUM-UI-01 |
| `test/dateRanges.test.ts` | 3 | 3 | 0 | 0 | T-HST-UNIT-02 |
| `test/duplicate.test.ts` | 2 | 2 | 0 | 0 | T-FAV-UNIT-01 |
| `test/favorites.test.tsx` | 5 | 5 | 0 | 0 | T-FAV-UI-01, T-FAV-UI-02, T-FAV-UI-03 |
| `test/history.test.tsx` | 11 | 11 | 0 | 0 | T-EXP-UI-01, T-HST-UI-01, T-HST-UI-02, T-HST-UI-03, T-HST-UI-04 |
| `test/loans.test.ts` | 4 | 4 | 0 | 0 | T-DEBT-UNIT-01 |
| `test/loansPage.test.tsx` | 8 | 8 | 0 | 0 | T-DEBT-UI-01, T-DEBT-UI-02 |
| `test/money.test.ts` | 25 | 25 | 0 | 0 | T-MONEY-UNIT-01, T-MONEY-UNIT-02 |
| `test/newAccount.test.tsx` | 1 | 1 | 0 | 0 | T-ACC-UI-04 |
| `test/openingBalance.test.tsx` | 8 | 8 | 0 | 0 | T-ACC-UI-01, T-ACC-UI-02, T-ACC-UI-03 |
| `test/profile.test.tsx` | 4 | 4 | 0 | 0 | T-PROF-UI-01 |
| `test/reports.test.tsx` | 3 | 3 | 0 | 0 | T-REP-UI-01 |
| `test/transactionForm.test.tsx` | 7 | 7 | 0 | 0 | T-FUND-UI-01, T-TX-UI-01, T-TX-UI-02, T-TX-UI-03 |
| `test/transferForm.test.tsx` | 3 | 3 | 0 | 0 | T-TRF-UI-01, T-TRF-UI-02, T-TRF-UI-03 |
| `test/transfers.test.ts` | 6 | 6 | 0 | 0 | T-TRF-UNIT-01 |
| `test/voids.test.tsx` | 9 | 9 | 0 | 0 | T-VOID-UI-01 |
| **Total (21 files)** | **128** | **128** | **0** | **0** | |

### 2.3 End-to-end (`e2e/`)

| File | Test | Result |
|---|---|---|
| `e2e/account-management.spec.ts` | T-ACC-E2E-02: alice creates Wallet, funds it, pays from it and sees its balance | Pass |
| `e2e/auth-admin.spec.ts` | T-AUTH-E2E-01: invalid password shows alert; valid login as alice lands on /dashboard with username in navbar | Pass |
| `e2e/auth-admin.spec.ts` | T-AUTH-E2E-02: clicking Log out returns to /login and blocks /dashboard | Pass |
| `e2e/auth-admin.spec.ts` | T-ADM-E2E-01: admin logs in to /admin/users, sees user list, and is redirected away from /dashboard | Pass |
| `e2e/auth-admin.spec.ts` | T-ADM-E2E-02: admin disables alice -> alice login shows alert -> admin re-enables alice -> alice logs in to /dashboard | Pass |
| `e2e/demo-journey.spec.ts` | T-ACC-E2E-01 / T-TX-E2E-01 / T-SUM-E2E-01: alice records the demo journey and sees the documented numbers | Pass |
| `e2e/demo-journey.spec.ts` | rejected case: lines that do not add up cannot be saved in the UI and are refused by the API (BR-01) | Pass |
| `e2e/demo-journey.spec.ts` | access case: alice cannot open bob's transaction, and an admin cannot reach financial pages (BR-04, BR-05) | Pass |
| `e2e/edit-void.spec.ts` | T-VOID-E2E-01: alice edits the card purchase and voids the lunch; the dashboard matches | Pass |
| `e2e/export.spec.ts` | T-EXP-E2E-01: alice downloads the CSV after the demo journey and gets 5 lines (header + 4 rows) | Pass |
| `e2e/favorites.spec.ts` | T-FAV-E2E-01: alice stars the card purchase, duplicates it from Dashboard Favorites card, and saves dated today | Pass |
| `e2e/history-search.spec.ts` | T-HST-E2E-01: alice after demo journey filters Account = Dining and sees only the card purchase | Pass |
| `e2e/loans.spec.ts` | T-DEBT-E2E-01: alice creates Ben, lends 5,000.00, records 2,000.00 repaid; Loans shows Ben 3,000.00 and Dashboard shows Bank 35,500.00 | Pass |
| `e2e/profile-password.spec.ts` | T-PROF-E2E-01: alice changes password on /profile, logs out, and logs in with the new password | Pass |
| `e2e/reports.spec.ts` | T-REP-E2E-01: alice sees November income 30,000.00, expense 1,500.00 and Dining 60.00 % | Pass |
| `e2e/responsive.spec.ts` | T-E2E-RESPONSIVE-01: user and admin pages have no sideways scroll at 360 px and 1920 px | Pass |
| `e2e/transfers.spec.ts` | T-TX-E2E-02: alice transfers 2,000.00 Bank → Wallet; balances move, income and expense do not | Pass |
| **Total** | **17** | **17 passed** |

## 3. Measurements (run by hand, not part of the suites)

NFR-PERF-01 and NFR-PERF-02 were measured on 9 Dec with `server/test/perf/bench.ts` (T-PERF-BENCH-01) and
`server/test/perf/db-index.ts` (T-DB-INDEX-01) on the same laptop. Results against the SRS targets are in
`docs/traceability.md` §5: the targets are met at 1 request in flight and mostly at 10, but not at the SRS load of 50, and 3
of 7 queries miss 50 ms at 100,000 transactions (debt TD-7…TD-9).

## 4. Reproduce

```
docker compose up -d                       # PostgreSQL 16 on localhost:5434
npm install && npm --prefix server install && npm --prefix client install
npm run lint && npm run format:check
npm --prefix server run typecheck && npm --prefix client run typecheck && npm --prefix client run build
npm --prefix server test                   # migrates and resets ymom_test itself
npm --prefix client test
npx playwright install chromium            # first time only
npm run test:e2e                           # own database ymom_e2e and ports 3100 / 5174
cd server && npx tsx test/perf/bench.ts 50 && npx tsx test/perf/db-index.ts 100000   # optional measurements
```
