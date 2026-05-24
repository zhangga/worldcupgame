# CloudBase 集合设计 v0

创建日期：2026-04-28
适用任务：T02 CloudBase 数据模型与函数合同
关联 shared：`packages/shared/src/types`

## 1. 通用约定

- 所有集合文档使用 `id` 作为业务 ID，同时保留 CloudBase `_id`。
- 时间字段使用 ISO 8601 字符串，命名为 `createdAt`、`updatedAt`、`submittedAt`、`settledAt` 等。
- 关键写入必须走云函数，客户端只能读取经过权限允许的公开或本人数据。
- 服务端锁盘时间：`lockAt = kickoffAt - 15min`。最终判断以服务端当前时间和 `matches.lockAt` 为准。
- 索引字段命名按业务字段记录，实际 CloudBase 控制台配置时按同名字段创建。
- M05 持久化实现通过 `cloudbase/functions/_shared/store.js` 抽象 store；本地 `__mock*` 默认走 memory store，dev/staging 可用 `M05_STORE_MODE=cloudbase` 或事件 `__store: "cloudbase"` 走 CloudBase 集合。
- M05 CloudBase store 创建文档时尽量让业务 `id` 与 `_id` 相同，便于 smoke 脚本重复清理和人工排查；已有历史数据只要求业务 `id` 可查询。
- M05 索引验收清单见 `cloudbase/database/m05-indexes.json`，先在 dev/staging 创建唯一索引，再运行 CloudBase smoke。

## 2. 权限总览

| 集合 | 客户端读 | 客户端写 | 云函数写 | 说明 |
| --- | --- | --- | --- | --- |
| `users` | 仅本人 | 禁止 | 允许 | 登录、资料、绑定球员 |
| `players` | 仅本人 | 禁止 | 允许 | 创建、升级、外观保存 |
| `matches` | 允许读公开字段 | 禁止 | 允许 | 赛程、比分、状态 |
| `predictions` | 仅本人 | 禁止 | 允许 | 提交、锁定、结算结果 |
| `settlements` | 仅本人 | 禁止 | 允许 | 结算记录，幂等 |
| `rewards` | 仅本人 | 禁止 | 允许 | 领奖状态，防重复 |
| `inventories` | 仅本人 | 禁止 | 允许 | 资源余额和物品 |
| `wechatSessions` | 禁止 | 禁止 | 允许 | 微信 session key 服务端保存，用于群上下文解密 |

## 3. users

用途：微信身份、基础资料、当前球员关系。

字段：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `_id` | string | 是 | CloudBase 文档 ID |
| `id` | string | 是 | 业务 ID，建议与 `_id` 保持一致 |
| `openid` | string | 是 | 微信 openid，唯一 |
| `unionid` | string | 否 | 可用时保存 |
| `profile.nickname` | string | 否 | 用户昵称 |
| `profile.avatarUrl` | string | 否 | 用户头像 |
| `profile.countryCode` | string | 否 | 国家/地区展示 |
| `playerId` | string | 否 | 当前主角球员 ID |
| `currentTeamId` | string | 否 | 当前战队 ID |
| `onboardingCompleted` | boolean | 是 | 是否完成创建球员 |
| `status` | active/banned/deleted | 是 | 用户状态 |
| `lastLoginAt` | string | 否 | 最近登录时间 |
| `createdAt` / `updatedAt` | string | 是 | 审计字段 |

索引：

- 唯一索引：`openid`
- 普通索引：`playerId`
- 普通索引：`status, updatedAt`

写入边界：

- `auth.login` 可创建或更新 `openid`、`lastLoginAt`。
- `auth.upsertProfile` 可更新 `profile`。
- `player.create` 可写入 `playerId` 和 `onboardingCompleted`。

### 3.1 wechatSessions

用途：保存服务端获取到的微信 `session_key`，只用于 `social.resolveGroupContext` 解密 `wx.getShareInfo` 返回的 `encryptedData/iv`。客户端不得读取或写入，也不得把 session key 作为请求 payload 传给云函数。

