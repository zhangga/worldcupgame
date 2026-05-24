# Settlement Architecture

更新日期：2026-05-17
适用阶段：首发产品版 v1.0 / W0-04 Admin Settlement Ops
范围：T09 Settlement + Reward Engine POC、M05 CloudBase store、M06 幂等事务测试、M16 结算压测与灾备演练、W0-04 admin 复核/重试/补偿审计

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

### 3.2.1 W0-04 admin 结算重试

`admin.retrySettlement` 只负责权限、原因、影响范围和审计记录，然后委托 `settlement.settleMatch` 执行真实结算。它不得直接写 `settlements`、`rewards` 或 `inventories`。

重试响应按现有 settlement 幂等规则解释：

- 新补结算的 prediction 进入 `settledCount`，其 prediction id 写入 audit 的 `affectedPredictionIds`。
- 已经 settled 或已有 `settlement:${matchId}:${predictionId}` 的 prediction 进入 `skippedCount`。
- 新 reward id 写入 audit 的 `affectedRewardIds` 和 `scope.rewardIds`。
- 重试失败仍写一条 `retry_settlement` audit，`status=failed`，错误按 settlement 原样返回。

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

W3-01 增加升级前状态守卫：服务端在计算成本前校验 `players.attributes` 五项均为 1-99 的安全整数，`rankScore` 和 `totalTrainingPointsSpent` 在 0-20000 范围内，`inventories.balances.training_point` 为非负安全整数。本次升级若会把 `rankScore` 推出上限，也会被拒绝。异常状态返回 `PLAYER_STATE_INVALID`，不扣资源、不改属性，并写入 `securityReviewLogs`，用于后续人工复核或数据修复。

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

- 比赛无最终比分或状态未到 `finished/settled`：返回 `SETTLEMENT_NOT_READY`，文案为“结算中，赛果确认后发放奖励”，不创建 settlement/reward。
- 主源和备源比分冲突：`admin.setMatchResult` 对已有不同结果返回 `MATCH_RESULT_CONFLICT`，写入 `manual_review` audit，并将比赛标记为 `needsManualReview=true` / `reviewStatus=needs_review`。此状态下 `settlement.settleMatch` 返回 `MATCH_NEEDS_REVIEW`，不创建 settlement/reward。
- L3/SUPER 所需稳定事件缺失：后续真实数据源实现可将相关 prediction 标记为 `failed` 或 `void`，T09 POC 暂按已录入事件判定。
- 点球大战胜者不影响 L1/L2 判定；如要预测晋级方，另开字段。
- MVP/POTM 不录入、不结算。

### 6.1 W0-04 admin 审计字段

所有 admin 赛果、人工复核、结算重试、补发和回滚操作都必须至少记录：

```text
requestId
operator
reason
matchId
affectedPredictionIds
```

补发和回滚还可以记录 `affectedRewardIds`、`affectedUserIds`、`targetId` 和 `scope`。`reward_reissue` / `rollback_settlement` 只写 `adminAuditLogs` 与 `adminCompensationRecords`，实际资源变动必须另走 settlement/reward/inventory 幂等链路。

## 7. 本地验收

