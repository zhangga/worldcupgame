# Shared Package

`@worldcupgame/shared` contains the stage 1 domain contracts shared by the Cocos client and CloudBase functions.

Current scope:

- Types for user, player, match, prediction, settlement, reward, inventory, and team.
- Constants for player ranks, attributes, prediction levels, match states, resources, and error codes.
- Pure rules for rank thresholds, initial template attributes, reward calculation placeholders, and attribute upgrade costs.
- Dependency-free schema validators for player creation, prediction submission, and attribute upgrades.

Out of scope for T01:

- Cocos runtime code.
- CloudBase function implementation.
- Skill system, paid entitlements, ads, payment, or production data-source adapters.

Run type checks after installing package dependencies:

```bash
npm --prefix packages/shared install
npm --prefix packages/shared run typecheck
```
