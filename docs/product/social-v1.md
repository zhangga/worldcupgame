# Social v1

更新日期：2026-05-11
适用阶段：MVP 阶段 2
关联任务：M08-M11、W2-01、W2-02、W2-03、W2-05

## 1. 范围

v1.0 社交先做静态传播，不做复杂动效、不做分享得奖励、不接支付或通行证。

M08 已落地三类静态海报模板：

| 模板 ID | 用途 | 状态 | 预览 |
| --- | --- | --- | --- |
| `poster_promotion_static` | 段位晋升卡 | JSON 配置 + Cocos 运行时生成/保存/分享入口 | `tools/poster-preview/poster-preview.html` |
| `poster_magic_hit_static` | 神预测命中卡 | JSON 配置 + Cocos 运行时生成/保存/分享入口 | `tools/poster-preview/poster-preview.html` |
| `poster_pk_report_static` | PK 战报 | JSON 配置 + Cocos 运行时生成/保存/分享入口 | `tools/poster-preview/poster-preview.html` |

M09 已补微信群预测分享卡和单场群榜 TOP3 最小链路。W2-02 已补客户端群上下文运行时解析：真实 `shareTicket` 可用时走 `social.resolveGroupContext`，失败时稳定降级到 mock group key，用户仍进入同一场比赛详情。M10 已补好友 PK AI 模拟、客户端摘要和 PK 战报海报字段适配；W2-03 已补客户端推荐对手 flow，优先群内对手，其次全服榜单/AI 练习候选。M11 已补全服每日排行榜 MVP。W2-05 仅保留“赛后结算提醒”订阅技术占位，模板缺失时隐藏，模板就绪时由用户主动点击授权。

## 2. 合规口径

海报统一使用项目名“夏日足球杯”和原创抽象足球元素。模板不得出现：

- FIFA、World Cup、世界杯官方表达或视觉符号。
- 真实球队队徽、真实国家队球衣细节、真实球星姓名或肖像。
- 彩票、投注、下注、博彩等表达。
- 分享得奖励、强制分享、诱导分享。

## 3. 模板字段

三类模板统一 1080x1440，走 `art-social` 分包。字段配置位于：

```text
tools/poster-preview/poster-templates.json
client/assets/scripts/features/social/PosterTemplateCatalog.ts
```

公共字段：

| 字段 | 用途 |
| --- | --- |
| `projectName` | 固定为“夏日足球杯” |
| `playerName` | 玩家单主角球员名 |
| `rankLabel` | 当前段位 |
| `hitResultText` | 晋升、命中或 PK 亮点 |
| `miniProgramCodePlaceholder` | 小程序码预留位 |

模板扩展字段：

| 模板 | 扩展字段 |
| --- | --- |
| 晋升卡 | `previousRankLabel`、`newRankLabel` |
| 神预测命中卡 | `scoreText` |
| PK 战报 | `opponentName`、`scoreText` |

## 4. 预览方式

运行：

```bash
node tools/poster-preview/poster-preview.test.mjs
```

脚本会：

- 校验三类模板都存在。
- 校验画布尺寸、必填字段和安全区。
- 检查文案不含项目红线词。
- 生成 `tools/poster-preview/poster-preview.html`。

浏览器打开生成的 HTML 即可查看三张 SVG 静态预览。预览使用原创抽象足球元素和扫码引导文案；后续正式 PNG 背景、角色头像和真实小程序码替换时不改变字段合同。

## 5. Cocos 入口

Cocos 占位入口位于：

```text
client/assets/scripts/features/social/PosterMvpEntry.ts
```

可用方法：

- `showPromotionPosterPlaceholder()`
- `showMagicHitPosterPlaceholder()`
- `showPkReportPosterPlaceholder()`
- `showPoster(templateId, data)`
- `shareCurrentPosterPlaceholder()`

W2-01 起，入口会优先调用运行时合同：

```text
poster.renderConfig -> poster.savePosterMeta -> platform.saveImageToPhotosAlbum -> platform.shareAppMessage
```