```bash
node tools/seed/t09-settlement-reward.test.mjs
node tools/seed/m06-cloudbase-idempotency.test.mjs
npm exec --yes --package=tsx -- tsx cloudbase/functions/admin/w0-04-admin-settlement-ops.test.mjs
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

## 8. M16 压测工具与结果

工具入口：`tools/loadtest/m16-settlement-loadtest.mjs`

默认命令：

```bash
npm exec --yes --package=tsx -- tsx tools/loadtest/m16-settlement-loadtest.mjs
```

默认参数生成 10,000 条假预测，首轮注入 37 条可恢复坏数据，并抽样 64 份奖励做重复领奖校验。脚本直接调用现有 `admin.setMatchResult`、`settlement.settleMatch` 和 `settlement.claim`，使用本地 memory store，保证压测可重复且不触碰真实数据。

W3-04 起，脚本支持 `--profile=hot-match-100k` 和 `--dry-run`。dry-run 会输出 100k 热门比赛压测计划，不写入 memory store；正式 profile 默认 `predictions=100000`、`failures=370`、`claimSample=256`，用于 CloudBase staging live 前的本地准备。staging live 必须确认 `settlements.idempotencyKey`、`settlements.predictionId`、`rewards.sourceType/sourceId/userId` 唯一索引和事务/重试行为。`ops/release/w3-04-staging-load-evidence-index.json` 已为 staging 环境、唯一索引、事务重试、重复触发幂等、部分失败重试、SLO/error budget 和回滚清理补齐采证 playbook；`ops/release/w3-04-staging-load-review-intake-contract.json` 会在人工材料写回前校验 evidence key、owner conclusion、redactionVerified、metricSummaryAccepted、rollbackVerified、template skeleton / placeholder 和脱敏规则。`templateOnly=true`、`status=draft_template_not_evidence` 或未替换 `<redacted ...>` 占位符会被判为 `blocked_unsafe_review_record`，不能作为 staging load evidence 写回候选。仓库只记录脱敏 evidence id、requestId 或指标摘要和 owner 结论，不提交原始压测指标或数据导出。

2026-05-13 本地结果：

| 场景 | 耗时 | 失败数 | 重试结果 | 重复发奖数 | 结论 |
| --- | ---: | ---: | --- | ---: | --- |
| 数据源延迟 | 3ms | 0 | 补齐结果后结算 128 条 | 0 | 无比分时返回 `SETTLEMENT_NOT_READY`，无 reward |
| 结果冲突 | 0ms | 0 | 不触发结算 | 0 | 第二来源不同比分返回 `MATCH_RESULT_CONFLICT` |
| 10k 批量结算 + 部分失败 | 1,343ms | 37 | 修复后补结算 37 条 | 0 | 首轮 9,963 条 settled，失败预测保持 submitted |
| 重复触发 | 322ms | 0 | 跳过 10,000 条 | 0 | 未创建重复 settlement/reward |
| 重复领奖抽样 | 2ms | 64 次重复领取被拒 | 不重复入账 | 0 | 第二次 claim 返回 `REWARD_ALREADY_CLAIMED` |

汇总：

- settlement 文档：retry 后 10,000 条。
- reward 文档：retry 后 10,000 条。
- `settlements.idempotencyKey` 重复数：0。
- `rewards.sourceType/sourceId/userId` 重复数：0。
- MVP 自动回归：`node tools/test/mvp-regression.mjs`，26/26 通过。

## 9. 灾备与降级流程

### 9.1 数据源延迟

触发条件：主源和备源均未给出最终比分，或比赛状态还不是 `finished/settled`。

处理：

1. 不调用或停止重试 `settlement.settleMatch`；如果已调用，函数返回 `SETTLEMENT_NOT_READY` 和“结算中，赛果确认后发放奖励”。
2. 客户端比赛详情、奖励列表显示“结算中，赛果确认后发放奖励”。
3. 后台继续拉取 API-Football 主源和 football-data.org 备源；超过运营阈值后由 admin 人工录入。
4. 最终比分确认后重新触发同一 `matchId` 结算。
5. 自动回归 `W3-03:data-source-delay` 覆盖无赛果不发奖、补齐赛果后恢复结算。

用户侧不展示可领取奖励，不发放临时资源。

### 9.2 结果冲突

触发条件：主源与备源比分、赛果或 v1.0 自动结算所需特殊事件不一致。

处理：

1. admin 写入第二个不同结果时返回 `MATCH_RESULT_CONFLICT`。
2. 将比赛标记为 `needsManualReview=true` / `reviewStatus=needs_review`，写入 `manual_review` audit，不触发 settlement。
3. 人工复核常规时间 + 加时赛比分、红牌、80 分钟后进球和零封口径。
4. 确认后以 `manual_admin` 录入最终结果，并写入 `reviewEvidence`。

冲突解除前客户端只显示“赛果复核中，奖励稍后发放”。

### 9.3 部分失败

触发条件：同一场比赛部分 prediction 因坏数据、规则字段缺失或异常 pick 结算失败。

处理：

1. 已成功 prediction 保持 `settled`，已创建的 reward 保持 `pending`。
2. 失败 prediction 保持 `submitted`，`settleMatch` 返回 `failedCount`、`pendingPredictions`、`degraded=true`、`degradedReason=settlement_partial_failure`、`retryAction=admin.retrySettlement` 和用户/值班补偿文案。
3. 修复异常数据后再次触发同一 `matchId`。
4. 重试时已经 settled 的 prediction 只计入 `skippedCount`，只为未结算 prediction 创建 reward。
5. 运营后台使用 `admin.retrySettlement` 时，同步写入 `retry_settlement` audit，记录新增结算 prediction、skipped 数、failed 数和新 reward id。
6. 自动回归 `W3-03:settlement-partial-failure` 覆盖部分失败、修复后补跑和 audit 记录。

用户侧：已生成 pending reward 的用户可正常领取；仍失败的用户显示“结算中”。如果失败范围较大，运营可临时关闭奖励入口或延迟发奖。

### 9.6 补发与回滚审计

触发条件：人工确认某用户奖励展示异常、赛果误录需要回滚记录、或运营需要登记补偿动作。

处理：

1. 使用 `admin.recordCompensationAction`，operation 为 `reward_reissue` 或 `rollback_settlement`。
2. 写入 `adminAuditLogs` 与 `adminCompensationRecords`，包含 requestId、operator、reason、matchId、affectedPredictionIds、affectedRewardIds、affectedUserIds。
3. 不直接修改 `rewards`、`settlements`、`inventories`。
4. 后续若确需补资源，必须通过单独的幂等 reward/compensation 发放链路，并保留 idempotencyKey。

### 9.4 重复触发

触发条件：定时任务、人工按钮或队列重放对同一 `matchId` 多次调用 `settlement.settleMatch`。

处理：

1. 逐条检查 `settlement:${matchId}:${predictionId}`。
2. 已存在 settlement 或 prediction 不再是 `submitted` 时计入 `skippedCount`。
3. 通过 `settlements.idempotencyKey`、`settlements.predictionId`、`rewards.sourceType/sourceId/userId` 唯一键兜底。

验收标准：重复触发时 `settledCount=0`、`rewardCount=0`、重复发奖数为 0。

### 9.5 重复领奖或网络重试

触发条件：客户端超时重试、用户重复点击领取或广告双倍链路重复请求。

处理：

1. `settlement.claim` 只允许 `status=pending` 的 reward 入账。
2. 第一次成功后 reward 改为 `claimed`。
3. 后续请求返回 `REWARD_ALREADY_CLAIMED`，inventory 不变。

客户端收到 `REWARD_ALREADY_CLAIMED` 时刷新奖励列表和 inventory，不再展示领取按钮。
