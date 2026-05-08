# Subagent 派单速览

更新日期：2026-05-08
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
项目：夏日足球杯。阶段 0B 已完成工程地基；阶段 1 已完成创建球员、假赛程、L1 UI、L1/L2/L3/SUPER 提交合同、admin 录结果、settlement/reward/claim、player.upgrade、T11 试玩材料和 T12 telemetry POC。当前主要缺口是客户端 L2/L3/SUPER UI、赛后揭晓/领奖 UI、CloudBase 持久化、真实数据源适配、社交传播、激励视频、功能开关、自动回归、GUI QA、压测和灰度。支付/通行证默认关闭。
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

| 顺序 | ID | 任务 | 是否可并行 | 备注 |
| --- | --- | --- | --- | --- |
| 1 | M02 | L2/L3/SUPER Client Prediction UI | 可与 M03/M05 并行 | 先补预测入口 |
| 2 | M03 | Settlement Reveal + Reward Claim UI | 可与 M02/M05 并行 | 先补领奖链路 |
| 3 | M05 | CloudBase Persistent Store v0 | 可与 M02/M03 并行 | 后端长链路，尽早启动 |
| 4 | M01 | Telemetry Hook Integration | 等 M02/M03 后更稳 | 避免和 UI 控制器冲突 |
| 5 | M04 | Minimal Inventory + Equipment Display | M03 后更稳 | 接领奖/库存展示 |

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

### M02 L2/L3/SUPER Client Prediction UI

```text
请完成 M02 L2/L3/SUPER Client Prediction UI。

请先阅读 AGENTS.md、docs/project-progress-board.md、docs/plans/mvp-completion-plan.md。
后端 T06A 已支持 L1/L2/L3/SUPER 提交合同，客户端当前只有 L1。请在比赛详情中增加 L2/L3/SUPER 的最小提交入口，使用稳定事件 clean_sheet/red_card/late_goal，保持锁盘态、已提交态和错误文案一致。

写入范围：client/assets/scripts/features/prediction/、client/assets/scripts/features/match/、docs/product/prediction-flow.md。
验收：运行 client TypeScript 检查和 git diff --check，并说明 Cocos 手动验证步骤。
```

### M03 Settlement Reveal + Reward Claim UI

```text
请完成 M03 Settlement Reveal + Reward Claim UI。

请先阅读 AGENTS.md、docs/project-progress-board.md、docs/plans/mvp-completion-plan.md。
现有 T09 有 settlement.claim POC，T10 有资源分配控制器，但客户端缺赛后揭晓和领奖入口。请在 settlement/player 功能下补最小 UI 控制器和 mock 数据路径，让用户能看到待领取奖励、领取训练点、刷新 inventory 并进入属性升级。

写入范围：client/assets/scripts/features/settlement/、client/assets/scripts/features/player/、client/assets/scripts/services/api/、docs/product/player-growth.md。
验收：运行 client TypeScript 检查和 git diff --check。
```

### M05 CloudBase Persistent Store v0

```text
请完成 M05 CloudBase Persistent Store v0。

请先阅读 AGENTS.md、docs/project-progress-board.md、docs/plans/mvp-completion-plan.md。
目标是把当前 in-memory POC 迁移到 CloudBase dev/staging 可持久化实现，同时保留本地 mock 测试。请优先抽象 store 边界，覆盖 prediction.submit、settlement.settleMatch、settlement.claim、player.upgrade。

写入范围：cloudbase/functions/、cloudbase/database/、docs/api/cloud-functions.md、docs/architecture/database.md。
验收：本地 POC 测试保留并通过；新增 CloudBase smoke 验收脚本；更新 database/API 文档。
```

### M01 Telemetry Hook Integration

```text
请完成 M01 Telemetry Hook Integration。

请先阅读 AGENTS.md、docs/project-progress-board.md、docs/plans/mvp-completion-plan.md。
基于已完成的 T12 telemetry 服务，把 telemetry.track 接入 onboarding_start、player_created、match_viewed、prediction_submitted、prediction_error、attribute_upgraded。

写入范围：client/assets/scripts/features/onboarding/、client/assets/scripts/features/match/、client/assets/scripts/features/prediction/、client/assets/scripts/features/player/，必要时最小补充 client/assets/scripts/services/api/。
验收：运行 client TypeScript 检查、telemetry 测试和 git diff --check；不要新增敏感字段。
```

### M04 Minimal Inventory + Equipment Display

```text
请完成 M04 Minimal Inventory + Equipment Display。

请先阅读 AGENTS.md、docs/project-progress-board.md、docs/plans/mvp-completion-plan.md。
基于 O03 美术范围，只做玩家主页里的基础外观和装备展示：发型、队服色、boots_basic、guard_basic/gloves_basic 占位。不接付费、不新增商店。若 inventory 只有 itemIds 或 token，先做只读展示。

写入范围：client/assets/scripts/features/player/、client/assets/scripts/services/api/、docs/product/player-growth.md、docs/product/art-scope.md。
验收：运行 client TypeScript 检查和 git diff --check。
```

后续 M06-M18 的完整任务卡和派单提示词见 `docs/plans/mvp-completion-plan.md`。
