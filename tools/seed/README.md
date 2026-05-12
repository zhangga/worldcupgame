# Seed Data

T04 adds mock fixtures for the stage 0B "today matches -> prediction" POC.
T06A extends prediction contract coverage to L1/L2/L3/SUPER.
T08 adds admin result input and settlement trigger stub coverage.
T09 upgrades settlement coverage to prediction judging, pending rewards, and reward claim.
M06 adds CloudBase-store idempotency and transaction coverage with a local fake CloudBase DB.
M07 adds fixture replay coverage for API-Football and football-data.org adapters.
M14 adds a single MVP regression runner that chains typecheck, seed regressions,
client regression tests, and M05-M13 scripts with a module-level pass/fail
summary.

## Files

- `mock-matches.json`: four fictional matches on 2026-04-28, with `lockAt = kickoffAt - 15min`.
- `t04-poc.test.mjs`: local smoke test for `match.getToday` and prediction submit compatibility.
- `t06a-prediction-contract.test.mjs`: local contract test for L1/L2/L3/SUPER success, invalid scores/events, duplicate submit, and lockout.
- `t08-admin-settlement.test.mjs`: local flow test for prediction submit, admin result input, and settlement entry compatibility.
- `t09-settlement-reward.test.mjs`: local flow test for shared prediction judging, settlement idempotency, pending rewards, inventory claim, and repeated claim rejection.
- `m06-cloudbase-idempotency.test.mjs`: CloudBase-store path test for duplicate submit, duplicate settlement, duplicate claim, and concurrent upgrade protection.
- `m07-source-fixtures.json`: local API-Football and football-data.org fixture samples for adapter replay.
- `m07-fixture-replay.test.mjs`: local sync test for fixture import, result mapping, MVP/POTM filtering, and missing-field manual review.

## Run

From the repository root:

```bash
node tools/seed/t04-poc.test.mjs
node tools/seed/t06a-prediction-contract.test.mjs
node tools/seed/t08-admin-settlement.test.mjs
node tools/seed/t09-settlement-reward.test.mjs
node tools/seed/m06-cloudbase-idempotency.test.mjs
node tools/seed/m07-fixture-replay.test.mjs
```

For the full repeatable MVP regression suite, run:

```bash
node tools/test/mvp-regression.mjs
```

Use `--verbose` when a task fails and you want live stdout/stderr while the
runner executes:

```bash
node tools/test/mvp-regression.mjs --verbose
```

The script uses `__mockOpenid` and `__mockNow` so it can run without CloudBase.
These fields are only for local POC tests; production identity must come from
the CloudBase or WeChat runtime context.

The M06 script defaults to an in-process fake CloudBase DB so it is repeatable
and does not touch production data. To run it against dev/staging CloudBase
after indexes are created:

```bash
M06_LIVE_CLOUDBASE=1 TCB_ENV=<dev-or-staging-env> node tools/seed/m06-cloudbase-idempotency.test.mjs
```
