# 阶段 1 派单速览 v2

更新日期：2026-05-02
详细计划：`docs/stage-1-next-work-plan.md`
总看板：`docs/project-progress-board.md`

## 1. 压缩上下文

后续派单默认只带下面这段，不再复制 T00-T05/O01-O03 的长回报。

```text
项目：夏日足球杯。阶段 0B 已完成工程骨架、shared 类型规则、CloudBase 合同、Cocos 启动、L1 POC、选角流程。关键决策：模块云函数 + action；重复预测提交拒绝；选角路由后续统一接入；支付/通行证默认关闭；API-Football 主源、football-data.org 备源；L1/L2 淘汰赛不含点球大战；MVP/POTM 不自动结算；美术首包/分包口径已定。
```

## 2. 当前任务波次

### 立即并行派发

| ID | 任务 | 原因 |
| --- | --- | --- |
| T06A | L2/L3/SUPER Prediction Contract | 后端预测层级扩展，可与客户端并行 |
| T08 | Admin Result Input + Settlement Stub | 结算链路入口，可与 T06A 并行 |
| O04 | 冷启动内容与种子用户池 | 5/13 内部试玩需要用户来源 |
| T07A | Match Center + L1 Prediction UI | T05A 已完成，接上今日赛程和 L1 提交 |

### 等前置完成后派发

| ID | 前置 | 任务 |
| --- | --- | --- |
| T09 | T06A + T08 | Settlement + Reward Engine |
| T10 | T09 | Player Growth + Resource Allocation |
| T12 | T05A + T07A + T08 | 最小埋点与错误日志 |
| T11 | T05A/T06A/T07A/T08/T09/T10/O04 | 阶段 1 内部可玩验收 |
| T13 | T11 + O04 | 阶段 2 社交功能方案 |

## 3. 可复制派单提示词

### T05A Client Scene Wiring

已完成。`defaultReadyRoute` 接受当前默认 `match_center`，后续如要先进入主页，可在 Cocos Inspector 改为 `player_home`。

### T06A L2/L3/SUPER Prediction Contract

```text
请完成 T06A L2/L3/SUPER Prediction Contract。

上下文：shared 已有 L1/L2/L3/SUPER 的初步类型和 schema；CloudBase prediction POC 目前只支持 L1，match/mock-store 里的 VALID_LEVELS 也只有 L1。O02 决策已落地：MVP/POTM 不自动结算；稳定特殊事件优先 clean_sheet、red_card、late_goal；penalty_awarded/comeback 默认 feature flag 关闭；L1/L2 淘汰赛不含点球大战。

写入范围：packages/shared/、cloudbase/functions/prediction/、cloudbase/functions/match/mock-store.js、tools/seed/、docs/api/cloud-functions.md、docs/product/prediction-rules.md。

目标：让 prediction.submit POC 支持 L1/L2/L3/SUPER 的提交校验和重复提交拒绝，但不做结算。

要求：
1. 先检查 shared 中已有 PredictionPick 和 validateSubmitPredictionInput，复用或小幅修正，不要重复造一套类型。
2. 扩展 cloudbase/functions/prediction/index.js，支持 L2/L3/SUPER pick 校验。
3. 扩展 mock-store VALID_LEVELS 和必要常量。
4. 保持重复提交策略：同 userId + matchId + level 直接返回 PREDICTION_DUPLICATE。
5. 为 penalty_awarded/comeback/MVP/POTM 写清 feature flag 或关闭口径。
6. 新增本地测试脚本，覆盖 L1/L2/L3/SUPER 成功、非法比分、非法事件、重复提交、锁盘。

验收：运行新增测试脚本；运行 npm exec --yes --package=typescript -- tsc -p packages/shared/tsconfig.json --noEmit；运行 git diff --check。
```

### T08 Admin Result Input + Settlement Trigger Stub

