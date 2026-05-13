# Subagent 派单速览

更新日期：2026-05-13
项目：夏日足球杯
当前口径：MVP 功能完成与测试
总看板：`docs/project-progress-board.md`
主计划：`docs/plans/mvp-completion-plan.md`

## 1. 使用方式

新任务默认只看三个文件：

1. `AGENTS.md`
2. `docs/project-progress-board.md`
3. `docs/plans/mvp-completion-plan.md`

历史派单材料已归档：

- 阶段 0B：`docs/archive/stage-0b/subagent-dispatch-quickstart.md`
- 阶段 1：`docs/archive/stage-1/stage-1-next-work-plan.md`
- 阶段 1 派单：`docs/archive/stage-1/stage-1-dispatch-quickstart.md`

除非追溯历史任务，不要把归档文件作为新任务依据。

## 2. 当前压缩上下文

```text
项目：夏日足球杯。阶段 0B 已完成工程地基；阶段 1 已完成创建球员、假赛程、L1/L2/L3/SUPER 最小预测 UI、L1/L2/L3/SUPER 提交合同、admin 录结果、settlement/reward/claim、player.upgrade、赛后领奖到训练点升级 fallback UI、最小外观/装备只读展示、CloudBase store 边界和 fake CloudBase 幂等事务测试、fixture sync/data source adapter、本地 fixture 回放、三类静态海报模板和预览、群预测卡回流和群榜 TOP3、好友 PK 固定 seed 模拟和战报摘要、全服每日榜和隐私降级、结算双倍资源激励视频、远程功能开关和合规门禁、一条命令 MVP 自动回归、M15/UX01C 竖屏 Cocos/微信开发者工具 GUI 手点复核、M16 本地 10k 结算压测和灾备演练、telemetry 关键客户端触发点、T11 试玩材料和 T12 telemetry POC。当前主要缺口是真实 CloudBase live smoke、真实 API key/live 样例、100-300 人灰度和 RC 检查。支付/通行证默认关闭。
```

## 3. 派单总原则

- 每个 subagent 只改任务卡指定写入范围。
- 若必须改范围外文件，回报中说明原因并保持最小改动。
- 不要实现支付、通行证、商店购买、技能系统、2v2、传奇报告。
- 不要使用官方赛事/IP/真实球星/博彩彩票表达。
- 不要把 `ops/playtest/**/evidence/` 原始截图/录屏提交到仓库；只提交报告、索引和结论。
- 影响奖励、锁盘、结算、升级、广告发奖的逻辑以后端和 shared 为准。
- 完成后按 `AGENTS.md` 的任务回报格式返回。

统一派单开头：

```text
请先阅读 AGENTS.md、docs/project-progress-board.md、docs/plans/mvp-completion-plan.md。
本任务以 docs/plans/mvp-completion-plan.md 中的任务卡为准。
不要使用 docs/archive/ 下的历史文件作为新任务依据，归档文件只用于追溯。
严格遵守任务写入范围，完成后按 AGENTS.md 的任务回报格式返回。
```

## 4. 推荐派发顺序

### 当前推荐立即派发

当前可派发：

| 顺序 | ID | 任务 | 是否可并行 | 备注 |
| --- | --- | --- | --- | --- |
| 1 | M17 | 100-300 人灰度与问题清零 | 需运营组织 | 记录漏斗、缺陷、反馈和 Go/No-Go |
| 2 | CloudBase live smoke | 环境补跑 | 可与 M17 并行 | 需要 dev/staging 凭据和索引 |
| 3 | Data source live sample | 环境补跑 | 可与 M17 并行 | 需要 API-Football/football-data.org key |

已完成，不再派发：

