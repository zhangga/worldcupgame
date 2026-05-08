# 阶段 1 主循环 MVP 任务计划 v2

> 已归档：本文件只用于追溯阶段 1 历史任务。当前任务入口请看 `docs/project-progress-board.md`、`docs/plans/mvp-completion-plan.md`、`docs/subagent-dispatch-quickstart.md`。

更新日期：2026-05-08
阶段窗口：2026-05-01 至 2026-05-13
目标：完成内部可玩的预测-结算-养成闭环

## 1. 当前事实

已完成：

- T00-T05：工程骨架、shared、CloudBase 合同、Cocos 启动、L1 POC、选角流程。
- O01：合规与支付口径，支付/通行证默认关闭。
- O02：数据源与结算口径，MVP/POTM 不自动结算。
- O03：首包/分包/占位资产与外包试稿口径。
- T05A：客户端场景接线、统一 ApiClient/AppStore/AppRouter、Cocos Preview 验证完成。
- T06A：L1/L2/L3/SUPER 预测提交合同、重复提交拒绝、事件 feature flag 口径和本地契约测试完成。
- T07A：今日赛程 view model、比赛详情、L1 预测控制器、错误码文案和预测流程文档完成。
- T08：admin 假结果录入、结果冲突幂等口径、settlement trigger stub 和本地端到端测试完成。
- T09：shared 预测判定、settlement 批量结算、pending reward、claim 入账和幂等测试完成。
- T10：`player.upgrade`、训练点扣减、属性升级、段位重算、资源分配 view model 和晋升占位事件完成。
- O04：内容预热计划、种子用户池结构、分层访谈提纲和阶段 1 试玩 SOP 完成。
- T11 材料：阶段 1 验收计划、试玩脚本、反馈记录模板完成。
- T12：`telemetry.track` mock 服务、`telemetry.log` 云函数 POC、9 个阶段 1 事件、字段白名单和敏感字段过滤完成。

仍未完成：

- T12A 实际页面触发点接入；若不做，可用观察员手工记录降级。
- 内部验收执行、真实试玩人员确认和 Go/No-Go 判断。

## 2. 已完成上下文压缩

```text
项目：夏日足球杯。阶段 0B 已完成工程骨架、shared 类型规则、CloudBase 合同、Cocos 启动、L1 POC、选角流程。阶段 1 已完成 T05A 客户端场景接线、T06A L1/L2/L3/SUPER 预测提交合同、T07A 今日赛程与 L1 预测 UI、T08 admin 结果录入和 settlement stub、T09 settlement/reward/claim POC、T10 player.upgrade 和资源分配 POC、O04 冷启动和试玩准备文档、T11 验收材料、T12 最小埋点服务与云函数 POC。关键决策：模块云函数 + action；重复预测提交拒绝；支付/通行证默认关闭；API-Football 主源、football-data.org 备源；L1/L2 淘汰赛不含点球大战；MVP/POTM 不自动结算；美术首包/分包口径已定；阶段 1 段位分暂用消耗训练点累加。
```

## 3. 派发顺序

### Wave 1：立即并行

| ID | 任务 | 目标 |
| --- | --- | --- |
| T12A | Telemetry Hook Integration | 把 T12 埋点服务接入关键页面触发点 |
| T11 | 阶段 1 内部可玩验收执行 | 10-20 人内部试玩与 Go/No-Go 判断 |

### Wave 2：前置完成后

| ID | 前置 | 目标 |
| --- | --- | --- |
| T13 | T11 + O04 | 阶段 2 社交功能方案 |

### Wave 3：闭环和验收

| ID | 前置 | 目标 |
| --- | --- | --- |
| 后续 CloudBase 实现 | T09/T10 | 事务、唯一索引、并发扣减、真实集合权限 |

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

状态：Done
优先级：P0
写入范围：`packages/shared/`、`cloudbase/functions/prediction/`、`cloudbase/functions/match/mock-store.js`、`tools/seed/`、`docs/api/cloud-functions.md`、`docs/product/prediction-rules.md`

目标：让 prediction.submit POC 支持 L1/L2/L3/SUPER 的提交校验和重复提交拒绝。

验收：

- L1/L2/L3/SUPER 成功提交测试通过。
- 非法比分、非法事件、重复提交、锁盘测试通过。
- MVP/POTM 默认关闭，penalty_awarded/comeback 默认 feature flag 关闭。
- shared typecheck 通过。

完成记录：

- `prediction.submit` POC 已支持 L1/L2/L3/SUPER 提交校验和写入。
- 同一 `userId + matchId + level` 重复提交返回 `PREDICTION_DUPLICATE`。
- L2/L3/SUPER 校验比分范围和 `outcome` 一致性。
- 默认开放 `clean_sheet`、`red_card`、`late_goal`；`penalty_awarded`、`comeback`、`no_special_event` 默认 feature flag 关闭；MVP/POTM 不进合法事件口径。
- 验收已覆盖 `tools/seed/t06a-prediction-contract.test.mjs`、shared typecheck、`git diff --check` 和旧 T04 smoke。

