# CloudBase 云函数接口合同 v0

创建日期：2026-04-28
适用任务：T02 CloudBase 数据模型与函数合同；T04 假赛程与 L1 预测 POC
关联文档：`cloudbase/database/collections.md`、`docs/architecture/database.md`

## 1. 通用约定

### 1.1 函数命名

本文使用 `模块.动作` 描述接口，例如 `auth.login`。实际落地到 CloudBase 时可采用单函数多 action，或每个 action 独立函数。无论实现形态如何，客户端看到的请求/响应合同保持一致。

### 1.2 通用响应

所有云函数返回：

```ts
type ApiResponse<T> = {
  ok: boolean
  data?: T
  errorCode?: SharedErrorCode
  message?: string
  requestId: string
}
```

成功示例：

```json
{
  "ok": true,
  "data": {
    "serverTime": "2026-04-28T10:00:00.000Z"
  },
  "requestId": "req_20260428_000001"
}
```

失败示例：

```json
{
  "ok": false,
  "errorCode": "MATCH_LOCKED",
  "message": "比赛已锁盘",
  "requestId": "req_20260428_000002"
}
```

### 1.3 身份与权限

- openid 必须来自 CloudBase/微信运行上下文，不能信任客户端传入的 openid。
- 客户端请求只传业务参数，例如 `matchId`、`playerId`、`level`。
- 云函数根据 openid 查询 `users`，再校验 `userId`、`playerId`、`predictionId`、`rewardId` 归属。
- 管理员或定时任务接口必须使用单独调用权限，不暴露给普通客户端。

### 1.4 锁盘规则

服务端保存：

```text
match.lockAt = match.kickoffAt - 15 minutes
```

`prediction.submit` 必须使用服务端当前时间判断：

```text
now >= match.lockAt -> MATCH_LOCKED
```

客户端倒计时只能作为展示，不能决定是否可提交。

### 1.5 重复提交策略

阶段 1 v0 采用拒绝策略：

```text
unique(userId, matchId, level)
```

同一用户对同一比赛同一预测层级重复提交，返回 `PREDICTION_DUPLICATE`。后续如产品需要赛前改预测，可新增 `prediction.update`，不要改变 `prediction.submit` 的语义。

## 2. 错误码

| 错误码 | 使用场景 |
| --- | --- |
| `AUTH_REQUIRED` | 未登录或 openid 无法解析 |
| `USER_NOT_FOUND` | openid 已解析但用户记录不存在 |
| `PLAYER_NOT_FOUND` | 当前用户没有球员或球员不归属当前用户 |
| `PLAYER_ALREADY_EXISTS` | 重复创建球员 |
| `PLAYER_NAME_INVALID` | 球员名称非法 |
| `PLAYER_TEMPLATE_INVALID` | 球员模板非法 |
| `MATCH_NOT_FOUND` | 比赛不存在 |
| `MATCH_LOCKED` | 服务端判定比赛已锁盘 |
| `MATCH_NOT_SETTLED` | 比赛尚未完成结算 |
| `MATCH_RESULT_CONFLICT` | 已录入比赛结果且新结果不一致 |
| `PREDICTION_INVALID` | 预测内容不符合层级 schema |
| `PREDICTION_DUPLICATE` | 同一用户、比赛、层级已提交 |
| `PREDICTION_NOT_FOUND` | 预测不存在或不归属当前用户 |
| `SETTLEMENT_ALREADY_DONE` | 结算幂等命中，已完成 |
| `SETTLEMENT_NOT_READY` | 比赛结果未准备好，不能结算或领奖 |
| `REWARD_ALREADY_CLAIMED` | 奖励已领取 |
| `INVENTORY_NOT_FOUND` | 当前用户库存不存在 |
| `INSUFFICIENT_RESOURCE` | 升级资源不足 |
| `ATTRIBUTE_INVALID` | 属性名或升级等级非法 |
| `REQUEST_INVALID` | 通用请求参数非法 |
| `INTERNAL_ERROR` | 未预期服务端错误 |

## 3. auth

### auth.login

用途：用微信上下文 openid 登录，创建或更新用户。

请求：

```ts
type AuthLoginRequest = {
  profile?: {
    nickname?: string
    avatarUrl?: string
    countryCode?: string
  }
}
```

响应：

```ts
type AuthLoginResponse = {
  user: User
  playerId?: string
  onboardingCompleted: boolean
  serverTime: string
}
```

写入：

- `users`：不存在则创建；存在则更新 `lastLoginAt` 和可选 `profile`。

错误：

