# 数据库架构 v0

创建日期：2026-04-28
适用任务：T02 CloudBase 数据模型与函数合同
集合细节：`cloudbase/database/collections.md`

## 1. 架构原则

CloudBase 数据库作为阶段 1 的权威状态存储。客户端可以读取本人数据和公开赛程，但不能直接写入会影响公平性的数据。

服务端权威范围：

- 登录身份映射。
- 球员创建和属性升级。
- 预测提交与锁盘判断。
- 比赛结果录入和状态推进。
- 结算、奖励生成、领奖入账。
- 库存资源扣减与增加。
- 客户端远程配置、合规功能开关和广告奖励幂等记录。

## 2. 集合关系

```text
users
  └─ playerId -> players.id
players
  └─ userId -> users.id
inventories
  └─ userId -> users.id
matches
  └─ id -> predictions.matchId
predictions
  ├─ userId -> users.id
  ├─ playerId -> players.id
  └─ matchId -> matches.id
settlements
  ├─ predictionId -> predictions.id
  ├─ userId -> users.id
  ├─ playerId -> players.id
  └─ matchId -> matches.id
rewards
  ├─ userId -> users.id
  └─ sourceId -> settlements.id
adRewardGrants
  ├─ userId -> users.id
  └─ rewardId -> rewards.id
remoteConfigs
  └─ id = client:<environment>
```

阶段 1 查询主路径：

- 首页：`matches` 按日期查询，附带本人 `predictions`。
- 创建球员：写 `players`、`users.playerId`、`inventories`。
- 提交预测：读 `matches.lockAt`，写 `predictions`。
- 赛后结算：读 `matches`、`predictions`，写 `settlements`、`rewards`。
- 领奖/升级：写 `inventories` 和 `players`。

## 3. 权限模型

### 允许客户端读取

- `matches` 的公开字段。
- 当前用户自己的 `users`、`players`、`predictions`、`settlements`、`rewards`、`inventories`。

### 禁止客户端直写

- `users`：只能通过 `auth` 和 `player` 函数更新。
- `players`：只能通过 `player` 函数创建或升级。
- `matches`：只能通过 admin、同步任务或后端函数写入。
- `predictions`：只能通过 `prediction.submit` 写入。
- `settlements`：只能通过结算函数写入。
- `rewards`：只能通过结算和领奖函数写入。
- `inventories`：只能通过创建、领奖、升级等后端事务写入。
- `remoteConfigs`：只能由后台/运维写入；客户端只通过 `config.getClientConfig` 读取公开配置。
- `adRewardGrants`：只能由 `ad.grantReward` 写入，用 `idempotencyKey` 防重复发奖。

## 4. 一致性与幂等

### M05 store 边界

M05 后端实现新增 `cloudbase/functions/_shared/store.js` 作为可替换存储边界：

- `memory` store：默认服务本地 POC、`__mockOpenid`、`__mockNow` 和现有 `tools/seed/*.test.mjs`。
- `cloudbase` store：dev/staging 通过 `M05_STORE_MODE=cloudbase`、`CLOUDBASE_STORE=cloudbase` 或事件 `__store: "cloudbase"` 启用。
- 业务函数不再直接读写 `match/mock-store.js` 的状态；`prediction.submit`、`settlement.settleMatch`、`settlement.claim`、`player.upgrade` 均通过 store 方法读写。
- CloudBase store 使用 `matches`、`predictions`、`settlements`、`rewards`、`players`、`inventories` 集合；smoke 脚本会用稳定 `matchId/userId/playerId` 清理并重建测试数据。

CloudBase dev/staging 部署前，先按 `cloudbase/database/m05-indexes.json` 创建索引，再运行：

```bash
M05_STORE_MODE=cloudbase TCB_ENV=<dev-or-staging-env> node cloudbase/functions/m05-cloudbase-smoke.test.mjs
```

没有 CloudBase SDK/凭据时，可先运行默认 memory dry-run 验证脚本本身：

```bash
node cloudbase/functions/m05-cloudbase-smoke.test.mjs
```

### M07 赛事同步

M07 在 `match.syncFixtures` 中新增外部数据源到 `matches` 的最小写入边界：

- 仅系统/admin 可调用；普通客户端仍只能读取 `matches`。
- API-Football 主源写 `source.provider = "api_football"`。
- football-data.org 备源写 `source.provider = "backup"`，并用 `source.sourceName = "football_data_org"` 区分。
- 外部比赛稳定 ID 为 `${provider}_${sourceMatchId}`，用于重复回放时 upsert。
- `kickoffAt` 使用外部 UTC 时间；`lockAt` 由服务端按 `kickoffAt - 15min` 计算。
- 完赛且比分、事件字段完整时写入 `score` 与 `result.specialEvents`。
- MVP/POTM、球员评分和真实球员相关字段不写入自动结算字段。
- 完赛但比分、事件或阶段字段缺失时写：

```text
status = "needs_review"
needsManualReview = true
manualReviewReason = score_missing | events_missing | stage_unknown | status_unknown
```

`needs_review` 是同步/运营态扩展，不进入自动结算。当前 `settlement.settleMatch` 只接受 `finished/settled` 且有 `score` 的比赛，因此 M07 缺字段样例不会自动发奖。

### M13 远程配置与合规门禁

M13 新增 `config.getClientConfig`，客户端启动后读取公开配置，用于隐藏高风险功能入口。配置集合建议为 `remoteConfigs`，每个环境一条文档：

