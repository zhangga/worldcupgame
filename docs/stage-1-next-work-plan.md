# 阶段 1 主循环 MVP 任务计划 v2

更新日期：2026-05-02
阶段窗口：2026-05-01 至 2026-05-13
目标：完成内部可玩的预测-结算-养成闭环

## 1. 当前事实

已完成：

- T00-T05：工程骨架、shared、CloudBase 合同、Cocos 启动、L1 POC、选角流程。
- O01：合规与支付口径，支付/通行证默认关闭。
- O02：数据源与结算口径，MVP/POTM 不自动结算。
- O03：首包/分包/占位资产与外包试稿口径。

仍未完成：

- 客户端统一路由和共享 ApiClient 接入。
- L1 客户端预测 UI。
- L2/L3/SUPER 云函数提交 POC。
- admin 假结果录入。
- settlement/reward/inventory 入账。
- 训练点分配、属性升级、段位变化。
- 种子用户池、试玩 SOP、内部验收。

## 2. 已完成上下文压缩

```text
项目：夏日足球杯。阶段 0B 已完成工程骨架、shared 类型规则、CloudBase 合同、Cocos 启动、L1 POC、选角流程。关键决策：模块云函数 + action；重复预测提交拒绝；选角路由后续统一接入；支付/通行证默认关闭；API-Football 主源、football-data.org 备源；L1/L2 淘汰赛不含点球大战；MVP/POTM 不自动结算；美术首包/分包口径已定。
```

## 3. 派发顺序

### Wave 1：立即并行

| ID | 任务 | 目标 |
| --- | --- | --- |
| T06A | L2/L3/SUPER Prediction Contract | 让 prediction POC 支持 L2/L3/SUPER 提交 |
| T08 | Admin Result Input + Settlement Stub | 支持假比赛结果录入和 settlement 入口 |
| O04 | 冷启动内容与种子用户池 | 为 5/13 内部试玩准备用户和内容 |
| T07A | Match Center + L1 Prediction UI | T05A 已完成后，接上今日赛程和 L1 预测 UI |

### Wave 2：前置完成后

| ID | 前置 | 目标 |
| --- | --- | --- |
| T09 | T06A + T08 | 预测判定、奖励计算、幂等结算、领奖 |
| T12 | T05A + T07A + T08 | 最小埋点和错误日志 |

### Wave 3：闭环和验收

| ID | 前置 | 目标 |
| --- | --- | --- |
| T10 | T09 | 训练点分配、属性升级、段位变化 |
| T11 | T05A/T06A/T07A/T08/T09/T10/O04 | 10-20 人内部试玩验收 |
| T13 | T11 + O04 | 阶段 2 社交功能方案 |

## 4. 任务卡

### T05A Client Scene Wiring

状态：Done
优先级：P0
写入范围：`client/assets/scripts/app/`、`client/assets/scripts/features/onboarding/`、`client/assets/scripts/features/match/`、`client/assets/scripts/features/player/`、`docs/architecture/client-app.md`

目标：让 AppBootstrap、OnboardingController、MatchCenterEntry、PlayerHomeController 共享同一个 ApiClient 和应用状态。

验收：

- 新用户启动后进入选角。
- 创建球员后进入主页或赛程。
- 已有球员直接进入主页或赛程。
- `npm exec --yes --package typescript@5.4.5 -- tsc -p client/tsconfig.json --noEmit` 通过。

### T06A L2/L3/SUPER Prediction Contract

状态：Ready
优先级：P0
写入范围：`packages/shared/`、`cloudbase/functions/prediction/`、`cloudbase/functions/match/mock-store.js`、`tools/seed/`、`docs/api/cloud-functions.md`、`docs/product/prediction-rules.md`

目标：让 prediction.submit POC 支持 L1/L2/L3/SUPER 的提交校验和重复提交拒绝。

验收：

- L1/L2/L3/SUPER 成功提交测试通过。
- 非法比分、非法事件、重复提交、锁盘测试通过。
- MVP/POTM 默认关闭，penalty_awarded/comeback 默认 feature flag 关闭。
- shared typecheck 通过。

### T08 Admin Result Input + Settlement Stub

状态：Ready
优先级：P0
写入范围：`cloudbase/functions/admin/`、`cloudbase/functions/match/`、`cloudbase/functions/settlement/`、`tools/seed/`、`docs/api/admin-tools.md`

目标：内部测试可为假比赛录入最终结果，并触发 settlement stub 找到待结算 predictions。

验收：

