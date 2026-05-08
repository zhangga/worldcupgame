# 阶段 1 派单速览 v2

> 已归档：本文件只用于追溯阶段 1 历史派单。当前派单入口请看 `docs/subagent-dispatch-quickstart.md`。

更新日期：2026-05-08
详细计划：`docs/archive/stage-1/stage-1-next-work-plan.md`
总看板：`docs/project-progress-board.md`

## 1. 压缩上下文

后续派单默认只带下面这段，不再复制 T00-T05/O01-O03 的长回报。

```text
项目：夏日足球杯。阶段 0B 已完成工程骨架、shared 类型规则、CloudBase 合同、Cocos 启动、L1 POC、选角流程。阶段 1 已完成 T05A 客户端场景接线、T06A L1/L2/L3/SUPER 预测提交合同、T07A 今日赛程与 L1 预测 UI、T08 admin 结果录入和 settlement stub、T09 settlement/reward/claim POC、T10 player.upgrade 和资源分配 POC、O04 冷启动和试玩准备文档、T11 验收材料、T12 最小埋点服务与云函数 POC。关键决策：模块云函数 + action；重复预测提交拒绝；支付/通行证默认关闭；API-Football 主源、football-data.org 备源；L1/L2 淘汰赛不含点球大战；MVP/POTM 不自动结算；美术首包/分包口径已定；阶段 1 段位分暂用消耗训练点累加。
```

## 2. 当前任务波次

### 立即并行派发

| ID | 任务 | 原因 |
| --- | --- | --- |
| T12A | Telemetry Hook Integration | T12 服务已可用，内部试玩前建议接真实触发点 |
| T11 | 阶段 1 内部可玩验收执行 | 验收材料已完成，需组织真实试玩并填写反馈表 |

### 等前置完成后派发

| ID | 前置 | 任务 |
| --- | --- | --- |
| T13 | T11 + O04 | 阶段 2 社交功能方案 |

## 3. 可复制派单提示词

### T05A Client Scene Wiring

已完成。`defaultReadyRoute` 接受当前默认 `match_center`，后续如要先进入主页，可在 Cocos Inspector 改为 `player_home`。

### T06A L2/L3/SUPER Prediction Contract

已完成。提交合同已覆盖 L1/L2/L3/SUPER、重复提交拒绝、比分/outcome 一致性、默认特殊事件和 feature flag 关闭口径。T09 可以基于 `docs/product/prediction-rules.md` 和 `tools/seed/t06a-prediction-contract.test.mjs` 接结算判定。

### T08 Admin Result Input + Settlement Trigger Stub

已完成。`admin.setMatchResult` 已支持假结果录入、admin/system 权限占位、重复录入幂等、`MATCH_RESULT_CONFLICT` 冲突口径；`settlement.settleMatch/enqueue` stub 已能按 `matchId` 输出待处理 submitted predictions。T09 可基于 `docs/api/admin-tools.md` 和 `tools/seed/t08-admin-settlement.test.mjs` 接真实判定与奖励。

### O04 冷启动内容与种子用户池

已完成。内容预热计划、种子用户池、访谈提纲和阶段 1 试玩 SOP 均已落到 `ops/content-calendar/` 与 `ops/playtest/`。真实联系方式不进仓库，T11 前需要项目侧指定试玩主持人、观察员、后台操作员、技术值班和私有联系表位置。

### T07A Match Center + L1 Prediction UI

已完成。今日赛程、比赛详情、L1 控制器、错误码文案和 `docs/product/prediction-flow.md` 手动验证步骤均已完成。终端 typecheck 通过；Cocos Preview/微信开发者工具真实点击路径留给 T11 前确认。

### T09 Settlement + Reward Engine

已完成。shared 已有 L1/L2/L3/SUPER 命中判定；`settlement.settleMatch` 已能批量生成 settlement 和 pending reward；`settlement.claim` 已能入账 inventory；重复结算和重复领奖有幂等测试。T10 可基于 `docs/architecture/settlement.md`、`cloudbase/functions/settlement/index.js` 和 `tools/seed/t09-settlement-reward.test.mjs` 接训练点分配。

### T10 Player Growth + Resource Allocation

已完成。`player.upgrade` 已能扣训练点、加属性、重算 rankScore/rank；客户端资源分配 view model、最小控制器和晋升占位事件已接入。阶段 1 确认使用 `newRankScore = oldRankScore + spentTrainingPoints` 作为晋升 POC 口径。

### T12 最小埋点与错误日志

已完成。客户端 `telemetry.track` mock 服务、云函数 `telemetry.log` POC、9 个阶段 1 事件、字段白名单、敏感字段过滤和 `docs/architecture/telemetry.md` 均已完成。当前不自动改动既有控制器，真实触发点接入拆到 T12A。

### T12A Telemetry Hook Integration

```text
请完成 T12A Telemetry Hook Integration。

前置：T12 最小埋点服务与云函数 POC 已完成；T07A/T10 控制器和升级入口已完成。

写入范围：client/assets/scripts/features/onboarding/、client/assets/scripts/features/match/、client/assets/scripts/features/prediction/、client/assets/scripts/features/player/，必要时最小补充 client/assets/scripts/services/api/。不要改 cloudbase 业务函数，除非任务执行中发现必须补 API 返回 requestId。

目标：在 T11 前把 telemetry.track 接到真实试玩关键触发点，降低观察员手工记录压力。

要求：
1. 新用户进入选角流程时触发 onboarding_start。
2. player.create 成功后触发 player_created。
3. 用户打开比赛详情时触发 match_viewed。
4. 预测提交成功后触发 prediction_submitted；失败后触发 prediction_error，并带 errorCode。
5. player.upgrade 成功后触发 attribute_upgraded。
6. 不新增敏感字段，不记录 openid、unionid、手机号、真实姓名、位置。
7. 若 reward_claimed 暂无稳定客户端入口，不强行新增入口，只在回报中说明 T11 由观察员手工记录。

验收：运行 client TypeScript 检查；运行 telemetry 既有测试；运行 git diff --check；人工检查 docs/architecture/telemetry.md 的字段白名单没有被突破。
```

### T11 阶段 1 内部可玩验收执行

```text
请执行 T11 阶段 1 内部可玩验收。

前置：T05A、T06A、T07A、T08、T09、T10、O04 完成；T11 验收计划、试玩脚本、反馈记录模板已完成。

写入范围：ops/playtest/stage-1-feedback-log.md、必要时补充 docs/plans/stage-1-acceptance.md 的执行结论。不要写真实联系方式、微信号、手机号或可识别昵称。

目标：组织 10-20 人内部试玩，填写反馈记录，并给出 Go / Conditional Go / No-Go 建议。

要求：
1. 按 ops/playtest/stage-1-test-script.md 执行至少 10 人内部试玩。
2. 填写 ops/playtest/stage-1-feedback-log.md 的完成率、主流程核验、缺陷表、风险记录和 Go/No-Go 记录。
3. 补一次 Cocos Preview 或微信开发者工具真实点击路径，记录设备、版本和截图/录屏编号。
4. 记录主持人、观察员、后台操作员、技术值班，但不要写私人联系方式。
5. 输出 P0/P1 处理结论和阶段 2 Go / Conditional Go / No-Go 建议。

验收：至少 10 人有记录；至少 8 人 5 分钟内完成创建球员和首预测；至少 1 场假比赛录入结果并结算；重复结算不重复发奖；训练点升级属性跑通；未解决 P0 为 0。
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
