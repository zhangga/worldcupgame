# AGENTS.md

本文件是进入本仓库工作的 agent/subagent 协作说明。请先读本文件，再读具体任务卡。

项目：夏日足球杯
当前日期口径：2026-05-12
目标上线：2026-06-11
当前阶段：MVP 功能完成与测试
主目标：完成并验证可上线测试的 v1.0 MVP 功能闭环

## 1. 必读顺序

开始任何任务前，按顺序阅读：

1. `docs/2026-football-mini-game-dual-track-plan.md`
2. `docs/project-progress-board.md`
3. `docs/plans/mvp-completion-plan.md`
4. `docs/subagent-dispatch-quickstart.md`
5. `docs/archive/README.md`（仅在追溯历史任务时阅读）
6. 本次分配给你的具体任务卡

如果任务卡和这些文档冲突，以任务卡为准；如果任务卡不清楚，以 `docs/project-progress-board.md` 的写入范围和验收标准为准。

## 2. 项目定位

这是一个绑定真实足球赛事节奏的微信小游戏。核心体验是：

```text
赛前预测 -> 服务端锁盘 -> 赛后结算 -> 资源入账 -> 单主角球员养成 -> 海报/群分享
```

v1.0 优先保证：

- 单主角创建与轻量自定义。
- L1/L2/L3 预测与服务端锁盘。
- 赛后结算、奖励、训练点与属性升级。
- 段位晋升和至少一种强分享海报。
- 微信群预测入口。
- 激励视频至少保留“结算双倍资源”。

v1.0 不做或尽量延后：

- 技能系统。
- 2v2 搭档。
- 复杂战队群链接。
- 资源互赠。
- 真实球星、真实官方赛事符号、实时操作型 PK。

## 3. 当前开发阶段

### 当前压缩上下文

阶段 0B 开发主线已完成：工程骨架、shared 类型规则、CloudBase 合同、Cocos 启动、L1 POC、选角流程。

阶段 1 已完成：T05A 客户端场景接线；T06A L1/L2/L3/SUPER 预测提交合同；T07A 今日赛程与 L1 预测 UI；T08 admin 结果录入和 settlement trigger stub；T09 结算判定、pending reward 和 claim 入账 POC；T10 训练点分配、属性升级、段位变化 POC；O04 内容预热、种子用户池、访谈提纲和试玩 SOP；T11 验收计划、试玩脚本和反馈记录模板；T12 telemetry 服务、telemetry.log 云函数 POC、事件白名单和敏感字段过滤；M01 telemetry 真实触发点接线；M02 L2/L3/SUPER 最小客户端预测 UI；M03 赛后奖励列表、领取奖励、训练点刷新到属性升级的 fallback UI；M04 最小外观/装备只读展示；M05 memory/cloudbase store 边界、CloudBase smoke 脚本和索引清单；M06 fake CloudBase 幂等事务测试；M07 fixture sync、数据源 adapter 和本地 fixture 回放；M08 晋升卡、神预测卡、PK 战报三类静态海报模板和预览；M09 群预测分享参数、回流到比赛详情、单场群榜 TOP3 和 sourceGroupKey 透传；M10 好友 PK 固定 seed 模拟、客户端摘要和 PK 海报字段映射；M11 全服每日榜、predictionScore 口径、TOP50/myEntry 和隐私降级；M12 结算双倍资源激励视频、完整观看后幂等发奖、失败不分享兜底；M13 远程功能开关、review/gray/production 配置、fail-closed 和入口隐藏；M14 一条命令的 MVP 自动回归；M15 已完成 Cocos/微信开发者工具部分 QA 和 GUI 入口代码侧修复，但微信端纯 GUI 手点主流程仍需人工复核。正式 CloudBase live smoke、真实 API key 样例验证和 GUI 手点结论留给后续。

T11 当前只完成验收材料，不代表阶段 1 已通过。阶段 1 Go/Conditional Go/No-Go 必须等 10-20 人真实试玩、反馈表和 P0/P1 缺陷结论后判断。M01 已把 `telemetry.track` 接到选角、比赛详情、预测提交和属性升级；奖励领取事件可在 M12 或后续广告/领奖联调时补齐。

当前 MVP 主计划已迁移到 `docs/plans/mvp-completion-plan.md`。接下来默认使用 M01-M18 任务推进，目标是补齐 GUI QA、压测、灰度和发布候选检查。MVP 自动回归当前 26/26 通过；M15 微信开发者工具纯 GUI 手点、CloudBase live smoke 和真实数据源 live sample 留给后续。

阶段 1 段位分口径：暂用 `newRankScore = oldRankScore + spentTrainingPoints`。后续若启用独立 `rank_score` 资源，必须统一调整 shared 和云函数，不由客户端自行换算。

