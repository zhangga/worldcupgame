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

`prediction.submit` 必须使用服务端比赛状态和当前时间判断：

```text
match.status !== "scheduled" -> MATCH_LOCKED
now >= match.lockAt -> MATCH_LOCKED
```

客户端倒计时只能作为展示，不能决定是否可提交。

### 1.5 重复提交策略

阶段 1 v0 采用拒绝策略：

```text
unique(userId, matchId, level)
```

同一用户对同一比赛同一预测层级重复提交，返回 `PREDICTION_DUPLICATE`。后续如产品需要赛前改预测，可新增 `prediction.update`，不要改变 `prediction.submit` 的语义。

### 1.6 M05 持久化 store 模式

M05 已把核心 POC 的直接内存读写抽象为 `cloudbase/functions/_shared/store.js`：

- 本地 `__mockOpenid`、`__mockNow` 和现有 POC 测试默认使用 `memory` store。
- dev/staging 可设置 `M05_STORE_MODE=cloudbase` 或 `CLOUDBASE_STORE=cloudbase`，也可在 smoke 事件里传 `__store: "cloudbase"`。
- CloudBase store 使用真实 `matches`、`predictions`、`settlements`、`rewards`、`players`、`inventories` 集合。
- `prediction.submit`、`settlement.settleMatch`、`settlement.claim`、`player.upgrade` 不再直接依赖内存状态。

CloudBase smoke：

```bash
# 本地 dry-run，验证脚本与函数链路
node cloudbase/functions/m05-cloudbase-smoke.test.mjs

# dev/staging，需先安装/内置 @cloudbase/node-sdk 或 wx-server-sdk，并创建索引
M05_STORE_MODE=cloudbase TCB_ENV=<dev-or-staging-env> node cloudbase/functions/m05-cloudbase-smoke.test.mjs
```

索引清单：`cloudbase/database/m05-indexes.json`。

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
| `PLAYER_STATE_INVALID` | 服务端检测到球员状态异常 |
| `REQUEST_INVALID` | 通用请求参数非法 |
| `INTERNAL_ERROR` | 未预期服务端错误 |

## 3. auth

### auth.login

用途：用微信上下文 openid 登录，创建或更新用户。

请求：

```ts
type AuthLoginRequest = {
  code?: string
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
- `wechatSessions`：当服务端通过 `code` 换到 `session_key`，或云函数上下文提供服务端 session key 时，按 `openid` 创建/刷新；响应不得返回 session key。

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
  oldRank: string
  newRank: string
  oldRankScore: number
  newRankScore: number
  oldAttributes: Player["attributes"]
  newAttributes: Player["attributes"]
  spentTrainingPoints: number
  promoted: boolean
}
```

事务要求：

- 校验 `playerId` 属于当前用户。
- 校验已落库玩家属性、段位分、累计训练消耗和库存训练点处于允许范围。
- 校验库存训练点足够。
- 原子扣减 `inventories.balances.training_point`，更新 `players.attributes`、`rank`、`rankScore` 或相关字段。
- 若玩家或库存状态异常，返回 `PLAYER_STATE_INVALID`，不扣资源、不改属性，并写入 `securityReviewLogs`。

错误：

- `AUTH_REQUIRED`
- `PLAYER_NOT_FOUND`
- `INVENTORY_NOT_FOUND`
- `ATTRIBUTE_INVALID`
- `INSUFFICIENT_RESOURCE`
- `PLAYER_STATE_INVALID`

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

### T06A/M05 POC 状态

T06A 已在 `cloudbase/functions/prediction/index.js` 扩展本地可运行 POC。M05 后，提交逻辑通过 store 读取 `matches`、写入 `predictions`：本地 memory store 继续兼容旧脚本；CloudBase store 会额外查询 `players` 校验 `playerId` 属于当前用户。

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
- `match.status` 必须是 `scheduled`；`live`、`finished`、`settled`、`cancelled`、`postponed` 或数据源 `needs_review` 均不可提交。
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

M05 限定：

