# MVP Completion Plan

更新日期：2026-05-09
项目：夏日足球杯
目标：在 2026-06-05 前完成并验证 MVP 全功能，进入发布候选阶段。

## 1. 计划口径

MVP 指可上线测试的 v1.0 核心版本，不等于阶段 1 的本地 POC。MVP 必须让用户完整体验：

```text
创建球员 -> 查看赛程 -> L1/L2/L3/SUPER 趣味预测 -> 锁盘 -> 录入/同步赛果 -> 结算 -> 领奖 -> 属性/段位/装备成长 -> 社交分享/PK/群入口 -> 广告双倍资源
```

支付、通行证、技能系统、2v2、传奇报告不进入本轮 MVP。支付/通行证继续默认关闭。

## 2. 当前项目检查结论

### 已具备

- 工程结构、shared 类型规则、CloudBase 合同、Cocos 启动和 mock API。
- 选角、今日赛程、L1/L2/L3/SUPER 最小预测 UI、L1/L2/L3/SUPER 后端提交合同。
- admin 假结果录入、settlement/reward/claim POC、player.upgrade POC。
- 玩家主页最小外观/装备只读展示，覆盖发型、队服色、基础装备 itemIds 和装备券占位。
- telemetry 服务、telemetry.log POC 与关键客户端触发点。
- 合规、数据源、美术范围、冷启动、试玩 SOP 文档。

### 不足以称为 MVP 的部分

- M02 已补 L2/L3/SUPER 最小 fallback UI，但 Cocos/微信开发者工具 GUI 仍待 T11/M15 验收。
- M03 已补赛后奖励列表、领取奖励、训练点刷新到属性升级的 fallback UI，但 Cocos/微信开发者工具 GUI 仍待 T11/M15 验收，最终视觉待后续美术任务替换。
- M05 已补 memory/cloudbase store 边界、CloudBase smoke 脚本和索引清单；真实 dev/staging live smoke、唯一索引和并发事务实测仍待 M06。
- 真实赛事数据同步和字段降级没有代码实现。
- 社交传播、群入口、PK、排行榜、激励视频尚未实现。
- 只有局部脚本测试，缺完整自动回归、GUI QA、压测和灰度记录。

## 3. 执行波次

| Wave | 日期 | 目标 | 必须产出 |
| --- | --- | --- | --- |
| A | 5/08-5/13 | 补齐核心客户端闭环并执行内部试玩 | M01-M04、T11 反馈表 |
| B | 5/13-5/17 | 验证 CloudBase 幂等事务并接入赛事数据 | M06-M07 |
| C | 5/18-5/24 | 补齐 MVP 社交传播与广告奖励 | M08-M13 |
| D | 5/25-6/05 | 完整测试、压测、灰度、发布候选 | M14-M18 |

## 4. 任务卡

### 已完成任务压缩索引

M01-M05 已完成，不再作为派单入口。详细文档索引见 `docs/project-progress-board.md` 第 2 节。

| ID | 压缩结论 | 主文档 | 后续归属 |
| --- | --- | --- | --- |
| M01 | telemetry 已接入选角、创建球员、比赛详情、预测成功/失败、属性升级；敏感字段过滤测试通过 | `docs/architecture/telemetry.md` | GUI 触发确认并入 M15 |
| M02 | 比赛详情已有 L2/L3/SUPER 最小预测 UI、稳定事件、锁盘和错误文案 | `docs/product/prediction-flow.md`、`docs/product/prediction-rules.md` | GUI 回归并入 M15 |
| M03 | 赛后奖励列表、领奖、inventory 刷新、训练点升级链路已跑通 | `docs/product/player-growth.md`、`docs/architecture/settlement.md` | 幂等/事务实测并入 M06 |
| M04 | 玩家主页已有发型、队服色、基础装备 itemIds、装备券占位的只读展示 | `docs/product/player-growth.md`、`docs/product/art-scope.md` | 正式视觉替换进入后续美术/海报任务 |
| M05 | memory/cloudbase store 边界、CloudBase smoke 脚本和索引清单已完成 | `docs/api/cloud-functions.md`、`docs/architecture/database.md`、`cloudbase/database/m05-indexes.json` | live smoke、唯一索引和事务实测并入 M06 |

