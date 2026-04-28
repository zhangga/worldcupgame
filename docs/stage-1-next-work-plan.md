# 阶段 1 下一步任务计划

创建日期：2026-04-28  
适用阶段：阶段 1 主循环 MVP（2026-05-01 至 2026-05-13）  
目标：完成内部可玩的预测-结算-养成闭环

## 1. 当前进度压缩摘要

阶段 0B 开发主线已完成：

| ID | 结果 | 压缩说明 |
| --- | --- | --- |
| T00 | Done | 仓库目录、README、`.gitignore`、docs 占位、协作规则已建立 |
| T01 | Done | `packages/shared` 类型、常量、规则、schema v0 已建立 |
| T02 | Done | CloudBase 集合、权限、接口合同、错误码、幂等原则已建立 |
| T03 | Done | Cocos 客户端启动骨架、ApiClient、MockApiClient、PlatformAdapter 已建立 |
| T04 | Done | 假赛程、match POC、L1 prediction POC、本地测试已跑通 |
| T05 | Done | 选角数据、状态机、校验、`player.create` 映射、玩家主页最小展示已建立 |

关键决策已落文档：

- `docs/decisions/0001-project-structure.md`：Cocos + CloudBase + shared 包结构。
- `docs/decisions/0002-cloud-function-routing.md`：阶段 0B/1 使用“模块云函数 + action”。
- `docs/decisions/0003-prediction-duplicate-submit.md`：重复预测提交直接拒绝，未来修改预测用 `prediction.update`。
- `docs/decisions/0004-client-route-integration.md`：T05 不硬接 `AppBootstrap`，后续统一做场景路由接入。
- `docs/decisions/0005-payment-pass-disabled-by-default.md`：v1.0 支付/通行证默认关闭，阶段 1/2 不作为必达项。
- `docs/decisions/0006-official-project-name.md`：正式项目名为“夏日足球杯”。

当前仍未完成：

- Cocos Preview/微信开发者工具未做人工 GUI 验证。
- CloudBase 尚未真实部署，T04 仍是本地 in-memory POC。
- 运营线 O01 已完成；O02/O03/O04 尚未回报。
- L2/L3/神预测、结算、升级、资源分配、内部试玩尚未开始。

## 2. 阶段 1 工作策略

阶段 1 不再继续扩地基，转向“可玩闭环”。

优先顺序：

1. 先把客户端场景和 API 实例串起来，避免选角、赛程、预测各自使用不同 mock store。
2. 先完成 L1 端到端 UI，再扩 L2/L3/神预测。
3. 先用本地/Mock 结算跑通奖励入账，再考虑真实 CloudBase 落库。
4. 运营合规和数据源验证必须并行，否则 L3/MVP/特殊事件会悬空。
5. 5/9 前必须能完成一场假比赛的预测、录入结果、结算、领奖、升级。
6. 支付/通行证默认关闭；阶段 1 不派发支付、通行证、商店购买任务。

## 3. 下一批可派发任务

### T05A Client Scene Wiring

状态：Ready  
优先级：P0  
建议截止：5/1  
写入范围：`client/assets/scripts/app/`、`client/assets/scripts/features/onboarding/`、`client/assets/scripts/features/match/`、`client/assets/scripts/features/player/`、`docs/architecture/client-app.md`

任务目标：

把 `AppBootstrap`、`OnboardingController`、`MatchCenterEntry`、`PlayerHomeController` 通过同一个应用状态和同一个 `ApiClient` 串起来，形成最小场景路由。

交付物：

- `AppBootstrap` 管理统一 `ApiClient`，页面控制器不再各自创建长期 mock store。
- route 为 `onboarding` 时显示选角节点；route 为 `match_center` 时显示赛程节点；创建成功后进入主页/赛程。
- `OnboardingController` 支持外部注入 `ApiClient` 或接收应用层 facade。
- Cocos 场景挂载说明更新，至少包含人工 Preview 检查清单。

