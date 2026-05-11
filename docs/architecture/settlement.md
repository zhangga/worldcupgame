# Settlement Architecture

更新日期：2026-05-09
适用阶段：MVP 功能完成与测试
范围：T09 Settlement + Reward Engine POC、M05 CloudBase store、M06 幂等事务测试

## 1. 目标

T09 把 T06A 的预测提交合同和 T08 的 admin 结果录入串成最小后端闭环：

```text
submitted prediction -> admin result -> settlement.settleMatch -> pending reward -> settlement.claim -> inventory balance
```

M05 起后端写路径可在 memory/cloudbase store 间切换；M06 已补本地 fake CloudBase 事务测试，覆盖重复预测、重复结算、重复领奖和并发升级。真实 dev/staging CloudBase 仍需要按 `cloudbase/database/m05-indexes.json` 建索引后执行 live smoke。

## 2. 判定规则

判定函数位于 `packages/shared/src/rules/prediction-settlement.ts`。

| 层级 | 命中条件 | perfect |
| --- | --- | --- |
| L1 | `pick.outcome` 等于最终 `outcome` | 固定为 `false`，避免胜平负触发精确命中奖励 |
| L2 | `outcome`、`homeScore`、`awayScore` 都等于最终结果 | `true` |
| L3 | L2 命中且 `specialEvent` 命中 | `true` |
| SUPER | L3 命中；`confidenceTag` 不参与自动判定 | `true` |

L1/L2 淘汰赛比分口径沿用 O02 决策：常规时间 + 加时赛，不包含点球大战。T09 假结果录入默认接收的 `finalScore` 已按该口径处理；后续真实数据同步需要在写入 `matches.score` 前剔除点球大战。

默认自动处理的特殊事件：

- `clean_sheet`：比分中任一方为 0，或 admin 明确录入该事件。
- `red_card`：admin/data-source 录入红牌事件。
- `late_goal`：admin/data-source 录入 80 分钟及以后进球事件。

`penalty_awarded`、`comeback`、`no_special_event` 暂不参与默认自动判定。MVP/POTM 不进入 v1.0 自动结算。

## 3. 幂等与事务边界

### 3.1 预测提交

每条预测使用稳定幂等键：

```text
prediction:${matchId}:${userId}:${level}
```

当前 CloudBase 写入用等价的稳定业务 ID 作为 `_id`：

```text
prediction_${matchId}_${userId}_${level}
```

并要求 dev/staging/prod 建立：

```text
unique(userId, matchId, level)
```

`prediction.submit` 在写入前查重；并发请求即使同时通过查重，也必须由 `_id` 或唯一索引兜底，第二个请求返回 `PREDICTION_DUPLICATE`。

### 3.2 结算生成

每条 prediction 的结算使用稳定幂等键：

```text
settlement:${matchId}:${predictionId}
```

`settlement.settleMatch` 对同一 `matchId` 重复执行时：

- 如果该 prediction 的 `idempotencyKey` 已存在，计入 `skippedCount`。
- 不重复创建 `settlements`。
- 不重复创建 `rewards`。
- 不重复修改已 settled 的 prediction。

ID 规则：

- `settlement_${matchId}_${predictionId}`
- `reward_${settlementId}`
- `inventory_${userId}`

CloudBase store 在一个事务内执行：

1. 检查 `settlements.idempotencyKey`。
2. 写入 settlement。
3. 写入 reward。
4. 将 prediction 从 `submitted` 更新为 `settled`。

索引要求：

```text
unique(settlements.idempotencyKey)
unique(settlements.predictionId)
unique(rewards.sourceType, rewards.sourceId, rewards.userId)
```

任一唯一键冲突都视为已处理，返回幂等跳过，不再生成第二份 reward。

### 3.3 奖励领取

`settlement.claim` 只允许奖励所属用户领取。CloudBase store 在事务内先读取 reward 和 inventory，再用以下条件更新 reward：

