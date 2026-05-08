# Subagent 派单速览

> 已归档：本文件只用于追溯阶段 0B 历史派单。当前派单入口请看 `docs/subagent-dispatch-quickstart.md`。

创建日期：2026-04-28
详细看板：`docs/project-progress-board.md`

## 第一批马上派发

这 7 个任务可以并行派发。每个 subagent 只改自己的写入范围，完成后按看板里的“任务回报格式”返回。

| 派单顺序 | 任务 ID | 任务名 | 类型 | 截止 | 重点 |
| --- | --- | --- | --- | --- | --- |
| 1 | T00 | 项目目录与协作规范 | 工程基础 | 4/28 | 建目录、README、.gitignore、协作规则 |
| 2 | T01 | Shared 类型与核心规则 v0 | 领域模型 | 4/29 | Player/Match/Prediction/Reward 等共享类型 |
| 3 | T02 | CloudBase 数据模型与函数合同 | 后端架构 | 4/29 | 集合、索引、云函数请求响应、错误码 |
| 4 | T03 | Cocos 客户端启动流骨架 | 客户端 | 4/29 | 启动、路由、ApiClient、PlatformAdapter |
| 5 | O01 | 资质、支付与合规清单 | 运营合规 | 4/29 | 主体、ICP、支付、广告、命名/IP 红线 |
| 6 | O02 | 赛事数据源验证 | 数据调研 | 4/30 | API-Football/备源字段、延迟、降级 |
| 7 | O03 | 美术资产管线与首包清单 | 美术管线 | 4/30 | 首包/分包资产、规格、外包试稿 |

## 第一批派单文本

### T00

```text
请完成 T00 项目目录与协作规范。你负责仓库基础结构，不要实现业务代码。写入范围仅限 README.md、.gitignore、docs/ 和必要目录占位文件。完成后按任务回报格式说明改动文件、目录结构和遗留问题。详细要求见 docs/project-progress-board.md。
```

### T01

```text
请完成 T01 Shared 类型与核心规则 v0。你负责 packages/shared 与领域模型文档，不要改客户端和云函数。范围聚焦阶段 1 主循环：用户、球员、比赛、预测、结算、奖励、库存、战队。完成后列出类型文件、规则文件、尚未确定的字段。详细要求见 docs/project-progress-board.md。
```

### T02

```text
请完成 T02 CloudBase 数据模型与函数合同。你负责 cloudbase 目录和 API/数据库文档，不要实现完整业务逻辑。请重点定义 auth/player/prediction/match/settlement 的接口、集合字段、索引、权限边界和错误码。详细要求见 docs/project-progress-board.md。
```

### T03

```text
请完成 T03 Cocos 客户端启动流骨架。你负责 client 目录和客户端架构文档，不要改 cloudbase 和 packages/shared。目标是能支撑启动、登录态占位、API mock、场景路由、错误提示，为后续选角和预测 UI 留接口。详细要求见 docs/project-progress-board.md。
```

### O01

```text
请完成 O01 资质、支付与合规清单。你负责 ops/compliance 目录，不要改产品和代码文档。请整理微信小游戏上线、支付、广告、类目、ICP、命名/IP 红线，并给出负责人待填表格和风险级别。详细要求见 docs/project-progress-board.md。
```

### O02

```text
请完成 O02 赛事数据源验证。你负责 ops/data-source 目录。请调研 API-Football 和至少一个备源，整理字段映射、价格/调用限制、结果延迟、MVP 和特殊事件字段风险，以及结算降级建议。详细要求见 docs/project-progress-board.md。
```

### O03

```text
请完成 O03 美术资产管线与首包清单。你负责 ops/art 和 art-scope 文档。请拆分首包/分包/占位资产，给出 Q 版球员风格简报、资产规格、外包询价表和优先级。详细要求见 docs/project-progress-board.md。
```

## 第二批派发条件

当 T00-T03 至少交付初版后，派发：

- T04 假赛程与 L1 预测 POC
- T05 选角与球员创建流程
- O04 冷启动内容与种子用户池

T04 依赖 T01/T02 的字段命名。T05 依赖 T01/T03 的 Player 类型和客户端启动流。

## 回传给主线程时请带这些信息

每个 subagent 完成后，把下面信息贴回来：

```markdown
任务 ID：
状态：
改动文件：
验收方式：
测试结果或调研证据：
遗留问题：
需要主线程决策：
```

主线程收到后会做三件事：

1. 验收任务是否完整。
2. 整合命名、接口和目录冲突。
3. 更新看板状态并开放下一批任务。
