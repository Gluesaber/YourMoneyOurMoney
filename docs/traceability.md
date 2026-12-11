# YourMoneyOurMoney — Requirements Traceability Matrix

> **Document Version:** 1.15.0  
> **Date:** 2026-12-11  
> **Status:** Sprint 1 verified (S1-15); Lab 6 UAT fixes #60, #59 added; Sprint 2 F-06 (#67), F-07 (#68), F-08 (#69), F-09 (#70), F-10 (#71) implemented; review follow-ups from #73 / #74; Sprint 2 integration run S2-07 (#72); Sprint 3 F-11 (#84) implemented; Lab 7 L7-01 (BR-14) released in `v0.3.0-rc.1` (#64); Deliverable 2 release-candidate run on `65538ae`; Sprint 3 F-12 (#85) implemented; Sprint 3 F-13 (#86) implemented; Sprint 3 F-14 (#87) implemented; Sprint 3 integration and hardening S3-06 (#101, #102) with the final candidate run on `Sprint-3/staging` @ `bf3d0ef`; final release `v1.0.0` (#105) and `v1.0.1` (#109, UAT fix #107) with NFR-REL-01 checked after both redeploys  
> **Theme:** Theme 7 — Personal Money and Expense Logging (CPE 334)

This document traces requirements → features → sprints → acceptance criteria → tests → results. Acceptance criteria
(AC) are defined in the feature contracts (`docs/sprints/sprint-1/F-0x-*.md`, §6) and tests in their software test
specifications (§7). Every Sprint 1 test ID below exists in the code; §6 lists the file that holds it.

**Sprint 1 verification run (S1-15, 2026-11-05)** on `Sprint-1/staging` with all Sprint 1 features merged
(`c54abff`) plus the S1-15 E2E specs — all passing; full output in `docs/sprints/sprint-1/integration.md`:

| Suite | Command | Result |
|---|---|---|
| Server unit + API/DB | `npm --prefix server test` | 183 / 183 passed |
| Client component | `npm --prefix client test` | 69 / 69 passed |
| End-to-end (Playwright, Chromium) | `npm run test:e2e` | 7 / 7 passed (5 consecutive runs) |
| Lint · format · types | `npm run lint` · `npm run format:check` · `typecheck` | clean |