- admin 能录入比分、胜平负、首球方、红牌、late goal、点球事件和人工复核证据。
- 普通客户端不能调用 admin 接口。
- 重复录入或重复触发有幂等口径。
- 新增本地测试脚本通过。

### O04 冷启动内容与种子用户池

状态：Ready
优先级：P1
写入范围：`ops/content-calendar/`、`ops/playtest/`

目标：建立 5/2-5/13 内容预热计划、种子用户池表结构、试玩招募路径和访谈提纲。

验收：

- 至少 12 条内容选题。
- 种子用户表包含来源、用户类型、联系方式占位、是否愿意试玩、反馈状态。
- 访谈问题区分泛用户和球迷。
- 外宣话术符合 O01 合规红线。

### T07A Match Center + L1 Prediction UI

状态：Ready
优先级：P0
依赖：T05A（已完成）
写入范围：`client/assets/scripts/features/match/`、`client/assets/scripts/features/prediction/`、`docs/product/prediction-flow.md`

目标：用户能从今日赛程进入比赛详情，提交 L1 胜平负，并看到已提交态和锁盘态。

验收：

- 今日赛程列表展示比赛和锁盘信息。
- 比赛详情展示 `serverTime`、`lockAt`、`canSubmitPrediction`、`myPredictions`。
- L1 提交支持 `home_win`、`draw`、`away_win`。
- `PREDICTION_DUPLICATE`、`MATCH_LOCKED`、`MATCH_NOT_FOUND` 有可理解文案。

### T09 Settlement + Reward Engine

状态：Blocked
优先级：P0
依赖：T06A、T08
写入范围：`packages/shared/src/rules/`、`cloudbase/functions/settlement/`、`tools/seed/`、`docs/architecture/settlement.md`

目标：实现预测判定、奖励计算、幂等结算和 pending rewards 领取 POC。

验收：

- 命中/未命中判定测试通过。
- 重复结算不重复生成 reward。
- 重复领奖返回 `REWARD_ALREADY_CLAIMED`。
- L1 命中可获得训练点并进入 inventory。

### T10 Player Growth + Resource Allocation

状态：Blocked
优先级：P0
依赖：T09
写入范围：`cloudbase/functions/player/`、`client/assets/scripts/features/player/`、`client/assets/scripts/features/settlement/`、`docs/product/player-growth.md`

目标：用户领取结算奖励后，能把训练点分配到 5 项属性，并触发段位变化。

验收：

- `player.upgrade` 扣 training_point、加属性、重算段位。
- 资源不足返回 `INSUFFICIENT_RESOURCE`。
- 客户端能识别 `oldRank/newRank`。
- 晋升动画留占位。

### T12 最小埋点与错误日志

状态：Blocked
优先级：P1
依赖：T05A、T07A、T08
写入范围：`client/assets/scripts/services/telemetry/`、`cloudbase/functions/telemetry/`、`docs/architecture/telemetry.md`

目标：记录阶段 1 内部试玩所需的最小漏斗和错误日志。

验收：

- 记录 onboarding、prediction、admin result、settlement、claim、upgrade 核心事件。
- 不采集不必要个人敏感信息。
- client typecheck 通过。

### T11 阶段 1 内部可玩验收

状态：Backlog
优先级：P0
依赖：T05A、T06A、T07A、T08、T09、T10、O04
写入范围：`ops/playtest/`、`docs/plans/stage-1-acceptance.md`

目标：组织 10-20 人内部试玩，验证主循环。

验收：

- 新用户 5 分钟内完成创建球员和第一场预测。
- 一场假比赛可录入结果并结算。
- 用户可领奖并升级属性。
- 输出 P0/P1 缺陷和阶段 2 go/no-go 建议。

### T13 阶段 2 社交功能方案

状态：Backlog
优先级：P1
依赖：T11、O04
写入范围：`docs/product/social-v1.md`、`docs/plans/stage-2-social-plan.md`

目标：把阶段 2 的神预测海报、晋升卡、群预测入口、好友 PK 战报拆成可派发任务。

验收：

- 阶段 2 可直接拆出 4-6 张开发任务卡。
- 每张卡有写入范围、验收标准和风险。
- 不触碰强制分享、分享得奖励、博彩话术。

## 5. 5/13 完成标准

- 新用户能启动、创建球员、进入今日赛程。
- 用户至少能稳定提交 L1；L2/L3/SUPER 至少完成后端提交合同。
- Admin 能录入假比赛结果。
- 系统能结算预测并生成 pending reward。
- 用户能领取训练点并升级属性。
- 重复提交、锁盘、重复结算、重复领奖都有明确错误码。
- 至少完成 10 人内部试玩并记录 P0/P1 问题。