字段：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `_id` / `id` | string | 是 | 建议使用 `openid` 或稳定业务 ID |
| `openid` | string | 是 | 微信 openid，唯一 |
| `sessionKey` | string | 是 | 微信 session key，仅服务端可读写 |
| `updatedAt` | string | 是 | 最近刷新时间 |
| `expiresAt` | string | 否 | 过期时间，后续可由定时清理使用 |

索引：

- 唯一索引：`openid`
- 普通索引：`updatedAt`

## 4. players

用途：单主角球员养成数据。

字段：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `_id` / `id` | string | 是 | 球员 ID |
| `userId` | string | 是 | 所属用户 |
| `name` | string | 是 | 球员名 |
| `templateId` | string | 是 | 初始模板 |
| `appearance` | object | 是 | 外观配置 |
| `attributes.attack` | number | 是 | 进攻 |
| `attributes.defense` | number | 是 | 防守 |
| `attributes.technique` | number | 是 | 技术 |
| `attributes.stamina` | number | 是 | 体能 |
| `attributes.mentality` | number | 是 | 心态 |
| `rank` | string | 是 | 训练营、预备队、主力、核心、传奇、球王对应 key |
| `rankScore` | number | 是 | 段位积分 |
| `totalTrainingPointsSpent` | number | 是 | 累计消耗训练点 |
| `createdAt` / `updatedAt` | string | 是 | 审计字段 |

索引：

- 唯一索引：`userId`
- 普通索引：`rank, rankScore`
- 普通索引：`updatedAt`

写入边界：

- `player.create` 创建。
- `player.upgrade` 原子扣减 `inventories.balances.training_point` 并更新属性、段位。
- 客户端禁止直写，避免篡改属性和段位。

## 5. matches

用途：赛程、锁盘、比分和结果。

字段：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `_id` / `id` | string | 是 | 比赛 ID |
| `stage` | string | 是 | 小组赛、淘汰赛等 |
| `roundName` | string | 否 | 展示用轮次 |
| `homeTeam` / `awayTeam` | object | 是 | 队伍快照，避免外部源改名影响历史 |
| `kickoffAt` | string | 是 | 开赛时间 |
| `lockAt` | string | 是 | 锁盘时间，默认开赛前 15 分钟 |
| `status` | string | 是 | scheduled、locked、live、finished、settled 等 |
| `score.home` / `score.away` | number | 否 | 完赛后比分 |
| `score.outcome` | string | 否 | home_win、draw、away_win |
| `source.provider` | string | 是 | manual、api_football、backup、mock |
| `source.sourceMatchId` | string | 否 | 外部源 ID |
| `source.lastSyncedAt` | string | 否 | 最近同步时间 |
| `createdAt` / `updatedAt` | string | 是 | 审计字段 |

索引：

- 普通索引：`kickoffAt`
- 普通索引：`status, kickoffAt`
- 普通索引：`source.provider, source.sourceMatchId`

写入边界：

- 客户端允许读取赛程公开字段。
- 赛事同步、结果录入、状态推进必须走后端或 admin 云函数。

## 6. predictions

用途：用户对比赛的预测记录。

字段：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `_id` / `id` | string | 是 | 预测 ID |
| `userId` | string | 是 | 用户 ID |
| `playerId` | string | 是 | 球员 ID |
| `matchId` | string | 是 | 比赛 ID |
| `level` | L1/L2/L3/SUPER | 是 | 预测层级 |
| `pick` | object | 是 | 预测内容，结构见 API 文档 |
| `status` | string | 是 | submitted、locked、settled、void |
| `submittedAt` | string | 是 | 提交时间 |
| `lockedAt` | string | 否 | 服务端锁定时间 |
| `settlementResult` | object | 否 | 结算结果快照 |
| `createdAt` / `updatedAt` | string | 是 | 审计字段 |

