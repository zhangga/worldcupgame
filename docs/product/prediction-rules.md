# 预测规则 v0

更新日期：2026-05-07
适用阶段：阶段 1 主循环 MVP
范围：T06A prediction.submit 提交合同，不包含结算与奖励

## 1. 层级

| 层级 | 名称 | 提交字段 | 阶段 1 状态 |
| --- | --- | --- | --- |
| L1 | 胜平负 | `outcome` | 可提交 |
| L2 | 比分 | `outcome`、`homeScore`、`awayScore` | 可提交 |
| L3 | 事件 | L2 字段 + `specialEvent` | 可提交，事件受 feature flag 限制 |
| SUPER | 神预测 | L3 字段 + 可选 `confidenceTag` | 可提交，暂不做真实结算 |

## 2. 提交校验

- `matchId`、`playerId`、`level`、`pick` 必须存在。
- `pick.level` 必须与外层 `level` 一致。
- `outcome` 只能是 `home_win`、`draw`、`away_win`。
- L2/L3/SUPER 的 `homeScore` 和 `awayScore` 必须是 0-20 的整数。
- L2/L3/SUPER 的 `outcome` 必须与比分一致：主队分高为 `home_win`，客队分高为 `away_win`，同分为 `draw`。
- 服务端按 `match.lockAt` 判断锁盘，锁盘后提交返回 `MATCH_LOCKED`。
- 同一 `userId + matchId + level` 只能提交一次，重复提交返回 `PREDICTION_DUPLICATE`。

## 3. 特殊事件口径

默认开启的 L3/SUPER 特殊事件：

| 事件 | 口径 |
| --- | --- |
| `clean_sheet` | 本场出现任一方零封 |
| `red_card` | 出现直接红牌或第二黄牌变红 |
| `late_goal` | 80 分钟及以后出现进球，包含补时和加时赛 |

默认关闭的事件：

| 事件 | 当前口径 |
| --- | --- |
| `penalty_awarded` | 保留为 future feature flag，文案口径为“出现点球”，阶段 1 提交默认拒绝 |
| `comeback` | 保留为 future feature flag，需要完整进球时间线验证，阶段 1 提交默认拒绝 |
| `no_special_event` | 保留在 shared union 中，需要事件完整性稳定后再开放，阶段 1 提交默认拒绝 |

MVP/POTM 不属于 v1.0 自动结算口径，也不是 T06A 合法 `specialEvent`。后续如保留类似玩法，应改名为“本场最高评分球员”，并依赖人工复核或延迟数据源。

## 4. 淘汰赛比分口径

L1/L2 结算口径使用常规时间 + 加时赛，不包含点球大战。点球大战胜者如后续需要预测，应新增独立玩法字段，不混入 `home_win`、`draw`、`away_win` 或 L2 精确比分。

## 5. 非目标

- T06A 只校验提交合同，不判断预测是否命中。
- T06A 不生成奖励、不入账训练点、不修改段位或装备。
- T06A 本地 POC 暂不查询真实 `players` 集合，只校验 `playerId` 非空；正式 CloudBase 实现必须校验 `playerId` 属于当前用户。