成功后会优先尝试保存到相册，再发起分享；分享 payload 使用 `imageUrl = imagePath`，并携带 `sharePayload.query` 中的 `source=poster_share`、`templateId`、`posterId`。没有 API 或编辑器本地运行时，仍保留文本预览和分享参数预览，便于 GUI 验收；玩家可见码位文案统一为“扫码回到夏日足球杯”，不展示“占位”。

失败口径：

- `poster.renderConfig` 失败：展示“海报生成失败，请稍后重试”。
- `poster.savePosterMeta` 失败：展示“海报暂时保存失败，请稍后重试”。
- 平台不支持保存图片：展示“当前环境暂不支持保存图片，可先使用分享”，但不阻塞分享。
- 平台保存图片失败：展示“海报暂时无法保存到相册，请稍后重试”，但不阻塞分享。
- 错误文案不得暴露 `posterMetas` 集合名、索引名或底层异常。

## 6. M09 群预测分享卡

目标：用户可从单场比赛生成群预测分享卡，其他用户点入后回流到同一场比赛详情，并看到本场群榜 TOP3。M09 不做分享得奖励，也不把分享行为写入奖励、资源或结算。

客户端入口：

```text
client/assets/scripts/features/social/GroupPredictionCard.ts
client/assets/scripts/features/social/GroupPredictionMvpEntry.ts
```

客户端展示：

- `toGroupRankViewModel(response)` 生成本场群榜 TOP3 行、空态文案和更新时间。
- `formatGroupRankFailureMessage(response)` 统一群榜失败态为“群榜暂时加载失败，请稍后再试；预测主流程不受影响”，不会透传 `predictions` 集合名、堆栈、mock/debug 文案或底层异常。
- `GroupPredictionMvpEntry.refreshGroupRank()` 只展示服务端返回的群榜结果；失败时使用统一脱敏文案，不阻断预测详情、分享回流或提交预测主流程。

分享参数：

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `source` | 是 | 固定 `group_prediction_card` |
| `matchId` | 是 | 回流后打开的比赛 ID |
| `sourceGroupKey` | 是 | 群 key；真实群标识不可用时使用 mock key |

分享 payload 示例：

```ts
{
  title: "神预测门将邀你预测：夏日红队 vs 海风蓝队",
  path: "/pages/index/index",
  query: {
    source: "group_prediction_card",
    matchId: "match_mock_001",
    sourceGroupKey: "mock_group_alpha"
  }
}
```

回流规则：

- `AppBootstrap` 启动后读取 `platform.getLaunchContext().query`。
- 若 query 含 `source=group_prediction_card` 和 `matchId`，解析为群预测回流目标。
- 若 launch context 带 `shareTicket`，客户端会先通过 `platform.getShareInfo(shareTicket)` 获取 `encryptedData/iv`，再调用 `social.resolveGroupContext` 解析群上下文；解密能力不可用、字段缺失或服务端错误时，降级到合法 query `sourceGroupKey` 或 `mock_group_summer_cup`。
- 已创建球员用户直接进入 `match_center` 并调用 `MatchCenterEntry.openMatch(matchId)`。
- 新用户先完成创建球员，再自动进入同一场比赛详情。
- 从群卡回流的目标比赛提交预测时，客户端会把同一个 `sourceGroupKey` 透传给 `prediction.submit`。
- query 解析失败时按普通启动流程进入默认赛程页。

## 7. M09 群 key 降级

微信真实群标识需要平台分享能力返回 `shareTicket`，再通过 `wx.getShareInfo` 取得 `encryptedData/iv`，结合 session key 在服务端解密得到群上下文。W2-02 起客户端已接入 `GroupContextRuntime`、`platform.getShareInfo` 和 `social.resolveGroupContext` 合同，`auth.login` 会把 `wx.login` code 交给服务端用于刷新 `wechatSessions`；当前本地/Mock 路径仍允许使用 mock group key 降级：

```text
mock_group_summer_cup
mock_group_alpha
```

客户端会校验 group key 只允许 `A-Z/a-z/0-9/_/-` 且长度 3-64；非法或缺失时降级为 `mock_group_summer_cup`。当 `platform.getShareInfo` 已取得加密群信息时，客户端不会把 query 里的 mock/provided `sourceGroupKey` 同时提交给后端，避免绕过真实群解密。服务端会用 `wechatSessions.openid` 对应的 session key 解密 `encryptedData/iv`，拿到 `openGId` 后只保存不可逆 `sourceGroupKey`，不改变分享 query 字段名和用户路径。