### M06 CloudBase Idempotency + Transaction Tests

优先级：P0
写入范围：`cloudbase/functions/`、`tools/seed/`、`docs/architecture/settlement.md`

目标：用测试证明重复提交、重复结算、重复领奖、并发升级不会破坏公平性。

验收：

- `unique(userId, matchId, level)` 或等价索引/幂等键生效。
- 同一 prediction 不重复生成 reward。
- 同一 reward 不重复入账。
- 并发升级不会把 training_point 扣成负数。
- 新增脚本可重复执行，并输出通过/失败摘要。

派单提示词：

```text
请完成 M06 CloudBase Idempotency + Transaction Tests。基于 M05 的 CloudBase 持久化实现，补重复提交、重复结算、重复领奖、并发升级的事务和幂等测试。要求测试脚本可重复运行，不污染正式数据；更新 settlement 架构文档。
```

### M07 Fixture Sync + Data Source Adapter

优先级：P0
写入范围：`cloudbase/functions/match/`、`tools/seed/`、`ops/data-source/`、`docs/architecture/database.md`

目标：实现 API-Football/备源字段到本项目 match/result 的最小映射和人工复核降级。

验收：

- 可导入 fixtures 到 matches 集合。
- 可把 finished 结果映射为 outcome、score、specialEvents。
- MVP/POTM 不进入自动结算。
- 数据源缺字段时标记 `needsManualReview`，不自动发奖。
- 无 API key 时可用 fixture JSON 回放测试。

派单提示词：

```text
请完成 M07 Fixture Sync + Data Source Adapter。根据 ops/data-source/README.md，把 API-Football/football-data 字段映射到 matches/result。没有真实 key 时使用本地 fixture JSON 回放。MVP/POTM 不自动结算；字段缺失要标记人工复核。补测试和文档。
```

### M08 Poster MVP: Promotion + Prediction + PK

优先级：P0
写入范围：`client/assets/scripts/features/social/`、`tools/poster-preview/`、`docs/product/social-v1.md`、`docs/product/art-scope.md`

目标：完成 3 类静态海报的配置、预览和 Cocos 端生成入口。

验收：

- 晋升卡、神预测卡、PK 战报均有 JSON 配置和占位模板。
- 字段包含项目名、球员名、段位、比分/命中结果、小程序码占位。
- 文案不含官方赛事/IP/博彩表达。
- 预览工具或 Cocos 手动截图验证不重叠。

派单提示词：

```text
请完成 M08 Poster MVP。基于 O03 美术范围，先做静态模板：晋升卡、神预测卡、PK 战报。不要接真实官方赛事素材，不做复杂动效。需要提供模板字段、预览方式、Cocos 端生成入口或占位入口，并更新 social/art 文档。
```

### M09 Group Prediction Card + Group Rank MVP

优先级：P0
写入范围：`client/assets/scripts/features/social/`、`cloudbase/functions/social/` 或 `cloudbase/functions/prediction/`、`docs/product/social-v1.md`

目标：微信群预测入口可分享、可回流、可形成单场群榜 MVP。

验收：

- 分享参数包含 matchId、sourceGroupKey 或 mock group key。
- 新用户点入后可进入对应比赛详情。
- 群榜至少能展示本场 TOP3 mock/真实数据。
- 不出现分享得奖励。

派单提示词：

```text
请完成 M09 Group Prediction Card + Group Rank MVP。实现微信群预测分享卡的参数、回流、单场群榜 TOP3 的最小链路。不要做分享得奖励。若微信真实群标识能力暂不可用，用 mock group key 和文档说明降级。
```

### M10 Friend PK Simulation MVP

优先级：P1
写入范围：`cloudbase/functions/pk/`、`client/assets/scripts/features/social/`、`docs/product/social-v1.md`

目标：基于两个玩家属性做 10 秒内 AI 模拟并产出 PK 战报数据。

验收：

- 输入双方 playerId，输出比分、关键事件、winner。
- 模拟结果只依赖属性和可控随机种子，便于测试。
- 客户端可展示战报摘要。
- 战报数据可喂给 M08 PK 海报。

派单提示词：

