# Seed Data

T04 adds mock fixtures for the stage 0B "today matches -> prediction" POC.
T06A extends prediction contract coverage to L1/L2/L3/SUPER.
T08 adds admin result input and settlement trigger stub coverage.
T09 upgrades settlement coverage to prediction judging, pending rewards, and reward claim.

## Files

- `mock-matches.json`: four fictional matches on 2026-04-28, with `lockAt = kickoffAt - 15min`.
- `t04-poc.test.mjs`: local smoke test for `match.getToday` and prediction submit compatibility.
- `t06a-prediction-contract.test.mjs`: local contract test for L1/L2/L3/SUPER success, invalid scores/events, duplicate submit, and lockout.
- `t08-admin-settlement.test.mjs`: local flow test for prediction submit, admin result input, and settlement entry compatibility.
- `t09-settlement-reward.test.mjs`: local flow test for shared prediction judging, settlement idempotency, pending rewards, inventory claim, and repeated claim rejection.

## Run

From the repository root:

```bash
node tools/seed/t04-poc.test.mjs
node tools/seed/t06a-prediction-contract.test.mjs
node tools/seed/t08-admin-settlement.test.mjs
node tools/seed/t09-settlement-reward.test.mjs
```

The script uses `__mockOpenid` and `__mockNow` so it can run without CloudBase.
These fields are only for local POC tests; production identity must come from
the CloudBase or WeChat runtime context.