支付/通行证默认关闭，不作为阶段 1 或 v1.0 首发必达项。

正式项目名为“夏日足球杯”，客户端首屏、海报、分享卡、运营物料和新文档默认使用该名称。

赛事数据源口径：API-Football 为主源，football-data.org 为备源；L1/L2 淘汰赛不含点球大战；MVP/POTM 不进 v1.0 自动结算。

美术资产口径：首包只保留选角、预测、升级基础资产；海报、稀有外观、传奇报告素材走分包；外包先做 `balanced_rookie` 试稿。

后续默认只引用上面九句，不展开 T00-T05/T05A/T06A/T07A/T08/T09/T10/O04/T11/T12/M01-M14 材料的长任务详情；M15 只引用 QA 报告和手点复核结论。已完成任务与对应文档索引见 `docs/project-progress-board.md` 第 2 节；MVP 新任务以 `docs/plans/mvp-completion-plan.md` 为准。

### 阶段历史概览

- 阶段 0B（4/28-4/30）已完成工程地基：仓库、shared、CloudBase 合同、Cocos 骨架、假赛程/L1 POC、选角草案、合规/数据源/美术启动。
- 阶段 1（5/1-5/13）已完成主循环 POC 和验收材料：预测提交合同、L1 UI、admin 录结果、结算/领奖/升级 POC、telemetry POC 与客户端触发点、试玩 SOP。
- 上述阶段的长派单材料已归档到 `docs/archive/`，不再作为新任务入口。

### 当前 MVP 推进方式

当前只按 `docs/plans/mvp-completion-plan.md` 的 M01-M18 任务推进。短期重点是 M15 微信开发者工具手点复核，确认自动化覆盖不到的真实点击路径。

### 阶段 2：社交与变现（5/14-5/30）

目标：补齐 v1.0 传播与收入能力。

优先级：

1. 晋升卡、神预测卡、PK 战报静态海报。
2. 微信群预测卡片和群排行。
3. 好友 PK AI 模拟。
4. 排行榜。
5. 激励视频奖励校验。
6. 通行证与支付（默认关闭，只有资质确认后再派发）。
7. 订阅消息。

### 阶段 3：打磨与预热（5/31-6/10）

目标：稳定、合规、可上线。

重点：

- 结算压测。
- 反作弊。
- 全链路埋点。
- 审核材料。
- 500-2000 人公测。
- 数据源延迟、结算误判、支付回调、海报失败的灾备演练。

### 阶段 4：开幕与赛中迭代（6/11 起）

开幕日只做稳定性响应，不做大功能发布。

赛中优先：

- 修复 P0/P1 问题。
- 根据数据决定 v1.1 内容。
- 7/1 前完成传奇报告长图生成器。

## 4. 推荐目录结构

目标结构：

```text
client/                         # Cocos Creator 3.x 小游戏客户端
cloudbase/                      # CloudBase 云函数、数据库、触发器
packages/shared/                # 前后端共享类型、枚举、规则、schema
ops/                            # 运营、合规、数据源、美术、测试、上线 SOP
tools/                          # seed、压测、海报预览等工具
docs/                           # 产品、架构、API、计划、决策文档
```

阶段 0B 允许用 README、占位文件和 mock 先建立边界；不要为了追求完整一次性铺开过多基础设施。

## 5. 写入范围规则

每个 subagent 只能修改任务卡指定的写入范围。

历史任务写入范围示例：

- T00：`README.md`、`.gitignore`、`docs/`、目录占位文件。
- T01：`packages/shared/`、`docs/architecture/domain-model.md`。
- T02：`cloudbase/`、`docs/api/cloud-functions.md`、`docs/architecture/database.md`。
- T03：`client/`、`docs/architecture/client-app.md`。
- T04：`tools/seed/`、`cloudbase/functions/prediction/`、`cloudbase/functions/match/`、`docs/api/cloud-functions.md`。
- T05：`client/assets/scripts/features/onboarding/`、`client/assets/scripts/features/player/`、`docs/product/onboarding-flow.md`。
- O01：`ops/compliance/`。
- O02：`ops/data-source/`。
- O03：`ops/art/`、`docs/product/art-scope.md`。
- O04：`ops/content-calendar/`、`ops/playtest/`。

MVP 当前任务写入范围以 `docs/plans/mvp-completion-plan.md` 的 M01-M18 任务卡为准。

如果你必须改范围外文件：

1. 在回报中说明原因。
2. 保持改动最小。
3. 不要重写他人任务产物。

## 6. 工程约定

### TypeScript 与共享规则