验收标准：

- 新用户从启动流进入选角，创建球员后进入赛程/主页。
- Mock 数据中创建的 player 能被后续页面读取。
- TypeScript 检查通过。
- 如果无法 GUI 验证，必须写明未验证项和手动步骤。

派单文本：

```text
请完成 T05A Client Scene Wiring。你负责客户端场景路由接入，不改 cloudbase 和 shared。目标是让 AppBootstrap、OnboardingController、MatchCenterEntry、PlayerHomeController 共享同一个 ApiClient 和应用状态；新用户能从启动进入选角，创建后进入赛程/主页。完成后运行 client TypeScript 检查，并给出 Cocos Preview 手动验证步骤。
```

### T07A Match Center + L1 Prediction UI

状态：Ready  
优先级：P0  
建议截止：5/3  
依赖：T04、T05A  
写入范围：`client/assets/scripts/features/match/`、`client/assets/scripts/features/prediction/`、`docs/product/prediction-flow.md`

任务目标：

在客户端完成今日赛程、比赛详情、L1 胜平负提交、已提交态和锁盘态。

交付物：

- 今日赛程列表 view model。
- 比赛详情 view model，展示 `lockAt`、`serverTime`、`canSubmitPrediction`、`myPredictions`。
- L1 预测控制器：home/draw/away 提交。
- `PREDICTION_DUPLICATE`、`MATCH_LOCKED`、`MATCH_NOT_FOUND` 的展示文案。
- `docs/product/prediction-flow.md`。

验收标准：

- 用户能从今日赛程进入一场比赛并提交 L1。
- 重复提交展示“该层预测已提交”。
- 锁盘比赛不可提交。
- 不实现 L2/L3，不实现结算。

派单文本：

```text
请完成 T07A Match Center + L1 Prediction UI。你负责客户端 match/prediction 功能和预测流程文档。只做今日赛程、比赛详情、L1 胜平负提交、已提交态和锁盘态；不要做 L2/L3 或结算。完成后运行 client TypeScript 检查。
```

### T06A L2/L3/神预测接口与规则扩展

状态：Ready  
优先级：P0  
建议截止：5/4  
依赖：T01、T02、T04、O02 初步结论  
写入范围：`packages/shared/`、`cloudbase/functions/prediction/`、`docs/api/cloud-functions.md`、`docs/product/prediction-rules.md`

任务目标：

扩展预测合同和 mock POC，支持 L2、L3、神预测的提交校验。此任务只做接口和规则，不做客户端复杂 UI。

交付物：

- shared 中补齐 L2/L3/特殊事件 pick 类型和 schema。
- `prediction.submit` 支持 L1/L2/L3/special 的校验和重复提交拒绝。
- MVP 字段支持降级：如果 O02 证明不可稳定获取，L3 MVP 标记为 feature flag 或延后。
- 文档说明每层预测字段、奖励占位、数据源依赖。

验收标准：

- 本地测试覆盖 L1、L2、L3、special 成功/失败用例。
- 不改变 T04 已定的 `prediction.submit` 首次提交语义。
- 对不可稳定结算字段给出降级策略。

派单文本：

```text
请完成 T06A L2/L3/神预测接口与规则扩展。你负责 shared、prediction 函数和接口/规则文档。扩展提交校验和本地测试，不做复杂客户端 UI，不做结算。MVP 或特殊事件字段必须参考 O02 数据源结论；若暂无结论，请写 feature flag/降级方案。
```

### T08 Admin Result Input + Settlement Trigger Stub

状态：Ready  
优先级：P0  
建议截止：5/5  
依赖：T02、T04  
写入范围：`cloudbase/functions/admin/`、`cloudbase/functions/match/`、`cloudbase/functions/settlement/`、`tools/seed/`、`docs/api/admin-tools.md`

任务目标：

