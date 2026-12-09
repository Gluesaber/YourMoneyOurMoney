# Sprint 3 — Integration and System Test Record (S3-06)

> **Integrated code:** `Sprint-3/staging` @ `bf3d0ef` (2026-12-09, after PRs #101 and #102). Times are Asia/Bangkok (UTC+7).
> **Earlier accepted releases:** Sprint 1 `v0.1.0` (`d2be6e7`), re-accepted in Lab 6 UAT on `main` @ `0731479`; Sprint 2
> `v0.2.0` (`cd90cb6`); Sprint 3 candidates `v0.3.0-rc.1` (`65538ae`) and `v0.3.0-rc.2` (`591dc15`).

## 1. What is integrated

| Work | Issue | PR → merge | Author / reviewer | Merged |
|---|---|---|---|---|
| Sprint 3 contracts F-11…F-14 (v0.1 → v0.2 after review) | #83 | #89 → `24f8ab6` | Harit / Jirawat (changes requested, then approved) | 23 Nov 17:57 |
| F-11 financial reports | #84 | #90 → `943b463` | Harit / Jirawat | 24 Nov 01:39 |
| Lab 7 L7-01 BR-14 no Cash overdraft (contract, code, release record) | #64 | #91, #92, #94 | Harit / Jirawat | 24 Nov |
| F-12 transaction editing and voiding | #85 | #98 → `8e18ab4` | Harit / Jirawat (changes requested, then approved) | 3 Dec 14:00 |
| F-13 data export (CSV and JSON) | #86 | #99 → `fb847e4` | Jirawat / Harit (changes requested, then approved) | 3 Dec 14:33 |
| F-14 self-service password change | #87 | #100 → `e177d30` | Jirawat / Harit (changes requested, then approved) | 3 Dec 14:56 |
| UI update (Warm Paper theme, 360 px header) | — (register CR-15) | #102 → `873051e` | Jirawat / Harit | 9 Dec 22:09 |
| Sprint 3 hardening: access, concurrency, volume, CI E2E, measurements | #88 | #101 → `bf3d0ef` | Harit / Jirawat | 9 Dec 22:18 |

Every feature PR was reviewed by the other member before merging; four of them were sent back once with changes
requested (#89, #98, #99, #100), and the fixes were made test-first where they changed behaviour.

## 2. Automated results on the integrated code

Full regression on `bf3d0ef`: server, client and E2E suites, lint, format, both type checks and the client build — 0 failed,
0 skipped. Counts, per-file tables and how to reproduce: `test-results.md`. CI on PR #101 (run 48333511118): `e2e` 17 / 17,
`test-and-docker` pass.

## 3. Cross-feature checks

| Check | Features | Verified by | Result |
|---|---|---|---|
| Voided transactions leave balances, summary, both reports, the default history and the CSV export, but stay in the JSON backup | F-12 × F-05, F-09, F-11, F-13 | T-VOID-API-03, T-EXP-API-02, T-EXP-API-03 | Pass |
| An edit or void can never overdraw a Cash account | F-12 × L7-01 (BR-14) | T-VOID-API-04, T-VOID-API-05 | Pass |
| An edit may keep an archived account it already uses, but not add one | F-12 × F-06 (BR-16) | T-VOID-API-02 | Pass |
| A transfer into a Wallet while the Wallet is archived never leaves an archived account holding money | F-07 × F-06 (BR-16) | T-CONC-API-03 | Pass (fixed in #101, TD-6) |
| Parallel payments from one Bank: exactly the affordable ones are saved; never a 500 | F-04 × L7-01 | T-CONC-API-01, T-CONC-API-04 | Pass (fixed in #101, CR-13) |
| Balances, summary, reports, exports and a BR-14 payment work with 10,000 transactions | F-04, F-05, F-11, F-13 | T-VOL-API-01 | Pass (fixed in #101, CR-14) |
| The JSON backup's balances match `GET /api/accounts` | F-13 × F-05 | T-EXP-API-03 | Pass |
| Transfers, loans and opening balances never count as income or expense in any view | F-07, F-08 × F-05, F-11 | T-REP-API-02, T-SUM-UNIT-03 | Pass |
| A password change ends the user's other sessions; the admin still cannot reach financial data | F-14 × F-01, F-02 | T-PROF-API-*, T-ADM-API-04 | Pass |
| Every protected route refuses anonymous (401), wrong role (403), disabled users (401) and other users' records (404) | all | T-ADM-API-04 (S3-06 extension) | Pass |
| Every page works at 360 px and 1920 px without sideways scroll | all pages, UI update #102 | T-E2E-RESPONSIVE-01 | Pass (fixed by #102, CR-12) |
| Sprint 1 demo journey and every Sprint 2 journey still pass | F-03…F-10 | `e2e/demo-journey.spec.ts` and the Sprint 2 specs | Pass |

## 4. Manual cross-checks (each member checks the other's features)

Run on 10 Dec 2026, before the release PR, on `Sprint-3/staging` @ `6e7517a` locally (dev database, seeded demo users),
by hand in the browser. The race and volume fixes of S3-06 cannot be checked by hand; T-CONC-API-01…04 and T-VOL-API-01
cover them (§3).

| Member | Checks | Result |
|---|---|---|
| Harit (checks Jirawat's work) | F-13: History **Export CSV** with a filter, with and without **Show voided**, and Dashboard **Download backup (JSON)** (balances match Accounts, voided transaction included, no `passwordHash` or `userId`); F-14 as bob: wrong current password and mismatched confirmation refused, change saved, the Incognito session is logged out, old password refused and new one accepted; UI update: every user and admin page at 360 px and 1920 px | **Pass** |
| Jirawat (checks Harit's work) | F-11: monthly report and expense breakdown with a transfer, a loan and an opening balance that do not count; F-12: edit a card purchase (dashboard follows), void of a spent salary refused ("This would overdraw Bank."), void of a small payment with confirmation (badge, hidden from History until **Show voided**); S3-06: archiving a Wallet that holds money refused, an archived category kept on an old transaction as "(Archived)" | **Pass** |

## 5. Changes made during integration

| Change | Why | Where |
|---|---|---|
| Account rows locked before every check; archive and opening balance in one locked transaction | Archive race found in review of #98 and reproduced by T-CONC-API-03 (TD-6) | #101 |
| `WRITE_TRANSACTION_OPTIONS` (30 s wait and timeout) for every write transaction | 500 under 50 parallel writes (CR-13) | #101 |
| Flat queries in `loadLedger`, report lines and both exports | Failures from about 10,000 transactions (CR-14) | #101 (`export.routes.ts` is Track A code, reviewed by Jirawat) |
| `.dockerignore` excludes `**/.env.*` | TD-4 | #101 |
| CI `e2e` job | TD-1 | #101 |
| Header wraps on narrow screens | 360 px overflow found by T-E2E-RESPONSIVE-01 (CR-12) | #102 |
| Test setups fund Bank before paying; exact `New password` locator | BR-14 and a strict-mode locator broke tests that had only run without a database | #99 `b507ccf`, #100 `bcdc84c` |

## 6. Defects and known limitations

No defect is open. CR-12…CR-14 were found and fixed during integration and go out with the final release. Remaining
technical debt: TD-3 (smoke test does not log in), TD-5 (test files in the image), TD-7 (balances recomputed from every
transaction: NFR-PERF-01/02 miss their targets at the SRS load), TD-8 (simultaneous logins queue on bcrypt), TD-9 (history
account filter 56 ms at 100,000 transactions). Details and next actions: `docs/change-register.md`.