`social.resolveGroupContext` 响应口径：

```ts
{
  sourceGroupKey: string,
  groupKeyMode: "mock" | "provided" | "wechat_group",
  resolved: boolean,
  fallbackReason?: "share_ticket_missing" | "group_decrypt_unavailable" | "resolve_failed",
  resolvedAt: string
}
```

隐私与合规边界：

- 不记录完整群名、原始 `openGId`、`shareTicket`、`encryptedData`、`sessionKey` 或可逆群身份。
- `sourceGroupKey` 必须是不可逆的业务 key，用于单场群榜过滤和排查来源。
- 群分享不产生奖励，不触发资源入账，也不作为强制分享入口。
- session key 只允许服务端通过登录链路写入 `wechatSessions`，客户端请求不得携带 session key。

## 8. M09 群榜云函数

云函数：

```text
cloudbase/functions/social/index.js
```

接口：

```ts
social.getGroupRank({
  matchId: string,
  sourceGroupKey: string
})
```

响应：

```ts
{
  matchId: string,
  sourceGroupKey: string,
  groupKeyMode: "mock" | "provided" | "wechat_group",
  rankSource: "prediction_store" | "mock_fallback",
  entries: Array<{
    rank: number,
    userId: string,
    playerId: string,
    playerName: string,
    score: number,
    predictionCount: number,
    bestLevel: "L1" | "L2" | "L3" | "SUPER",
    hitText: string
  }>,
  updatedAt: string
}
```

群榜口径：

- 只统计同一 `matchId + sourceGroupKey` 的预测。
- 未结算预测按参与分排序：L1=1、L2=2、L3=3、SUPER=4。
- 已结算预测按当前奖励级别折算展示分；命中分高于参与分，完美命中加分。
- 同分时按预测数量、提交时间、用户 ID 稳定排序。
- 只返回 TOP3。
- 若 mock group key 下暂无预测，返回 `rankSource="mock_fallback"` 的 TOP3 占位榜，便于 GUI 验收和冷启动演示。

`prediction.submit` 支持可选 `sourceGroupKey`，服务端会保存到 prediction 记录，用于群榜过滤。旧预测没有 group key 时只会落入默认 `mock_group_summer_cup`，不会被算入其他群。

## 9. M10 好友 PK 模拟

目标：基于两个玩家的 5 项属性，在服务端生成一份 10 秒内可完成的 AI 模拟战报。M10 不做实时操作型 PK、不做 2v2、不影响奖励或排行榜。

云函数：

```text
cloudbase/functions/pk/index.js
```

接口：

```ts
pk.listOpponentCandidates({
  playerId: string,
  sourceGroupKey?: string,
  limit?: number
})

// response
{
  playerId: string,
  sourceGroupKey?: string,
  candidates: Array<{
    playerId: string,
    userId?: string,
    playerName: string,
    rank?: string,
    rankLabel?: string,
    rankScore?: number,
    overallPower?: number,
    source: "group" | "leaderboard" | "recent" | "ai",
    reason?: string
  }>,
  fallbackText?: string,
  updatedAt?: string
}

pk.simulate({
  leftPlayerId: string,
  rightPlayerId: string,
  seed?: string
})
```

响应：

```ts
{
  reportId: string,
  seed: string,
  simulatedAt: string,
  leftPlayer: {
    id: string,
    name: string,
    rank: string,
    rankLabel: string,
    rankScore: number,
    overallPower: number
  },
  rightPlayer: {
    id: string,
    name: string,
    rank: string,
    rankLabel: string,
    rankScore: number,
    overallPower: number
  },
  score: { left: number, right: number },
  scoreText: string,
  winner: "left" | "right" | "draw",
  winnerPlayerId?: string,
  events: Array<{
    minute: number,
    type: "goal" | "save" | "press" | "counter" | "tackle" | "chance",
    side: "left" | "right",
    playerId: string,
    playerName: string,
    text: string
  }>,
  posterTemplateId: "poster_pk_report_static"
}
```

模拟口径：

