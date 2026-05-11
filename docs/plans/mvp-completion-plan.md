# MVP Completion Plan

更新日期：2026-05-11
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
- fixture sync、API-Football/football-data.org adapter、本地 fixture 回放和人工复核降级。
- 晋升卡、神预测卡、PK 战报三类静态海报模板、预览工具和 Cocos 占位入口。
- 群预测分享参数、回流到比赛详情、选角后继续打开目标比赛、单场群榜 TOP3 和 `sourceGroupKey` 透传。
- 好友 PK 固定 seed 模拟、3-5 条战报事件、客户端摘要和 PK 海报字段映射。
- 全服段位分每日榜、predictionScore 口径、TOP50、myEntry 和隐私降级。
- 合规、数据源、美术范围、冷启动、试玩 SOP 文档。

### 不足以称为 MVP 的部分

- M02 已补 L2/L3/SUPER 最小 fallback UI，但 Cocos/微信开发者工具 GUI 仍待 T11/M15 验收。
- M03 已补赛后奖励列表、领取奖励、训练点刷新到属性升级的 fallback UI，但 Cocos/微信开发者工具 GUI 仍待 T11/M15 验收，最终视觉待后续美术任务替换。
- M05/M06 已补 memory/cloudbase store 边界、CloudBase smoke 脚本、索引清单和 fake CloudBase 幂等事务测试；真实 dev/staging live smoke 仍待环境凭据。
- M07 已补 fixture sync、API-Football/football-data.org adapter、本地 fixture 回放和 `needs_review` 降级；真实 API key/live 样例仍待环境凭据。
- M08 已补三类静态海报模板和预览，但正式 PNG 背景、角色头像、小程序码保存和 GUI 截图仍待后续。
- M09 已补群预测卡参数、回流解析、群榜 TOP3 和 mock group key 降级，但真实微信群标识解密和 GUI 验收仍待后续。
- M10 已补好友 PK 模拟和战报摘要，但正式场景按钮、好友选择 UI、CloudBase live 和 GUI 验收仍待后续。
- M11 已补全服每日榜、预测分榜口径、隐私降级和好友/战队降级文案，但 live 定时触发、索引验证和 GUI 验收仍待后续。
- 激励视频尚未实现。
- 只有局部脚本测试，缺完整自动回归、GUI QA、压测和灰度记录。

## 3. 执行波次

| Wave | 日期 | 目标 | 必须产出 |
| --- | --- | --- | --- |
| A | 5/08-5/13 | 补齐核心客户端闭环并执行内部试玩 | M01-M04、T11 反馈表 |
| B | 5/13-5/17 | 准备 CloudBase live 验证和真实数据源样例验证 | live smoke / live sample 记录 |
| C | 5/18-5/24 | 补齐 MVP 社交传播与广告奖励 | M12-M13 |
| D | 5/25-6/05 | 完整测试、压测、灰度、发布候选 | M14-M18 |

## 4. 任务卡

### 已完成任务压缩索引

M01-M11 已完成，不再作为派单入口。详细文档索引见 `docs/project-progress-board.md` 第 2 节。

| ID | 压缩结论 | 主文档 | 后续归属 |
| --- | --- | --- | --- |
| M01 | telemetry 已接入选角、创建球员、比赛详情、预测成功/失败、属性升级；敏感字段过滤测试通过 | `docs/architecture/telemetry.md` | GUI 触发确认并入 M15 |
| M02 | 比赛详情已有 L2/L3/SUPER 最小预测 UI、稳定事件、锁盘和错误文案 | `docs/product/prediction-flow.md`、`docs/product/prediction-rules.md` | GUI 回归并入 M15 |
| M03 | 赛后奖励列表、领奖、inventory 刷新、训练点升级链路已跑通 | `docs/product/player-growth.md`、`docs/architecture/settlement.md` | fake CloudBase 幂等/并发已由 M06 覆盖 |
| M04 | 玩家主页已有发型、队服色、基础装备 itemIds、装备券占位的只读展示 | `docs/product/player-growth.md`、`docs/product/art-scope.md` | 正式视觉替换进入后续美术/海报任务 |
| M05 | memory/cloudbase store 边界、CloudBase smoke 脚本和索引清单已完成 | `docs/api/cloud-functions.md`、`docs/architecture/database.md`、`cloudbase/database/m05-indexes.json` | live smoke 待环境凭据 |
| M06 | fake CloudBase 覆盖重复提交、重复结算、重复领奖、并发升级和清理；文档补唯一键、事务边界、live 命令 | `docs/architecture/settlement.md`、`tools/seed/m06-cloudbase-idempotency.test.mjs` | live M06 待环境凭据 |
| M07 | fixture sync 支持 API-Football 主源和 football-data.org 备源；映射比分、状态、阶段、clean_sheet/red_card/late_goal；缺字段进入 `needs_review` 人工复核 | `ops/data-source/README.md`、`docs/architecture/database.md`、`cloudbase/functions/match/README.md` | live API key 和真实样例待补 |
| M08 | 晋升卡、神预测卡、PK 战报三类静态海报 JSON 配置、SVG/HTML 预览和 Cocos 占位入口已完成 | `docs/product/social-v1.md`、`docs/product/art-scope.md`、`tools/poster-preview/` | GUI 截图、正式素材和真实分享保存留后续 |
| M09 | 群预测卡参数、分享回流、选角后进比赛详情、`sourceGroupKey` 透传和单场群榜 TOP3 已完成；无分享奖励 | `docs/product/social-v1.md`、`cloudbase/functions/social/` | 真实群标识解密、shareTicket 和 GUI 验收留后续 |
| M10 | `pk.simulate` 固定 seed 模拟、比分/winner/3-5 条事件、客户端战报摘要和 M08 PK 海报字段映射已完成 | `docs/product/social-v1.md`、`cloudbase/functions/pk/` | 好友选择 UI、pk.enabled 开关和 GUI 验收留后续 |
| M11 | 全服段位分每日榜、predictionScore 榜、TOP50、myEntry、空榜文案、隐私授权降级和好友/战队榜降级接口已完成 | `docs/product/social-v1.md`、`cloudbase/functions/leaderboard/` | live 定时重算、索引验证和 `leaderboard.enabled` 留后续 |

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
| telemetry | `npm exec --yes --package tsx -- tsx tools/client-tests/services/telemetry/TelemetryService.test.mjs` | 事件白名单和敏感字段过滤通过 |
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
