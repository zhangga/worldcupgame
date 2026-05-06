# 0007 Data Source and Settlement Policy

Date: 2026-05-02

Status: Accepted

## Context

O02 completed the data-source review for 夏日足球杯. The project needs a stable rule set before T06A, T08, and T09 expand prediction fields, admin result input, and settlement logic.

The review found that L1/L2 can be settled from normal football match results, while MVP/POTM and several special events depend on fields that are delayed, incomplete, provider-specific, or not official enough for v1.0 automatic settlement.

## Decision

1. API-Football / API-SPORTS is the recommended June production main source. Use Pro as the minimum production tier unless the dashboard price or quota changes before purchase.
2. football-data.org is the recommended backup source. Use it first for score/status cross-checking; evaluate Free + Deep Data only if the project needs backup goals/bookings events.
3. FIFA official schedule and score pages are manual review references only. Do not build an unauthorized production scraper around those pages.
4. Add `round_of_32` to the shared and client match stage enum for the 2026 tournament structure.
5. Preserve provider round text in `roundName`. Unknown external round strings must not be force-mapped into the wrong stage.
6. L1 and L2 knockout settlement uses regulation time plus extra time, excluding penalty shootouts. Penalty shootout winner is a separate future field if needed.
7. Stable special-event candidates for automatic rules are `clean_sheet`, `red_card`, and `late_goal`.
8. `late_goal` means a goal in the 80th minute or later, including stoppage time and extra time.
9. `red_card` includes direct red cards and second-yellow dismissals.
10. `penalty_awarded` user-facing copy should be “出现点球”. It is settled only from actual penalty kick events, including scored or missed penalties, and stays feature-flagged off by default.
11. `comeback` and `no_special_event` stay feature-flagged off until event timelines are proven complete enough in production-like data.
12. MVP/POTM is not part of v1.0 automatic settlement. If the product keeps a similar play later, it should be renamed to “本场最高评分球员”, settled no earlier than T+60, and support admin override.

## Consequences

- T06A must implement L2/L3/SUPER contracts with MVP/POTM disabled by default and with stable events prioritized.
- T08 admin result input must support score, first-goal side, red cards, late goals, penalty event evidence, and manual review notes rather than official MVP.
- T09 settlement must treat penalty shootouts separately from L1/L2 outcome and exact score.
- O02 remains the source document for vendor links, pricing notes, field mappings, and API key validation steps.