```text
请完成 T08 Admin Result Input + Settlement Trigger Stub。

上下文：T04 已有 match/prediction 本地 POC 和 in-memory mock-store，但没有 admin 结果录入、比赛结果写入或结算入口。O02 决策要求 admin 可录入比分、首球方、红牌、late goal、点球事件和人工复核证据，不录入官方 MVP/POTM。

写入范围：cloudbase/functions/admin/、cloudbase/functions/match/、cloudbase/functions/settlement/、tools/seed/、docs/api/admin-tools.md。不要实现完整奖励计算。

目标：内部测试可为假比赛录入最终结果，并触发 settlement stub 找到待结算 predictions。

要求：
1. 新增 admin.setMatchResult POC，校验 admin 权限占位，普通客户端不能调用。
2. 支持写入 final score、outcome、firstGoalSide、specialEvents、reviewEvidence、resultSource。
3. 重复录入同一结果保持幂等；不同结果需要返回需要人工确认的错误或覆盖策略说明。
4. 新增 settlement.enqueue 或 settlement.settleMatch stub，能按 matchId 找到待结算 predictions 并输出待处理列表。
5. 新增本地测试脚本，跑通“提交预测 -> 录入结果 -> 触发结算 stub”。
6. 更新 docs/api/admin-tools.md。

验收：运行新增测试脚本；运行 node tools/seed/t04-poc.test.mjs 确认旧 POC 未破；运行 git diff --check。
```

### O04 冷启动内容与种子用户池

```text
请完成 O04 冷启动内容与种子用户池。

上下文：项目没有现成种子用户池，5/13 需要 10-20 人内部试玩，阶段 2 需要验证海报、群预测、PK 战报是否有分享意愿。正式项目名为“夏日足球杯”，不能使用 FIFA、World Cup 官方表达、真实球星肖像、博彩/投注话术。

写入范围：ops/content-calendar/、ops/playtest/。

目标：建立 5/2-5/13 内容预热计划、种子用户池表结构、试玩招募路径和访谈提纲。

要求：
1. 输出 ops/content-calendar/2026-05-02-to-2026-05-13.md，至少 12 条内容选题。
2. 输出 ops/playtest/seed-user-pool.md，包含来源、用户类型、联系方式占位、是否愿意试玩、反馈状态。
3. 输出 ops/playtest/interview-guide.md，问题区分泛用户和球迷。
4. 输出 ops/playtest/stage-1-playtest-sop.md，写清 10-20 人试玩流程、记录表和缺陷分级。
5. 所有外宣话术使用“夏日足球杯”“趣味预测”“我的足球传奇”等合规表达。

验收：检查文档覆盖内容日历、用户池、访谈提纲、试玩 SOP；运行 rg -n "FIFA|World Cup|投注|下注|博彩" ops/content-calendar ops/playtest，若出现必须说明是禁用词检查而不是外宣文案。
```

### T07A Match Center + L1 Prediction UI

```text
请完成 T07A Match Center + L1 Prediction UI。

前置：T05A 已完成或至少已提供统一 ApiClient/route 接入方式。

写入范围：client/assets/scripts/features/match/、client/assets/scripts/features/prediction/、docs/product/prediction-flow.md。不要做 L2/L3/SUPER UI，不做结算。

目标：用户能从今日赛程进入比赛详情，提交 L1 胜平负，并看到已提交态和锁盘态。

要求：
1. 今日赛程列表 view model 展示队名、开赛时间、锁盘时间、状态。
2. 比赛详情 view model 展示 serverTime、lockAt、canSubmitPrediction、myPredictions。
3. L1 控制器支持 home_win/draw/away_win 提交。
4. PREDICTION_DUPLICATE 展示“该层预测已提交”。
5. MATCH_LOCKED 展示“比赛已锁盘”。
6. MATCH_NOT_FOUND 展示“比赛不存在或已下线”。
7. 更新 docs/product/prediction-flow.md。

验收：运行 npm exec --yes --package typescript@5.4.5 -- tsc -p client/tsconfig.json --noEmit；若无法 Cocos Preview，列出手动验证步骤。
```

### T09 Settlement + Reward Engine

```text
请完成 T09 Settlement + Reward Engine。

前置：T06A 完成 L2/L3/SUPER 提交合同；T08 完成 admin 结果录入和 settlement stub。

写入范围：packages/shared/src/rules/、cloudbase/functions/settlement/、tools/seed/、docs/architecture/settlement.md。

目标：实现预测判定、奖励计算、幂等结算和 pending rewards 领取 POC。

要求：
1. 在 shared rules 中实现 L1/L2/L3/SUPER 判定函数。
2. L1/L2 淘汰赛使用常规时间 + 加时赛，不含点球大战。
3. L3/SUPER 自动事件只默认处理 clean_sheet、red_card、late_goal。
4. 奖励计算 v0 至少产出 training_point；skill_shard/equipment 可保留占位但字段要稳定。
5. settlement.settleMatch 按 matchId 批量处理 submitted predictions。
6. settlement.claim 把 pending reward 入账 inventory。
7. 重复结算不重复生成 reward；重复领奖返回 REWARD_ALREADY_CLAIMED。
8. 写 docs/architecture/settlement.md，说明幂等 key、状态流转和降级。

验收：新增测试覆盖命中/未命中、重复结算、重复领奖、锁盘后结算；运行 shared typecheck；运行 git diff --check。
```