- `AUTH_REQUIRED`
- `REQUEST_INVALID`
- `INTERNAL_ERROR`

### auth.getProfile

用途：读取当前用户资料和 onboarding 状态。

请求：

```ts
type AuthGetProfileRequest = {}
```

响应：

```ts
type AuthGetProfileResponse = {
  user: User
  player?: Player
  inventory?: Inventory
}
```

错误：

- `AUTH_REQUIRED`
- `USER_NOT_FOUND`
- `INTERNAL_ERROR`

### auth.upsertProfile

用途：更新展示资料，不创建球员。

请求：

```ts
type AuthUpsertProfileRequest = {
  profile: {
    nickname?: string
    avatarUrl?: string
    countryCode?: string
  }
}
```

响应：

```ts
type AuthUpsertProfileResponse = {
  user: User
}
```

错误：

- `AUTH_REQUIRED`
- `USER_NOT_FOUND`
- `REQUEST_INVALID`

## 4. player

### player.create

用途：创建当前用户的单主角球员，并初始化库存。

请求：

```ts
type PlayerCreateRequest = {
  name: string
  templateId: string
  appearance?: {
    hairId?: string
    uniformColorId?: string
    countryCode?: string
  }
}
```

响应：

```ts
type PlayerCreateResponse = {
  player: Player
  inventory: Inventory
}
```

写入：

- `players`：创建球员。
- `users`：写入 `playerId`，设置 `onboardingCompleted = true`。
- `inventories`：创建初始库存。

事务要求：

- 同一 `userId` 只能创建一次。
- 任意一步失败需要回滚或补偿，避免有 Player 无 Inventory。

错误：

- `AUTH_REQUIRED`
- `USER_NOT_FOUND`
- `PLAYER_ALREADY_EXISTS`
- `PLAYER_NAME_INVALID`
- `PLAYER_TEMPLATE_INVALID`
- `REQUEST_INVALID`
- `INTERNAL_ERROR`

### player.getMine

用途：读取当前用户球员和库存。

请求：

```ts
type PlayerGetMineRequest = {}
```

响应：

```ts
type PlayerGetMineResponse = {
  player: Player
  inventory: Inventory
}
```

错误：

- `AUTH_REQUIRED`
- `PLAYER_NOT_FOUND`
- `INVENTORY_NOT_FOUND`

### player.upgrade

用途：消耗训练点，升级一个属性。

请求：

```ts
type PlayerUpgradeRequest = {
  playerId: string
  attribute: "attack" | "defense" | "technique" | "stamina" | "mentality"
  levels?: number
}
```

响应：

```ts
type PlayerUpgradeResponse = {
  player: Player
  inventory: Inventory
  spent: {
    resourceType: "training_point"
    amount: number
  }
  rankChanged: boolean
}
```

事务要求：

- 校验 `playerId` 属于当前用户。
- 校验库存训练点足够。
- 原子扣减 `inventories.balances.training_point`，更新 `players.attributes`、`rank`、`rankScore` 或相关字段。

错误：

- `AUTH_REQUIRED`
- `PLAYER_NOT_FOUND`
- `INVENTORY_NOT_FOUND`
- `ATTRIBUTE_INVALID`
- `INSUFFICIENT_RESOURCE`

## 5. match

### T04 POC 状态

T04 已在 `cloudbase/functions/match/index.js` 提供本地可运行 POC，采用“单模块函数 + action”路由：

```ts
wx.cloud.callFunction({
  name: "match",
  data: {
    action: "getToday",
    timezone: "Asia/Shanghai"
  }
})
```

POC 数据来自 `tools/seed/mock-matches.json`，包含 4 场虚构球队比赛。测试脚本可传 `__mockNow` 固定服务端时间；正式环境必须使用服务端时间。

### match.getToday

用途：读取当前自然日赛程。客户端可用于首页和预测入口。

请求：

```ts
type MatchGetTodayRequest = {
  timezone?: string
}
```

响应：

```ts
type MatchGetTodayResponse = {
  matches: Match[]
  serverTime: string
}
```

错误：

- `REQUEST_INVALID`
- `INTERNAL_ERROR`

### match.listByDate

用途：按日期读取赛程。

请求：

```ts
type MatchListByDateRequest = {
  date: string
  timezone?: string
}
```

响应：

```ts
type MatchListByDateResponse = {
  matches: Match[]
  serverTime: string
}
```

错误：

- `REQUEST_INVALID`

### match.getDetail

用途：读取单场比赛详情和当前用户的预测状态。

请求：