让内部测试可以给假比赛录入结果，并触发结算流程入口。此任务只做结果录入和触发 stub，不负责完整奖励计算。

交付物：

- `admin.setMatchResult` POC：写入比分、胜平负、首球方、可选 MVP/特殊事件。
- `settlement.enqueue` 或 `settlement.settleMatch` stub：能找到待结算 prediction。
- 本地测试脚本：录入结果后可看到待结算用户列表或 settlement stub 输出。
- `docs/api/admin-tools.md`。

验收标准：

- 一场假比赛可由 admin 写入最终结果。
- 重复录入或重复触发有幂等口径。
- 普通客户端不能调用 admin 接口。

派单文本：

```text
请完成 T08 Admin Result Input + Settlement Trigger Stub。你负责 admin/match/settlement 相关 POC、seed 测试和 admin 工具文档。目标是内部测试可录入假比赛结果并触发结算入口；不要实现完整奖励计算。
```

### T09 Settlement + Reward Engine

状态：Ready  
优先级：P0  
建议截止：5/6  
依赖：T01、T06A、T08  
写入范围：`packages/shared/src/rules/`、`cloudbase/functions/settlement/`、`tools/seed/`、`docs/architecture/settlement.md`

任务目标：

实现预测判定、奖励计算、幂等结算和 pending rewards 生成。

交付物：

- shared 中实现 L1/L2/L3/special 的判定函数。
- 奖励计算 v0：training_point、skill_shard 占位、equipment 占位。
- `settlement.settleMatch` POC：按 matchId 批量处理 predictions。
- `settlement.claim` POC：pending reward -> inventory。
- 本地测试覆盖重复结算不重复发奖、重复领奖返回 `REWARD_ALREADY_CLAIMED`。

验收标准：

- 同一 prediction 多次结算只生成一次 reward。
- 同一 reward 多次 claim 只入账一次。
- L1 命中可获得训练点并进入 inventory。

派单文本：

```text
请完成 T09 Settlement + Reward Engine。你负责 shared 规则、settlement 函数、seed 测试和结算架构文档。目标是完成预测判定、奖励计算、幂等结算和 pending rewards 领取；必须覆盖重复结算和重复领奖测试。
```

### T10 Player Growth + Resource Allocation

状态：Ready  
优先级：P0  
建议截止：5/9  
依赖：T05、T09  
写入范围：`cloudbase/functions/player/`、`client/assets/scripts/features/player/`、`client/assets/scripts/features/settlement/`、`docs/product/player-growth.md`

任务目标：

让结算奖励转化为训练点，再由用户分配到 5 项属性，并触发段位变化。

交付物：

- `player.upgrade` POC：扣训练点、加属性、重算段位。
- 客户端资源分配 view model 和最小控制器。
- 段位晋升状态：至少返回 oldRank/newRank。
- `docs/product/player-growth.md`。

验收标准：

- 用户领取 L1 奖励后 inventory 增加训练点。
- 用户可消耗训练点升级属性。
- 资源不足返回 `INSUFFICIENT_RESOURCE`。
- 段位变化可被客户端识别，晋升动画留占位。

派单文本：

```text
请完成 T10 Player Growth + Resource Allocation。你负责 player 云函数、客户端 player/settlement 功能和成长文档。目标是把结算奖励转为训练点，并能升级 5 项属性、重算段位；动画和最终 UI 可占位。
```

## 4. 运营线必须并行补齐

### O01 资质、支付与合规清单

状态：Done
优先级：P0  
建议截止：4/29  
写入范围：`ops/compliance/`

当前影响：

- 决定是否能按计划做支付和通行证。
- 决定对外命名、素材、宣传话术。

### O02 赛事数据源验证

状态：Ready  
优先级：P0  
建议截止：4/30  
写入范围：`ops/data-source/`

当前影响：

- 决定 L3 MVP、特殊事件是否进入阶段 1/2。
- 决定结算字段和人工校验策略。

