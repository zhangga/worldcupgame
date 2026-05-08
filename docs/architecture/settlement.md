# Settlement Architecture

更新日期：2026-05-08
适用阶段：阶段 1 主循环 MVP
范围：T09 Settlement + Reward Engine POC

## 1. 目标

T09 把 T06A 的预测提交合同和 T08 的 admin 结果录入串成最小后端闭环：

```text
submitted prediction -> admin result -> settlement.settleMatch -> pending reward -> settlement.claim -> inventory balance
```

当前实现仍是本地 in-memory POC，不代表 CloudBase 事务和索引已经落地。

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

## 3. 结算幂等

每条预测使用稳定幂等键：

```text
settlement:${matchId}:${predictionId}
```

`settlement.settleMatch` 对同一 `matchId` 重复执行时：

- 如果该 prediction 的 `idempotencyKey` 已存在，计入 `skippedCount`。
- 不重复创建 `settlements`。
- 不重复创建 `rewards`。
- 不重复修改已 settled 的 prediction。

本地 POC 的 ID 规则：

- `settlement_${matchId}_${predictionId}`
- `reward_${settlementId}`
- `inventory_${userId}`

CloudBase 正式实现应使用唯一索引或事务保证 `idempotencyKey` 和 `reward.sourceType + sourceId + userId` 唯一。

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
```

覆盖：

- shared L1/L2/L3/SUPER 判定函数。
- 命中和未命中奖励。
- 锁盘后录入结果并结算。
- 重复结算不重复生成 reward。
- pending reward claim 入账 inventory。
- 重复领奖返回 `REWARD_ALREADY_CLAIMED`。
