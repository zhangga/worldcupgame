# Social v1

更新日期：2026-05-11
适用阶段：MVP 阶段 2
关联任务：M08-M11

## 1. 范围

v1.0 社交先做静态传播，不做复杂动效、不做分享得奖励、不接支付或通行证。

M08 已落地三类静态海报模板：

| 模板 ID | 用途 | 状态 | 预览 |
| --- | --- | --- | --- |
| `poster_promotion_static` | 段位晋升卡 | JSON 配置 + Cocos 占位入口 | `tools/poster-preview/poster-preview.html` |
| `poster_magic_hit_static` | 神预测命中卡 | JSON 配置 + Cocos 占位入口 | `tools/poster-preview/poster-preview.html` |
| `poster_pk_report_static` | PK 战报 | JSON 配置 + Cocos 占位入口 | `tools/poster-preview/poster-preview.html` |

M09 已补微信群预测分享卡和单场群榜 TOP3 最小链路。M10 已补好友 PK AI 模拟、客户端摘要和 PK 战报海报字段适配。M11 已补全服每日排行榜 MVP。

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

浏览器打开生成的 HTML 即可查看三张 SVG 静态预览。预览使用占位头像和占位小程序码，后续正式 PNG 背景和角色头像替换时不改变字段合同。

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

当前入口只输出文本预览和分享参数占位，不做图片保存。后续接微信能力时，应在服务端/客户端生成图片后再把 `imageUrl` 填进平台分享 payload。

## 6. M09 群预测分享卡

目标：用户可从单场比赛生成群预测分享卡，其他用户点入后回流到同一场比赛详情，并看到本场群榜 TOP3。M09 不做分享得奖励，也不把分享行为写入奖励、资源或结算。

客户端入口：

```text
client/assets/scripts/features/social/GroupPredictionCard.ts
client/assets/scripts/features/social/GroupPredictionMvpEntry.ts
```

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
- 已创建球员用户直接进入 `match_center` 并调用 `MatchCenterEntry.openMatch(matchId)`。
- 新用户先完成创建球员，再自动进入同一场比赛详情。
- 从群卡回流的目标比赛提交预测时，客户端会把同一个 `sourceGroupKey` 透传给 `prediction.submit`。
- query 解析失败时按普通启动流程进入默认赛程页。

## 7. M09 群 key 降级

微信真实群标识需要平台分享能力返回 `shareTicket`，再结合加密数据解密得到群上下文。当前工程尚未接入完整 `wx.getShareInfo`、session key 解密和服务端群标识保存能力，因此 M09 使用 mock group key 降级：

```text
mock_group_summer_cup
mock_group_alpha
```

客户端会校验 group key 只允许 `A-Z/a-z/0-9/_/-` 且长度 3-64；非法或缺失时降级为 `mock_group_summer_cup`。后续接真实微信能力时，只替换 group key 解析来源，不改变分享 query 字段名。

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
  groupKeyMode: "mock" | "provided",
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
client/assets/scripts/features/social/FriendPkMvpEntry.ts
```

客户端展示：

- `formatFriendPkSummary(report)` 输出三段摘要：比分、胜者、关键事件。
- `FriendPkMvpEntry.simulate(leftPlayerId, rightPlayerId, seed)` 调用注入的 `pkApi.simulate`，并把摘要写入 label。
- `FriendPkMvpEntry.getCurrentPosterData()` 返回可直接传给 M08 `showPoster("poster_pk_report_static", data)` 的字段。

PK 战报海报字段映射：

| M08 字段 | M10 来源 |
| --- | --- |
| `playerName` | `leftPlayer.name` |
| `opponentName` | `rightPlayer.name` |
| `rankLabel` | `leftPlayer.rankLabel` |
| `scoreText` | `scoreText` |
| `hitResultText` | 胜者 + 第一条关键事件 |
| `miniProgramCodePlaceholder` | 继续使用“小程序码占位” |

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
  rankSource: "cached_daily" | "computed_daily" | "computed_live" | "mock_unavailable",
  emptyText: string,
  updatedAt?: string
}
```

榜单口径：

- `rankScore`：按玩家当前 `rankScore` 倒序；同分按预测数、更新时间、用户/球员 ID 稳定排序。
- `predictionScore`：按当日预测记录服务端聚合；已结算命中分高于参与分，SUPER 完美命中最高；未结算预测只给参与分。
- `getDaily` 只返回服务端计算结果，客户端不得二次排序伪造名次。
- `recalculateDaily` 只允许系统或管理员触发，用于每日定时或手动重算。
- 返回 `entries` 最多 TOP50；`myEntry` 可在 TOP50 外，用于展示“我的名次”。
- 空榜返回 `entries=[]` 和 `emptyText="今日榜单还在热身，完成预测或升级后再来看"`。

隐私与授权降级：

- 榜单优先展示游戏内球员名；只有 `profileAuthorized=true` 或等价授权字段明确为 true 时，才使用资料昵称和头像。
- 未授权头像一律不返回 `avatarUrl`，客户端使用 `avatarFallback="avatar_placeholder"`。
- 好友榜/战队榜 M11 只返回 `rankSource="mock_unavailable"` 与降级文案，不接微信好友链或复杂战队关系。

客户端入口：

```text
client/assets/scripts/features/social/LeaderboardViewModel.ts
client/assets/scripts/features/social/LeaderboardMvpEntry.ts
```

客户端展示：

- `toLeaderboardViewModel(response)` 生成 TOP50 行、标题、空榜文案、更新时间和我的名次。
- `formatLeaderboardDisplay(viewModel)` 用于 Cocos fallback label 展示。
- `LeaderboardMvpEntry.refreshDailyRankScore()` 默认读取全服段位分每日榜。
- `LeaderboardMvpEntry.refreshDailyPredictionScore()` 可切换到全服预测分每日榜。

## 11. 后续接入

M09 群预测入口复用神预测卡字段，增加 `matchId` 和 `sourceGroupKey` 分享参数，不增加奖励。

M10 PK 模拟输出的 `scoreText`、`winner`、`events` 已可填入 `poster_pk_report_static`。

M13 功能开关应加入 `poster.enabled` 和 `leaderboard.enabled`，关闭时隐藏对应入口。