```text
请完成 M10 Friend PK Simulation MVP。新增 pk.simulate POC，输入双方球员属性，输出比分、winner 和 3-5 条战报事件。结果应可用 seed 固定，便于测试。客户端先做摘要展示，并能把数据交给 PK 战报海报。
```

### M11 Leaderboard MVP

优先级：P1
写入范围：`cloudbase/functions/leaderboard/`、`client/assets/scripts/features/social/`、`docs/product/social-v1.md`

目标：提供至少一种可用排行榜，优先全服预测分/段位分每日榜。

验收：

- 榜单可按 rankScore 或 predictionScore 排序。
- 每日重算或手动重算，不在客户端排序伪造。
- 客户端展示 TOP50 和我的名次。
- 用户昵称/头像展示遵守隐私授权和降级规则。

派单提示词：

```text
请完成 M11 Leaderboard MVP。优先做全服段位分或预测分每日榜，服务端计算，客户端只展示。需要 TOP50、我的名次、空榜降级文案。好友/战队榜可留接口或 mock，不强行一次做完。
```

### M12 Rewarded Video Double Reward

优先级：P0
写入范围：`client/assets/scripts/features/monetization/`、`cloudbase/functions/ad/`、`docs/api/cloud-functions.md`、`ops/compliance/README.md`

目标：只接“结算双倍资源”激励视频，完整观看才发奖，中途退出不发奖。

验收：

- 广告按钮只在 pending/claimed reward 合理状态出现。
- 完整观看后服务端按 `userId + rewardId + adScene` 幂等发放双倍奖励。
- 中途退出、广告失败、重复请求不发奖。
- 不启用分享兜底奖励。
- 支付/通行证仍关闭。

派单提示词：

```text
请完成 M12 Rewarded Video Double Reward。只实现结算资源双倍的激励视频场景，不接通行证和支付。客户端调用广告能力后必须由服务端 ad.verifyReward/grantReward 幂等发奖；中途退出和广告失败不发奖；不做分享兜底。
```

### M13 Feature Flags + Compliance Gates

优先级：P0
写入范围：`cloudbase/functions/config/`、`client/assets/scripts/services/api/`、`ops/compliance/README.md`、`docs/architecture/database.md`

目标：上线前所有高风险功能可远程关闭，审核包默认支付关闭。

验收：

- 至少支持 `payment.enabled=false`、`pass.enabled=false`、`ad.enabled`、`poster.enabled`、`groupShare.enabled`、`leaderboard.enabled`。
- 客户端启动后读取配置并隐藏关闭功能入口。
- 审核/灰度/生产可用不同配置。
- 文档列出每个开关的默认值和负责人。

派单提示词：

```text
请完成 M13 Feature Flags + Compliance Gates。实现远程配置读取和客户端功能入口隐藏。支付/通行证默认 false；广告、海报、群分享、榜单可按环境开关。更新合规和架构文档。
```

### M14 MVP Automated Regression Suite

优先级：P0
写入范围：`tools/seed/`、`tools/test/`、`docs/plans/mvp-test-plan.md`

目标：把核心 MVP 变成可重复运行的自动回归。

验收：

- 一条命令跑通 shared typecheck、client typecheck、T04/T06A/T08/T09/T12 回归、M05-M13 新脚本。
- 输出清晰的 pass/fail 摘要。
- 覆盖新用户、预测、录结果、结算、领奖、升级、重复保护、广告双倍。

派单提示词：

```text
请完成 M14 MVP Automated Regression Suite。新增一条可重复运行的 MVP 回归命令，串起 shared/client typecheck、现有 seed 测试和 M05-M13 新增测试。输出 pass/fail 摘要，失败时能定位到任务模块。
```

### M15 Cocos/微信开发者工具 Full QA

优先级：P0
写入范围：`ops/playtest/`、`docs/plans/mvp-test-plan.md`

目标：完成 GUI 层完整测试，不再只依赖 TypeScript 和脚本。

验收：

- Cocos Preview 主流程截图/录屏编号齐全。
- 微信开发者工具主流程截图/录屏编号齐全。
- 覆盖新手、L1/L2/L3、结算、领奖、升级、海报、群分享、广告入口关闭/开启。
- P0/P1 缺陷登记完整。

派单提示词：

