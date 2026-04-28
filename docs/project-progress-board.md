# 项目进度看板与 Subagent 派单说明

创建日期：2026-04-28  
适用范围：夏日足球杯阶段 0B、阶段 1，以及运营调研并行线
主目标：在 2026-04-30 前补齐地基，在 2026-05-13 前完成内部可玩的主循环 MVP

## 0. 当前压缩视图

阶段 0B 开发主线已完成：T00-T05 全部 Done。后续上下文默认压缩为：

```text
工程骨架、shared 类型规则、CloudBase 合同、Cocos 启动、L1 POC、选角流程已完成。
关键决策：正式项目名为夏日足球杯；模块云函数 + action；重复预测提交拒绝；选角路由后续统一接入；支付/通行证默认关闭。
```

下一步任务请优先阅读：

- `docs/stage-1-next-work-plan.md`

历史 T00-T05 长任务卡保留用于追溯，不建议继续复制到新上下文。

## 1. 使用方式

这份文档保留项目总看板和历史任务卡。阶段 1 之后优先使用 `docs/stage-1-next-work-plan.md` 和 `docs/stage-1-dispatch-quickstart.md` 派发任务。每个 subagent 完成后，按第 4 节的格式回报结果，再把结果通知给主线程做整合。

任务拆分遵循三个原则：

- 每张任务卡有清晰交付物、验收标准和写入范围。
- 并行任务尽量不改同一批文件，减少合并冲突。
- 阶段 0B 只追求“能跑通地基”，不追求完整体验。

## 2. 状态规则

| 状态 | 含义 |
| --- | --- |
| Backlog | 已拆分，暂不派发 |
| Ready | 可立即派发给 subagent |
| In Progress | 已派发，等待交付 |
| Blocked | 有外部依赖或关键问题 |
| Review | subagent 已交付，等待主线程验收 |
| Done | 已验收并合入项目计划 |

优先级：

- P0：不完成会卡住 4/30 或 5/13 里程碑。
- P1：影响 v1.0 核心体验，但可在 P0 后处理。
- P2：有价值，但可以延后或降级。

## 3. 当前关键路径

```text
T00 项目目录与协作规范
  -> T01 shared 类型与规则
  -> T02 CloudBase 数据模型与函数合同
  -> T04 假赛程与预测闭环
  -> T09 结算与奖励规则
  -> T11 内部可玩验收

T00 项目目录与协作规范
  -> T03 Cocos 客户端启动流
  -> T05 选角与球员创建流程
  -> T07 今日赛程与预测 UI
  -> T10 资源分配与升级 UI
  -> T11 内部可玩验收

O01 资质与合规
O02 数据源验证
O03 美术资产管线
O04 种子用户与内容预热
```

4/28-4/30 的开发主线 T00-T05 已完成。接下来管理重点是 O01-O04 与阶段 1 新任务：T05A、T06A、T07A、T08、T09、T10、T11、T12、T13。

## 4. Subagent 回报格式

每个 subagent 完成任务后，请按下面格式回报。不要只说“已完成”，要把可验收信息带回来。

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

### 遗留问题
- 