### T08 Admin Result Input + Settlement Stub

状态：Done
优先级：P0
写入范围：`cloudbase/functions/admin/`、`cloudbase/functions/match/`、`cloudbase/functions/settlement/`、`tools/seed/`、`docs/api/admin-tools.md`

目标：内部测试可为假比赛录入最终结果，并触发 settlement stub 找到待结算 predictions。

验收：

- admin 能录入比分、胜平负、首球方、红牌、late goal、点球事件和人工复核证据。
- 普通客户端不能调用 admin 接口。
- 重复录入或重复触发有幂等口径。
- 新增本地测试脚本通过。

完成记录：

- `admin.setMatchResult` POC 已支持比分、胜平负、首球方、red_card、late_goal、penalty_awarded、人工复核证据和 `resultSource`。
- 普通客户端无 admin/system 权限会返回 `AUTH_REQUIRED`。
- 同一结果重复录入返回幂等成功；不同结果返回 `MATCH_RESULT_CONFLICT`，不覆盖原结果。
- `settlement.settleMatch` / `settlement.enqueue` stub 已能按 `matchId` 输出待处理 submitted predictions。
- 验收已覆盖 `tools/seed/t08-admin-settlement.test.mjs`、旧 T04 smoke 和 `git diff --check`。

### O04 冷启动内容与种子用户池

状态：Done
优先级：P1
写入范围：`ops/content-calendar/`、`ops/playtest/`

目标：建立 5/2-5/13 内容预热计划、种子用户池表结构、试玩招募路径和访谈提纲。

验收：

- 至少 12 条内容选题。
- 种子用户表包含来源、用户类型、联系方式占位、是否愿意试玩、反馈状态。
- 访谈问题区分泛用户和球迷。
- 外宣话术符合 O01 合规红线。

完成记录：

- `ops/content-calendar/2026-05-02-to-2026-05-13.md` 已覆盖 12 条每日选题、备用选题池和发布复盘表。
- `ops/playtest/seed-user-pool.md` 已覆盖来源、用户类型、联系方式占位、试玩意愿、反馈状态、招募路径和私聊/群内模板。
- `ops/playtest/interview-guide.md` 已覆盖泛用户/球迷分层问题，并包含阶段 2 海报、群预测、PK 战报意愿快测。
- `ops/playtest/stage-1-playtest-sop.md` 已覆盖 10-20 人试玩流程、记录表、缺陷分级、通过/阻塞标准。
- 禁用词检查无匹配，`git diff --check` 通过。

### T07A Match Center + L1 Prediction UI

状态：Done
优先级：P0
依赖：T05A（已完成）
写入范围：`client/assets/scripts/features/match/`、`client/assets/scripts/features/prediction/`、`docs/product/prediction-flow.md`

目标：用户能从今日赛程进入比赛详情，提交 L1 胜平负，并看到已提交态和锁盘态。

验收：

- 今日赛程列表展示比赛和锁盘信息。
- 比赛详情展示 `serverTime`、`lockAt`、`canSubmitPrediction`、`myPredictions`。
- L1 提交支持 `home_win`、`draw`、`away_win`。
- `PREDICTION_DUPLICATE`、`MATCH_LOCKED`、`MATCH_NOT_FOUND` 有可理解文案。

完成记录：

- 今日赛程 view model 展示队名、开赛时间、锁盘时间和状态。
- 比赛详情展示 `serverTime`、`lockAt`、`canSubmitPrediction`、`myPredictions`。
- L1 控制器支持 `home_win`、`draw`、`away_win`。
- 错误文案按 `PREDICTION_DUPLICATE`、`MATCH_LOCKED`、`MATCH_NOT_FOUND` 映射。
- `docs/product/prediction-flow.md` 已包含手动验证步骤；终端 typecheck 等价命令和 `git diff --check` 已通过，Cocos Preview 未跑。

### T09 Settlement + Reward Engine

状态：Done
优先级：P0
依赖：T06A、T08（均已完成）
写入范围：`packages/shared/src/rules/`、`cloudbase/functions/settlement/`、`tools/seed/`、`docs/architecture/settlement.md`

目标：实现预测判定、奖励计算、幂等结算和 pending rewards 领取 POC。

验收：

- 命中/未命中判定测试通过。
- 重复结算不重复生成 reward。
- 重复领奖返回 `REWARD_ALREADY_CLAIMED`。
- L1 命中可获得训练点并进入 inventory。

完成记录：

- shared 新增 L1/L2/L3/SUPER 命中判定，默认事件只处理 `clean_sheet`、`red_card`、`late_goal`。
- `settlement.settleMatch` 可批量处理 submitted predictions，生成 settlement 和 pending reward。
- 命中/未命中都会至少产出 `training_point`，并复用 shared 奖励规则。
- `settlement.claim` 可把 pending reward 入账 inventory；重复领奖返回 `REWARD_ALREADY_CLAIMED`。
- 重复结算按 `settlement:${matchId}:${predictionId}` 幂等跳过，不重复发奖。
- 验收已覆盖 T09 主测试、T08/T06A/T04 回归、shared typecheck 和 `git diff --check`。

