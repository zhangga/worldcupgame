# Subagent 派单速览

更新日期：2026-05-09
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
项目：夏日足球杯。阶段 0B 已完成工程地基；阶段 1 已完成创建球员、假赛程、L1/L2/L3/SUPER 最小预测 UI、L1/L2/L3/SUPER 提交合同、admin 录结果、settlement/reward/claim、player.upgrade、赛后领奖到训练点升级 fallback UI、最小外观/装备只读展示、CloudBase store 边界和 smoke 脚本、telemetry 关键客户端触发点、T11 试玩材料和 T12 telemetry POC。当前主要缺口是真实 CloudBase live smoke、事务/唯一索引实测、真实数据源适配、社交传播、激励视频、功能开关、自动回归、GUI QA、压测和灰度。支付/通行证默认关闭。
```

## 3. 派单总原则

- 每个 subagent 只改任务卡指定写入范围。
- 若必须改范围外文件，回报中说明原因并保持最小改动。
- 不要实现支付、通行证、商店购买、技能系统、2v2、传奇报告。
- 不要使用官方赛事/IP/真实球星/博彩彩票表达。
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

### Wave A：核心客户端闭环

当前可派发：

| 顺序 | ID | 任务 | 是否可并行 | 备注 |
| --- | --- | --- | --- | --- |
| 1 | M06 | CloudBase Idempotency + Transaction Tests | 可与 M07 并行 | 基于 M05 补事务/索引实测 |
| 2 | M07 | Fixture Sync + Data Source Adapter | 可与 M06 并行 | 接真实赛事数据 |

已完成，不再派发：

| ID | 对应文档 | 备注 |
| --- | --- | --- |
| M01 | `docs/architecture/telemetry.md` | GUI 触发确认留给 T11/M15 |
| M02 | `docs/product/prediction-flow.md`、`docs/product/prediction-rules.md` | GUI 回归留给 T11/M15 |
| M03 | `docs/product/player-growth.md`、`docs/architecture/settlement.md` | 幂等/并发留给 M06 |
| M04 | `docs/product/player-growth.md`、`docs/product/art-scope.md` | 正式视觉留给后续美术/海报任务 |
| M05 | `docs/api/cloud-functions.md`、`docs/architecture/database.md` | live smoke、事务/唯一索引留给 M06 |

### Wave B：后端真实化

| 顺序 | ID | 任务 | 前置 |
| --- | --- | --- | --- |
| 1 | M06 | CloudBase Idempotency + Transaction Tests | M05 |
| 2 | M07 | Fixture Sync + Data Source Adapter | M05 |

### Wave C：社交与广告

| 顺序 | ID | 任务 | 前置 |
| --- | --- | --- | --- |
| 1 | M08 | Poster MVP: Promotion + Prediction + PK | M03/M04 |
| 2 | M09 | Group Prediction Card + Group Rank MVP | M02/M05 |
| 3 | M10 | Friend PK Simulation MVP | M04/M05 |
| 4 | M11 | Leaderboard MVP | M05/M07 |
| 5 | M12 | Rewarded Video Double Reward | M03/M06 |
| 6 | M13 | Feature Flags + Compliance Gates | O01/M05/M12 |

### Wave D：测试与发布候选

| 顺序 | ID | 任务 | 前置 |
| --- | --- | --- | --- |
| 1 | M14 | MVP Automated Regression Suite | M01-M13 |
| 2 | M15 | Cocos/微信开发者工具 Full QA | M14 |
| 3 | M16 | Settlement Load Test + Disaster Drill | M06/M07 |
| 4 | M17 | 100-300 人灰度与问题清零 | M15/M16 |
| 5 | M18 | Launch RC Checklist | M17 |

## 5. 可复制派单提示词

### M06 CloudBase Idempotency + Transaction Tests

```text
请完成 M06 CloudBase Idempotency + Transaction Tests。

请先阅读 AGENTS.md、docs/project-progress-board.md、docs/plans/mvp-completion-plan.md。
基于 M05 的 CloudBase 持久化实现，补重复提交、重复结算、重复领奖、并发升级的事务和幂等测试。要求测试脚本可重复运行，不污染正式数据；更新 settlement 架构文档。

写入范围：cloudbase/functions/、tools/seed/、docs/architecture/settlement.md。
验收：运行新增 M06 测试、M05 smoke、T04/T06A/T08/T09/T10 回归和 git diff --check。
```

### M07 Fixture Sync + Data Source Adapter

```text
请完成 M07 Fixture Sync + Data Source Adapter。

请先阅读 AGENTS.md、docs/project-progress-board.md、docs/plans/mvp-completion-plan.md、ops/data-source/README.md。
把 API-Football/football-data 字段映射到本项目 matches/result。没有真实 key 时使用本地 fixture JSON 回放。MVP/POTM 不自动结算；字段缺失要标记人工复核。

写入范围：cloudbase/functions/match/、tools/seed/、ops/data-source/、docs/architecture/database.md。
验收：运行 fixture 回放测试、match 函数回归、git diff --check。
```

后续 M08-M18 的完整任务卡和派单提示词见 `docs/plans/mvp-completion-plan.md`。
