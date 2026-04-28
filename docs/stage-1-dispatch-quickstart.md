# 阶段 1 派单速览

创建日期：2026-04-28  
详细计划：`docs/stage-1-next-work-plan.md`

## 已完成上下文压缩

后续派单只需带这一句：

```text
阶段 0B 开发主线完成：工程骨架、shared、CloudBase 合同、Cocos 启动、L1 POC、选角流程。关键决策：模块函数+action；重复预测拒绝；选角路由后续统一接入。
```

## 第一批立即派发

| ID | 任务 | 截止 | 派单重点 |
| --- | --- | --- | --- |
| O01 | 资质、支付与合规清单 | 4/29 | 上线资质、支付广告、命名/IP 红线 |
| O02 | 赛事数据源验证 | 4/30 | API-Football/备源字段、MVP/特殊事件降级 |
| O03 | 美术资产管线与首包清单 | 4/30 | 首包/分包、Q 版球员、海报模板规格 |
| T05A | Client Scene Wiring | 5/1 | AppBootstrap/Onboarding/Match/Player 共享 ApiClient 和路由 |
| T07A | Match Center + L1 Prediction UI | 5/3 | 今日赛程、比赛详情、L1 提交、锁盘/已提交态 |
| T08 | Admin Result Input + Settlement Trigger Stub | 5/5 | 假结果录入、结算入口 stub、admin 文档 |

## 派单文本

### T05A

```text
请完成 T05A Client Scene Wiring。阶段 0B 开发主线已完成：工程骨架、shared、CloudBase 合同、Cocos 启动、L1 POC、选角流程。你负责客户端场景路由接入，不改 cloudbase 和 shared。目标是让 AppBootstrap、OnboardingController、MatchCenterEntry、PlayerHomeController 共享同一个 ApiClient 和应用状态；新用户能从启动进入选角，创建后进入赛程/主页。完成后运行 client TypeScript 检查，并给出 Cocos Preview 手动验证步骤。详细要求见 docs/stage-1-next-work-plan.md。
```

### T07A

```text
请完成 T07A Match Center + L1 Prediction UI。阶段 0B 开发主线已完成：工程骨架、shared、CloudBase 合同、Cocos 启动、L1 POC、选角流程。你负责客户端 match/prediction 功能和预测流程文档。只做今日赛程、比赛详情、L1 胜平负提交、已提交态和锁盘态；不要做 L2/L3 或结算。完成后运行 client TypeScript 检查。详细要求见 docs/stage-1-next-work-plan.md。
```

### T08

```text
请完成 T08 Admin Result Input + Settlement Trigger Stub。阶段 0B 开发主线已完成：工程骨架、shared、CloudBase 合同、Cocos 启动、L1 POC、选角流程。你负责 admin/match/settlement 相关 POC、seed 测试和 admin 工具文档。目标是内部测试可录入假比赛结果并触发结算入口；不要实现完整奖励计算。详细要求见 docs/stage-1-next-work-plan.md。
```

### O01

```text
请完成 O01 资质、支付与合规清单。你负责 ops/compliance 目录。请整理微信小游戏上线、支付、广告、类目、ICP、命名/IP 红线，并给出负责人待填表格、风险级别和下一步动作。详细要求见 docs/stage-1-next-work-plan.md。
```

### O02

```text
请完成 O02 赛事数据源验证。你负责 ops/data-source 目录。请调研 API-Football 和至少一个备源，整理字段映射、价格/调用限制、结果延迟、MVP 和特殊事件字段风险，以及结算降级建议。详细要求见 docs/stage-1-next-work-plan.md。
```

### O03

```text
请完成 O03 美术资产管线与首包清单。你负责 ops/art 和 docs/product/art-scope.md。请拆分首包/分包/占位资产，给出 Q 版球员风格简报、资产规格、外包询价表和优先级。详细要求见 docs/stage-1-next-work-plan.md。
```

## 第二批

等 O02 初步结论、T05A/T07A/T08 初版回来后派发：

- T06A L2/L3/神预测接口与规则扩展
- O04 冷启动内容与种子用户池
- T12 最小埋点与错误日志

## 第三批

等 T06A 和 T08 完成后派发：

- T09 Settlement + Reward Engine
- T10 Player Growth + Resource Allocation