### 需要主线程决策
- 
```

如果任务涉及代码，还要附：

```markdown
### 测试结果
- 已运行：
- 未运行及原因：
```

如果任务涉及调研，还要附：

```markdown
### 证据与来源
- 链接/截图/联系人/报价/官方文档：
- 判断结论：
- 风险：
```

## 5. 阶段 0B 立即派发任务

### T00 项目目录与协作规范

状态：Done
优先级：P0  
建议执行人：工程基础 subagent  
预计耗时：0.5 天  
写入范围：`README.md`、`docs/`、`.gitignore`、目录占位文件

任务目标：

建立项目最小协作骨架，让后续 subagent 有明确目录、命名、提交和交付规则。

交付物：

- 更新 `README.md`，说明项目目标、技术栈、目录结构、启动方式占位。
- 创建建议目录：`client/`、`cloudbase/`、`packages/shared/`、`ops/`、`tools/`。
- 创建 `.gitignore`，排除 `.DS_Store`、Cocos 临时目录、依赖目录、构建产物和本地密钥。
- 创建 `docs/decisions/0001-project-structure.md`，记录为什么采用 Cocos + CloudBase + shared 包。
- 创建 `docs/api/README.md`、`docs/architecture/README.md`、`docs/product/README.md` 占位。

验收标准：

- 仓库目录清晰，无需读长文也能知道代码放哪里。
- 后续任务可以在各自写入范围内工作。
- `.DS_Store` 不再进入 git 状态。

给 subagent 的派单文本：

```text
请完成 T00 项目目录与协作规范。你负责仓库基础结构，不要实现业务代码。写入范围仅限 README.md、.gitignore、docs/ 和必要目录占位文件。完成后按任务回报格式说明改动文件、目录结构和遗留问题。
```

### T01 Shared 类型与核心规则 v0

状态：Done
优先级：P0  
建议执行人：领域模型 subagent  
预计耗时：0.5-1 天  
写入范围：`packages/shared/`、`docs/architecture/domain-model.md`

任务目标：

建立前后端共享的类型、枚举和基础规则，作为后续 CloudBase 与客户端的合同。

交付物：

- `packages/shared/src/types/`：User、Player、Match、Prediction、Reward、Settlement、Inventory、Team。
- `packages/shared/src/constants/`：段位、属性名、预测层级、比赛阶段、错误码。
- `packages/shared/src/rules/`：段位阈值、初始模板属性、奖励计算占位、升级成本占位。
- `packages/shared/src/schemas/`：创建球员、提交预测、升级属性的校验草案。
- `docs/architecture/domain-model.md`：说明关键对象关系和后端为准原则。

验收标准：

- 类型覆盖阶段 1 主循环，不提前铺开 v1.1 技能系统。
- 段位阈值与设计文档一致：训练营、预备队、主力、核心、传奇、球王。
- 规则函数命名清楚，后续 CloudBase 可以直接复用或照抄。

给 subagent 的派单文本：

```text
请完成 T01 Shared 类型与核心规则 v0。你负责 packages/shared 与领域模型文档，不要改客户端和云函数。范围聚焦阶段 1 主循环：用户、球员、比赛、预测、结算、奖励、库存、战队。完成后列出类型文件、规则文件、尚未确定的字段。
```

### T02 CloudBase 数据模型与函数合同

状态：Done
优先级：P0  
建议执行人：后端架构 subagent  
预计耗时：1 天  
写入范围：`cloudbase/`、`docs/api/cloud-functions.md`、`docs/architecture/database.md`

任务目标：

设计 CloudBase 集合、索引、云函数接口合同和错误码映射。先写合同和 POC 骨架，不追求完整业务。

交付物：

- `cloudbase/database/collections.md`：users、players、matches、predictions、settlements、inventories 的字段与索引。
- `docs/api/cloud-functions.md`：auth、player、prediction、match、settlement 的请求/响应格式。
- `cloudbase/functions/` 下创建函数目录占位和 README。
- 定义通用响应格式：`ok`、`data`、`errorCode`、`message`、`requestId`。
- 明确服务端锁盘规则：`kickoffAt - 15min`。

验收标准：

- 客户端 subagent 能按接口合同开发 mock。
- 预测提交、球员创建、结算领奖的错误码清楚。
- 标注哪些集合禁止客户端直写。

给 subagent 的派单文本：

```text
请完成 T02 CloudBase 数据模型与函数合同。你负责 cloudbase 目录和 API/数据库文档，不要实现完整业务逻辑。请重点定义 auth/player/prediction/match/settlement 的接口、集合字段、索引、权限边界和错误码。
```

### T03 Cocos 客户端启动流骨架

状态：Done
优先级：P0  
建议执行人：客户端工程 subagent  
预计耗时：1 天  
写入范围：`client/`、`docs/architecture/client-app.md`

任务目标：

搭建 Cocos Creator 3.x 客户端最小结构，定义启动、平台适配、API 客户端、场景路由和 mock 数据入口。

交付物：

- Cocos 项目骨架或可导入 Cocos 的目录说明。
- `assets/scripts/app/`：启动入口、路由状态、全局 loading/error。
- `assets/scripts/services/`：PlatformAdapter、ApiClient、MockApiClient。
- `assets/scripts/features/onboarding/` 与 `features/match/` 占位。
- `docs/architecture/client-app.md`：客户端模块边界和启动流程。

验收标准：

- 能展示一个最小启动页或说明如何在 Cocos 中打开。
- API 调用可以先走 mock，后续切 CloudBase。
- 没有把业务规则写死在 UI 节点里。

给 subagent 的派单文本：

```text
请完成 T03 Cocos 客户端启动流骨架。你负责 client 目录和客户端架构文档，不要改 cloudbase 和 packages/shared。目标是能支撑启动、登录态占位、API mock、场景路由、错误提示，为后续选角和预测 UI 留接口。
```

### T04 假赛程与 L1 预测 POC

状态：Done
优先级：P0  
建议执行人：主循环后端 subagent  
预计耗时：0.5-1 天  
写入范围：`tools/seed/`、`cloudbase/functions/prediction/`、`cloudbase/functions/match/`、`docs/api/cloud-functions.md`

任务目标：

用假比赛跑通“今日赛程 -> 提交 L1 预测 -> 数据入库/模拟入库”的最小闭环。

交付物：

- 3-5 场假比赛 seed 数据。
- match.getToday 接口合同或 POC。
- prediction.submit 接口合同或 POC。
- L1 胜平负提交字段和重复提交策略。
- 锁盘失败、重复提交、比赛不存在的错误码。

验收标准：

- 可以用假 openid 对一场未锁盘比赛提交 L1 预测。
- 同一用户同一比赛重复提交行为明确：覆盖或拒绝，只选一种。
- 开赛前 15 分钟锁盘规则写入接口合同。

给 subagent 的派单文本：

```text
请完成 T04 假赛程与 L1 预测 POC。你负责 tools/seed、match/prediction 函数相关文件和 API 文档。目标是用假数据跑通今日赛程和 L1 预测提交，不做 L2/L3，也不做结算。
```

### T05 选角与球员创建流程

状态：Done
优先级：P0  
建议执行人：玩法客户端 subagent  
预计耗时：1 天  
写入范围：`client/assets/scripts/features/onboarding/`、`client/assets/scripts/features/player/`、`docs/product/onboarding-flow.md`

任务目标：

设计并实现最小选角流程：模板、姓名、国籍、发型、队服色、初始装备。若 Cocos 工程还未就绪，则先交互流程和 mock 页面结构。

交付物：

- 6 个球员模板数据：前锋、后卫、门将、中场等。
- 6 个发型、12 个队服色、3 个初始装备占位。
- 创建球员流程状态机：未创建 -> 编辑中 -> 已创建 -> 主页。
- `docs/product/onboarding-flow.md`：选角流程、默认值、校验规则。

验收标准：

- 用户不懂球也能在 1 分钟内创建角色。
- 创建结果能映射到 Player 类型。
- 模板属性差异存在，但不造成明显强弱误导。

给 subagent 的派单文本：

```text
请完成 T05 选角与球员创建流程。你负责 onboarding/player 客户端功能和产品流程文档，不要改后端接口。若 Cocos 骨架不可用，请先提交数据结构、流程状态机和 UI 组件拆分方案。
```

### O01 资质、支付与合规清单

状态：Ready  
优先级：P0  
建议执行人：运营合规 subagent  
预计耗时：0.5-1 天  
写入范围：`ops/compliance/`

任务目标：

把上线资质、支付、广告、类目、命名和内容红线整理成可执行清单，标注负责人、材料、预计耗时和风险。

交付物：

- `ops/compliance/qualification-checklist.md`
- `ops/compliance/naming-and-ip-rules.md`
- `ops/compliance/payment-ad-review-path.md`
- 对外可用命名候选和禁用词表。

验收标准：

- 明确个人主体/公司主体对支付的影响。
- 明确不得使用 FIFA、World Cup、世界杯官方徽章、真实球星肖像等。
- 支付、广告、订阅消息、小游戏类目各有下一步动作。

给 subagent 的派单文本：

```text
请完成 O01 资质、支付与合规清单。你负责 ops/compliance 目录，不要改产品和代码文档。请整理微信小游戏上线、支付、广告、类目、ICP、命名/IP 红线，并给出负责人待填表格和风险级别。
```

### O02 赛事数据源验证

状态：Ready  
优先级：P0  
建议执行人：数据调研 subagent  
预计耗时：1 天  
写入范围：`ops/data-source/`

任务目标：

确认阶段 1 和 v1.0 所需赛事字段是否能从 API-Football 与备源拿到，并给出字段映射与降级策略。

交付物：

- `ops/data-source/api-football-field-map.md`
- `ops/data-source/backup-sources.md`
- `ops/data-source/settlement-field-risk.md`
- 历史比赛字段样例或手工样例。

验收标准：

- 明确 fixtures、kickoff、score、status、firstGoalTeam、mvp、red card、penalty 等字段来源。
- 明确 MVP 如果拿不到，L3 如何降级。
- 明确赛后多久可获得稳定结果，以及人工校验窗口。

给 subagent 的派单文本：

```text
请完成 O02 赛事数据源验证。你负责 ops/data-source 目录。请调研 API-Football 和至少一个备源，整理字段映射、价格/调用限制、结果延迟、MVP 和特殊事件字段风险，以及结算降级建议。
```

### O03 美术资产管线与首包清单

状态：Ready  
优先级：P0  
建议执行人：美术管线 subagent  
预计耗时：0.5-1 天  
写入范围：`ops/art/`、`docs/product/art-scope.md`

任务目标：

把阶段 0B/1/2 需要的最小美术资产拆清楚，避免后续功能等图或首包超量。

交付物：

- `ops/art/asset-list-v1.md`
- `ops/art/style-brief.md`
- `ops/art/outsourcing-quote-sheet.md`
- `docs/product/art-scope.md`

验收标准：

- 明确首包资产、分包资产、占位资产。
- 明确 6 模板、6 发型、12 色队服、3 鞋、2 护具、3 类海报模板的规格。
- 给出 AI 生成 + 人工精修的流程建议。

给 subagent 的派单文本：

```text
请完成 O03 美术资产管线与首包清单。你负责 ops/art 和 art-scope 文档。请拆分首包/分包/占位资产，给出 Q 版球员风格简报、资产规格、外包询价表和优先级。
```

### O04 冷启动内容与种子用户池

状态：Ready  
优先级：P1  
建议执行人：运营增长 subagent  
预计耗时：1 天  
写入范围：`ops/content-calendar/`、`ops/playtest/`

任务目标：

建立 4/28-5/13 的预热内容计划和第一批种子用户收集机制。

交付物：

- `ops/content-calendar/2026-04-28-to-2026-05-13.md`
- `ops/playtest/seed-user-pool.md`
- `ops/playtest/interview-guide.md`
- 小红书/抖音/微博/B站/知乎的首批选题草案。

验收标准：

- 至少 10 条内容选题，覆盖开发日记、球员模板、预测玩法、幕后花絮。
- 访谈问题区分泛用户和球迷。
- 种子用户表包含来源、昵称/联系方式、用户类型、是否愿意试玩。

给 subagent 的派单文本：

```text
请完成 O04 冷启动内容与种子用户池。你负责 ops/content-calendar 和 ops/playtest。请输出 4/28-5/13 内容日历、种子用户表、访谈提纲，并把泛用户和球迷分开设计。
```

## 6. 阶段 1 后续任务池

这些任务先进入 Backlog，等 T00-T05 交付后再派发。

### T06 L2/L3/神预测接口与 UI

状态：Backlog  
优先级：P0  
依赖：T01、T02、T04、T07  
写入范围：`cloudbase/functions/prediction/`、`client/assets/scripts/features/prediction/`、`docs/api/cloud-functions.md`

目标：补齐谁先进球、总进球大小、精确比分、MVP、特殊事件预测。

验收：开赛前可提交完整预测，锁盘后不可改；MVP 字段有数据源降级方案。

### T07 今日赛程与预测 UI

状态：Backlog  
优先级：P0  
依赖：T03、T04  
写入范围：`client/assets/scripts/features/match/`、`client/assets/scripts/features/prediction/`

目标：实现今日/明日赛程、比赛详情、截止倒计时、预测入口和提交反馈。

验收：用户能在主页 2 次点击内进入今日比赛预测。

### T08 Admin 结果录入与假结算入口

状态：Backlog  
优先级：P0  
依赖：T02、T04  
写入范围：`cloudbase/functions/admin/`、`tools/seed/`、`docs/api/admin-tools.md`

目标：用假结果触发结算，服务阶段 1 内部试玩。

验收：管理员能为假比赛写入结果，并触发 settlement。

### T09 结算与奖励引擎

状态：Backlog  
优先级：P0  
依赖：T01、T04、T08  
写入范围：`packages/shared/src/rules/`、`cloudbase/functions/settlement/`、`docs/architecture/settlement.md`

目标：实现 L1/L2/L3/神预测判定、奖励计算、幂等结算和资源入账。

验收：同一预测重复结算不重复发奖；结算日志可追踪。

### T10 属性升级、段位与资源分配 UI

状态：Backlog  
优先级：P0  
依赖：T01、T05、T09  
写入范围：`client/assets/scripts/features/player/`、`client/assets/scripts/features/settlement/`

目标：实现训练点分配、5 项属性升级、段位晋升弹层和结算奖励揭晓。

验收：用户能把结算奖励转化为属性和段位变化。

### T11 阶段 1 内部可玩验收

状态：Backlog  
优先级：P0  
依赖：T05、T06、T07、T08、T09、T10  
写入范围：`ops/playtest/`、`docs/plans/stage-1-acceptance.md`

目标：组织 10-20 人内部试玩，沉淀缺陷、体验问题和阶段 2 决策。

验收：P0 缺陷清零；输出是否进入阶段 2 的判断。

### T12 最小埋点与错误日志

状态：Backlog  
优先级：P1  
依赖：T03、T04、T05  
写入范围：`client/assets/scripts/services/telemetry/`、`cloudbase/functions/telemetry/`、`docs/architecture/telemetry.md`

目标：记录新手、预测、结算、升级、分享前置事件和错误。

验收：核心漏斗能导出或在日志中查询。

### T13 阶段 2 社交功能方案

状态：Backlog  
优先级：P1  
依赖：T11、O04  
写入范围：`docs/product/social-v1.md`、`docs/plans/stage-2-social-plan.md`

目标：拆解神预测海报、晋升卡、群预测入口、好友 PK 战报。

验收：阶段 2 可以按功能卡继续派发。

## 7. 推荐派单批次

### 第一批：今天立刻派发

可以同时派发：

- T00 项目目录与协作规范
- T01 Shared 类型与核心规则 v0
- T02 CloudBase 数据模型与函数合同
- T03 Cocos 客户端启动流骨架
- O01 资质、支付与合规清单
- O02 赛事数据源验证
- O03 美术资产管线与首包清单

注意：

- T01、T02、T03 可以并行，但 T02/T03 最终要对齐 T01 的类型命名。
- O01/O02/O03 不应等待开发，有结论就同步回来。
- T00 如果晚于其他任务完成，主线程需要统一目录和 README。

### 第二批：T00-T04 有交付后派发

- T04 假赛程与 L1 预测 POC
- T05 选角与球员创建流程
- O04 冷启动内容与种子用户池

### 第三批：5/1 后派发

- T06 L2/L3/神预测接口与 UI
- T07 今日赛程与预测 UI
- T08 Admin 结果录入与假结算入口
- T09 结算与奖励引擎
- T10 属性升级、段位与资源分配 UI
- T12 最小埋点与错误日志

### 第四批：5/12 前后派发

- T11 阶段 1 内部可玩验收
- T13 阶段 2 社交功能方案

## 8. 每日同步节奏

建议每天两次同步：

| 时间 | 内容 | 输出 |
| --- | --- | --- |
| 10:00 | 检查 Ready/In Progress/Blocked | 今日派单和阻塞清单 |
| 22:00 | 汇总 subagent 回报 | 更新看板状态，列出需主线程决策 |

每日只追三个问题：

1. 4/30 或 5/13 里程碑有没有被卡住？
2. 哪个 subagent 的输出需要主线程整合？
3. 有没有功能要提前降级或砍掉？

## 9. 主线程整合规则

当你把 subagent 结果通知回来后，主线程按这个顺序处理：

1. 检查任务 ID、写入范围、交付物是否完整。
2. 对齐命名和接口合同，特别是 Player、Match、Prediction、Reward。
3. 标记看板状态：Review -> Done 或 Review -> Blocked。
4. 合并冲突或重复方案，只保留一个主版本。
5. 更新下一批 Ready 任务。

如果 subagent 交付之间冲突，优先级如下：

- 后端奖励与结算规则以后端/`packages/shared` 为准。
- 客户端展示可以 mock，但不得创造新的奖励字段。
- 运营合规结论优先于营销表达。
- 数据源实际可得字段优先于产品设想。

## 10. 当前总看板

详细阶段 1 派单与验收见 `docs/stage-1-next-work-plan.md`。

| ID | 任务 | 线 | 优先级 | 状态 | 依赖 | 截止 |
| --- | --- | --- | --- | --- | --- | --- |
| T00 | 项目目录与协作规范 | 开发 | P0 | Done | 无 | 4/28 |
| T01 | Shared 类型与核心规则 v0 | 开发 | P0 | Done | T00 可并行 | 4/29 |
| T02 | CloudBase 数据模型与函数合同 | 开发 | P0 | Done | T00 可并行 | 4/29 |
| T03 | Cocos 客户端启动流骨架 | 开发 | P0 | Done | T00 可并行 | 4/29 |
| T04 | 假赛程与 L1 预测 POC | 开发 | P0 | Done | T01/T02 | 4/30 |
| T05 | 选角与球员创建流程 | 开发 | P0 | Done | T03/T01 | 4/30 |
| T05A | Client Scene Wiring | 开发 | P0 | Ready | T03/T05 | 5/1 |
| T07A | Match Center + L1 Prediction UI | 开发 | P0 | Ready | T04/T05A | 5/3 |
| T06A | L2/L3/神预测接口与规则扩展 | 开发 | P0 | Ready | T01/T02/T04/O02 | 5/4 |
| T08 | Admin 结果录入与结算触发 stub | 开发 | P0 | Ready | T02/T04 | 5/5 |
| T09 | Settlement + Reward Engine | 开发 | P0 | Ready | T01/T06A/T08 | 5/6 |
| T10 | Player Growth + Resource Allocation | 开发 | P0 | Ready | T05/T09 | 5/9 |
| O01 | 资质、支付与合规清单 | 运营 | P0 | Done | 无 | 4/29 |
| O02 | 赛事数据源验证 | 运营 | P0 | Ready | 无 | 4/30 |
| O03 | 美术资产管线与首包清单 | 运营 | P0 | Ready | 无 | 4/30 |
| O04 | 冷启动内容与种子用户池 | 运营 | P1 | Ready | 无 | 5/2 |
| T11 | 阶段 1 内部可玩验收 | 开发/运营 | P0 | Backlog | T05A/T06A/T07A/T08/T09/T10 | 5/13 |
| T12 | 最小埋点与错误日志 | 开发 | P1 | Backlog | T05A/T07A/T08 | 5/11 |
| T13 | 阶段 2 社交功能方案 | 产品/运营 | P1 | Backlog | T11/O04 | 5/14 |
