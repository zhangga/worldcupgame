# 项目进度看板

更新日期：2026-05-08
项目：夏日足球杯
目标上线：2026-06-11
当前阶段：阶段 1 主循环 MVP
阶段 1 目标：2026-05-13 前完成内部可玩的预测-结算-养成闭环

## 1. 压缩上下文

后续讨论和派单默认只引用下面这段。

```text
阶段 0B 已完成：工程骨架、shared 类型规则、CloudBase 合同、Cocos 启动、L1 POC、选角流程。
阶段 1 已完成：T05A 客户端场景接线；T06A prediction.submit 已支持 L1/L2/L3/SUPER 提交合同；T07A 已支持今日赛程与 L1 预测 UI；T08 已支持 admin 结果录入和 settlement stub；T09 已跑通结算、pending reward 和 claim 入账 POC；T10 已跑通训练点分配、属性升级和段位变化 POC；O04 已完成内容预热和内部试玩准备文档；T11 已完成验收计划、试玩脚本和反馈模板。
关键决策：正式项目名为夏日足球杯；模块云函数 + action；重复预测提交拒绝；选角路由后续统一接入；支付/通行证默认关闭。
数据源口径：API-Football 主源；football-data.org 备源；L1/L2 淘汰赛不含点球大战；MVP/POTM 不自动结算。
美术资产口径：首包只保留选角、预测、升级基础资产；海报、稀有外观、传奇报告素材走分包；外包先做 balanced_rookie 试稿。
阶段 1 段位分口径：`newRankScore = oldRankScore + spentTrainingPoints`。
```

历史长任务卡不再复制到新上下文，需要追溯时看 `docs/subagent-dispatch-quickstart.md`。

## 2. 已完成记录压缩

| ID | 状态 | 压缩记录 |
| --- | --- | --- |
| T00 | Done | 仓库目录、README、`.gitignore`、docs 占位、协作规则完成 |
| T01 | Done | `packages/shared` 类型、常量、规则、schema v0 完成 |
| T02 | Done | CloudBase 集合、权限、云函数合同、幂等原则完成 |
| T03 | Done | Cocos 启动骨架、ApiClient、MockApiClient、PlatformAdapter 完成 |
| T04 | Done | 假赛程、match POC、L1 prediction POC、本地测试完成 |
| T05 | Done | 选角数据、状态机、校验、`player.create` 映射、玩家主页最小展示完成 |
| O01 | Done | 合规、支付/通行证风险、命名/IP 红线完成；支付/通行证默认关闭 |
| O02 | Done | 数据源字段、价格、风险、结算口径完成；MVP/POTM 不自动结算 |
| O03 | Done | 首包/分包/占位资产、风格简报、外包询价表完成 |
| T05A | Done | 客户端统一 ApiClient、AppStore、AppRouter；`Main.scene` 挂载与 Cocos Preview 验证完成 |
| T06A | Done | `prediction.submit` 支持 L1/L2/L3/SUPER 提交合同、重复提交拒绝、feature flag 事件口径和本地契约测试 |
| T07A | Done | 今日赛程 view model、比赛详情、L1 预测控制器、错误码文案和预测流程文档完成 |
| T08 | Done | `admin.setMatchResult`、`settlement.settleMatch/enqueue` stub、结果冲突幂等口径和本地端到端测试完成 |
| T09 | Done | shared 预测判定、`settlement.settleMatch`、pending reward、`settlement.claim` 入账和幂等测试完成 |
| T10 | Done | `player.upgrade`、训练点扣减、属性升级、段位重算、资源分配 view model 和晋升占位事件完成 |
| O04 | Done | 5/2-5/13 内容预热计划、种子用户池、访谈提纲和阶段 1 试玩 SOP 完成 |
| T11 材料 | Done | 阶段 1 验收计划、内部试玩脚本和反馈记录模板完成；真实试玩和 Go/No-Go 未执行 |

## 3. 当前缺口

| 缺口 | 影响 | 对应任务 |
| --- | --- | --- |
| T07A 真实点击路径尚未人工验证 | TypeScript 已通过；Cocos Preview/微信开发者工具仍需真实点击确认 | T11 |
| CloudBase 尚未真实部署 | 阶段 1 仍以本地 POC/mock 为主 | T11 |
| T09 仍是 in-memory POC | 正式事务、唯一索引、真实数据源事件缺失降级还未落库 | 后续 CloudBase 实现 |
| T10 仍是 in-memory POC | 正式并发扣减、集合权限和 CloudBase 事务还未落库 | 后续 CloudBase 实现 |
| 试玩真实人员和私有联系表未确认 | 5/13 内部试玩执行仍需负责人和通讯录权限 | T11 |
| 阶段 1 Go/No-Go 未判断 | 需要 10-20 人真实试玩、反馈表和 P0/P1 缺陷结论 | T11 |