### T10 Player Growth + Resource Allocation

状态：Done
优先级：P0
依赖：T09、O03（均已完成）
写入范围：`cloudbase/functions/player/`、`client/assets/scripts/features/player/`、`client/assets/scripts/features/settlement/`、`docs/product/player-growth.md`

目标：用户领取结算奖励后，能把训练点分配到 5 项属性，并触发段位变化。

验收：

- `player.upgrade` 扣 training_point、加属性、重算段位。
- 资源不足返回 `INSUFFICIENT_RESOURCE`。
- 客户端能识别 `oldRank/newRank`。
- 晋升动画留占位。

完成记录：

- `player.upgrade` POC 已校验属性名、玩家归属、训练点余额和升级成本。
- 成功后扣 `training_point`、加属性、重算 `rankScore/rank`，并返回 `oldRank/newRank`、`oldAttributes/newAttributes`、`spentTrainingPoints`、`promoted`、`oldRankScore/newRankScore`。
- 客户端新增资源分配 view model、最小控制器和 `player_growth_promotion_placeholder` 晋升占位事件。
- 新增结算后训练点分配入口 view model，占位资产不阻塞功能。
- 阶段 1 确认使用 `newRankScore = oldRankScore + spentTrainingPoints` 作为晋升 POC 口径。
- 验收已覆盖 T10 主测试、T09 回归、client/shared typecheck 和 `git diff --check`。

### T12 最小埋点与错误日志

状态：Done
优先级：P1
依赖：T05A、T07A、T08（均已完成）
写入范围：`client/assets/scripts/services/telemetry/`、`cloudbase/functions/telemetry/`、`docs/architecture/telemetry.md`

目标：记录阶段 1 内部试玩所需的最小漏斗和错误日志。

验收：

- 记录 onboarding、prediction、admin result、settlement、claim、upgrade 核心事件。
- 不采集不必要个人敏感信息。
- client typecheck 通过。

完成记录：

- 客户端新增 `telemetry.track(eventName, payload)` mock-first 占位服务，支持 console 输出和内存缓冲。
- 覆盖 9 个阶段 1 事件名，并实现事件级字段白名单与敏感字段过滤。
- 云函数 `telemetry.log` POC 可接收事件、过滤敏感字段并返回 `requestId`。
- `docs/architecture/telemetry.md` 已列出事件名、触发点、字段、隐私边界和 T12A 接入建议。
- 验收已覆盖 client typecheck、telemetry 云函数 POC、客户端 telemetry POC 和 `git diff --check`。

遗留：

- 当前严格遵守写入范围，未自动修改 onboarding、match、prediction、player 等既有控制器；真实触发点接入拆到 T12A。

### T12A Telemetry Hook Integration

状态：Ready
优先级：P1
依赖：T12、T07A、T10（均已完成）
写入范围：`client/assets/scripts/features/onboarding/`、`client/assets/scripts/features/match/`、`client/assets/scripts/features/prediction/`、`client/assets/scripts/features/player/`、必要时最小补充 `client/assets/scripts/services/api/`。

目标：在 T11 前把 `telemetry.track` 接到真实试玩关键触发点，降低观察员手工记录压力。

验收：

- 进入选角流程触发 `onboarding_start`。
- `player.create` 成功触发 `player_created`。
- 打开比赛详情触发 `match_viewed`。
- 预测提交成功触发 `prediction_submitted`，失败触发 `prediction_error`。
- 属性升级成功触发 `attribute_upgraded`。
- 不新增敏感字段，不记录 openid、unionid、手机号、真实姓名、位置。
- client typecheck、telemetry 测试和 `git diff --check` 通过。

### T11 阶段 1 内部可玩验收执行

状态：Ready
优先级：P0
依赖：T05A、T06A、T07A、T08、T09、T10、O04
写入范围：`ops/playtest/`、`docs/plans/stage-1-acceptance.md`

目标：组织 10-20 人内部试玩，验证主循环，并基于反馈表给出 Go / Conditional Go / No-Go。

验收：

- 新用户 5 分钟内完成创建球员和第一场预测。
- 一场假比赛可录入结果并结算。
- 用户可领奖并升级属性。
- 输出 P0/P1 缺陷和阶段 2 go/no-go 建议。

材料完成记录：

- `docs/plans/stage-1-acceptance.md` 已覆盖验收场景、通过标准、阻塞标准、风险边界和 Go/No-Go 口径。
- `ops/playtest/stage-1-test-script.md` 已覆盖试玩用户、观察员、后台操作员和技术值班脚本。
- `ops/playtest/stage-1-feedback-log.md` 已覆盖完成率、主流程核验、P0/P1/P2 缺陷表和阶段 2 建议记录。
- 当前仍需项目侧指定人员、私有联系方式表和截图/录屏归档位置；最终是否通过必须等真实试玩数据。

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
