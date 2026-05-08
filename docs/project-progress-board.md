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
阶段 1 已完成：T05A 客户端场景接线；T06A prediction.submit 已支持 L1/L2/L3/SUPER 提交合同；T08 已支持 admin 结果录入和 settlement stub；T09 已跑通结算、pending reward 和 claim 入账 POC。
关键决策：正式项目名为夏日足球杯；模块云函数 + action；重复预测提交拒绝；选角路由后续统一接入；支付/通行证默认关闭。
数据源口径：API-Football 主源；football-data.org 备源；L1/L2 淘汰赛不含点球大战；MVP/POTM 不自动结算。
美术资产口径：首包只保留选角、预测、升级基础资产；海报、稀有外观、传奇报告素材走分包；外包先做 balanced_rookie 试稿。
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
| T08 | Done | `admin.setMatchResult`、`settlement.settleMatch/enqueue` stub、结果冲突幂等口径和本地端到端测试完成 |
| T09 | Done | shared 预测判定、`settlement.settleMatch`、pending reward、`settlement.claim` 入账和幂等测试完成 |

## 3. 当前缺口

| 缺口 | 影响 | 对应任务 |
| --- | --- | --- |
| 微信开发者工具尚未人工验证 | Cocos Preview 已通过；微信小游戏真机/开发者工具仍需后续验证 | T07A、T11 |
| CloudBase 尚未真实部署 | 阶段 1 仍以本地 POC/mock 为主 | T10/T11 |
| T09 仍是 in-memory POC | 正式事务、唯一索引、真实数据源事件缺失降级还未落库 | 后续 CloudBase 实现 |
| 没有资源分配与升级 UI | 养成闭环未完成 | T10 |
| 没有种子用户池和试玩 SOP | 5/13 内部试玩缺人和记录结构 | O04、T11 |

已关闭缺口：

- T05A Cocos 场景挂载：`client/assets/scenes/Main.scene` 已创建并保存；Canvas 下 `AppBootstrap`、`OnboardingRoot`、`MatchCenterRoot`、`PlayerHomeRoot` 节点和脚本挂载结构正确；Cocos Preview 运行无报错。
- T06A 预测提交层级：`prediction.submit` 已支持 L1/L2/L3/SUPER 提交校验；重复提交、非法比分、非法事件和锁盘测试已覆盖。
- T08 admin 结果录入：`admin.setMatchResult` 已支持比分、首球方、稳定特殊事件、人工复核证据和结果来源；`settlement.settleMatch/enqueue` stub 已能输出待处理预测列表。
- T09 结算奖励：`settlement.settleMatch` 已能批量判定 submitted predictions 并生成 pending reward；`settlement.claim` 已能入账 inventory；重复结算和重复领奖已有测试。

## 4. 当前任务看板

| ID | 任务 | 线 | 优先级 | 状态 | 依赖 | 建议派发 |
| --- | --- | --- | --- | --- | --- | --- |
| T05A | Client Scene Wiring | 开发/客户端 | P0 | Done | T03/T05 | 已完成 |
| T06A | L2/L3/SUPER Prediction Contract | 开发/后端 | P0 | Done | T01/T02/T04/O02 | 已完成 |
| T08 | Admin Result Input + Settlement Stub | 开发/后端 | P0 | Done | T02/T04/O02 | 已完成 |
| O04 | 冷启动内容与种子用户池 | 运营 | P1 | Ready | O01/O03 | 立即 |
| T07A | Match Center + L1 Prediction UI | 开发/客户端 | P0 | Ready | T04/T05A | 立即 |
| T09 | Settlement + Reward Engine | 开发/后端 | P0 | Done | T06A/T08 | 已完成 |
| T10 | Player Growth + Resource Allocation | 开发/全链路 | P0 | Ready | T09/O03 | 立即 |
| T12 | 最小埋点与错误日志 | 开发/观测 | P1 | Blocked | T05A/T07A/T08 | 前置初版后 |
| T11 | 阶段 1 内部可玩验收 | 开发/运营 | P0 | Backlog | T05A/T06A/T07A/T08/T09/T10/O04 | 5/10 后 |
| T13 | 阶段 2 社交功能方案 | 产品/运营 | P1 | Backlog | T11/O04 | 5/13 后 |

## 5. 关键路径

```text
客户端线：T05A -> T07A -> T10 -> T11
后端线：T08 -> T09 -> T10 -> T11
运营线：O04 -> T11 -> T13
观测线：T05A + T07A + T08 -> T12
```

当前最该并行推进的是 T07A、T10、O04。T12 等 T07A 初版后再派。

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