已关闭缺口：

- T05A Cocos 场景挂载：`client/assets/scenes/Main.scene` 已创建并保存；Canvas 下 `AppBootstrap`、`OnboardingRoot`、`MatchCenterRoot`、`PlayerHomeRoot` 节点和脚本挂载结构正确；Cocos Preview 运行无报错。
- T06A 预测提交层级：`prediction.submit` 已支持 L1/L2/L3/SUPER 提交校验；重复提交、非法比分、非法事件和锁盘测试已覆盖。
- T07A 今日赛程和 L1 预测：列表/详情 view model、L1 提交控制器、错误码文案和预测流程文档已完成；终端 typecheck 通过，Cocos Preview 真实点击待 T11 前确认。
- T08 admin 结果录入：`admin.setMatchResult` 已支持比分、首球方、稳定特殊事件、人工复核证据和结果来源；`settlement.settleMatch/enqueue` stub 已能输出待处理预测列表。
- T09 结算奖励：`settlement.settleMatch` 已能批量判定 submitted predictions 并生成 pending reward；`settlement.claim` 已能入账 inventory；重复结算和重复领奖已有测试。
- T10 养成分配：`player.upgrade` 已能校验归属、属性、训练点和升级成本；成功后扣 training_point、加属性、重算 rankScore/rank，并返回晋升占位事件所需字段。
- O04 冷启动准备：内容日历、种子用户池结构、访谈提纲和 10-20 人试玩 SOP 已覆盖；真实联系方式应放私有表格，不进仓库。
- T11 验收材料：`docs/plans/stage-1-acceptance.md`、`ops/playtest/stage-1-test-script.md`、`ops/playtest/stage-1-feedback-log.md` 已完成，可直接支撑 10-20 人内部试玩执行和复盘。

## 4. 当前任务看板

| ID | 任务 | 线 | 优先级 | 状态 | 依赖 | 建议派发 |
| --- | --- | --- | --- | --- | --- | --- |
| T05A | Client Scene Wiring | 开发/客户端 | P0 | Done | T03/T05 | 已完成 |
| T06A | L2/L3/SUPER Prediction Contract | 开发/后端 | P0 | Done | T01/T02/T04/O02 | 已完成 |
| T08 | Admin Result Input + Settlement Stub | 开发/后端 | P0 | Done | T02/T04/O02 | 已完成 |
| O04 | 冷启动内容与种子用户池 | 运营 | P1 | Done | O01/O03 | 已完成 |
| T07A | Match Center + L1 Prediction UI | 开发/客户端 | P0 | Done | T04/T05A | 已完成 |
| T09 | Settlement + Reward Engine | 开发/后端 | P0 | Done | T06A/T08 | 已完成 |
| T10 | Player Growth + Resource Allocation | 开发/全链路 | P0 | Done | T09/O03 | 已完成 |
| T12 | 最小埋点与错误日志 | 开发/观测 | P1 | Ready | T05A/T07A/T08 | 立即 |
| T11 | 阶段 1 内部可玩验收执行 | 开发/运营 | P0 | Ready | T05A/T06A/T07A/T08/T09/T10/O04 | 指定人员后 |
| T13 | 阶段 2 社交功能方案 | 产品/运营 | P1 | Backlog | T11/O04 | 5/13 后 |

## 5. 关键路径

```text
客户端线：T05A -> T07A -> T10 -> T11
后端线：T08 -> T09 -> T10 -> T11
运营线：O04 -> T11 -> T13
观测线：T05A + T07A + T08 -> T12
```

当前最该推进的是 T12 和 T11。T11 开始前需指定试玩主持人、观察员、后台操作员、技术值班，并补一次 Cocos Preview/微信开发者工具真实点击验证。

## 6. 状态规则

| 状态 | 含义 |
| --- | --- |
| Ready | 可派发 |
| In Progress | 已派发，等待回报 |
| Needs Review | 已回报，等待主线程验收 |
| Blocked | 前置未完成或外部条件未满足 |
| Done | 已验收 |
| Backlog | 先不派发 |

## 7. 回报格式

```markdown
## 任务回报

任务 ID：
任务名称：
执行人/subagent：
状态：Done / Blocked / Needs Review

### 已完成
- 

### 改动文件
- `path/to/file`

### 验收方式
- 运行命令：
- 人工检查点：

### 测试结果
- 已运行：
- 未运行及原因：

### 遗留问题
- 

### 需要主线程决策
- 
```

调研类任务额外补：

```markdown
### 证据与来源
- 链接/截图/联系人/报价/官方文档：
- 判断结论：
- 风险：
```