```ts
type MatchGetDetailRequest = {
  matchId: string
}
```

响应：

```ts
type MatchGetDetailResponse = {
  match: Match
  myPredictions: Prediction[]
  serverTime: string
  canSubmitPrediction: boolean
}
```

错误：

- `MATCH_NOT_FOUND`
- `REQUEST_INVALID`

## 6. prediction

### T06A POC 状态

T06A 已在 `cloudbase/functions/prediction/index.js` 扩展本地可运行 POC。当前支持 L1/L2/L3/SUPER 提交校验、服务端锁盘判断和重复提交拒绝；仍不做结算、不查询真实 `players` 集合。

本地 POC 可传：

```ts
{
  __mockOpenid: "openid_t04_user",
  __mockNow: "2026-04-28T02:00:00.000Z",
  action: "submit",
  matchId: "match_mock_001",
  playerId: "player_t04_user",
  level: "L1",
  pick: {
    level: "L1",
    outcome: "home_win"
  }
}
```

L2/L3/SUPER 示例：

```ts
{
  __mockOpenid: "openid_t06a_user",
  __mockNow: "2026-04-28T02:00:00.000Z",
  action: "submit",
  matchId: "match_mock_001",
  playerId: "player_t06a_user",
  level: "SUPER",
  pick: {
    level: "SUPER",
    outcome: "away_win",
    homeScore: 0,
    awayScore: 2,
    specialEvent: "late_goal",
    confidenceTag: "last_10_minutes"
  }
}
```

`__mockOpenid` 和 `__mockNow` 只用于本地测试。正式环境 openid 必须来自 CloudBase/微信运行上下文，锁盘判断必须使用服务端当前时间。

### prediction.submit

用途：提交 L1/L2/L3/SUPER 预测。

请求：

```ts
type PredictionSubmitRequest = {
  matchId: string
  playerId: string
  level: "L1" | "L2" | "L3" | "SUPER"
  pick:
    | {
        level: "L1"
        outcome: "home_win" | "draw" | "away_win"
      }
    | {
        level: "L2"
        outcome: "home_win" | "draw" | "away_win"
        homeScore: number
        awayScore: number
      }
    | {
        level: "L3"
        outcome: "home_win" | "draw" | "away_win"
        homeScore: number
        awayScore: number
        specialEvent: string
      }
    | {
        level: "SUPER"
        outcome: "home_win" | "draw" | "away_win"
        homeScore: number
        awayScore: number
        specialEvent: string
        confidenceTag?: string
      }
}
```

响应：

```ts
type PredictionSubmitResponse = {
  prediction: Prediction
  match: Match
  serverTime: string
}
```

写入：

- `predictions`

校验：

- 当前用户必须已创建 Player。
- `playerId` 必须属于当前用户。
- `matchId` 必须存在。
- 服务端当前时间必须早于 `match.lockAt`。
- `pick.level` 必须与 `level` 一致。
- L2/L3/SUPER 的 `homeScore`、`awayScore` 必须是 0-20 的整数。
- L2/L3/SUPER 的 `outcome` 必须与比分一致。
- L3/SUPER 默认只接受 `clean_sheet`、`red_card`、`late_goal`。
- `penalty_awarded`、`comeback`、`no_special_event` 保留在 shared union 中，但默认 feature flag 关闭，提交时返回 `PREDICTION_INVALID`。
- MVP/POTM 不进入 v1.0 自动结算，也不属于 T06A `specialEvent` 合法值。
- 同一 `userId + matchId + level` 只能提交一次。

错误：

- `AUTH_REQUIRED`
- `PLAYER_NOT_FOUND`
- `MATCH_NOT_FOUND`
- `MATCH_LOCKED`
- `PREDICTION_INVALID`
- `PREDICTION_DUPLICATE`
- `REQUEST_INVALID`

T06A POC 限定：

- 暂不查询真实 `players` 集合，只校验 `playerId` 非空并写入预测记录；正式实现必须校验 `playerId` 属于当前用户。
- 只做提交合同，不做预测判定、奖励结算或事件真实性校验。

### prediction.listMine

用途：读取当前用户预测列表。

请求：

```ts
type PredictionListMineRequest = {
  matchId?: string
  status?: "submitted" | "locked" | "settled" | "void"
  limit?: number
  cursor?: string
}
```

响应：

```ts
type PredictionListMineResponse = {
  predictions: Prediction[]
  nextCursor?: string
}
```

错误：

- `AUTH_REQUIRED`
- `REQUEST_INVALID`

### prediction.getMineForMatch