- 只依赖双方玩家属性和 `seed`，同一输入必须输出同一份战报。
- 属性参与权重：进攻侧看 `attack`、`technique`、`mentality`、`stamina`；防守侧看 `defense`、`stamina`、`mentality`、`technique`。
- 比分限制为单侧 0-5 球。
- 战报事件数量为 3-5 条，按分钟升序展示。
- `winner` 只由比分决定，平局返回 `draw`。

客户端入口：

```text
client/assets/scripts/features/social/FriendPkReport.ts
client/assets/scripts/features/social/FriendPkOpponentFlow.ts
client/assets/scripts/features/social/FriendPkMvpEntry.ts
```

客户端展示：

- `loadFriendPkOpponentCandidates()` 读取服务端候选并生成候选行；没有微信好友链时，仍可展示群内预测、全服榜单或 AI 练习候选。
- `toFriendPkOpponentSceneViewModel()` 把候选行包装成正式场景按钮模型：标题“好友 PK”、候选行按钮“选择对手 / 已选择”、主按钮“发起 PK 战报”和次按钮“换一批对手”。没有候选时主按钮禁用，客户端不展示胜负、胜率或本地判定。
- `simulateFriendPkWithCandidate()` 只把选中的 `candidate.playerId` 传给 `pk.simulate`，胜负、比分和战报由服务端返回。
- PK 战报生成失败时，客户端统一展示“PK 战报生成失败，请稍后重试”，不把 `simulate`、堆栈或“模拟失败”等底层信息暴露给玩家。
- `formatFriendPkSummary(report)` 输出三段摘要：比分、胜者、关键事件。
- `FriendPkMvpEntry.loadOpponentCandidates(playerId, sourceGroupKey)` 展示推荐对手和场景按钮；`simulateWithSelectedOpponent(leftPlayerId, seed)` 调用注入的 `pkApi.simulate`，并把摘要写入 label。
- `FriendPkMvpEntry.simulate(leftPlayerId, rightPlayerId, seed)` 保留直接模拟入口，便于测试和旧入口兼容。
- `FriendPkMvpEntry.getCurrentPosterData()` 返回可直接传给 M08 `showPoster("poster_pk_report_static", data)` 的字段。
- `AppBootstrap` 在赛后分享区创建 `FriendPkRoot` 和 `FriendPkMvpRoot`，按钮为“换一批”和“发起 PK”；入口受 `pk.enabled` 控制，review 默认关闭，gray/production 默认开启并可远程关闭。

PK 战报海报字段映射：

| M08 字段 | M10 来源 |
| --- | --- |
| `playerName` | `leftPlayer.name` |
| `opponentName` | `rightPlayer.name` |
| `rankLabel` | `leftPlayer.rankLabel` |
| `scoreText` | `scoreText` |
| `hitResultText` | 胜者 + 第一条关键事件 |
| `miniProgramCodePlaceholder` | 继续使用字段名；玩家可见值统一为“扫码回到夏日足球杯” |

## 10. M11 全服每日排行榜

目标：v1.0 至少提供一种可用榜单，M11 默认使用全服段位分每日榜；同时保留预测分每日榜口径，好友榜和战队榜只保留接口降级，不强行补完整社交关系。

云函数：

```text
cloudbase/functions/leaderboard/index.js
```

接口：

```ts
leaderboard.getDaily({
  scope?: "world" | "friends" | "team",
  scoreType?: "rankScore" | "predictionScore",
  dateKey?: "YYYY-MM-DD",
  topLimit?: number
})

leaderboard.recalculateDaily({
  scope?: "world",
  scoreType?: "rankScore" | "predictionScore",
  dateKey?: "YYYY-MM-DD"
})

leaderboard.recalculateDailyAll({
  scope?: "world",
  dateKey?: "YYYY-MM-DD"
})
```

响应：