**Lab 6 UAT fix (#60, 2026-11-20)** on `Issue-60` @ `06d4166` (RED tests first at `61facc4`): the opening balance
and payment/receive forms now highlight the Date field with the server's `VALIDATION_ERROR` field message
(`docs/system-sds.md` §1.4). New tests T-ACC-UI-03 and T-TX-UI-03. Full run: server 187 / 187, client 71 / 71,
E2E 7 / 7, lint · format · types clean.

**Lab 6 UAT fix (#59, 2026-11-20)** on `Issue-59` @ `543afeb` (RED test first at `a10947f`): the transaction detail
note (`client/src/pages/TransactionDetailPage.tsx`) now uses `text-break` so 200-character unbroken notes wrap inside
the `640px` container without horizontal overflow (`NFR-COMP-02`). New test T-HST-UI-03 (`T-HST-UI-02` remains
reserved for Sprint 2 F-09). Client 72 / 72, lint · format · types clean.

**Sprint 2 F-06 (S2-02 #67, 2026-11-22)** on `Issue-S2-02` (RED tests first at `9dc8bf6`, base `Sprint-2/staging` @ `abc1ee5`):
account create / edit / archive / delete, migration `add_account_archived_at`, BR-15 and BR-16. RED: server 20 failed /
186 passed, client 1 failed / 72 passed. GREEN: server 227 / 227, client 73 / 73, E2E 8 / 8, lint · format · types
clean. T-ACC-API-01 and T-ACC-API-03 now also expect `archived: false` (F-06 §3 adds the field). T-ACC-API-20
(access) already passed before F-06 because the router-level guards and the catch-all 404 gave the same answers; it
is kept as a regression guard.

**Sprint 2 F-07 (S2-03 #68, 2026-11-22)** on `Issue-S2-03` (contract v0.3 `ca95736`, RED tests `de09a41`, base
`Sprint-2/staging` @ `c09f4ad`): Transfer form, dashboard Transfer button and "Transfer: A → B" labels. No server
change. RED: server 230 / 230 passed (T-TX-API-11, 12, 14 already pass — the API has accepted CASH lines since
Sprint 1, contract §7 note), client 4 failed / 73 passed, E2E 1 failed / 8 passed. GREEN: server 230 / 230, client
83 / 83, E2E 9 / 9, lint · format · types clean. AC-TX-15 / T-TX-API-13 (overdraft) moved to L7-01 (#64).

**Sprint 2 F-08 (S2-04 #69, 2026-11-22)** on `Issue-S2-04` (contract v0.3 `7bf378c`, RED tests `e129021`, GREEN `00f404f`,
base `Sprint-2/staging` @ `dc36389`): Loans page (`/loans`), loan action forms (`/loans/:id/:action`), Dashboard link,
`NewAccountPage` `?type=` preselection, and `loanActionToTransaction`. No server change (`POST /api/transactions` and
`GET /api/summary` already support `LOAN_GIVEN` / `LOAN_TAKEN`). RED: client 5 failed / 83 passed (`T-DEBT-UNIT-01`,
`T-DEBT-UI-01/02`). GREEN (local offline checks): client 93 / 93 passed (14 files), server unit 87 / 87 passed (8 files),
lint · format · client build · server types clean (server DB/API `T-DEBT-API-01, 02, 04` and E2E `T-DEBT-E2E-01` pending Docker Desktop run). AC-DEBT-03 / T-DEBT-API-03 (overdraft) moved to L7-01 (#64).

**Review follow-ups from PR #73 (F-06) and PR #74 (F-07), 2026-11-22** on `Issue-S2-02-S2-03-followup` (contracts
F-06 / F-07 v0.4 `dc93515`, RED tests `106661e`, base `dc36389`): `inUse` on every account, so the Accounts page hides
Delete and type change for used accounts (F-06 §5); row buttons disabled while saving; the Transfer form highlights
a server `date` error (#60 pattern); BR-15 / BR-16 rows moved below BR-13. New AC-ACC-23, T-ACC-API-21, T-ACC-UI-05,
T-TRF-UI-03. RED: server 4 failed / 227 passed (T-ACC-API-21 and the three strict account-shape tests
T-ACC-API-01, 03, 11, which now also expect `inUse`), client 2 failed / 83 passed. GREEN: server 231 / 231, client
85 / 85, E2E 9 / 9, lint · format · types clean.

**Sprint 2 F-09 (S2-05 #70, 2026-11-22)** on `Issue-S2-05` (RED tests `cb94f7c`, GREEN `74ee1dd`, base `Sprint-2/staging`
@ `f01b355`): `server/src/lib/transactionQuery.ts` (Zod query parser + `toWhere` + `toOrderBy`, literal `%`/`_`/`\` escape,
500-row cap + `truncated`), `GET /api/transactions`, `TransactionFilterBar`, `dateRanges`, URL-synced filters on
`/transactions`, and History links on `/loans`. RED: server unit 1 failed / 87 passed, client 2 failed / 88 passed. GREEN
(verified on `19754e4`): server 259 / 259 passed (incl. `T-HST-UNIT-01` and `T-HST-API-04..09`), client 101 / 101 passed,
E2E 11 / 11 passed (local run, incl. `T-HST-E2E-01`), lint · format · typecheck · client build clean.

**Sprint 2 F-10 (S2-06 #71, 2026-11-22)** on `Issue-S2-06` (RED tests `961ccb6`, GREEN `7d4f87e`, base `Sprint-2/staging`
@ `2d9ce7c`): `PATCH /api/transactions/:id/favorite` (and added to `T-ADM-API-04` access suite), `favorite=true` on
`transactionQuery.ts`, `toDuplicateDraft`, `FavoriteToggle` (optimistic + rollback), `FavoritesCard` (max 5 on Dashboard),
`Favorites only` filter, and `Duplicate of #<id>` prefill dated today (with archived account notices). RED: server unit
5 failed / 104 passed, client 2 failed / 101 passed. GREEN (local offline checks): server unit 109 / 109 passed (9 files),
client 110 / 110 passed (18 files, incl. 2 F-08 follow-up UI tests), lint · format · client build · server types clean (`T-FAV-API-01..03` and
`T-FAV-E2E-01` pending local PostgreSQL / E2E run; server API suite verified in CI).

**Sprint 2 integration run (S2-07 #72, 2026-11-22 23:41)** on `Sprint-2/staging` @ `a8d6b06` with F-06 … F-10 and the
review follow-ups merged: server 265 / 265 (23 files), client 110 / 110 (18 files), E2E 12 / 12, lint · format · types ·
client build clean, 0 skipped. This run also executes the F-08 and F-10 DB/API and E2E tests noted as pending in their
own notes above. Full record: `docs/sprints/sprint-2/test-results.md`.

**Sprint 3 F-11 (S3-02 #84, 2026-11-23)** on `Issue-S3-02` (contract v0.2 `50f146f`, RED tests `bb73c8d`, base
`Sprint-3/staging` @ `24f8ab6`): `GET /api/reports/monthly`, `GET /api/reports/category-breakdown`, `services/reports.ts`,
Reports page (`/reports`). RED: server 16 failed / 265 passed, client 3 failed / 110 passed, E2E 1 failed / 12 passed.
GREEN: server 294 / 294, client 113 / 113, E2E 13 / 13, lint · format · types · client build clean.

**Lab 7 L7-01 (#64, 2026-11-24)** on `Issue-L7-01` (contract F-04 v1.1 merged in PR #91 `cbd3461`, RED tests `6e4405c`,
pre-change code `Sprint-3/staging` @ `943b463`): BR-14 `checkCashFunds` / `cashDecreases` in `services/ledger.ts`, run in
the save transaction after locking the decreased CASH rows (`INSUFFICIENT_FUNDS`). RED: server 9 failed / 298 passed
(T-FUND-UNIT-01…03 — 4 tests — and T-FUND-API-02, 03, 07, 08, 09; T-FUND-API-01 already passes because paying exactly the
balance was always allowed, and T-FUND-API-04…06 guard preserved behaviour), client
114 / 114 (T-FUND-UI-01 already passes — the form shows any server error unchanged). GREEN: server 307 / 307, client
114 / 114, E2E 13 / 13, lint · format · types · client build clean. T-TX-API-03 and T-REP-API-04 setups revised first
(they overdrew an empty Bank). Merged PR #92 (`25ab556`), released in PR #93 → `main` `65538ae`, deployed as
`ymom-00010-2xp`, tag `v0.3.0-rc.1`; post-deploy checks passed 24 Nov 21:10–21:25 (`docs/labs/lab07/change-impact.md` §7).

**Sprint 3 F-12 (S3-03 #85, 2026-12-03)** on `Issue-S3-03` (contract v0.2 from #89, RED tests `9ba253f`, base
`Sprint-3/staging` @ `b09cc4b`, GREEN `6f52910`): `PUT` / `DELETE /api/transactions/:id`, migration
`add_transaction_void_and_update` (`voidedAt`, `updatedAt`), `services/transactionWrite.ts` (shared POST/PUT/DELETE pipeline),
`checkCashCorrection` (BR-14 on corrections), voided rows left out of balances, history (unless `includeVoided=true`) and
reports (BR-17), edit page `/transactions/:id/edit`, Void with confirmation, "Show voided". RED: server 26 failed / 305
passed (T-VOID-API-06 already passes: the unknown routes were 404 and the role checks already applied), client 6 failed /
114 passed, E2E 1 failed / 13 passed. GREEN: server 331 / 331, client 120 / 120, E2E 14 / 14, lint · format · types clean;
`prisma migrate diff` migrations vs schema: no difference. The strict-shape tests T-TX-API-01 and the history shape test
gained `voidedAt` / `updatedAt` (contract §3), and the `toWhere` unit test gained `voidedAt: null`. Review of PR #98
(Jirawat, changes requested 3 Dec): Void confirmation and void error carried over to another transaction, and a kept
archived account was not labelled — three more T-VOID-UI-01 cases, RED `eac0d20` (client 3 failed / 120 passed), GREEN
`105b595` (server 331 / 331, client 123 / 123, E2E 14 / 14, lint · format · types clean); register CR-11, TD-6.

**Sprint 3 F-13 (S3-04 #86, 2026-12-03)** on `Issue-S3-04` (contract v0.2 from #89, RED `544ef72`, base
`Sprint-3/staging` @ `8e18ab4`, GREEN `c73dcf7`): `server/src/services/export.ts` (`csvField` OWASP formula guard + RFC
4180 quoting, `satangToThbString`, `toCsv` with UTF-8 BOM + CRLF, `assertExportSize` 10,000 limit), `GET
/api/export/transactions.csv` (reuses `transactionQuery.ts`, incl. `favorite` and `includeVoided`) and `GET
/api/export/backup.json` (reuses `loadLedger`, includes voided rows with `voidedAt`, no credentials or `userId`), plus
**Export CSV** link in History (`TransactionsPage.tsx`) and **Download backup (JSON)** link on Dashboard
(`DashboardPage.tsx`). RED: server `typecheck` failed on missing `services/export.js`, client 2 failed / 14 passed. GREEN
verified locally without DB/Docker: server unit tests 13 / 13 files (154 / 154, incl. 18 in `export.unit.test.ts`),
client 20 / 20 files (124 / 124, incl. T-EXP-UI-01), lint · format · types · server/client builds clean; DB-backed API
tests (`T-EXP-API-01..04`, `T-ADM-API-04`) and Playwright E2E (`T-EXP-E2E-01`) await PostgreSQL / CI. Verified with
PostgreSQL in review of #99 (Harit): two API test setups paid from an empty Bank (BR-14) and were fixed in `b507ccf`;
then server 353 / 353, E2E 15 / 15, CI pass; all pass again in the S3-06 final candidate run.

**Sprint 3 F-14 (S3-05 #87, 2026-12-03)** on `Issue-S3-05` (contract v0.2 from #89, RED `0f5e166`, base
`Sprint-3/staging` @ `fb847e4`, GREEN `dcca08a`): `POST /api/auth/change-password`, `server/src/services/sessions.ts`
(`revokeOtherSessions`), `INVALID_CURRENT_PASSWORD` (`errors.ts`), `GET /api/auth/me` (`sessionStartedAt`,
`sessionExpiresAt`), and `/profile` (`ProfilePage.tsx`, `Layout.tsx` nav link, `RequireAuth` for both `USER` and
`ADMIN`). RED: `client/test/profile.test.tsx` failed 3 / 3 (`/profile` rendered Not found). GREEN verified locally
without DB/Docker: server unit tests 13 / 13 files (154 / 154), client 21 / 21 files (128 / 128, incl. `T-PROF-UI-01`),
lint · format · types · server/client builds clean; DB-backed API tests (`T-PROF-API-01..05`, `T-PROF-SEC-01`,
revised `T-AUTH-API-03`, `T-AUTH-SEC-01`, `T-ADM-API-04`) and Playwright E2E (`T-PROF-E2E-01`) await PostgreSQL / CI.
Verified with PostgreSQL in review of #100 (Harit): T-PROF-E2E-01 had an ambiguous `New password` locator, fixed in
`bcdc84c`; then server 365 / 365, E2E 16 / 16, CI pass; all pass again in the S3-06 final candidate run.

**Sprint 3 integration and hardening (S3-06 #88, 2026-12-09)** — PR #101 (`Issue-S3-06-hardening`, Harit: RED `ba1e125`,
`3384e1a` → GREEN `e5c9f54`, measurement scripts `0db0677`, `f1f0752`; reviewed and merged by Jirawat → `bf3d0ef`) and
PR #102 (UI update, Jirawat; reviewed by Harit → `873051e`). Added: the access suite T-ADM-API-04 now calls every
protected route, including the F-06 account and F-11 report routes, and checks cross-user edit, void, rename, archive,
delete, reports and exports; T-CONC-API-01…04 (parallel writes); T-VOL-API-01 (10,000 transactions); T-E2E-RESPONSIVE-01
(every page at 360 and 1920 px); a CI `e2e` job; measurement scripts T-PERF-BENCH-01 and T-DB-INDEX-01 (§5). Found and
fixed test-first: archive race (TD-6; T-CONC-API-03 failed every run), 500 under 50 parallel writes (CR-13; T-CONC-API-04
RED 4 / 4), failures from about 10,000 transactions (CR-14; T-VOL-API-01 RED 3 / 3, exports included), header overflow at
360 px (CR-12; fixed by #102); `.dockerignore` (TD-4). Register `docs/change-register.md` CR-12…CR-15, TD-7…TD-9.

**Final candidate run (S3-06, 2026-12-09)** on `Sprint-3/staging` @ `bf3d0ef` (docs branch: documents and test titles
only): server, client, E2E, lint, format, both typechecks and the client build — 0 failed, 0 skipped; counts and per-file
tables in `docs/sprints/sprint-3/test-results.md`. Every **Pass** in this matrix holds on this code. Checked at the
release, not here: NFR-REL-01 (data after redeploy) and the live post-deploy checks; not run: NFR-COMP-01 Firefox / Edge.

**UAT fix #107 (`D-107`, 2026-12-11)** on `Issue-107` (RED `24019c2`, base `Sprint-3/staging` @ `c8abf8f`, GREEN `800c88c`):
CSV export filtered by a line `accountId` (e.g. Dining) now excludes sibling split lines (Groceries) while keeping full
splits when filtered by a transaction's source account (`shouldIncludeExportLine` in `server/src/services/export.ts` and
flat line filter in `server/src/routes/export.routes.ts`). RED: `server typecheck` and `export.unit.test.ts` failed
(missing `shouldIncludeExportLine`). GREEN verified on `Issue-107` (local PostgreSQL review run + CI): server 35 / 35
files (375 / 375, incl. `T-EXP-API-05` and `T-VOL-API-01`), client 21 / 21 files (128 / 128), `CI test-and-docker` & `CI
e2e`, lint · format · types · builds clean. Released in `v1.0.1` (#109, `5382558`, `ymom-00013-jm6`); CPMS re-test of
UAT-08 step 1 on `v1.0.1` PASS (#106, 11 Dec).

**Final release (2026-12-10 / 11)**: `v1.0.0` — release PR #105, `main` `1bbea24`, Deploy demo run 48466540303,
`ymom-00012-7m2`; `v1.0.1` — release PR #109, `main` `5382558`, Deploy demo run 48621468427, `ymom-00013-jm6`. Each
release commit passed the full CI regression before deploying (`v1.0.1`: server 375 / 375, client 128 / 128, E2E 17 / 17)
and the smoke test (health, ready, `/`; login skipped, TD-3). Every **Pass** in this matrix holds on `v1.0.1`: the only
code change after the final candidate run is the F-13 export filter (D-107). Record: `docs/sprints/sprint-3/evidence.md` §6.

**ID rule:** an ID means one thing only. IDs reserved for Sprint 2–3 were renumbered in S1-15 where Sprint 1
contracts had already used the same number (e.g. F-06 planned `AC-ACC-07..09` → `AC-ACC-12..14`).
Result column: **Pass** = automated tests passing in the run above; **Partial** = only part of the measure is verified;
**Fail** = measured, and the result misses its target (the measurement and the debt are recorded); **Planned** = not yet
implemented or measured.

**Release candidate run (Deliverable 2, 2026-11-24 22:20)** on code identical to `v0.3.0-rc.1` / `main` @ `65538ae`:
server 307 / 307, client 114 / 114, E2E 13 / 13, lint · format · types · client build clean; 0 failed, 0 skipped. Every
**Pass** above for Sprints 1–3 and L7-01 holds on this commit (`docs/sprints/sprint-3/rc-record.md`). Uncovered at this
checkpoint and planned for final verification: FR-TX-10, FR-HST-04, FR-AUTH-07 (F-12…F-14), NFR-PERF-01/02 and
NFR-REL-01 measurements, the remaining browsers of NFR-COMP-01 and the 360 px check of new pages (NFR-COMP-02) —
owners and dates in `docs/sprints/plan.md` §6.

---

## 1. Functional Requirements Traceability Matrix

| FR ID | Functional Requirement Summary | Business Rules | Feature | Sprint | Acceptance Criteria | Tests | Result |
|---|---|---|---|---|---|---|---|
| **FR-AUTH-01** | User authentication with username and password | BR-06 | F-01 | 1 | AC-AUTH-01, AC-AUTH-02, AC-AUTH-03 | T-AUTH-API-01, T-AUTH-UI-01, T-AUTH-E2E-01 | **Pass** |
| **FR-AUTH-02** | User session logout and destruction | — | F-01 | 1 | AC-AUTH-04 | T-AUTH-API-02, T-AUTH-UI-01, T-AUTH-E2E-02 | **Pass** |
| **FR-AUTH-03** | Retrieve current user profile (`/api/auth/me`) | — | F-01 | 1 | AC-AUTH-05 | T-AUTH-API-03 | **Pass** |
| **FR-AUTH-04** | Continuous session check on enabled status | BR-06 | F-01 | 1 | AC-AUTH-06 | T-AUTH-UNIT-01, T-AUTH-API-04, T-AUTH-UI-01, T-ADM-API-04 | **Pass** |
| **FR-AUTH-05** | Session expiration 24 h after login (`loginAt` + `rolling: false`) | — | F-01 | 1 | AC-AUTH-07 | T-AUTH-UNIT-01, T-AUTH-UNIT-02, T-AUTH-API-03 | **Pass** |
| **FR-AUTH-06** | Credential protection & bcrypt password hashing | — | F-01, F-14 | 1 / 3 | AC-AUTH-08; AC-PROF-05 (Sprint 3) | T-AUTH-UNIT-03, T-AUTH-SEC-01; T-PROF-SEC-01 (Sprint 3) | **Pass** (Sprint 1; Sprint 3 part S3-05 #87, verified with PostgreSQL in review and in the S3-06 final run) |
| **FR-AUTH-07** | Self-service password modification [Added by Team] | BR-06 | F-14 | 3 | AC-PROF-01..06 | T-PROF-API-01..05, T-PROF-SEC-01, T-PROF-UI-01, T-PROF-E2E-01 | **Pass** (S3-05, #87; verified with PostgreSQL in review and in the S3-06 final run) |
| **FR-ADM-01** | Admin listing of all users (no financial data) | BR-05 | F-02 | 1 | AC-ADM-01, AC-ADM-02 | T-ADM-API-01, T-ADM-UI-01, T-ADM-E2E-01 | **Pass** |
| **FR-ADM-02** | Admin toggle of user active/disabled status | BR-06, BR-07 | F-02 | 1 | AC-ADM-03 | T-ADM-API-02, T-ADM-UI-01, T-ADM-E2E-02 | **Pass** |
| **FR-ADM-03** | Prevent administrator self-disablement | BR-07 | F-02 | 1 | AC-ADM-04 | T-ADM-UNIT-01, T-ADM-API-03, T-ADM-UI-01, T-ADM-E2E-01 | **Pass** |
| **FR-ADM-04** | Financial boundary barrier for admin role | BR-05 | F-02 | 1 | AC-ADM-05 | T-ADM-API-04, T-ACC-API-09, T-TX-API-10, T-HST-API-03, S1-15 access E2E | **Pass** |
| **FR-ACC-01** | User retrieval of own accounts and balances | BR-04 | F-03 | 1 | AC-ACC-01, AC-ACC-02 | T-ACC-API-01, T-ACC-API-02, T-SUM-API-04 | **Pass** |
| **FR-ACC-02** | Account types (CASH, LOAN_TAKEN/GIVEN, INC/EXP) | — | F-03, F-06, F-08 | 1 / 2 | AC-ACC-01; AC-ACC-12..14, AC-DEBT-01, AC-DEBT-02 (Sprint 2) | T-ACC-API-01, T-ACC-SEED-01, schema DB tests; T-ACC-UNIT-01, T-ACC-API-11..13, T-DEBT-API-01..02 (Sprint 2) | **Pass** (Sprint 1; Sprint 2 part at `a8d6b06`) |
| **FR-ACC-03** | Unique account name per user namespace | — | F-03, F-06 | 1 / 2 | AC-ACC-01; AC-ACC-15 (Sprint 2, ignoring case) | schema DB tests (unique name per user), T-ACC-SEED-01; T-ACC-API-14, T-ACC-DB-01 (Sprint 2) | **Pass** (Sprint 1; Sprint 2 part at `a8d6b06`) |
| **FR-ACC-04** | Opening balance and date setup on CASH/LOAN | BR-03, BR-04, BR-12 | F-03, F-06 | 1 / 2 | AC-ACC-03 .. AC-ACC-09, AC-ACC-11 | T-ACC-API-03 .. T-ACC-API-09, T-ACC-UI-01, T-ACC-UI-02, T-ACC-UI-03 (#60), T-ACC-E2E-01 | **Pass** |
| **FR-ACC-05** | Exclude opening balances from income/expense | BR-08 | F-03, F-05 | 1 | AC-ACC-10, AC-SUM-04 | T-ACC-API-10, T-SUM-UNIT-04, T-ACC-E2E-01 | **Pass** |
| **FR-ACC-06** | Custom account create, edit, archive, delete (no type change with txns) | BR-03, BR-04, BR-12, BR-15, BR-16 | F-06 | 2 | AC-ACC-12..23 | T-ACC-UNIT-01, T-ACC-API-11..21, T-ACC-DB-01, T-ACC-UI-04, T-ACC-UI-05, T-ACC-E2E-02 | **Pass** (S2-02, #67; AC-ACC-23 in the #73 follow-up) |
| **FR-TX-01** | Payment transaction recording (CASH/LOAN_TAKEN) | BR-01, BR-02, BR-03, BR-04, BR-09, BR-10, BR-11, BR-13, BR-14 | F-04, F-08, F-12 | 1 / 2 / 3 | AC-TX-02 .. AC-TX-12; AC-FUND-01..06 (L7-01); AC-DEBT-01, 02, 04 (Sprint 2; AC-DEBT-03 → L7-01); AC-VOID-01..04 (Sprint 3) | T-TX-UNIT-01..06, T-TX-API-02..10, T-TX-UI-01..03, T-TX-E2E-01; T-FUND-UNIT-01..03, T-FUND-API-01..09, T-FUND-UI-01 (L7-01); T-DEBT-API-01, 02, 04 (Sprint 2); T-VOID-API-01..05 (Sprint 3) | **Pass** (Sprints 1–2 at `a8d6b06`; L7-01 in `v0.3.0-rc.1`; Sprint 3 part S3-03 #85 at `6f52910`) |
| **FR-TX-02** | Receive transaction recording (CASH source) | BR-01, BR-02, BR-03, BR-04, BR-09, BR-10, BR-11, BR-13, BR-14 | F-04, F-08, F-12 | 1 / 2 / 3 | AC-TX-01, AC-TX-04 .. AC-TX-11; AC-FUND-01..06 (L7-01); AC-DEBT-01, 02, 04 (Sprint 2); AC-VOID-01..04 (Sprint 3) | T-TX-UNIT-01..06, T-TX-API-01, T-TX-API-04..10, T-TX-UI-02, T-TX-UI-03 (#60), S1-15 demo-journey E2E; T-DEBT-API-01, 02, 04 (Sprint 2); T-FUND-UNIT-02, T-FUND-API-04, T-FUND-API-09 (L7-01); T-VOID-API-01..05 (Sprint 3) | **Pass** (Sprints 1–2 at `a8d6b06`; L7-01 in `v0.3.0-rc.1`; Sprint 3 part S3-03 #85 at `6f52910`) |
| **FR-TX-03** | Internal account transfer recording (CASH to CASH) | BR-01, BR-02, BR-03, BR-04, BR-08, BR-09, BR-10, BR-11, BR-13, BR-14, BR-16 | F-07 | 2 | AC-TX-13, AC-TX-14, AC-TX-16..19 (AC-TX-15 moved to L7-01, #64) | T-TX-API-11, T-TX-API-12, T-TX-API-14, T-TRF-UNIT-01, T-TRF-UI-01, T-TRF-UI-02, T-TRF-UI-03, T-HST-UI-04, T-TX-E2E-02 | **Pass** (S2-03, #68); AC-TX-15 by T-FUND-API-07 (L7-01) **Pass** |
| **FR-TX-04** | Multi-line split allocation per transaction | BR-01, BR-02 | F-04 | 1 | AC-TX-02, AC-TX-04, AC-TX-12 | T-TX-UNIT-01, T-TX-UNIT-02, T-TX-API-02, T-TX-API-04, T-TX-UI-01, T-TX-E2E-01 | **Pass** |
| **FR-TX-05** | Atomic persistence via database transaction | BR-13 | F-04, F-12 | 1 / 3 | AC-TX-11; AC-VOID-01..04 (Sprint 3) | T-TX-API-04 .. T-TX-API-09 (counts unchanged on every rejection); T-VOID-API-02, T-VOID-API-04 (stored row, lines and balances unchanged on every rejected edit or void) | **Pass** (Sprint 1; Sprint 3 part S3-03 #85) |
| **FR-TX-06** | Composite ownership validation on accounts | BR-04 | F-04 | 1 | AC-TX-09 | T-TX-API-09, T-ADM-API-04, schema DB tests (ownership) | **Pass** |
| **FR-TX-07** | Favorite transactions toggle and viewing (`?favorite=true`) | BR-04, BR-05, BR-13 | F-10 | 2 | AC-FAV-01, AC-FAV-02, AC-FAV-05 | T-FAV-API-01..03, T-FAV-UI-03, T-ADM-API-04, T-FAV-E2E-01 | **Pass** (S2-06, #71; full run at `a8d6b06`, S2-07) |
| **FR-TX-08** | Transaction duplication helper | BR-04 | F-10 | 2 | AC-FAV-03, AC-FAV-04, AC-FAV-06 | T-FAV-UNIT-01, T-FAV-UI-01, T-FAV-UI-02, T-FAV-E2E-01 | **Pass** (S2-06, #71; full run at `a8d6b06`, S2-07) |
| **FR-TX-09** | Debt and loan lifecycle tracking | BR-01, BR-02, BR-03, BR-04, BR-08, BR-09, BR-10, BR-12, BR-13, BR-14, BR-16 | F-08 | 2 | AC-DEBT-01, AC-DEBT-02, AC-DEBT-04..07 (AC-DEBT-03 moved to L7-01, #64) | T-DEBT-API-01, T-DEBT-API-02, T-DEBT-API-04, T-DEBT-UNIT-01, T-DEBT-UI-01, T-DEBT-UI-02, T-DEBT-E2E-01 | **Pass** (S2-04, #69; full run at `a8d6b06`, S2-07); AC-DEBT-03 by T-FUND-API-08 (L7-01) **Pass** in `v0.3.0-rc.1` |
| **FR-TX-10** | Transaction modification and voiding | BR-01, BR-02, BR-04, BR-05, BR-11, BR-13, BR-14, BR-16, BR-17 | F-12 | 3 | AC-VOID-01..06 | T-VOID-UNIT-01, T-VOID-API-01..06, T-VOID-DB-01, T-VOID-UI-01, T-VOID-E2E-01 | **Pass** (S3-03, #85; GREEN `6f52910`) |
| **FR-SUM-01** | Dynamic balance computation from ledger effects | BR-03, BR-04, BR-08 | F-05, F-08 | 1 / 2 | AC-SUM-01, AC-SUM-02, AC-SUM-03, AC-SUM-05; AC-DEBT-01, AC-DEBT-02 (Sprint 2) | T-SUM-UNIT-01..03, T-SUM-API-01..04, T-ACC-API-03; T-DEBT-API-01..02, T-DEBT-E2E-01 (Sprint 2) | **Pass** (Sprint 1; Sprint 2 part in the S2-07 run at `a8d6b06`) |
| **FR-SUM-02** | Consolidated summary API (`GET /api/summary`) | BR-04, BR-05, BR-08 | F-05 | 1 | AC-SUM-01, AC-SUM-02, AC-SUM-06, AC-SUM-07 | T-SUM-API-01, T-SUM-API-02, T-SUM-API-05, T-SUM-UI-01, T-SUM-E2E-01 | **Pass** |
| **FR-SUM-03** | Exclusion of non-income/expense movements | BR-08 | F-05, F-07 | 1 / 2 | AC-SUM-04, AC-ACC-10 | T-SUM-UNIT-04, T-ACC-API-10, T-SUM-API-02, T-SUM-E2E-01; T-TX-API-12, T-TX-E2E-02 (transfers, F-07) | **Pass** |
| **FR-SUM-04** | Periodic financial reports & summaries (charts [Added by Team]) | BR-03, BR-04, BR-05, BR-08 | F-11 | 3 | AC-REP-01..05 (voided case of AC-REP-02 by F-12 AC-VOID-03) | T-REP-UNIT-01..03, T-REP-API-01..04, T-REP-UI-01, T-REP-E2E-01; T-VOID-API-03 (voided transactions leave both reports) | **Pass** (S3-02, #84; voided case S3-03, #85) |
| **FR-HST-01** | Transaction history feed (newest first) | BR-04 | F-05 | 1 | AC-HST-01 | T-HST-API-01, T-HST-UI-01, T-SUM-E2E-01 | **Pass** |
| **FR-HST-02** | Transaction detail retrieval by ID | BR-04 | F-05 | 1 | AC-HST-02 | T-HST-API-02, T-HST-UI-01, T-HST-UI-03 (#59), S1-15 access E2E | **Pass** |
| **FR-HST-03** | Transaction search and date filtering | BR-04, BR-05 | F-09 | 2 | AC-HST-04..08 | T-HST-UNIT-01, T-HST-UNIT-02, T-HST-API-04..09, T-HST-UI-02, T-HST-E2E-01 | **Pass** (S2-05, #70) |
| **FR-HST-04** | Data export in CSV and JSON formats [Added by Team] | BR-03, BR-04, BR-05, BR-17 | F-13 | 3 | AC-EXP-01..06 | T-EXP-UNIT-01..03, T-EXP-API-01..05, T-EXP-UI-01, T-EXP-E2E-01; T-VOL-API-01 (10,000-transaction limit, S3-06) | **Pass** (S3-04, #86; S3-06 final run; #107 / `D-107`) |
| **FR-SYS-01** | Standardized error envelope `{ error: ... }` | — | Platform | 1 | AC-SYS-01 | errors unit tests, client `api()` tests | **Pass** |
| **FR-SYS-02** | System health probe endpoint (`/api/health`) | — | Platform | 1 | AC-SYS-02 | harness API tests (health) | **Pass** |

---

## 2. Feature Traceability Matrix (F-01 through F-14)

| Feature | Name | Sprint | Owner | FRs | BRs | Acceptance Criteria | Tests | Result |
|---|---|---|---|---|---|---|---|---|
| **F-01** | User Authentication & Session Management | **1** | Track A | FR-AUTH-01 .. FR-AUTH-06 | BR-06 | AC-AUTH-01 .. AC-AUTH-08 | T-AUTH-UNIT-01..03, T-AUTH-API-01..04, T-AUTH-SEC-01, T-AUTH-UI-01, T-AUTH-E2E-01..02 | **Pass** (S1-04 .. S1-08) |
| **F-02** | Administrator User Management | **1** | Track A | FR-ADM-01 .. FR-ADM-04 | BR-05, BR-06, BR-07 | AC-ADM-01 .. AC-ADM-05 | T-ADM-UNIT-01, T-ADM-API-01..04, T-ADM-UI-01, T-ADM-E2E-01..02 | **Pass** (S1-04, S1-06 .. S1-08) |
| **F-03** | Account Setup & Opening Balances | **1** | Track B | FR-ACC-01 .. FR-ACC-05 | BR-03, BR-04, BR-08, BR-12 | AC-ACC-01 .. AC-ACC-11 | T-ACC-API-01..10, T-ACC-SEED-01, T-ACC-UI-01..03, T-ACC-E2E-01 | **Pass** (S1-10, S1-11, S1-14; #60) |
| **F-04** | Transaction Recording & Split Allocations | **1** | Track B | FR-TX-01, FR-TX-02, FR-TX-04, FR-TX-05, FR-TX-06 | BR-01, BR-02, BR-03, BR-04, BR-09, BR-10, BR-11, BR-13 | AC-TX-01 .. AC-TX-12 | T-TX-UNIT-01..06, T-TX-API-01..10, T-MONEY-UNIT-01..02, T-TX-UI-01..03, T-TX-E2E-01 | **Pass** (S1-10, S1-12, S1-14; #60) |
| **F-05** | Financial Summary & Transaction History | **1** | Track B | FR-SUM-01 .. FR-SUM-03, FR-HST-01, FR-HST-02 | BR-03, BR-04, BR-05, BR-08 | AC-SUM-01 .. AC-SUM-07, AC-HST-01 .. AC-HST-03 | T-SUM-UNIT-01..04, T-SUM-API-01..05, T-HST-API-01..03, T-SUM-UI-01, T-HST-UI-01, T-HST-UI-03 (#59), T-SUM-E2E-01 | **Pass** (S1-10, S1-13, S1-14; #59) |
| **F-06** | Custom Account & Category Management | 2 | Track B (Harit) | FR-ACC-02, FR-ACC-03, FR-ACC-06 | BR-03, BR-04, BR-12, BR-15, BR-16 | AC-ACC-12..23 | T-ACC-UNIT-01, T-ACC-API-11..21, T-ACC-DB-01, T-ACC-UI-04, T-ACC-UI-05, T-ACC-E2E-02 | **Pass** (S2-02, #67; AC-ACC-23 in the #73 follow-up) |
| **F-07** | Internal Account Transfers | 2 | Track B (Harit) | FR-TX-03, FR-SUM-03 | BR-01 .. BR-04, BR-08 .. BR-11, BR-13, BR-16 | AC-TX-13, AC-TX-14, AC-TX-16..19 (AC-TX-15 → L7-01) | T-TX-API-11, T-TX-API-12, T-TX-API-14, T-TRF-UNIT-01, T-TRF-UI-01, T-TRF-UI-02, T-TRF-UI-03, T-HST-UI-04, T-TX-E2E-02 | **Pass** (S2-03, #68) |
| **F-08** | Debt & Receivable Lifecycle (Lending & Borrowing) | 2 | Track A (Jirawat) | FR-TX-09, FR-ACC-02, FR-TX-01, FR-TX-02, FR-SUM-01 | BR-01 .. BR-04, BR-08 .. BR-10, BR-12, BR-13, BR-16 | AC-DEBT-01, AC-DEBT-02, AC-DEBT-04..07 (AC-DEBT-03 → L7-01) | T-DEBT-API-01, T-DEBT-API-02, T-DEBT-API-04, T-DEBT-UNIT-01, T-DEBT-UI-01, T-DEBT-UI-02, T-DEBT-E2E-01 | **Pass** (S2-04, #69; full run at `a8d6b06`, S2-07) |
| **F-09** | Transaction Search, Filtering & Sorting | 2 | Track A (Jirawat) | FR-HST-03 | BR-04, BR-05 | AC-HST-04..08 | T-HST-UNIT-01, T-HST-UNIT-02, T-HST-API-04..09, T-HST-UI-02, T-HST-E2E-01 | **Pass** (S2-05, #70) |
| **F-10** | Favorite & Duplicate Transactions | 2 | Track A (Jirawat) | FR-TX-07, FR-TX-08 | BR-04, BR-05, BR-13 | AC-FAV-01..06 | T-FAV-API-01..03, T-FAV-UNIT-01, T-FAV-UI-01..03, T-FAV-E2E-01, T-ADM-API-04 | **Pass** (S2-06, #71; full run at `a8d6b06`, S2-07) |
| **F-11** | Financial Reports & Periodic Spending Summaries | 3 | Track B (Harit) | FR-SUM-04 | BR-03, BR-04, BR-05, BR-08 | AC-REP-01..05 | T-REP-UNIT-01..03, T-REP-API-01..04, T-REP-UI-01, T-REP-E2E-01 | **Pass** (S3-02, #84) |
| **F-12** | Transaction Editing, Voiding & Audit Corrections | 3 | Track B (Harit) | FR-TX-10, FR-TX-01, FR-TX-02, FR-TX-05 | BR-01, BR-02, BR-04, BR-11, BR-13, BR-14, BR-16, BR-17 | AC-VOID-01..06 | T-VOID-UNIT-01, T-VOID-API-01..06, T-VOID-DB-01, T-VOID-UI-01, T-VOID-E2E-01 | **Pass** (S3-03, #85) |
| **F-13** | Data Export (CSV & JSON) [Added by Team] | 3 | Track A (Jirawat) | FR-HST-04 | BR-03, BR-04, BR-05, BR-17 | AC-EXP-01..06 | T-EXP-UNIT-01..03, T-EXP-API-01..05, T-EXP-UI-01, T-EXP-E2E-01 | **Pass** (S3-04, #86; #107 / `D-107`) |
| **F-14** | User Profile & Security Settings [Added by Team] | 3 | Track A (Jirawat) | FR-AUTH-07, FR-AUTH-06 | BR-06 | AC-PROF-01..06 | T-PROF-API-01..05, T-PROF-SEC-01, T-PROF-UI-01, T-PROF-E2E-01 | **Pass** (S3-05, #87) |

---

## 3. Business Rules (BR) Traceability Matrix

| BR ID | Business Rule | Enforcing FRs | Features | Sprint | Enforcing Layer | Sprint 1 Tests | Result |
|---|---|---|---|---|---|---|---|
| **BR-01** | Allocation lines must sum exactly to the total | FR-TX-01 .. FR-TX-04, FR-TX-09, FR-TX-10 | F-04, F-07, F-08, F-12 | 1 / 2 / 3 | `validateTransaction` (`ledger.ts`) → 400 `ALLOCATION_MISMATCH`; Save disabled in the form | T-TX-UNIT-02, T-TX-UNIT-06, T-TX-API-04, T-TX-UI-01, T-TX-UI-02, S1-15 rejected-case E2E | **Pass** |
| **BR-02** | Total and every line amount > 0 | FR-TX-01 .. FR-TX-04, FR-TX-09, FR-TX-10 | F-04, F-07, F-08, F-12 | 1 / 2 / 3 | zod schema + DB CHECK constraints | T-TX-API-05, schema DB tests (amounts) | **Pass** |
| **BR-03** | Money stored and transmitted as integer satang (THB) | FR-ACC-04, FR-TX-01 .. FR-TX-03, FR-TX-09, FR-SUM-01, FR-SUM-04, FR-HST-04 | F-03 .. F-08, F-11, F-13 | 1 / 2 / 3 | Prisma `Int`, zod `.int()`, client `toSatang` / `formatBaht` | T-MONEY-UNIT-01, T-MONEY-UNIT-02, T-ACC-API-07, T-TX-API-05, T-ACC-UI-01 | **Pass** |
| **BR-04** | A user can access only their own records (other user's = 404) | FR-ACC-01, FR-ACC-04, FR-TX-01, FR-TX-02, FR-TX-06, FR-SUM-01, FR-SUM-02, FR-HST-01, FR-HST-02 (+ later FRs) | F-03 .. F-13 | 1 / 2 / 3 | `userId` filter on every query, `assertOwned`, composite FKs `(id, userId)` | T-ACC-API-02, T-ACC-API-08, T-TX-API-09, T-SUM-API-05, T-HST-API-01, T-HST-API-02, T-ADM-API-04, ownership unit tests, schema DB tests, S1-15 access E2E | **Pass** |
| **BR-05** | Administrator cannot access any financial data (403) | FR-ADM-01, FR-ADM-04, FR-SUM-02 | F-02, F-05 | 1 | `requireRole("USER")` on financial routes; admin routes select only identity fields | T-ADM-API-01, T-ADM-API-04, T-ACC-API-09, T-TX-API-10, T-HST-API-03, T-ADM-E2E-01, S1-15 access E2E | **Pass** |
| **BR-06** | Disabled user blocked at login (403) and on next request (401) | FR-AUTH-01, FR-AUTH-04, FR-ADM-02 | F-01, F-02 | 1 | login check + `requireUser` per-request `isEnabled` | T-AUTH-API-01, T-AUTH-API-04, T-AUTH-UNIT-01, T-ADM-API-02, T-ADM-API-04, T-ADM-E2E-02 | **Pass** |
| **BR-07** | Administrator cannot disable own account (400) | FR-ADM-02, FR-ADM-03 | F-02 | 1 | `assertCanChangeEnabled` → 400 `SELF_DISABLE_NOT_ALLOWED`; button disabled in UI | T-ADM-UNIT-01, T-ADM-API-03, T-ADM-UI-01, T-ADM-E2E-01 | **Pass** |
| **BR-08** | Transfers, borrowing, repayments and opening balances never count as income or expense | FR-ACC-04, FR-ACC-05, FR-TX-03, FR-TX-09, FR-SUM-01 .. FR-SUM-04 | F-03, F-04, F-05, F-07, F-08, F-11 | 1 / 2 / 3 | `computeBalances` / `summarize` (`ledger.ts`) | T-SUM-UNIT-03, T-SUM-UNIT-04, T-ACC-API-10, T-SUM-API-02, T-SUM-E2E-01 | **Pass** |
| **BR-09** | Payment source CASH/LOAN_TAKEN; Receive source CASH | FR-TX-01 .. FR-TX-03, FR-TX-09 | F-04, F-07, F-08 | 1 / 2 | `validateTransaction` → 400 `INVALID_ACCOUNT_TYPE`; form offers only allowed sources | T-TX-UNIT-03, T-TX-API-06, form component tests | **Pass** |
| **BR-10** | Allowed line types per Payment / Receive | FR-TX-01 .. FR-TX-03, FR-TX-09 | F-04, F-07, F-08 | 1 / 2 | `validateTransaction` → 400 `INVALID_ACCOUNT_TYPE`; form offers only allowed lines | T-TX-UNIT-04, T-TX-API-07, form component tests | **Pass** |
| **BR-11** | Source account cannot be one of its own lines | FR-TX-01 .. FR-TX-03, FR-TX-10 | F-04, F-07, F-12 | 1 / 2 / 3 | `validateTransaction` → 400 `VALIDATION_ERROR`; source removed from line options | T-TX-UNIT-05, T-TX-UNIT-06, T-TX-API-08, form component tests | **Pass** |
| **BR-12** | Opening balances only on CASH, LOAN_TAKEN, LOAN_GIVEN | FR-ACC-04, FR-ACC-06, FR-TX-09 | F-03, F-06, F-08 | 1 / 2 | route check → 400 `INVALID_ACCOUNT_TYPE` + DB CHECK constraint | T-ACC-API-06, schema DB tests (accounts) | **Pass** |
| **BR-13** | A transaction is saved all-or-nothing | FR-TX-01 .. FR-TX-03, FR-TX-05, FR-TX-09, FR-TX-10 | F-04, F-07, F-08, F-12 | 1 / 2 / 3 | one `prisma.$transaction` for transaction + lines | T-TX-API-04 .. T-TX-API-10 (counts unchanged after every rejection) | **Pass** |
| **BR-14** | A new transaction cannot overdraw a CASH account (L7-01); nor can an edit or void (F-12) | FR-TX-01 .. FR-TX-03, FR-TX-09, FR-TX-10 | F-04 (+ F-07, F-08, F-10 save path), F-12 | Lab 7 / 3 | `checkCashFunds` in the save transaction, decreased CASH rows locked in id order → 400 `INSUFFICIENT_FUNDS`; `checkCashCorrection` for edits and voids | T-FUND-UNIT-01..03, T-FUND-API-01..09, T-FUND-UI-01; T-VOID-UNIT-01, T-VOID-API-04, T-VOID-API-05, T-VOID-UI-01; T-CONC-API-01, T-CONC-API-04 (parallel writes, S3-06) | **Pass** (L7-01, #64; released `v0.3.0-rc.1`, live-checked; corrections S3-03, #85) |
| **BR-15** | Account type/subtype fixed once a transaction uses it | FR-ACC-06 | F-06 | 2 | route check → 400 `CANNOT_CHANGE_ACCOUNT_TYPE_WITH_TRANSACTIONS` | T-ACC-API-16, T-ACC-UI-05 (type change not offered once used) | **Pass** (#67; UI part in the #73/#74 follow-up) |
| **BR-16** | Archived accounts take no new transactions or opening balance; archive only at balance 0 (CASH/LOAN) | FR-ACC-06 | F-06 | 2 | `ACCOUNT_ARCHIVED` in transactions and opening-balance routes; `ACCOUNT_NOT_EMPTY` | T-ACC-API-17, T-ACC-API-18, T-ACC-E2E-02; T-CONC-API-03 (archive vs. a parallel transfer, S3-06) | **Pass** (#67; race fixed in #101) |
| **BR-17** | A voided transaction stays in history but counts for no balance, summary or report; it cannot be edited, voided again or starred; it still uses its accounts | FR-TX-10, FR-SUM-01, FR-SUM-04, FR-HST-01 | F-12 (+ F-05, F-09, F-10, F-11) | 3 | `computeBalances` skips voided rows; `voidedAt: null` in `transactionQuery.ts` and `reports.routes.ts`; 400 `TRANSACTION_VOIDED` | T-VOID-UNIT-01, T-VOID-API-03, T-VOID-DB-01, T-VOID-UI-01, T-VOID-E2E-01, `transactionQuery` unit test; T-CONC-API-02 (parallel voids, S3-06) | **Pass** (S3-03, #85) |

---

## 4. Theme 7 Brief Item Compliance Matrix

### 4.1 Brief items

| Brief Ref | Topic / Requirement Area | In / Out | Mapped Specification | Sprint | Evidence | Result |
|---|---|---|---|---|---|---|
| **T7-AUTH** | User accounts & credential-based authentication | In | FR-AUTH-01 .. FR-AUTH-06, F-01 | 1 | T-AUTH-API-01..04, T-AUTH-E2E-01..02 | **Pass** |
| **T7-ISOL** | Private multi-user platform (financial isolation) | In | FR-ADM-04, BR-04, BR-05, DL-04..06 | 1 | T-ADM-API-04, T-SUM-API-05, S1-15 access E2E | **Pass** |
| **T7-ROLES** | Role-based access (User vs Admin) | In | FR-ADM-01 .. FR-ADM-04, F-02 | 1 | T-ADM-API-01..04, T-ADM-E2E-01..02 | **Pass** |
| **T7-ACCTS** | Accounts & categories (Cash, Card, Debt, Income, Expense) | In | FR-ACC-01 .. FR-ACC-03, FR-ACC-06, F-03, F-06 | 1 / 2 | T-ACC-API-01, T-ACC-SEED-01 (seeded set); T-ACC-API-11..21, T-ACC-E2E-02 (account management, Sprint 2) | **Pass** |
| **T7-OPEN** | Opening balances with opening dates | In | FR-ACC-04, FR-ACC-05, BR-08, BR-12, F-03 | 1 | T-ACC-API-03..10, T-ACC-E2E-01 | **Pass** |
| **T7-DATE** | Transaction dates on every entry | In | FR-TX-01, FR-TX-02, F-04 | 1 | T-TX-API-01, T-TX-API-05 (date validation), T-TX-UI-03 (date error shown on the field, #60) | **Pass** |
| **T7-LOG** | Transaction logging (Payment and Receive) | In | FR-TX-01, FR-TX-02, BR-01, BR-02, BR-09 .. BR-13, F-04 | 1 | T-TX-UNIT-01..06, T-TX-API-01..10, T-TX-E2E-01 | **Pass** |
| **T7-SPLIT** | Split allocations; lines equal total | In | FR-TX-04, BR-01, BR-02, F-04 | 1 | T-TX-UNIT-02, T-TX-API-02, T-TX-API-04, T-TX-UI-01, S1-15 rejected-case E2E | **Pass** |
| **T7-DEBT** | Outstanding loans and credit-card debt | In | Card debt: FR-SUM-02, F-05 (Sprint 1); loans: FR-TX-09, F-08 (Sprint 2) | 1 / 2 | T-SUM-API-03, T-SUM-E2E-01; T-DEBT-API-01, 02, 04, T-DEBT-UI-01, T-DEBT-E2E-01 (loans, Sprint 2) | **Pass** (overdraft case AC-DEBT-03 → L7-01) |
| **T7-BAL** | Balances & category summaries | In | FR-SUM-01 .. FR-SUM-03, BR-08, F-05 | 1 | T-SUM-UNIT-01..04, T-SUM-API-01..05, T-SUM-UI-01, T-SUM-E2E-01 | **Pass** |
| **T7-HIST** | Transaction history and detail | In | FR-HST-01, FR-HST-02, F-05 | 1 | T-HST-API-01..03, T-HST-UI-01, T-HST-UI-03 (note wrapping, #59) | **Pass** |
| **T7-XFER** | Transfers between own accounts *(Later sprints)* | In | FR-TX-03, F-07 | 2 | T-TX-API-11, 12, 14, T-TRF-UI-01..03, T-TX-E2E-02 | **Pass** (overdraft case AC-TX-15 → L7-01) |
| **T7-DUP** | Duplicate transaction *(Later sprints)* | In | FR-TX-08, F-10 | 2 | T-FAV-UNIT-01, T-FAV-UI-01..02, T-FAV-E2E-01 | **Pass** |
| **T7-FAV** | Mark and view favorites *(Later sprints)* | In | FR-TX-07, F-10 | 2 | T-FAV-API-01..03, T-FAV-UI-03, T-FAV-E2E-01 | **Pass** |
| **T7-FILT** | Filter and search transactions *(Later sprints)* | In | FR-HST-03, F-09 | 2 | T-HST-API-04..09, T-HST-UI-02, T-HST-E2E-01 | **Pass** |
| **T7-CORR** | Transaction corrections *(Later sprints)* | In | FR-TX-10, F-12 | 3 | T-VOID-UNIT-01, T-VOID-API-01..06, T-VOID-DB-01, T-VOID-UI-01, T-VOID-E2E-01 | **Pass** (S3-03, #85) |
| **T7-REPT** | Reports and category spending summaries *(Later sprints)* | In | FR-SUM-04, F-11 | 3 | T-REP-UNIT-01..03, T-REP-API-01..04, T-REP-UI-01, T-REP-E2E-01 | **Pass** (S3-02, #84) |
| **T7-EXCL-1** | Period / shared budgets | **Out** | SRS §2.2 Exclusion 1 | — | N/A (excluded) | — |
| **T7-EXCL-2** | Automatic recurring transactions | **Out** | SRS §2.2 Exclusion 2 | — | N/A (excluded) | — |
| **T7-EXCL-3** | Bank integration | **Out** | SRS §2.2 Exclusion 3 | — | N/A (excluded) | — |

### 4.2 Team-added capabilities & scope decisions

| Ref | Topic | Classification | Mapped Specification | Sprint / Justification | Evidence |
|---|---|---|---|---|---|
| **T7-TEAM-01** | Data export (CSV, JSON) | Team Addition | FR-HST-04, F-13 | Sprint 3 (DL-09) | T-EXP-UNIT-01..03, T-EXP-API-01..04, T-EXP-UI-01, T-EXP-E2E-01 (**Pass**, S3-04 #86; S3-06 final run) |
| **T7-TEAM-02** | Self-service password change | Team Addition | FR-AUTH-07, F-14 | Sprint 3 (DL-09) | T-PROF-API-01..05, T-PROF-SEC-01, T-PROF-UI-01, T-PROF-E2E-01 (**Pass**, S3-05 #87; S3-06 final run) |
| **T7-TEAM-03** | Visual spending charts in F-11 | Team Addition | FR-SUM-04, F-11 | Sprint 3 (DL-09) | T-REP-UI-01, T-REP-E2E-01 (**Pass**, S3-02 #84) |
| **T7-TEAM-04** | Receipt photo uploads | Scope Boundary | SRS §2.2 Exclusion 4 | Excluded (DL-08) | N/A |
| **T7-TEAM-05** | Multi-currency | Scope Boundary | SRS §2.2 Exclusion 5 | Excluded (THB satang only) | N/A |

---

## 5. Non-Functional Requirements (NFR) Traceability Matrix

| NFR ID | Requirement | Measurable Target | Mechanism | Evidence | Result |
|---|---|---|---|---|---|
| **NFR-SEC-01** | Password security | bcrypt cost ≥ 10; no plaintext in DB or responses | `bcryptjs` in `seedData.ts`, `auth.routes.ts` | T-AUTH-UNIT-03, T-AUTH-SEC-01 | **Pass** |
| **NFR-SEC-02** | Session security | HTTP-only, SameSite=Lax, 24 h absolute expiry | `session.ts`, `requireUser` (`loginAt`) | T-AUTH-UNIT-01, T-AUTH-UNIT-02, T-AUTH-API-01, T-AUTH-API-03 | **Pass** |
| **NFR-SEC-03** | Anti-enumeration & tenant isolation | Other user's record → 404, identical to a missing id | `assertOwned`, composite FKs | T-ACC-API-08, T-TX-API-09, T-HST-API-02, T-ADM-API-04 (S3-06: cross-user edit, void, rename, archive, delete, reports, exports), T-VOID-API-06, T-EXP-API-04 | **Pass** |
| **NFR-SEC-04** | Role-based access enforcement | Wrong role → 403 on every protected route | `requireRole` middleware | T-ADM-API-04 (S3-06: every protected route in the System SDS endpoint map), T-ACC-API-09, T-TX-API-10, T-HST-API-03, requireRole unit tests | **Pass** |
| **NFR-PERF-01** | API response latency | p95 < 200 ms read, < 250 ms write, < 500 ms auth (up to 50 requests in flight) | Prisma queries; write transactions with `WRITE_TRANSACTION_OPTIONS` | T-PERF-BENCH-01 (`server/test/perf/bench.ts`, 9 Dec, local laptop, 1,000 transactions): 1 in flight — all PASS (reads 12–29 ms, writes 26–46 ms, login 67 ms); 10 in flight — PASS except login 753 ms; 50 in flight — reads 160–342 ms (1 of 3 PASS), writes 382–1,217 ms, login 6,856 ms; 0 errors at every load (T-CONC-API-04) | **Fail** at the SRS load (TD-7, TD-8) |
| **NFR-PERF-02** | Database query performance | < 50 ms up to 100k records | Indexes `(userId, name)`, `(userId, date)`, `transactionId`, `accountId` | T-DB-INDEX-01 (`server/test/perf/db-index.ts`, 100,000 transactions, median of 5): history page 31 ms, month filter 27 ms, one transaction 4 ms, account by name 1 ms — PASS (history uses `Transaction_userId_date_idx`); account filter 56 ms, 12-month report 147 ms, all balances 452 ms — FAIL; T-VOL-API-01 (no errors at 10,000) | **Fail** (4 of 7 queries meet the target; TD-7, TD-9) |
| **NFR-REL-01** | Data persistence across restarts | 100% of data survives restart | Cloud SQL (managed PostgreSQL); additive migrations | T-REL-E2E-01: data written before the final release read back after the redeploy (release step) | **Pass** (marker transaction #24 and alice's balances unchanged after the `v1.0.0` redeploy, 10 Dec, and after the `v1.0.1` redeploy, 11 Dec; `evidence.md` §6) |
| **NFR-REL-02** | Transactional atomicity | 0 partial writes | `prisma.$transaction` | T-TX-API-04 .. T-TX-API-09 | **Pass** |
| **NFR-REL-03** | Satang accuracy | 0 satang error | integer satang; text-based `toSatang` | T-MONEY-UNIT-01, T-MONEY-UNIT-02, T-SUM-UNIT-02, T-SUM-API-02 | **Pass** |
| **NFR-COMP-01** | Browser compatibility | Chrome, Firefox, Edge | Playwright projects | Chromium: all E2E (17 / 17, S3-06 final run, and in CI); Firefox / Edge: not run | **Partial** |
| **NFR-COMP-02** | Viewport responsiveness | 360 px – 1920 px without sideways scroll | Bootstrap grid, wrapping header (#102), scrolling table boxes | T-E2E-RESPONSIVE-01 (every user and admin page at 360 and 1920 px; local and CI), T-HST-UI-03 (#59) | **Pass** (S3-06) |
| **NFR-COMP-03** | Currency presentation | THB with two decimals; exact satang conversion | `client/src/lib/money.ts` | T-MONEY-UNIT-01, T-MONEY-UNIT-02, T-SUM-UI-01 | **Pass** |
| **NFR-MAINT-01** | Code quality & static typing | 0 TS / ESLint / Prettier errors | strict TS, ESLint, Prettier | `npm run lint`, `npm run format:check`, `typecheck` | **Pass** |
| **NFR-MAINT-02** | Automated test coverage | 100% pass; BR-01 .. BR-13 covered | Vitest + Playwright | §3 (every BR has passing tests); `npm test`, `npm run test:e2e` | **Pass** |

---

## 6. Test index (where each Sprint 1 test lives)

| Test IDs | File |
|---|---|
| T-AUTH-UNIT-01..03, T-AUTH-SEC-01 (config part) | `server/test/unit/auth.unit.test.ts` |
| T-AUTH-API-01..04, T-AUTH-SEC-01 | `server/test/api/auth.api.test.ts` |
| T-ADM-UNIT-01 | `server/test/unit/admin.unit.test.ts` |
| T-ADM-API-01..03 | `server/test/api/admin.api.test.ts` |
| T-ADM-API-04 | `server/test/api/access.api.test.ts` |
| T-ACC-API-01..10, T-ACC-SEED-01 | `server/test/api/accounts.api.test.ts` |
| T-ACC-API-11..21, T-ACC-DB-01 (F-06) | `server/test/api/accountManagement.api.test.ts` |
| T-ACC-UNIT-01 (F-06) | `server/test/unit/accounts.unit.test.ts` |
| T-TX-UNIT-01..06 | `server/test/unit/validateTransaction.unit.test.ts` |
| T-TX-API-01..10 | `server/test/api/transactions.api.test.ts` |
| T-SUM-UNIT-01..04 | `server/test/unit/ledger.unit.test.ts` |
| T-SUM-API-01..05 | `server/test/api/summary.api.test.ts` |
| T-HST-API-01..03 | `server/test/api/history.api.test.ts` |
| T-HST-UNIT-01 (F-09) | `server/test/unit/transactionQuery.unit.test.ts` |
| T-HST-API-04..09 (F-09) | `server/test/api/historySearch.api.test.ts` |
| T-FAV-API-01..03 (F-10) | `server/test/api/favorites.api.test.ts` |
| schema DB tests (amounts, ownership, accounts, unique names) | `server/test/api/schema.db.test.ts` |
| harness / errors / ownership / requireRole tests | `server/test/api/harness.api.test.ts`, `server/test/unit/{errors,ownership,requireRole}.unit.test.ts` |
| T-AUTH-UI-01 | `client/test/auth.test.tsx` |
| T-ADM-UI-01 | `client/test/adminUsers.test.tsx` |
| T-ACC-UI-01..03 | `client/test/openingBalance.test.tsx` |
| T-ACC-UI-04 (F-06) | `client/test/newAccount.test.tsx` |
| T-ACC-UI-05 (F-06) | `client/test/accountsPage.test.tsx` |
| T-MONEY-UNIT-01..02 | `client/test/money.test.ts` |
| T-TX-UI-01..03, form component tests | `client/test/transactionForm.test.tsx` |
| T-SUM-UI-01 | `client/test/dashboard.test.tsx` |
| T-HST-UI-01, T-HST-UI-02 (F-09), T-HST-UI-03, T-HST-UI-04 (F-07) | `client/test/history.test.tsx` |
| T-HST-UNIT-02 (F-09) | `client/test/dateRanges.test.ts` |
| T-FAV-UNIT-01 (F-10) | `client/test/duplicate.test.ts` |
| T-FAV-UI-01..03 (F-10) | `client/test/favorites.test.tsx` |
| T-TX-API-11, 12, 14 (F-07) | `server/test/api/transfers.api.test.ts` |
| T-TRF-UNIT-01 (F-07) | `client/test/transfers.test.ts` |
| T-TRF-UI-01..03 (F-07) | `client/test/transferForm.test.tsx` |
| T-DEBT-API-01, 02, 04 (F-08) | `server/test/api/loans.api.test.ts` |
| T-DEBT-UNIT-01 (F-08) | `client/test/loans.test.ts` |
| T-DEBT-UI-01..02 (F-08) | `client/test/loansPage.test.tsx` |
| client `api()` tests, route-guard tests | `client/test/apiClient.test.ts`, `client/test/RequireRole.test.tsx` |
| T-AUTH-E2E-01..02, T-ADM-E2E-01..02 | `e2e/auth-admin.spec.ts` |
| T-ACC-E2E-01, T-TX-E2E-01, T-SUM-E2E-01, rejected-case E2E, access E2E | `e2e/demo-journey.spec.ts` |
| T-ACC-E2E-02 (F-06) | `e2e/account-management.spec.ts` |
| T-TX-E2E-02 (F-07) | `e2e/transfers.spec.ts` |
| T-REP-UNIT-01..03 (F-11) | `server/test/unit/reports.unit.test.ts` |
| T-REP-API-01..04 (F-11) | `server/test/api/reports.api.test.ts` |
| T-REP-UI-01 (F-11) | `client/test/reports.test.tsx` |
| T-REP-E2E-01 (F-11) | `e2e/reports.spec.ts` |
| T-DEBT-E2E-01 (F-08) | `e2e/loans.spec.ts` |
| T-HST-E2E-01 (F-09) | `e2e/history-search.spec.ts` |
| T-FAV-E2E-01 (F-10) | `e2e/favorites.spec.ts` |
| T-VOID-UNIT-01 (F-12) | `server/test/unit/voids.unit.test.ts` |
| T-VOID-API-01..06 (F-12) | `server/test/api/voids.api.test.ts` (PUT/DELETE also in `server/test/api/access.api.test.ts`) |
| T-VOID-DB-01 (F-12) | `server/test/api/voidMigration.db.test.ts` |
| T-VOID-UI-01 (F-12) | `client/test/voids.test.tsx` |
| T-VOID-E2E-01 (F-12) | `e2e/edit-void.spec.ts` |
| T-CONC-API-01…04 (S3-06, parallel writes) | `server/test/api/concurrency.api.test.ts` |
| T-VOL-API-01 (S3-06, 10,000 transactions) | `server/test/api/volume.api.test.ts` |
| T-E2E-RESPONSIVE-01 (S3-06, NFR-COMP-02) | `e2e/responsive.spec.ts` |
| T-PERF-BENCH-01, T-DB-INDEX-01 (S3-06, NFR-PERF-01/02; run by hand) | `server/test/perf/bench.ts`, `server/test/perf/db-index.ts` |
| T-EXP-UNIT-01..03 (F-13) | `server/test/unit/export.unit.test.ts` |
| T-EXP-API-01..05 (F-13) | `server/test/api/export.api.test.ts` (export routes also in `server/test/api/access.api.test.ts`) |
| T-EXP-UI-01 (F-13) | `client/test/history.test.tsx`, `client/test/dashboard.test.tsx` |
| T-EXP-E2E-01 (F-13) | `e2e/export.spec.ts` |
| T-PROF-API-01..05, T-PROF-SEC-01 (F-14) | `server/test/api/profile.api.test.ts` (change-password also in `server/test/api/access.api.test.ts`) |
| T-PROF-UI-01 (F-14) | `client/test/profile.test.tsx` |
| T-PROF-E2E-01 (F-14) | `e2e/profile-password.spec.ts` |