用途：读取当前用户对某场比赛的全部层级预测。

请求：

```ts
type PredictionGetMineForMatchRequest = {
  matchId: string
}
```

响应：

```ts
type PredictionGetMineForMatchResponse = {
  match: Match
  predictions: Prediction[]
}
```

错误：

- `AUTH_REQUIRED`
- `MATCH_NOT_FOUND`

## 7. settlement

### settlement.listMine

用途：读取当前用户结算记录和待领奖励。

请求：

```ts
type SettlementListMineRequest = {
  matchId?: string
  status?: "pending" | "settled" | "skipped" | "failed"
  limit?: number
  cursor?: string
}
```

响应：

```ts
type SettlementListMineResponse = {
  settlements: Settlement[]
  rewards: Reward[]
  nextCursor?: string
}
```

错误：

- `AUTH_REQUIRED`
- `REQUEST_INVALID`

### settlement.claim

用途：领取某条奖励，原子写入库存。

请求：

```ts
type SettlementClaimRequest = {
  rewardId: string
}
```

响应：

```ts
type SettlementClaimResponse = {
  reward: Reward
  inventory: Inventory
}
```

事务要求：

- 校验 `reward.userId` 属于当前用户。
- 只有 `pending` 奖励可领取。
- 原子更新 `rewards.status = claimed`、`claimedAt`，并增量更新 `inventories`。
- 重复领取返回 `REWARD_ALREADY_CLAIMED`，不得重复入账。

错误：

- `AUTH_REQUIRED`
- `REWARD_ALREADY_CLAIMED`
- `INVENTORY_NOT_FOUND`
- `SETTLEMENT_NOT_READY`
- `REQUEST_INVALID`

### settlement.settleMatch

用途：后端或 admin 触发的单场比赛结算入口，不暴露给普通客户端。

请求：

```ts
type SettlementSettleMatchRequest = {
  matchId: string
  dryRun?: boolean
}
```

响应：

```ts
type SettlementSettleMatchResponse = {
  matchId: string
  settledCount: number
  skippedCount: number
  failedCount: number
  rewardCount: number
}
```

事务要求：

- 比赛必须有最终比分和 `finished` 或 `settled` 状态。
- 对每条预测使用稳定 `idempotencyKey = settlement:${matchId}:${predictionId}`。
- 若 `idempotencyKey` 已存在，跳过并计入 `skippedCount`。
- 成功结算后创建 `settlements` 与 `rewards`，并更新 `predictions.settlementResult`。
- T09 POC 结算成功后推进本地 `matches.status = settled`；正式 CloudBase 需在事务中同步完成。

错误：

- `MATCH_NOT_FOUND`
- `MATCH_NOT_SETTLED`
- `SETTLEMENT_ALREADY_DONE`
- `SETTLEMENT_NOT_READY`
- `INTERNAL_ERROR`

## 8. 客户端 mock 建议

T03 客户端 mock 可先实现：

- `auth.login`
- `auth.getProfile`
- `player.create`
- `player.getMine`
- `match.getToday`
- `match.getDetail`
- `prediction.submit`
- `prediction.listMine`
- `settlement.listMine`
- `settlement.claim`

mock 必须保留相同响应 envelope 和错误码，不要直接返回裸对象。

## 9. T04 本地验收

从仓库根目录运行：

```bash
node tools/seed/t04-poc.test.mjs
```

预期输出：

```text
T04 POC passed
```

该脚本覆盖：

- `match.getToday` 能读取 2026-04-28 的 4 场假比赛。
- 未锁盘比赛可提交 L1 预测。
- T06A 扩展后，旧 smoke 也确认 L2 可提交。
- 同一用户同一比赛同一层级重复提交返回 `PREDICTION_DUPLICATE`。
- 已锁盘比赛返回 `MATCH_LOCKED`。
- 不存在比赛返回 `MATCH_NOT_FOUND`。

## 10. T06A 本地验收

从仓库根目录运行：

```bash
node tools/seed/t06a-prediction-contract.test.mjs
```

预期输出：

```text
T06A prediction contract passed
```

该脚本覆盖：

- L1/L2/L3/SUPER 成功提交。
- 非法比分和非法事件返回 `PREDICTION_INVALID`。
- `penalty_awarded` 默认 feature flag 关闭。
- MVP/POTM 类事件不属于合法 `specialEvent`。
- 同一用户同一比赛同一层级重复提交返回 `PREDICTION_DUPLICATE`。
- 已锁盘比赛返回 `MATCH_LOCKED`。