索引：

- 唯一索引：`userId, matchId, level`
- 普通索引：`matchId, level`
- 普通索引：`userId, submittedAt`
- 普通索引：`status, matchId`

写入边界：

- `prediction.submit` 创建。
- 重复提交同一 `userId + matchId + level` 直接拒绝，返回 `PREDICTION_DUPLICATE`。
- 服务端使用 `matches.lockAt` 判断是否允许提交，锁盘后返回 `MATCH_LOCKED`。

## 7. settlements

用途：预测结算记录，保证幂等。

字段：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `_id` / `id` | string | 是 | 结算 ID |
| `matchId` | string | 是 | 比赛 ID |
| `predictionId` | string | 是 | 预测 ID |
| `userId` | string | 是 | 用户 ID |
| `playerId` | string | 是 | 球员 ID |
| `status` | string | 是 | pending、settled、skipped、failed |
| `result` | object | 否 | correct、perfect、reason |
| `rewardItems` | array | 是 | 本次结算产生的奖励项 |
| `idempotencyKey` | string | 是 | 幂等键 |
| `settledAt` | string | 否 | 结算时间 |
| `failureReason` | string | 否 | 失败原因 |
| `createdAt` / `updatedAt` | string | 是 | 审计字段 |

索引：

- 唯一索引：`idempotencyKey`
- 唯一索引：`predictionId`
- 普通索引：`matchId, status`
- 普通索引：`userId, settledAt`

写入边界：

- 仅 `settlement.settleMatch` 或后续结算队列写入。
- 客户端只能通过 `settlement.listMine` 查询本人结算。

## 8. rewards

用途：可领取奖励记录，防止重复领取。

字段：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `_id` / `id` | string | 是 | 奖励 ID |
| `userId` | string | 是 | 用户 ID |
| `sourceType` | string | 是 | prediction_settlement、starter_grant、admin_adjustment |
| `sourceId` | string | 是 | 来源 ID，结算奖励使用 settlementId |
| `items` | array | 是 | 奖励内容 |
| `status` | string | 是 | pending、claimed、expired、void |
| `claimedAt` | string | 否 | 领取时间 |
| `expiresAt` | string | 否 | 过期时间 |
| `createdAt` / `updatedAt` | string | 是 | 审计字段 |

索引：

- 唯一索引：`sourceType, sourceId, userId`
- 普通索引：`userId, status`
- 普通索引：`expiresAt`

写入边界：

- 结算云函数创建 `pending` 奖励。
- `settlement.claim` 原子更新 `rewards.status` 和 `inventories`。

## 9. inventories

用途：资源余额和物品库存。

字段：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `_id` / `id` | string | 是 | 库存 ID |
| `userId` | string | 是 | 用户 ID |
| `balances.training_point` | number | 是 | 训练点 |
| `balances.coin` | number | 是 | 金币 |
| `balances.rank_score` | number | 是 | 段位积分入账记录用余额 |
| `balances.equipment_token` | number | 是 | 装备券 |
| `items` | array | 是 | 装备和外观物品 |
| `createdAt` / `updatedAt` | string | 是 | 审计字段 |

索引：

- 唯一索引：`userId`
- 普通索引：`updatedAt`

写入边界：

- `player.create` 创建初始库存。
- `player.upgrade` 扣减训练点。
- `settlement.claim` 增加奖励资源和物品。
- 客户端禁止直写。

## 10. 待后续确认

- 数据源字段映射和外部比赛 ID 唯一性：等待 O02。
- `rank_score` 是否保留为库存余额或仅作为 Player 字段：等待 T09 数值设计。
- 是否需要单独 `teams` 集合：阶段 1 非关键路径，等待社交任务。
- M06 需要补充重复提交、重复结算、重复领奖和并发升级的 CloudBase 事务/唯一索引实测记录；M05 只提供事务调用边界和 smoke 链路。
