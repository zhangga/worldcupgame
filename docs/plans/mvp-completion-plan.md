# MVP Completion Plan

更新日期：2026-05-13
项目：夏日足球杯
目标：在 2026-06-05 前完成并验证 MVP 全功能，进入发布候选阶段。

> **历史参考：** 本文件记录 M01-M18 的 MVP 完成计划和灰度追溯材料。2026-05-17 起，新任务主入口已迁移到 `docs/plans/v1-launch-product-plan.md`，派单以 `docs/project-progress-board.md` 和 `docs/subagent-dispatch-quickstart.md` 的最新口径为准。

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
- 结算双倍资源激励视频、微信广告完整观看判断、服务端幂等发奖和失败不发奖兜底。
- 远程功能开关、review/gray/production 配置、fail-closed 默认值、支付/通行证默认关闭和入口隐藏 helper。
- 一条命令的 MVP 自动回归，覆盖 shared/client typecheck、T04/T06A/T08/T09/T12、M01-M13 脚本和核心覆盖点。
- 竖屏 720x1280 改造、Cocos/WDT portrait 正式截图和微信开发者工具手点主流程录屏；M15-P1-003 已 Fixed / Manual Verified。
- M16 本地 10k 结算压测和灾备演练；重复触发、部分失败重试、重复领奖均未产生重复发奖。
- M17 灰度执行包、招募日历、漏斗表、缺陷台账和 Go/No-Go 口径已建立。
- 合规、数据源、美术范围、冷启动、试玩 SOP 文档。

### 不足以称为 MVP 的部分

- M02 已补 L2/L3/SUPER 最小 fallback UI，M15/UX01C 已覆盖竖屏 GUI；正式视觉待后续美术任务替换。
- M03 已补赛后奖励列表、领取奖励、训练点刷新到属性升级的 fallback UI，M15/UX01C 已覆盖竖屏 GUI；正式视觉待后续美术任务替换。
- M05/M06 已补 memory/cloudbase store 边界、CloudBase smoke 脚本、索引清单和 fake CloudBase 幂等事务测试；真实 dev/staging live smoke 仍待环境凭据。
- M07 已补 fixture sync、API-Football/football-data.org adapter、本地 fixture 回放和 `needs_review` 降级；真实 API key/live 样例仍待环境凭据。
- M08 已补三类静态海报模板和预览，M15/UX01C 已覆盖竖屏基础入口；正式 PNG 背景、角色头像、小程序码保存仍待后续。
- M09 已补群预测卡参数、回流解析、群榜 TOP3 和 mock group key 降级，M15/UX01C 已覆盖竖屏基础入口；真实微信群标识解密仍待后续。
- M10 已补好友 PK 模拟和战报摘要；正式好友选择 UI 和 CloudBase live 仍待后续。
- M11 已补全服每日榜、预测分榜口径、隐私降级和好友/战队降级文案；live 定时触发和索引验证仍待后续。
- M12 已补结算双倍资源激励视频，但真实广告位 ID 和 CloudBase live 索引仍待后续。
- M13 已补功能开关和合规门禁，UX01-P1-001 已代码侧修复；remoteConfigs 文档和 live 唯一索引仍待后续。
- M14 已补本地自动回归，M15/UX01C 已补 GUI QA，M16 已补本地 10k 压测；仍缺灰度记录。
- M15/UX01C 已补 Cocos/微信开发者工具竖屏 GUI 复核、正式截图和主流程录屏；UX01-P1-001 已代码侧修复，下次 RC 手点补修复后截图。
- M16 已补本地结算压测和灾备演练；真实 dev/staging CloudBase live 压测仍待环境凭据。
- M17 已补灰度执行包，飞书私有表、飞书证据目录、测试入口和 P1 代号 owner 已确认；U001-U020 匿名映射准备状态、字段口径和关闭证据口径已明确，但真实联系人 20/20 行完整性和运营记录链路 smoke 仍需主线程在飞书复核，真实 100-300 人灰度数据尚未产生，当前不能标 Done。

## 3. 执行波次

| Wave | 日期 | 目标 | 必须产出 |
| --- | --- | --- | --- |
| A | 5/08-5/13 | 补齐核心客户端闭环并执行内部试玩 | M01-M04、T11 反馈表 |
| B | 5/13-5/17 | 准备 CloudBase live 验证和真实数据源样例验证 | live smoke / live sample 记录 |
| C | 5/18-5/24 | 补齐 MVP 社交传播、广告奖励与功能开关 | M13 已完成 |
| D | 5/25-6/05 | 完整测试、压测、灰度、发布候选 | M14-M16 已完成；M17 Blocked / Awaiting Real Data；M18 待后续 |

## 4. 任务卡

### 已完成任务压缩索引