- 本地 memory store 仍只校验 `playerId` 非空，避免破坏历史 POC 脚本。
- CloudBase store 查询真实 `players` 集合，`playerId` 不属于当前用户时返回 `PLAYER_NOT_FOUND`。
- 只做提交合同，不做预测判定、奖励结算或事件真实性校验。

W3-01 起，若比赛已进入非 `scheduled` 状态但客户端仍尝试提交，服务端返回 `MATCH_LOCKED`，不创建 prediction，并写入 `securityReviewLogs`，记录 `prediction_submit_guard`、`match_status_not_predictable`、`requestId`、`userId`、`matchId` 和 `matchStatus`。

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
- CloudBase store 要求用户已有 `inventories` 记录；缺失返回 `INVENTORY_NOT_FOUND`。本地 memory store 为兼容 T09 POC 可临时创建库存。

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
  job: {
    id: string
    matchId: string
    status: "queued"
    predictionIds: string[]
  }
  settledCount: number
  skippedCount: number
  failedCount: number
  rewardCount: number
  settlements: Settlement[]
  rewards: Reward[]
  pendingCount: number
  pendingPredictions: Prediction[]
  idempotent: boolean
}
```

事务要求：

- 比赛必须有最终比分和 `finished` 或 `settled` 状态。
- 对每条预测使用稳定 `idempotencyKey = settlement:${matchId}:${predictionId}`。
- 若 `idempotencyKey` 已存在，跳过并计入 `skippedCount`。
- 成功结算后创建 `settlements` 与 `rewards`，并更新 `predictions.settlementResult`。
- T09 POC 结算成功后推进本地 `matches.status = settled`；正式 CloudBase 需在事务中同步完成。
- M05 CloudBase store 通过真实 `predictions` 集合读取待结算记录，并写入真实 `settlements`、`rewards`；M06 继续补唯一索引冲突和并发事务测试。

错误：

- `MATCH_NOT_FOUND`
- `MATCH_NOT_SETTLED`
- `SETTLEMENT_ALREADY_DONE`
- `SETTLEMENT_NOT_READY`
- `INTERNAL_ERROR`

## 8. ad

M12 只实现结算资源双倍激励视频，不接通行证、支付或分享兜底。

客户端顺序：

1. 对可展示的 `pending`/`claimed` 结算奖励调用 `ad.verifyReward`，取得 `watchId`。
2. 调用微信激励视频能力；只有关闭回调确认完整观看时才继续。
3. 完整观看后调用 `ad.grantReward`；中途关闭、加载失败、展示失败或 SDK promise reject 均不调用发奖，也不触发分享兜底。

### ad.verifyReward

用途：客户端准备播放激励视频前，向服务端校验某条结算奖励是否可翻倍，并生成一次 `watchId`。

请求：

```ts
type AdVerifyRewardRequest = {
  rewardId: string
  adScene: "settlement_double_reward"
}
```

响应：

```ts
type AdVerifyRewardResponse = {
  eligible: boolean
  rewardId: string
  adScene: "settlement_double_reward"
  watchId?: string
  grantStatus?: "already_granted"
  grant?: AdRewardGrant
  grantPreview: {
    items: RewardItem[]
    rewardText: string
  }
  verifiedAt: string
}
```

校验要求：

- openid 必须来自云函数上下文。
- 只允许 `adScene="settlement_double_reward"`。
- `reward.sourceType` 必须是 `prediction_settlement`。
- `reward.status` 只允许 `pending` 或 `claimed`。
- 若同一 `userId + rewardId + adScene` 已发过奖，返回 `grantStatus="already_granted"`，不生成新发奖。

错误：

- `AUTH_REQUIRED`
- `SETTLEMENT_NOT_READY`
- `REQUEST_INVALID`

### ad.grantReward

用途：客户端确认激励视频完整观看后，请求服务端幂等发放翻倍资源。

请求：

```ts
type AdGrantRewardRequest = {
  rewardId: string
  adScene: "settlement_double_reward"
  watchId: string
}
```

响应：

```ts
type AdGrantRewardResponse = {
  grantStatus: "granted" | "already_granted"
  grant: {
    id: string
    idempotencyKey: string
    userId: string
    rewardId: string
    rewardSourceId: string
    adScene: "settlement_double_reward"
    watchId: string
    items: RewardItem[]
    status: "granted"
  }
  inventory?: Inventory
}
```

事务要求：

- 客户端只有在广告完整观看后才能调用 `ad.grantReward`。
- 服务端按 `idempotencyKey = ad:${userId}:${rewardId}:${adScene}` 幂等发放。
- `adRewardWatches` 记录 `watchId`，状态从 `ready` 变为 `completed`；非法、他人或已失效 `watchId` 不入账。
- `adRewardGrants` 记录发奖结果，建议在 CloudBase dev/staging 为 `idempotencyKey` 创建唯一索引。
- 发放内容等于原结算奖励中的资源型 `items`，即“再得一份同等资源”，不复制道具或付费权益。
- 中途退出、广告加载失败、广告展示失败不得调用发奖；若绕过调用但没有合法 `watchId`，返回 `REQUEST_INVALID` 且不入账。
- 重复请求返回 `already_granted`，不得再次增加库存。
- `ad.verifyReward` 存储异常时返回 `INTERNAL_ERROR` 和“广告奖励暂时不可用，请稍后再试”；`ad.grantReward` 发奖事务异常时返回 `INTERNAL_ERROR` 和“广告奖励暂时发放失败，请稍后重试”，响应保留 `requestId`，不暴露集合名或底层异常。

错误：

- `AUTH_REQUIRED`
- `SETTLEMENT_NOT_READY`
- `INVENTORY_NOT_FOUND`
- `REQUEST_INVALID`
- `INTERNAL_ERROR`

## 9. poster

W2-01 将三类静态海报升级为运行时生成、保存和分享合同。模板字段沿用 M08，不改变 `poster_promotion_static`、`poster_magic_hit_static`、`poster_pk_report_static` 的字段约定。

### poster.renderConfig

用途：客户端根据模板和字段数据请求可渲染配置，并取得可分享图片路径和 `posterMeta`。

请求：

```ts
type PosterRenderConfigRequest = {
  templateId: string
  posterData?: Record<string, string>
  sourceScene?: "promotion" | "magic_hit" | "pk_report" | "group_prediction" | "manual_preview"
}
```

响应：

```ts
type PosterRenderConfigResponse = {
  template: {
    id: string
    name: string
    type: string
    package?: "art-social"
    fields: string[]
  }
  renderConfig: {
    canvas?: { width: number; height: number }
    fields: string[]
    layout?: Record<string, unknown>
    palette?: Record<string, string>
    assetIds?: Record<string, string>
  }
  imagePath: string
  posterMeta: PosterMeta
  sharePayload: {
    title: string
    imagePath: string
    query: Record<string, string>
  }
}
```

规则：

- openid 必须来自云函数上下文。
- `posterData` 会按模板字段白名单归一化；项目名固定为“夏日足球杯”。
- 文案不得包含官方赛事/IP/球星/博彩红线词。
- 图片路径当前为可分享运行时路径占位，正式素材走 `art-social` 分包或平台保存能力。

### poster.savePosterMeta

用途：保存运行时生成的海报元数据，便于分享、复查和失败重试。

请求：

```ts
type PosterSaveMetaRequest = {
  posterMeta: PosterMeta
}
```

响应：

```ts
type PosterSaveMetaResponse = {
  posterMeta: PosterMeta
  idempotent: boolean
}
```

规则：

- 只能保存当前 openid 对应用户的 `posterMeta`。
- 重复保存同一 `posterMeta.id` 返回 `idempotent=true`，不生成重复记录。
- 存储异常时返回“海报暂时保存失败，请稍后重试”，不暴露集合名或底层异常。

错误：

- `AUTH_REQUIRED`
- `REQUEST_INVALID`
- `INTERNAL_ERROR`

## 10. subscribe

W2-05 只做“赛后结算提醒”技术占位。模板未获批或没有模板 ID 时，客户端必须隐藏入口；模板就绪时仅由用户点击入口后请求平台订阅授权；用户拒绝授权后不得反复弹窗打扰。

### subscribe.getSettlementReminderConfig

用途：读取赛后结算提醒是否可展示。当前只允许 `settlement_result_ready` 场景。

请求：

```ts
type SubscribeGetSettlementReminderConfigRequest = {
  templateId?: string
}
```

响应：

```ts
type SubscribeGetSettlementReminderConfigResponse = {
  scene: "settlement_result_ready"
  available: boolean
  templateStatus: "missing" | "pending_review" | "ready"
  templateId?: string
  hiddenReason?: "template_missing" | "template_pending_review"
  requestedAt: string
}
```

规则：

- `templateId` 为空时返回 `available=false`、`templateStatus="missing"`、`hiddenReason="template_missing"`。
- `config.getClientConfig` 新增 `subscribe.enabled` 和 `subscribe.settlementReminder`；即使开关开启，模板缺失也必须隐藏入口。
- 不做强制订阅、分享奖励或付费权益绑定。

### subscribe.recordSettlementReminderPreference

用途：记录用户对赛后结算提醒的授权结果。当前为占位合同，不发送真实订阅消息。

请求：

```ts
type SubscribeRecordSettlementReminderPreferenceRequest = {
  templateId: string
  matchId: string
  status: "authorized" | "denied"
}
```

响应：

```ts
type SubscribeRecordSettlementReminderPreferenceResponse = {
  preferenceKey: string
  templateId: string
  matchId: string
  status: "authorized" | "denied"
  shouldRequestAgain: boolean
  message: string
  recordedAt: string
}
```

规则：

- openid 必须来自云函数上下文。
- `status="denied"` 时返回 `shouldRequestAgain=false` 和“已关闭赛后提醒，不再打扰”，客户端不得继续重复请求授权。
- 模板获批前不展示入口；模板获批后仍需由 `subscribe.enabled` 远程开关控制。
- 客户端运行态通过 `platform.requestSubscribeMessage(templateId)` 获取授权结果，再调用本接口记录 `authorized/denied` 偏好；平台失败或服务端失败只展示固定用户文案，不透出模板 ID、底层接口名或堆栈。

错误：

- `AUTH_REQUIRED`
- `REQUEST_INVALID`

## 11. 客户端 mock 建议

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
- `ad.verifyReward`
- `ad.grantReward`
- `poster.renderConfig`
- `poster.savePosterMeta`
- `subscribe.getSettlementReminderConfig`
- `subscribe.recordSettlementReminderPreference`

mock 必须保留相同响应 envelope 和错误码，不要直接返回裸对象。

## 12. T04 本地验收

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

## 13. T06A 本地验收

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

## 14. M05 持久化 store 验收

本地 POC 回归：

```bash
node tools/seed/t04-poc.test.mjs
node tools/seed/t06a-prediction-contract.test.mjs
node tools/seed/t08-admin-settlement.test.mjs
node tools/seed/t09-settlement-reward.test.mjs
node cloudbase/functions/player/player-upgrade.test.mjs
node cloudbase/functions/m05-store-boundary.test.mjs
```

CloudBase smoke 脚本：

```bash
# 本地 memory dry-run
node cloudbase/functions/m05-cloudbase-smoke.test.mjs

# dev/staging 持久化 smoke
M05_STORE_MODE=cloudbase TCB_ENV=<dev-or-staging-env> node cloudbase/functions/m05-cloudbase-smoke.test.mjs
```

CloudBase smoke 会清理同名 smoke 数据，重建 `matches`、`players`、`inventories`，再走：

```text
prediction.submit -> admin.setMatchResult -> settlement.settleMatch -> settlement.listMine -> settlement.claim -> player.upgrade
```

通过标准：脚本输出 `M05 cloudbase smoke passed`，且 `predictions`、`settlements`、`rewards`、`inventories`、`players` 中能看到对应 smoke 记录和状态变化。