### O03 美术资产管线与首包清单

状态：Ready  
优先级：P0  
建议截止：4/30  
写入范围：`ops/art/`、`docs/product/art-scope.md`

当前影响：

- 决定 T10/T13 的外观展示边界。
- 决定首包和分包策略。

### O04 冷启动内容与种子用户池

状态：Ready  
优先级：P1  
建议截止：5/2  
写入范围：`ops/content-calendar/`、`ops/playtest/`

当前影响：

- 决定 5/13 内部试玩用户来源。
- 决定阶段 2 社交方案的真实反馈。

## 5. 推荐派单批次

第一批，立刻派发：

- O02 赛事数据源验证
- O03 美术资产管线与首包清单
- T05A Client Scene Wiring
- T07A Match Center + L1 Prediction UI
- T08 Admin Result Input + Settlement Trigger Stub

已完成，不再派发：

- O01 资质、支付与合规清单

第二批，等第一批初版可用后派发：

- T06A L2/L3/神预测接口与规则扩展
- O04 冷启动内容与种子用户池
- T12 最小埋点与错误日志

第三批，等 T06A/T08 完成后派发：

- T09 Settlement + Reward Engine
- T10 Player Growth + Resource Allocation

第四批，5/10-5/13：

- T11 阶段 1 内部可玩验收
- T13 阶段 2 社交功能方案

## 6. 阶段 1 日期计划

| 日期 | 开发目标 | 运营目标 |
| --- | --- | --- |
| 4/29 | T05A 场景路由初版；T07A 赛程/L1 UI 开始 | O01 合规清单 |
| 4/30 | T07A L1 提交闭环；T08 admin 结果录入开始 | O02 数据源、O03 美术清单 |
| 5/1 | T05A 验收；T08 结算触发 stub | O04 种子用户池启动 |
| 5/2 | T06A L2/L3/special 合同和测试 | 首批 50-100 种子用户 |
| 5/3 | T07A 完成；T12 埋点开始 | 访谈提纲和试玩名单 |
| 5/4 | T06A 完成 | 数据源降级方案定稿 |
| 5/5 | T08 完成 | 内部试玩 SOP 初版 |
| 5/6 | T09 结算引擎完成本地测试 | 公测群/反馈表准备 |
| 5/7 | T10 属性升级后端和 view model | 试玩用户预约 |
| 5/8 | T10 资源分配 UI 初版 | 首批内容预热 |
| 5/9 | 预测->结算->领奖->升级闭环 | 试玩脚本 |
| 5/10 | 修 P0、补错误态和空态 | 10 人内部小测 |
| 5/11 | T12 最小埋点补齐 | 反馈整理 |
| 5/12 | 阶段 1 QA 和缺陷修复 | 10-20 人试玩 |
| 5/13 | 内部可玩验收 | 阶段 2 决策输入 |

## 7. 阶段 1 完成标准

5/13 前必须达到：

- 新用户能启动、创建球员、进入今日赛程。
- 用户能提交 L1/L2/L3 至少一层完整预测；最低要求 L1 端到端稳定。
- Admin 能录入假比赛结果。
- 系统能结算预测并生成 pending reward。
- 用户能领取训练点并升级属性。
- 重复提交、锁盘、重复结算、重复领奖都有明确错误码。
- 至少完成 10 人内部试玩，记录 P0/P1 缺陷和体验卡点。

## 8. 压缩上下文使用原则

后续讨论默认不再展开 T00-T05 细节，只引用：

```text
阶段 0B 开发主线完成：工程骨架、shared、CloudBase 合同、Cocos 启动、L1 POC、选角流程。
关键决策：正式项目名为夏日足球杯；模块函数+action；重复预测拒绝；选角路由后续统一接入；支付/通行证默认关闭。
```

如需追溯具体实现，再打开对应文档或决策记录。