M01-M16 已完成，不再作为派单入口；M17 执行包已完成但真实灰度数据未产生，状态为 Blocked。详细文档索引见 `docs/project-progress-board.md` 第 2 节。

| ID | 压缩结论 | 主文档 | 后续归属 |
| --- | --- | --- | --- |
| M01 | telemetry 已接入选角、创建球员、比赛详情、预测成功/失败、属性升级；敏感字段过滤测试通过 | `docs/architecture/telemetry.md` | GUI 触发确认并入 M15 |
| M02 | 比赛详情已有 L2/L3/SUPER 最小预测 UI、稳定事件、锁盘和错误文案 | `docs/product/prediction-flow.md`、`docs/product/prediction-rules.md` | GUI 回归并入 M15 |
| M03 | 赛后奖励列表、领奖、inventory 刷新、训练点升级链路已跑通 | `docs/product/player-growth.md`、`docs/architecture/settlement.md` | fake CloudBase 幂等/并发已由 M06 覆盖 |
| M04 | 玩家主页已有发型、队服色、基础装备 itemIds、装备券占位的只读展示 | `docs/product/player-growth.md`、`docs/product/art-scope.md` | 正式视觉替换进入后续美术/海报任务 |
| M05 | memory/cloudbase store 边界、CloudBase smoke 脚本和索引清单已完成 | `docs/api/cloud-functions.md`、`docs/architecture/database.md`、`cloudbase/database/m05-indexes.json` | live smoke 待环境凭据 |
| M06 | fake CloudBase 覆盖重复提交、重复结算、重复领奖、并发升级和清理；文档补唯一键、事务边界、live 命令 | `docs/architecture/settlement.md`、`tools/seed/m06-cloudbase-idempotency.test.mjs` | live M06 待环境凭据 |
| M07 | fixture sync 支持 API-Football 主源和 football-data.org 备源；映射比分、状态、阶段、clean_sheet/red_card/late_goal；缺字段进入 `needs_review` 人工复核 | `ops/data-source/README.md`、`docs/architecture/database.md`、`cloudbase/functions/match/README.md` | live API key 和真实样例待补 |
| M08 | 晋升卡、神预测卡、PK 战报三类静态海报 JSON 配置、SVG/HTML 预览和 Cocos 占位入口已完成，竖屏基础入口已由 M15/UX01C 覆盖 | `docs/product/social-v1.md`、`docs/product/art-scope.md`、`tools/poster-preview/` | 正式素材和真实分享保存留后续 |
| M09 | 群预测卡参数、分享回流、选角后进比赛详情、`sourceGroupKey` 透传和单场群榜 TOP3 已完成；无分享奖励，竖屏基础入口已由 M15/UX01C 覆盖 | `docs/product/social-v1.md`、`cloudbase/functions/social/` | 真实群标识解密和 shareTicket 留后续 |
| M10 | `pk.simulate` 固定 seed 模拟、比分/winner/3-5 条事件、客户端战报摘要和 M08 PK 海报字段映射已完成 | `docs/product/social-v1.md`、`cloudbase/functions/pk/` | 好友选择 UI、pk.enabled 开关留后续 |
| M11 | 全服段位分每日榜、predictionScore 榜、TOP50、myEntry、空榜文案、隐私授权降级和好友/战队榜降级接口已完成 | `docs/product/social-v1.md`、`cloudbase/functions/leaderboard/` | live 定时重算、索引验证和 `leaderboard.enabled` 留后续 |
| M12 | 结算资源双倍激励视频、微信完整观看判断、`ad.verifyReward/ad.grantReward` 幂等发奖、广告失败/中途退出不发奖、不分享兜底已完成，入口 GUI 已由 M15/UX01C 覆盖 | `docs/api/cloud-functions.md`、`ops/compliance/README.md`、`client/assets/scripts/features/monetization/` | 广告位 ID 和 `adRewardGrants.idempotencyKey` 唯一索引留后续 |
| M13 | `config.getClientConfig`、review/gray/production 环境别名、remoteConfigs 覆盖、fail-closed 默认值和客户端入口隐藏 helper 已完成；review 默认关闭支付、通行证、广告、群分享、榜单，保留静态海报 | `ops/compliance/README.md`、`docs/architecture/database.md`、`cloudbase/functions/config/` | remoteConfigs live 文档、唯一索引和 GUI 隐藏效果留后续 |
| M14 | `node tools/test/mvp-regression.mjs` 已串起自动回归；M15 接入后当前为 26 项检查，覆盖新用户、预测、录结果、结算、领奖、升级、重复保护、广告双倍和功能开关；manifest 自测保证覆盖点不漏 | `docs/plans/mvp-test-plan.md`、`tools/test/mvp-regression.mjs`、`tools/test/mvp-regression.manifest.test.mjs` | CloudBase live 和真实 API live sample 留后续 |
| M15、UX01-UX01C | 竖屏 720x1280 改造、Cocos/WDT portrait 正式截图、微信开发者工具手点主流程录屏已完成；M15-P1-003 已 Fixed / Manual Verified；UX01-P1-001 已代码侧修复 | `ops/playtest/m15-gui-qa/m15-full-qa-report.md`、`ops/playtest/m15-gui-qa/ux01-portrait-evidence-index.md`、`docs/plans/mvp-test-plan.md` | RC 手点补 UX01-P1-001 修复后截图 |
| M16 | 本地 10k 结算压测、数据源延迟/结果冲突/部分失败/重复触发/重复领奖灾备演练已完成；重复发奖数 0 | `tools/loadtest/README.md`、`docs/plans/mvp-test-plan.md`、`docs/architecture/settlement.md` | dev/staging CloudBase live 压测和索引验证留后续 |
| M17 | 灰度执行包、招募日历、匿名编号口径、漏斗表、P0/P1/P2 台账和 Go/No-Go 口径已完成；飞书私有表、飞书证据目录、测试入口、P1 代号 owner、U001-U020 匿名映射准备状态和字段口径已确认；真实指标仍为 0 | `ops/playtest/m17-gray-rollout/`、`ops/content-calendar/2026-05-14-to-2026-05-31-m17-gray.md`、`docs/plans/mvp-test-plan.md` | Needs Review：需主线程复核飞书 20/20 行真实联系人完整性和运营记录链路 smoke；live smoke/API sample/`client:gray` 仍需执行或降级确认，之后先跑 10-20 人 Dry Run |