```text
id = client:dev | client:staging | client:review | client:gray | client:production
environment = dev | staging | review | gray | production
version = prod-20260512-a
featureFlags.payment.enabled = false
featureFlags.pass.enabled = false
featureFlags.ad.enabled = true | false
featureFlags.poster.enabled = true | false
featureFlags.groupShare.enabled = true | false
featureFlags.leaderboard.enabled = true | false
maintenance.enabled = false
```

无远程文档时，云函数使用代码内默认值：支付和通行证所有环境默认关闭；审核环境默认关闭广告、群分享和榜单；灰度/生产默认开启广告、海报、群分享和榜单。客户端读取失败时走 fail-closed，本地只保留安全默认值并隐藏高风险入口。

配置只下发公开开关、owner、reason、version 和维护提示，不下发密钥、广告位 ID、支付参数或后台口令。审核、灰度、生产可以通过不同 `remoteConfigs` 文档使用不同开关组合，但不得用远程配置绕过审核后开启未审功能。

### 创建球员

`player.create` 需要在一个事务或补偿流程中完成：

1. 检查 `users.playerId` 是否为空。
2. 创建 `players`。
3. 创建 `inventories`。
4. 回写 `users.playerId` 和 `onboardingCompleted`。

如果重复调用，返回 `PLAYER_ALREADY_EXISTS`，并可附带现有 player 供客户端恢复。

### 提交预测

预测提交的唯一键为：

```text
userId + matchId + level
```

流程：

1. 读取 `matches`。
2. 使用服务端当前时间比较 `match.lockAt`。
3. 校验 `playerId` 归属当前用户。
4. 校验 `pick` 与 `level` 匹配。
5. 创建 `predictions`。

唯一键冲突时返回 `PREDICTION_DUPLICATE`。

M05 CloudBase store 在创建 `predictions` 前会查询 `players` 校验 `playerId` 属于当前用户；memory store 为了兼容历史 POC，只保留 `playerId` 非空校验。

### 结算

结算幂等键为：

```text
settlement:${matchId}:${predictionId}
```

流程：

1. 比赛有最终比分后，结算函数读取待结算 `predictions`。
2. 对每条预测计算结果和奖励。
3. 创建 `settlements`，写入 `idempotencyKey`。
4. 创建对应 `rewards`，状态为 `pending`。
5. 更新 `predictions.status = settled` 和 `settlementResult`。

重复结算时，如果 `idempotencyKey` 已存在，跳过该预测，不重复创建奖励。

### 领奖

`settlement.claim` 需要原子完成：

1. 校验 `rewards.userId` 为当前用户。
2. 校验 `rewards.status = pending`。
3. 增量更新 `inventories.balances` 和 `items`。
4. 更新 `rewards.status = claimed` 和 `claimedAt`。

重复领取返回 `REWARD_ALREADY_CLAIMED`。

M05 CloudBase store 会在事务边界内读取 `reward` 与 `inventory`，更新 `reward.status/claimedAt` 并把奖励增量写入 `inventories`。dev/staging 中如果没有库存记录返回 `INVENTORY_NOT_FOUND`；memory store 仍兼容 T09 POC，在缺库存时可创建临时库存。

### 属性升级

`player.upgrade` 通过 store 的升级提交边界读取当前 `player` 与 `inventory`，在同一提交中完成：

1. 校验球员归属当前用户。
2. 校验训练点余额。
3. 扣减 `inventories.balances.training_point`。
4. 更新 `players.attributes`、`rankScore`、`rank`、`totalTrainingPointsSpent`。

阶段 1/M05 段位分仍采用 `newRankScore = oldRankScore + spentTrainingPoints`。M06 继续补并发扣减和事务冲突测试。

## 5. 索引策略

P0 索引：

- `users.openid` 唯一。
- `players.userId` 唯一。
- `inventories.userId` 唯一。
- `matches.kickoffAt`。
- `matches.status, matches.kickoffAt`。
- `matches.source.provider, matches.source.sourceMatchId`。
- `predictions.userId, predictions.matchId, predictions.level` 唯一。
- `predictions.matchId, predictions.level`。
- `settlements.idempotencyKey` 唯一。
- `settlements.predictionId` 唯一。
- `rewards.sourceType, rewards.sourceId, rewards.userId` 唯一。
- `rewards.userId, rewards.status`。
- `remoteConfigs.id` 唯一。
- `remoteConfigs.environment`。
- `adRewardGrants.idempotencyKey` 唯一。
- `adRewardGrants.userId, rewardId, adScene`。

P1 索引：

- `players.rank, players.rankScore`。
- `predictions.userId, predictions.submittedAt`。
- `settlements.userId, settlements.settledAt`。
- `matches.needsManualReview, matches.kickoffAt`。

## 6. 数据生命周期

- dev 环境数据可随时清空。
- staging 保留内部测试数据，方便复现结算和领奖问题。
- prod 上线后必须保留预测、结算、奖励流水，不做物理删除。
- 用户删除可先将 `users.status` 标记为 `deleted`，实际数据清理策略由合规任务确认。

## 7. 待后续确认

- CloudBase 事务 API 已在 M05 store 边界中预留并调用；M06 已补 fake CloudBase 并发事务测试，live 验证待环境凭据。
- admin 函数和后台权限模型由后续结算/运营任务补充。
- M07 已补 API-Football/football-data.org 本地 fixture 回放；真实 API key 到位后仍需保存 3-5 条真实样例并跑 dev/staging smoke。
- 榜单是否单独建缓存集合，等待阶段 2 社交与排行任务。
- `adRewardGrants.idempotencyKey` 唯一索引需要在 CloudBase live 环境手工创建并记录验证结果；M13 已在文档中列为 P0 live 索引要求。