| ID | 对应文档 | 备注 |
| --- | --- | --- |
| M01 | `docs/architecture/telemetry.md` | GUI 触发确认留给 T11/M15 |
| M02 | `docs/product/prediction-flow.md`、`docs/product/prediction-rules.md` | GUI 回归留给 T11/M15 |
| M03 | `docs/product/player-growth.md`、`docs/architecture/settlement.md` | fake CloudBase 幂等/并发已由 M06 覆盖 |
| M04 | `docs/product/player-growth.md`、`docs/product/art-scope.md` | 正式视觉留给后续美术/海报任务 |
| M05 | `docs/api/cloud-functions.md`、`docs/architecture/database.md` | live smoke 待环境凭据 |
| M06 | `docs/architecture/settlement.md`、`tools/seed/m06-cloudbase-idempotency.test.mjs` | live M06 待环境凭据 |
| M07 | `ops/data-source/README.md`、`docs/architecture/database.md`、`cloudbase/functions/match/README.md` | live API key 和真实样例待补 |
| M08 | `docs/product/social-v1.md`、`docs/product/art-scope.md`、`tools/poster-preview/` | 竖屏基础入口已由 M15/UX01C 覆盖；正式素材和真实分享保存留后续 |
| M09 | `docs/product/social-v1.md`、`cloudbase/functions/social/` | 竖屏基础入口已由 M15/UX01C 覆盖；真实群标识解密和 shareTicket 留后续 |
| M10 | `docs/product/social-v1.md`、`cloudbase/functions/pk/` | 好友选择 UI、pk.enabled 开关留后续 |
| M11 | `docs/product/social-v1.md`、`cloudbase/functions/leaderboard/` | live 定时重算、索引验证和 `leaderboard.enabled` 留后续 |
| M12 | `docs/api/cloud-functions.md`、`ops/compliance/README.md`、`client/assets/scripts/features/monetization/` | 入口 GUI 已由 M15/UX01C 覆盖；广告位 ID 和 `adRewardGrants.idempotencyKey` 唯一索引留后续 |
| M13 | `ops/compliance/README.md`、`docs/architecture/database.md`、`cloudbase/functions/config/` | remoteConfigs live 文档、唯一索引和 GUI 隐藏效果留后续 |
| M14 | `docs/plans/mvp-test-plan.md`、`tools/test/mvp-regression.mjs` | 当前 26 项本地自动回归已通过；live 环境留后续 |
| M15/UX01C | `ops/playtest/m15-gui-qa/m15-full-qa-report.md`、`ops/playtest/m15-gui-qa/ux01-portrait-evidence-index.md` | 竖屏 GUI 手点已完成；M15-P1-003 Fixed / Manual Verified；UX01-P1-001 已代码侧修复 |
| M16 | `tools/loadtest/README.md`、`docs/plans/mvp-test-plan.md`、`docs/architecture/settlement.md` | 本地 10k 结算压测和灾备演练已通过；dev/staging live 压测留后续 |

### 环境补跑：后端真实化

| 顺序 | ID | 任务 | 前置 |
| --- | --- | --- | --- |
| 1 | CloudBase live smoke | M05/M06 真实环境验证 | dev/staging 凭据 |
| 2 | Data source live sample | M07 真实 API 样例验证 | API key |

### Wave C：社交、广告与功能开关

| 顺序 | ID | 任务 | 前置 |
| --- | --- | --- | --- |
| 1 | M13 | Feature Flags + Compliance Gates | 已完成 |

### Wave D：测试与发布候选

| 顺序 | ID | 任务 | 前置 |
| --- | --- | --- | --- |
| 1 | M14 | MVP Automated Regression Suite | 已完成 |
| 2 | M15 | Manual Touch Rerun | 已完成 |
| 3 | M16 | Settlement Load Test + Disaster Drill | 已完成 |
| 4 | M17 | 100-300 人灰度与问题清零 | M15/M16 |
| 5 | M18 | Launch RC Checklist | M17，live smoke/API sample 补跑结论 |

## 5. 可复制派单提示词

### M17 100-300 人灰度与问题清零

```text
请执行 M17 100-300 人灰度与问题清零。

请先阅读 AGENTS.md、docs/project-progress-board.md、docs/plans/mvp-completion-plan.md、docs/plans/mvp-test-plan.md、ops/playtest/stage-1-playtest-sop.md。
基于 O04 种子池和 M15/M16 测试结果，组织 100-300 人小规模灰度。记录进入人数、首预测完成数、结算/领奖/升级完成人数、分享/PK/广告入口有效操作、P0/P1/P2 缺陷、用户反馈和 Go/No-Go 建议。真实联系方式放私有表，不进仓库；原始截图/录屏放外部证据目录，不提交到 git。

写入范围：ops/playtest/、ops/content-calendar/、docs/plans/mvp-test-plan.md。
验收：至少 100 人进入、50 人完成首预测、30 人完成结算/领奖/升级闭环；分享、PK、广告入口各有 20 次有效操作或明确降级结论；未解决 P0 为 0，P1 都有负责人和截止时间。
```

### CloudBase Live Smoke 环境补跑

```text
请补跑 CloudBase live smoke。

请先阅读 AGENTS.md、docs/project-progress-board.md、docs/plans/mvp-completion-plan.md、cloudbase/database/m05-indexes.json、docs/architecture/settlement.md。
在 dev/staging CloudBase 环境创建并确认唯一索引后，运行 M05/M06 live smoke，验证重复提交、重复结算、重复领奖、并发升级和 adRewardGrants/remoteConfigs 相关索引。不要触碰生产环境。

写入范围：ops/playtest/、docs/plans/mvp-test-plan.md、docs/architecture/database.md、docs/architecture/settlement.md。
验收：记录环境名、索引状态、命令、结果、失败原因和是否可进入 M18。
```

后续 M18 的完整任务卡和派单提示词见 `docs/plans/mvp-completion-plan.md`。