### M17-DryRun 10-20 人受控灰度

优先级：P0
写入范围：`ops/playtest/`、`ops/content-calendar/`、`docs/plans/mvp-test-plan.md`

目标：在 M17 放量前跑 10-20 人 Dry Run，验证私有记录、外部证据目录、灰度开关、反馈收集和核心闭环。

当前前置状态（2026-05-16）：

- 飞书私有表、飞书证据目录和 Dry Run 入口已确认。
- U001-U020 匿名映射准备状态和字段口径已明确，真实联系人 20/20 行完整性需主线程按 `FEISHU-M17-MAP-001` 在飞书复核。
- 运营记录链路需 `A` 按 `FEISHU-M17-OPS-001` 做一条匿名 smoke。
- CloudBase live smoke 负责人 `C`，截止 2026-05-15 18:00。
- 真实 API live sample 负责人 `D`，截止 2026-05-15 18:00。
- 运营记录链路负责人 `A`，截止 2026-05-14 12:00。
- `client:gray` 负责人 `E`，截止 2026-05-15 18:00；当前暂用 mock。

验收：

- 真实联系方式表和外部证据目录已由运营确认，但不写入仓库。
- 主线程已按 `FEISHU-M17-MAP-001` 复核 U001-U020 20/20 行真实联系人映射。
- `A` 已按 `FEISHU-M17-OPS-001` 完成一条匿名运营记录链路 smoke。
- 10-20 人进入，至少 8 人完成首预测，至少 5 人完成结算/领奖/升级闭环。
- 记录分享/PK/广告入口操作或降级结论。
- P0 为 0；P1 均有代号 owner 和截止时间，真实联系方式只留在私有协作渠道。
- 回填 M17 报告，并给出是否放量到 A 批 100+ 的 Go/No-Go。

派单提示词：

```text
请执行 M17-DryRun 10-20 人受控灰度。当前飞书私有表、飞书证据目录、Dry Run 入口和 P1 代号 owner 已确认；开始前必须确认 U001-U020 匿名映射已经在飞书文档中建立。不要把真实联系方式、群名、头像、原始截图或录屏写入仓库。基于 M17 灰度执行包组织 10-20 人 Dry Run，记录进入、首预测、结算/领奖/升级、分享/PK/广告入口操作、P0/P1/P2 缺陷和匿名反馈。完成后更新 M17 报告，给出是否放量到 100+ 的 Go/No-Go。
```

### M17 Full Gray Release

优先级：P0
写入范围：`ops/playtest/`、`ops/content-calendar/`、`docs/plans/mvp-test-plan.md`

前置：M17-DryRun P0=0，私有表/外部证据目录可用，CloudBase live smoke 和真实 API live sample 已通过或有主线程降级确认。

验收：

- 至少 100 人进入，至少 50 人完成首预测。
- 至少 30 人完成结算/领奖/升级闭环。
- 分享、PK、广告入口至少各有 20 次有效操作或明确降级结论。
- 未解决 P0 为 0，P1 都有负责人和截止时间。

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