```ts
{
  boardId: string,
  scope: "world" | "friends" | "team",
  scoreType: "rankScore" | "predictionScore",
  dateKey: string,
  entries: Array<{
    rank: number,
    userId: string,
    playerId: string,
    displayName: string,
    playerName: string,
    score: number,
    rankKey: string,
    rankLabel: string,
    predictionCount: number,
    bestLevel?: "L1" | "L2" | "L3" | "SUPER",
    avatarUrl?: string,
    avatarFallback: "avatar_placeholder",
    profileMode: "authorized" | "fallback"
  }>,
  myEntry?: LeaderboardEntry,
  totalCount: number,
  filteredCount: number,
  reviewItems: Array<{
    userId: string,
    playerId: string,
    scoreType: "rankScore" | "predictionScore",
    score: number,
    reason: "score_out_of_range" | "profile_text_forbidden"
  }>,
  rankSource: "cached_daily" | "computed_daily" | "computed_live" | "mock_unavailable" | "degraded_unavailable",
  degraded?: boolean,
  degradedReason?: "leaderboard_unavailable",
  emptyText: string,
  updatedAt?: string
}
```

榜单口径：

- `rankScore`：按玩家当前 `rankScore` 倒序；同分按预测数、更新时间、用户/球员 ID 稳定排序。
- `predictionScore`：按当日预测记录服务端聚合；已结算命中分高于参与分，SUPER 完美命中最高；未结算预测只给参与分。
- `getDaily` 只返回服务端计算结果，客户端不得二次排序伪造名次。
- `recalculateDaily` 只允许系统或管理员触发，用于手动重算单个榜单。
- W2-04 起，`recalculateDailyAll` 只允许系统或管理员触发，用于每日定时任务一次性缓存 `rankScore` 和 `predictionScore` 两张全服榜；客户端仍只调用 `getDaily` 读取服务端缓存或服务端计算结果。
- 返回 `entries` 最多 TOP50；`myEntry` 可在 TOP50 外，用于展示“我的名次”。
- 空榜返回 `entries=[]` 和 `emptyText="今日榜单还在热身，完成预测或升级后再来看"`。
- 好友榜未就绪时展示“好友榜即将开启，先看全服每日榜”；战队榜未就绪时展示“战队榜暂未开放，先看全服每日榜”。客户端会过滤 `mock`、`MVP`、`placeholder` 等阶段/内部文案，避免出现在玩家可见榜单区。
- W3-01 起，`rankScore > 20000` 或当日 `predictionScore > 1000` 的异常分数不进入 `entries`，而是进入 `reviewItems`，并累加 `filteredCount` 供人工复核。
- W3-01 起，榜单公开展示会过滤用户可控昵称/球员名中的官方赛事/IP、真实球星和博彩类禁用表达。命中时不展示原文，改用 `夏日球员N` 降级名，不返回头像 URL，并在 `reviewItems` 记录 `reason="profile_text_forbidden"`。
- W3-03 起，`getDaily` 遇到榜单缓存读取或重算异常时返回 `rankSource="degraded_unavailable"`、`degraded=true` 和空榜文案“榜单暂时加载失败，请稍后再试；预测和成长流程不受影响”。后台补偿方式是由系统/admin 重新触发 `recalculateDailyAll`。

隐私与授权降级：

- 榜单优先展示游戏内球员名；只有 `profileAuthorized=true` 或等价授权字段明确为 true 时，才使用资料昵称和头像。
- 未授权头像一律不返回 `avatarUrl`，客户端使用 `avatarFallback="avatar_placeholder"`。
- 好友榜/战队榜 M11 只返回 `rankSource="mock_unavailable"` 与降级文案，不接微信好友链或复杂战队关系。

客户端入口：

```text
client/assets/scripts/features/social/LeaderboardViewModel.ts
client/assets/scripts/features/social/LeaderboardMvpEntry.ts
client/assets/scripts/app/AppBootstrap.ts
```

客户端展示：

- `toLeaderboardViewModel(response)` 生成 TOP50 行、标题、空榜文案、更新时间和我的名次。
- `formatLeaderboardDisplay(viewModel)` 用于 Cocos fallback label 展示。
- `formatLeaderboardFailureMessage(response)` 统一客户端失败态文案为“榜单暂时加载失败，请稍后再试；预测和成长流程不受影响”，不会透传 CloudBase 集合名、堆栈或调试信息。
- `LeaderboardMvpEntry.refreshDailyRankScore()` 默认读取全服段位分每日榜。
- `LeaderboardMvpEntry.refreshDailyPredictionScore()` 可切换到全服预测分每日榜。
- W2-04 起，`ApiClient` / `CloudBaseApiClient` / `MockApiClient` 提供 `leaderboard.getDaily` 客户端合同；`AppBootstrap` 在赛后分享区创建 `LeaderboardRoot` / `LeaderboardMvpRoot`、`LeaderboardButton` 和 `LeaderboardPredictionButton`，按钮文案为“段位榜”和“预测榜”。
- `leaderboard.enabled` 关闭时隐藏榜单根节点和两个刷新按钮；review 默认关闭，gray/production 默认开启但必须保留远程降级能力。