- 前后端共享类型优先放在 `packages/shared`。
- 奖励、段位、升级成本、预测判定等会影响公平性的规则以后端和 shared 为准。
- 客户端可以 mock 数据，但不要新增后端不存在的奖励字段。
- 类型命名要稳定、直白，避免为了未来功能提前抽象过度。

### Cocos 客户端

- 技术栈：Cocos Creator 3.x + TypeScript。
- UI 节点脚本只做展示和交互编排，核心规则放到 domain/services/shared。
- 客户端需要支持 mock API，便于 CloudBase 尚未完成时并行开发。
- 阶段 0B 只需要可运行骨架或清楚的导入说明。

### CloudBase 后端

- 关键操作必须走云函数：预测提交、锁盘、结算、升级、支付、广告奖励、排行榜。
- 客户端不得直接写关键集合。
- 云函数统一响应格式：

```ts
type ApiResponse<T> = {
  ok: boolean
  data?: T
  errorCode?: string
  message?: string
  requestId: string
}
```

- 预测截止时间必须由服务端判断：`kickoffAt - 15min`。
- 结算必须幂等，重复触发不能重复发奖。

### 数据与调研

- 数据源、资质、支付、广告、微信规则都可能变化；调研类任务必须查官方或当前资料，并附来源链接、日期和判断结论。
- API-Football、备源、微信小游戏支付/广告规则，不要凭记忆写死。
- 如果 MVP、特殊事件等字段拿不到，要给降级方案。

## 7. 产品与合规红线

不得使用：

- FIFA 官方标识。
- World Cup 官方表达作为产品外宣核心。
- 世界杯官方徽章、官方吉祥物、官方视觉系统。
- 真实球星姓名、肖像、可识别形象。
- 彩票、投注、下注、博彩等表达。
- 强制分享、分享得奖励、诱导分享。
- 数值付费碾压。
- 强制插屏/Banner 广告。

推荐对外表达：

- 夏日足球杯。
- 夏日足球盛典。
- 冠军预测官。
- 趣味预测。
- 我的足球传奇。

最终外宣命名以 `ops/compliance/` 的合规结论为准。

## 8. 任务状态与回报

任务状态：

- Backlog：已拆分，暂不派发。
- Ready：可立即派发。
- In Progress：执行中。
- Blocked：被依赖或外部问题卡住。
- Review：已交付，等待主线程验收。
- Done：已验收。

每个任务完成后，必须按以下格式回报：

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

调研类任务额外补充：

```markdown
### 证据与来源
- 链接/截图/联系人/报价/官方文档：
- 判断结论：
- 风险：
```

## 9. 历史任务归档

T00-T05、O01-O04、T05A-T12 已完成或形成阶段材料。历史长任务卡已归档，MVP 新任务以 `docs/plans/mvp-completion-plan.md` 为准。

| 归档 | 内容 |
| --- | --- |
| `docs/archive/stage-0b/subagent-dispatch-quickstart.md` | 阶段 0B 第一批派单：T00-T03、O01-O03，以及 T04/T05/O04 派发条件 |
| `docs/archive/stage-1/stage-1-next-work-plan.md` | 阶段 1 主循环 MVP 历史计划：T05A-T13 |
| `docs/archive/stage-1/stage-1-dispatch-quickstart.md` | 阶段 1 历史派单提示词 |

不要把归档文档作为新任务依据。当前派单入口是 `docs/subagent-dispatch-quickstart.md`，当前总计划是 `docs/plans/mvp-completion-plan.md`。

## 10. 决策优先级

发生冲突时按以下优先级处理：

1. 合规结论优先于营销表达。
2. 数据源实际可得字段优先于玩法设想。
3. 服务端/shared 规则优先于客户端展示。
4. MVP 里程碑优先于 v1.1/v1.2 想象空间。
5. 可验收闭环优先于视觉细节。

## 11. 禁止事项

- 不要删除或覆盖其他 subagent 的成果。
- 不要做任务卡外的大重构。
- 不要引入大型依赖或复杂框架，除非任务明确要求。
- 不要把密钥、token、账号、私有报价联系人写入公开文档。
- 不要绕过服务端直接从客户端修改奖励、预测、结算状态。
- 不要把 v1.1/v1.2 功能混进当前 MVP 交付。
- 不要在没有新决策记录的情况下实现或展示支付、通行证、充值、商店购买入口。

## 12. 完成定义

一个任务只有在同时满足以下条件时才算完成：

- 交付物齐全。
- 写入范围清楚。
- 验收方式可执行。
- 遗留问题已列出。
- 对其他任务的依赖或影响已说明。
- 回报格式完整。

如果不能完成，请尽早标记 Blocked，并说明最小可继续推进的替代方案。