### T10 Player Growth + Resource Allocation

```text
请完成 T10 Player Growth + Resource Allocation。

前置：T09 已能生成并领取 training_point。

写入范围：cloudbase/functions/player/、client/assets/scripts/features/player/、client/assets/scripts/features/settlement/、docs/product/player-growth.md。

目标：用户领取结算奖励后，能把训练点分配到 5 项属性，并触发段位变化。

要求：
1. player.upgrade POC 校验属性名、资源余额和升级成本。
2. 扣 training_point，加对应属性，重算 rank/rankScore。
3. 返回 oldRank/newRank、oldAttributes/newAttributes、spentTrainingPoints。
4. 客户端新增资源分配 view model 和最小控制器。
5. 晋升动画只留事件和占位，不做最终动效。
6. 对齐 O03：缺正式图时使用占位资产，不阻塞功能。
7. 写 docs/product/player-growth.md。

验收：测试资源不足返回 INSUFFICIENT_RESOURCE；测试属性升级和段位变化；运行 client/shared typecheck；运行 git diff --check。
```

### T12 最小埋点与错误日志

```text
请完成 T12 最小埋点与错误日志。

前置：T05A、T07A、T08 初版可用。

写入范围：client/assets/scripts/services/telemetry/、cloudbase/functions/telemetry/、docs/architecture/telemetry.md。

目标：记录阶段 1 内部试玩所需的最小漏斗和错误日志，不做复杂分析后台。

要求：
1. 客户端提供 telemetry.track(eventName, payload) 占位服务，mock 下打印或存内存。
2. 记录 onboarding_start、player_created、match_viewed、prediction_submitted、prediction_error、admin_result_set、settlement_triggered、reward_claimed、attribute_upgraded。
3. 云函数 telemetry.log POC 接收事件并返回 requestId。
4. 不采集手机号、微信昵称以外的敏感个人信息；openid/userId 只用内部 ID。
5. 写 docs/architecture/telemetry.md，列事件名、触发点、字段和隐私边界。

验收：运行 client TypeScript 检查；新增 telemetry POC 测试或最小脚本；运行 git diff --check。
```

### T11 阶段 1 内部可玩验收

```text
请完成 T11 阶段 1 内部可玩验收。

前置：T05A、T06A、T07A、T08、T09、T10、O04 完成。

写入范围：ops/playtest/、docs/plans/stage-1-acceptance.md。

目标：组织 10-20 人内部试玩，验证新用户能完成创建球员、预测、录入假结果、结算、领奖、升级的主循环。

要求：
1. 输出 docs/plans/stage-1-acceptance.md，列验收场景、通过标准、阻塞标准。
2. 输出 ops/playtest/stage-1-test-script.md，给试玩用户和观察者使用。
3. 输出 ops/playtest/stage-1-feedback-log.md，包含 P0/P1/P2 缺陷表。
4. 标记不能 GUI 验证或不能 CloudBase 部署验证的风险。
5. 给出是否进入阶段 2 的 go/no-go 建议。

验收：至少覆盖新手 5 分钟内创建球员和第一场预测、一场假比赛录入结果并结算、重复结算不重复发奖、训练点升级属性。
```

### T13 阶段 2 社交功能方案

```text
请完成 T13 阶段 2 社交功能方案。

前置：T11 输出内部试玩结论；O04 有种子用户反馈。

写入范围：docs/product/social-v1.md、docs/plans/stage-2-social-plan.md。

目标：把阶段 2 的神预测海报、晋升卡、群预测入口、好友 PK 战报拆成可派发任务。

要求：
1. 基于 O03 的海报模板边界，不新增重美术需求。
2. 基于 O01 合规红线，不写分享得奖励、强制分享、博彩话术。
3. 明确每个社交功能的触发时机、输入数据、输出物、降级方案。
4. 输出阶段 2 任务拆分、优先级和可砍顺序。
5. 标出哪些需要微信能力验证，哪些可先用 mock。

验收：阶段 2 可以直接拆出 4-6 张开发任务卡；每张卡有写入范围、验收标准和风险。
```
