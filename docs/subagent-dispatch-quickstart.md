# Subagent 派单速览

更新日期：2026-05-11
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
项目：夏日足球杯。阶段 0B 已完成工程地基；阶段 1 已完成创建球员、假赛程、L1/L2/L3/SUPER 最小预测 UI、L1/L2/L3/SUPER 提交合同、admin 录结果、settlement/reward/claim、player.upgrade、赛后领奖到训练点升级 fallback UI、最小外观/装备只读展示、CloudBase store 边界和 fake CloudBase 幂等事务测试、fixture sync/data source adapter、本地 fixture 回放、三类静态海报模板和预览、群预测卡回流和群榜 TOP3、好友 PK 固定 seed 模拟和战报摘要、全服每日榜和隐私降级、telemetry 关键客户端触发点、T11 试玩材料和 T12 telemetry POC。当前主要缺口是真实 CloudBase live smoke、真实 API key/live 样例、激励视频、功能开关、自动回归、GUI QA、压测和灰度。支付/通行证默认关闭。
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

### 当前推荐立即派发

当前可派发：

| 顺序 | ID | 任务 | 是否可并行 | 备注 |
| --- | --- | --- | --- | --- |
| 1 | M12 | Rewarded Video Double Reward | 可立即派发 | 只做结算双倍资源 |
| 2 | M13 | Feature Flags + Compliance Gates | M12 后派发 | 接支付/广告/海报/群分享/榜单开关 |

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
| M08 | `docs/product/social-v1.md`、`docs/product/art-scope.md`、`tools/poster-preview/` | GUI 截图、正式素材和真实分享保存留后续 |
| M09 | `docs/product/social-v1.md`、`cloudbase/functions/social/` | 真实群标识解密、shareTicket 和 GUI 验收留后续 |
| M10 | `docs/product/social-v1.md`、`cloudbase/functions/pk/` | 好友选择 UI、pk.enabled 开关和 GUI 验收留后续 |
| M11 | `docs/product/social-v1.md`、`cloudbase/functions/leaderboard/` | live 定时重算、索引验证和 `leaderboard.enabled` 留后续 |

### 环境补跑：后端真实化

| 顺序 | ID | 任务 | 前置 |
| --- | --- | --- | --- |
| 1 | CloudBase live smoke | M05/M06 真实环境验证 | dev/staging 凭据 |
| 2 | Data source live sample | M07 真实 API 样例验证 | API key |

### Wave C：社交与广告

| 顺序 | ID | 任务 | 前置 |
| --- | --- | --- | --- |
| 1 | M12 | Rewarded Video Double Reward | M03/M06 |
| 2 | M13 | Feature Flags + Compliance Gates | O01/M05/M12 |

### Wave D：测试与发布候选

| 顺序 | ID | 任务 | 前置 |
| --- | --- | --- | --- |
| 1 | M14 | MVP Automated Regression Suite | M01-M13 |
| 2 | M15 | Cocos/微信开发者工具 Full QA | M14 |
| 3 | M16 | Settlement Load Test + Disaster Drill | M06/M07 |
| 4 | M17 | 100-300 人灰度与问题清零 | M15/M16 |
| 5 | M18 | Launch RC Checklist | M17 |

## 5. 可复制派单提示词

### M12 Rewarded Video Double Reward

```text
请完成 M12 Rewarded Video Double Reward。

请先阅读 AGENTS.md、docs/project-progress-board.md、docs/plans/mvp-completion-plan.md、docs/product/player-growth.md、ops/compliance/README.md。
只实现结算资源双倍的激励视频场景，不接通行证和支付。客户端调用广告能力后必须由服务端 ad.verifyReward/grantReward 幂等发奖；中途退出和广告失败不发奖；不做分享兜底。

写入范围：client/assets/scripts/features/monetization/、cloudbase/functions/ad/、docs/api/cloud-functions.md、ops/compliance/README.md。
验收：完整观看才发双倍奖励；中途退出/广告失败/重复请求不发奖；支付/通行证仍关闭；运行相关测试和 git diff --check。
```

后续 M13-M18 的完整任务卡和派单提示词见 `docs/plans/mvp-completion-plan.md`。