```text
id = rewardId
userId = currentUserId
status = pending
```

只有 reward 状态成功从 `pending` 变为 `claimed` 后，才更新 inventory。并发或重复领取中，第二个请求必须因为 `status=pending` 条件不再匹配而返回 `REWARD_ALREADY_CLAIMED`，inventory 不重复入账。

### 3.4 并发升级

`player.upgrade` 继续沿用阶段 1 段位分口径：

```text
newRankScore = oldRankScore + spentTrainingPoints
```

CloudBase store 在事务内读取 player/inventory，并在扣训练点时带上旧余额条件：

```text
userId = currentUserId
balances.training_point = oldTrainingPointBalance
```

并发升级中，只有第一个匹配旧余额的请求能扣款和更新 player；后续请求返回 `INSUFFICIENT_RESOURCE`，不得把 `training_point` 扣成负数，也不得重复增加 `totalTrainingPointsSpent`。

## 4. 状态流转

预测：

```text
submitted -> settled
```

结算：

```text
created as settled in T09 POC
```

奖励：

```text
pending -> claimed
```

库存：

```text
missing inventory -> create empty balances -> add reward items
existing inventory -> increment balances/items
```

T09 POC 不实现 `void`、`failed` 重试队列和补偿事务；这些留给 CloudBase 部署与压测阶段。

## 5. 奖励规则

奖励计算复用 `packages/shared/src/rules/rewards.ts`。

- 命中奖励至少包含 `training_point`。
- 未命中给小额 `training_point` 安慰奖励，保证内部试玩能继续走养成闭环。
- `skill_shard` 暂不作为阶段 1 字段。
- equipment/cosmetic 可通过稳定 `inventory_item` 结构扩展，但 T09 默认不掉落。

`settlement.claim` 只允许奖励所属用户领取。重复领取返回 `REWARD_ALREADY_CLAIMED`，不会重复入账。

## 6. 降级与人工处理

- 比赛无最终比分或状态未到 `finished/settled`：返回 `SETTLEMENT_NOT_READY`。
- 主源和备源比分冲突：不要调用 `settlement.settleMatch`，由 admin 先确认并录入最终结果。
- L3/SUPER 所需稳定事件缺失：后续真实数据源实现可将相关 prediction 标记为 `failed` 或 `void`，T09 POC 暂按已录入事件判定。
- 点球大战胜者不影响 L1/L2 判定；如要预测晋级方，另开字段。
- MVP/POTM 不录入、不结算。

## 7. 本地验收

```bash
node tools/seed/t09-settlement-reward.test.mjs
node tools/seed/m06-cloudbase-idempotency.test.mjs
```

T09 覆盖：

- shared L1/L2/L3/SUPER 判定函数。
- 命中和未命中奖励。
- 锁盘后录入结果并结算。
- 重复结算不重复生成 reward。
- pending reward claim 入账 inventory。
- 重复领奖返回 `REWARD_ALREADY_CLAIMED`。

M06 覆盖：

- 并发重复提交同一 `userId + matchId + level` 只有一条 prediction。
- 并发重复 `settleMatch` 只生成一条 settlement 和一条 reward。
- 并发重复 `claim` 只入账一次，后续返回 `REWARD_ALREADY_CLAIMED`。
- 并发 `player.upgrade` 只有一个请求能扣训练点，最终余额不为负。
- 脚本使用固定 `match_m06_idempotency`、`openid_m06_idempotency`、`player_m06_idempotency` 测试数据，并在开始和结束调用 `deleteSmokeData` 清理。

默认命令使用本地 fake CloudBase DB，不接触正式数据。需要验证真实 dev/staging CloudBase 时，先确认使用非生产环境和 M05 索引，再运行：

```bash
M06_LIVE_CLOUDBASE=1 TCB_ENV=<dev-or-staging-env> node tools/seed/m06-cloudbase-idempotency.test.mjs
```