```text
请完成 M15 Cocos/微信开发者工具 Full QA。按 docs/plans/mvp-test-plan.md 执行 GUI 主流程测试，记录设备、版本、截图/录屏编号、P0/P1/P2 缺陷。不要写真实手机号、微信号或可识别私人信息。
```

### M16 Settlement Load Test + Disaster Drill

优先级：P0
写入范围：`tools/loadtest/`、`docs/plans/mvp-test-plan.md`、`docs/architecture/settlement.md`

目标：验证赛后批量结算不会重复发奖，并形成灾备流程。

验收：

- 可生成至少 10k 假预测并触发结算测试。
- 记录耗时、失败数、重复发奖数、重试结果。
- 模拟数据源延迟、结果冲突、重复触发、部分失败。
- 给出降级策略：结算中提示、人工复核、延迟发奖。

派单提示词：

```text
请完成 M16 Settlement Load Test + Disaster Drill。新增 loadtest 工具生成大量假预测，测试 settlement 批量结算、重复触发和失败重试。输出压测结果表和灾备流程，更新 settlement 文档。
```

### M17 100-300 人灰度与问题清零

优先级：P0
写入范围：`ops/playtest/`、`ops/content-calendar/`、`docs/plans/mvp-test-plan.md`

目标：组织小规模灰度，验证真实用户是否能完成 MVP。

验收：

- 至少 100 人进入，至少 50 人完成首预测。
- 至少 30 人完成结算/领奖/升级闭环。
- 分享、PK、广告入口至少各有 20 次有效操作或明确降级结论。
- 未解决 P0 为 0，P1 都有负责人和截止时间。

派单提示词：

```text
请执行 M17 100-300 人灰度与问题清零。基于 O04 种子池和 M15/M16 测试结果，组织小规模灰度，记录漏斗、缺陷、反馈和 Go/No-Go。真实联系方式放私有表，不进仓库。
```

### M18 Launch RC Checklist

优先级：P0
写入范围：`ops/launch-sop/`、`ops/compliance/`、`docs/plans/mvp-test-plan.md`

目标：形成发布候选检查清单和最终风险台账。

验收：

- 审核材料、隐私政策、素材授权、功能开关、测试账号、客服入口均有记录。
- 支付/通行证确认关闭。
- 数据源、结算、海报、广告、群分享、排行榜都有开关和降级方案。
- 发布前未解决 P0 为 0。

派单提示词：

```text
请完成 M18 Launch RC Checklist。整理发布候选检查清单，覆盖审核材料、隐私、素材授权、功能开关、测试账号、客服、支付关闭、数据源、结算、海报、广告、群分享和排行榜降级方案。输出最终风险台账。
```

## 5. MVP 测试矩阵

| 测试层 | 命令/方式 | 通过标准 |
| --- | --- | --- |
| shared 类型 | `npm exec --yes --package=typescript -- tsc -p packages/shared/tsconfig.json --noEmit` | 无类型错误 |
| client 类型 | `npm exec --yes --package typescript@5.4.5 -- tsc -p client/tsconfig.json --noEmit` | 无类型错误 |
| POC 回归 | `node tools/seed/t04-poc.test.mjs` 等现有脚本 | 全部退出码 0 |
| telemetry | `npm exec --yes --package tsx -- tsx client/assets/scripts/services/telemetry/TelemetryService.test.mjs` | 事件白名单和敏感字段过滤通过 |
| CloudBase smoke | M05 新增脚本 | dev/staging 真实集合读写通过 |
| GUI QA | Cocos Preview + 微信开发者工具 | 主流程截图/录屏齐全，P0 为 0 |
| 压测 | M16 loadtest | 无重复发奖，失败可重试 |
| 合规 | O01/M18 检查表 | 无官方 IP、博彩、支付误入口 |

## 6. MVP 完成定义

满足以下条件后，MVP 才能进入发布候选：

- M01-M18 全部 Done 或有明确降级决策。
- 自动回归、CloudBase smoke、GUI QA、压测、灰度均有记录。
- 未解决 P0 为 0。
- 支付/通行证在所有环境默认关闭。
- 社交/广告/榜单/海报均可远程关闭。
- 结算误判、数据源延迟、海报失败、广告失败都有用户可理解的降级文案。