## 11. W2-05 赛后结算提醒

目标：只做“赛后结算提醒”技术占位，不把订阅消息与奖励、分享、付费权益或强制任务绑定。

客户端入口：

```text
client/assets/scripts/features/subscribe/SettlementReminderSubscribeViewModel.ts
client/assets/scripts/features/subscribe/SettlementReminderSubscribeFlow.ts
client/assets/scripts/app/AppBootstrap.ts
```

运行口径：

- `subscribe.enabled=false`、模板缺失或模板仍在审核时，`SubscribeReminderRoot` 和 `SettlementReminderButton` 必须隐藏。
- 模板就绪且用户点击“提醒我”时，客户端调用 `platform.requestSubscribeMessage(templateId)`；微信环境由 `CocosPlatformAdapter` 接到 `wx.requestSubscribeMessage`。
- 平台返回同意时写 `status="authorized"`；拒绝、封禁或过滤时写 `status="denied"`。
- 授权结果通过 `subscribe.recordSettlementReminderPreference` 记录；用户拒绝后 view model 禁用按钮并显示“已关闭赛后提醒，不再打扰”，后续不重复请求授权。
- 平台或服务端失败统一展示“赛后提醒暂时无法开启，请稍后再试”，不得透出模板 ID、`requestSubscribeMessage`、堆栈、debug 或 mock 文案。
- `PostMatchShareBandLayout` 已为 `SubscribeReminderRoot` 预留独立 slot，720x1280 fallback 布局中不与海报、群榜、PK、每日榜或广告入口重叠。

仍需 RC 阶段补充：

- 微信开发者工具或真机模板就绪路径的点击授权证据。
- 订阅模板审核状态与 `subscribe.enabled` 远程降级复核。

## 12. 后续接入

M09 群预测入口复用神预测卡字段，增加 `matchId` 和 `sourceGroupKey` 分享参数，不增加奖励。

M10 PK 模拟输出的 `scoreText`、`winner`、`events` 已可填入 `poster_pk_report_static`。W2-03 客户端对手候选 flow 只负责选择右侧玩家并触发服务端模拟，不在本地决定胜负。PK 入口由 `pk.enabled` 远程控制，关闭时隐藏赛后分享区的 PK 根节点和按钮。

M13 功能开关应加入 `poster.enabled` 和 `leaderboard.enabled`，关闭时隐藏对应入口。W2-04 App 入口补齐后，榜单入口显隐已由 `M15:gui-entrypoints` 覆盖 review 关闭、gray/production 开启。

W3-03 起，`poster.savePosterMeta` 遇到海报元数据存储异常时返回 `INTERNAL_ERROR` 和文案“海报暂时保存失败，请稍后重试”，不暴露底层集合或异常文本。后台补偿方式是用户稍后重试保存，技术值班按 `requestId` 排查 `posterMetas` 集合权限、索引和写入可用性。

W2-01 客户端运行时门禁已新增 `PosterRuntimeFlow`：覆盖生成、保存、重复保存幂等、平台保存相册、平台分享 payload 和失败文案降级。微信环境通过 `wx.saveImageToPhotosAlbum` 保存图片；编辑器/浏览器或平台失败时只展示固定用户文案，不暴露底层异常或 `cloud://` 路径。

W2-GUI 起，赛后分享区的 poster、群榜、PK、每日榜、广告和订阅提醒入口坐标统一由 `client/assets/scripts/app/PostMatchShareBandLayout.ts` 管理；`W2-GUI:post-match-share-band-layout` 机检 720x1280 fallback 布局不越界、不重叠，后续 Cocos/WDT 手点仍按 `ops/release/ux-game-feel-evidence-index.json` 补人工视觉证据。
