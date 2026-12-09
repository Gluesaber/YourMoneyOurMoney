# Sprint 3 — Final Delivery Evidence and Index

> Source for the Sprint 3 parts of the Final Delivery PDF and an index of where they live in the repository.
> **Code tested:** `Sprint-3/staging` @ `bf3d0ef` (see `test-results.md`) · **Final release:** recorded in §6 after the
> release PR is merged and deployed · Times are Asia/Bangkok (UTC+7).

## 1. Index

| Final Delivery part | Where |
|---|---|
| A — completion table, cross-feature behaviour | §2 below; `integration.md` §3 |
| B — process: contracts before code, reviews, staging, releases, two Issue/PR chains | §3, §4 below; `integration.md` §1 |
| C — requirements and verification | `docs/srs.md`, `docs/features.md`, `docs/system-sds.md`, the contracts in `docs/sprints/sprint-1…3/`, `docs/traceability.md` (incl. §5 NFR results) |
| D — tests, defects, debt, setup | `test-results.md`; `docs/change-register.md`; `README.md` |

## 2. Sprint 3 completion table

| Work | Contract and AC | Tests (RED → GREEN) | PR | Status |
|---|---|---|---|---|
| F-11 reports (Harit) | `F-11-reports.md` v0.2, AC-REP-01…05 | T-REP-UNIT-01…03, T-REP-API-01…04, T-REP-UI-01, T-REP-E2E-01 (`bb73c8d` → `6d1b5af`) | #90 | Done; in `v0.3.0-rc.1` |
| L7-01 BR-14 no Cash overdraft (Harit) | F-04 v1.1, AC-FUND-01…06 | T-FUND-UNIT-01…03, T-FUND-API-01…09, T-FUND-UI-01 (`6e4405c` → `91b2bcb`) | #91, #92 | Done; in `v0.3.0-rc.1` |
| F-12 edit and void (Harit) | `F-12-edit-void.md` v0.3, AC-VOID-01…06 | T-VOID-UNIT-01, T-VOID-API-01…06, T-VOID-DB-01, T-VOID-UI-01, T-VOID-E2E-01 (`9ba253f` → `6f52910`; review fixes `eac0d20` → `105b595`) | #98 | Done |
| F-13 export (Jirawat) | `F-13-export.md`, AC-EXP-01…06 | T-EXP-UNIT-01…03, T-EXP-API-01…04, T-EXP-UI-01, T-EXP-E2E-01 (`544ef72` → `c73dcf7`) | #99 | Done |
| F-14 password change (Jirawat) | `F-14-password-change.md`, AC-PROF-01…06 | T-PROF-API-01…05, T-PROF-SEC-01, T-PROF-UI-01, T-PROF-E2E-01 (`0f5e166` → `dcca08a`) | #100 | Done |
| S3-06 hardening (Harit) | Issue #88; register TD-1, TD-2, TD-4, TD-6 | T-ADM-API-04 (extended), T-CONC-API-01…04, T-VOL-API-01, T-E2E-RESPONSIVE-01 (`ba1e125`, `3384e1a` → `e5c9f54`); T-PERF-BENCH-01, T-DB-INDEX-01 | #101 | Done; NFR-PERF-01/02 measured **Fail** (TD-7…TD-9) |
| UI update (Jirawat) | — (client-only, register CR-15) | every existing client and E2E test kept; T-E2E-RESPONSIVE-01 | #102 | Done |

## 3. Contract before code

The Sprint 3 contracts F-11…F-14 (FR/BR, rules, API, data, UI, numbered AC, test specification, Definition of Done) were
merged in PR #89 on 23 Nov, before any Sprint 3 code, after Jirawat requested changes to v0.1. Changes made later are
recorded in each contract's version table: F-11 v0.2 (`50f146f`) before its RED tests; F-12 v0.3 records where the logic
ended up after GREEN, with no change to its AC; L7-01 changed F-04 to v1.1 in its own reviewed contract PR (#91) before the
RED tests (#92). Every feature and fix was written test-first: the RED commit (tests only, failing for the missing
behaviour) comes before the GREEN commit in each PR, with the runs kept in the PR descriptions.

## 4. Two selected Issue / PR chains

| Step | Chain 1 — Sprint 2, F-06 account management | Chain 2 — Sprint 3, F-12 edit and void |
|---|---|---|
| Contract | Sprint 2 contracts PR #66 (`abc1ee5`), reviewed by Jirawat | Sprint 3 contracts PR #89 (`24f8ab6`), changes requested then approved by Jirawat |
| Issue | #67 S2-02 (Harit) | #85 S3-03 (Harit) |
| Branch and commits | `Issue-S2-02`: RED `9dc8bf6` → GREEN `67604e7` → docs `97ab00d`, `fe3d0ec` | `Issue-S3-03`: RED `9ba253f` → GREEN `6f52910` → docs `82c812e` |
| Review | PR #73, approved and merged by Jirawat 22 Nov; his notes became follow-up PR #76 (register CR-05) | PR #98, Jirawat requested changes 3 Dec (Void state carried between transactions, archived label, SRS date) → RED `eac0d20` → GREEN `105b595` → docs `630a0e5` → approved and merged (`8e18ab4`) |
| Staging and release | S2-07 regression on `Sprint-2/staging` → release PR #81 → `main` `cd90cb6`, tag `v0.2.0`, `ymom-00008-5rn` | S3-06 final candidate run on `Sprint-3/staging` → final release (§6) |

## 5. Contribution

| Member | Sprint 3 work |
|---|---|
| Harit Chaiyanukit (Track B) | Sprint 3 contracts (#89); F-11 (#90); Lab 7 L7-01 (#91–#94); F-12 (#98); S3-06 hardening and measurements (#101); release PRs #93, #97; reviews of #99, #100, #102; Sprint 3 records |
| Jirawat Rachatapramet (Track A) | F-13 (#99); F-14 (#100); UI update (#102); reviews of #89–#98 and #101 |

## 6. Final release

Recorded after the release PR `Sprint-3/staging → main` is merged and deployed: release PR, `main` commit, tag `v1.0.0`,
Deploy demo run, Cloud Run revision, smoke test, post-deploy checks and the data read back after the redeploy
(NFR-REL-01). The record goes to `Sprint-3/staging` only, so `main` stays at the tagged release.

## 7. Known limitations

See `docs/change-register.md` (TD-3, TD-5, TD-7, TD-8, TD-9) and the README section "Known defects and limitations".
