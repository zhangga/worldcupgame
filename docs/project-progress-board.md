# 项目进度看板

更新日期：2026-05-08
项目：夏日足球杯
目标上线：2026-06-11
当前规划口径：MVP 功能完成与测试
主计划：`docs/plans/mvp-completion-plan.md`

## 1. 当前压缩上下文

后续讨论和派单默认只引用下面这段。

```text
阶段 0B 已完成工程骨架、shared 类型规则、CloudBase 合同、Cocos 启动、假赛程、L1 POC、选角流程、合规/数据源/美术/冷启动文档。
阶段 1 已完成核心 POC：客户端场景接线、L1/L2/L3/SUPER 提交合同、今日赛程与 L1 UI、admin 假结果录入、settlement/reward/claim、player.upgrade、T11 试玩材料、T12 telemetry POC。
当前主要缺口：客户端只有 L1 预测 UI；领奖/赛后揭晓未形成完整页面；后端仍是 in-memory POC；CloudBase 真实集合/事务/唯一索引未落地；社交海报、群入口、PK、排行榜、激励视频尚未实现；T11 真实试玩未执行。
关键决策：项目名为夏日足球杯；支付/通行证默认关闭；重复预测提交拒绝；API-Football 主源、football-data.org 备源；L1/L2 淘汰赛不含点球大战；MVP/POTM 不自动结算；阶段 1 段位分暂用消耗训练点累加。
```

## 2. 已完成任务压缩

| 分组 | 覆盖任务 | 压缩结论 |
| --- | --- | --- |
| 工程地基 | T00-T03 | 仓库、文档、shared 包、CloudBase 合同、Cocos 启动骨架和 mock API 边界已建立 |
| 核心闭环 POC | T04-T05、T05A-T10 | 创建球员、假赛程、预测提交、假结果录入、结算、领奖、训练点升级、段位变化均有本地 POC |
| 阶段 1 观测与验收 | T11、T12 | 内部试玩材料已齐；telemetry 服务和 `telemetry.log` POC 已完成，但真实触发点待 T12A |
| 运营/调研 | O01-O04 | 合规、支付关闭策略、数据源口径、美术首包/分包、冷启动和试玩 SOP 已形成文档 |
| 已确认决策 | 0001-0007 | 项目结构、云函数路由、重复提交、客户端路由、支付关闭、正式名称、数据源/结算口径已记录 |

历史长回报不再复制；追溯看 `docs/archive/` 和 git 历史。当前派单入口是 `docs/subagent-dispatch-quickstart.md`。

## 3. MVP 范围定义

### 必须完成

- 新用户启动、登录、创建单主角球员。
- 今日赛程、比赛详情、L1/L2/L3/SUPER 预测提交与锁盘。
- Admin 录入赛果，系统结算预测并生成奖励。
- 用户领取奖励，训练点升级 5 项属性，段位变化可见。
- 最小装备/外观库存展示，不做付费商店。
- 三类静态传播物：晋升卡、神预测卡、PK 战报。
- 微信群预测入口的 MVP 形态：分享卡参数、进群回流、本场群榜或本地 mock 群榜。
- 好友 PK AI 模拟 MVP。
- 简版排行榜：好友/全服/战队至少保留一种可用榜，其他可用 mock 或关闭。
- 激励视频只保留“结算双倍资源”，支付/通行证继续关闭。
- telemetry 关键路径、错误日志、功能开关、合规检查、内部试玩、灰度测试、结算压测。

### 明确不进 MVP

- 技能系统、2v2 搭档、复杂战队群链接、资源互赠。
- 通行证、充值、付费商店、皮肤购买。
- 传奇报告长图生成器。
- 真实球星、官方赛事/IP 素材。
- 实时操作型 PK。

## 4. 当前风险与缺口

| 缺口 | 影响 | 对应任务 |
| --- | --- | --- |
| T12 未接真实触发点 | 试玩时无法自动沉淀漏斗，只能手工记录 | M01 |
| 客户端只支持 L1 预测 UI | 设计文档里的 L2/L3/SUPER 无法给用户测试 | M02 |
| 赛后揭晓和领奖 UI 不完整 | 用户无法顺滑完成“结算 -> 领奖 -> 升级” | M03 |
| 装备/外观只有资料和占位 | MVP 的外观养成和晒图素材不足 | M04 |
| 后端仍是 in-memory POC | 刷新/并发/多人测试会丢状态，不能灰度 | M05 |
| CloudBase 事务与唯一索引未验证 | 重复发奖、重复升级、并发扣减仍有正式风险 | M06 |
| 真实赛事数据源未接入 | 只能跑假赛程，无法进入公开赛事节奏 | M07 |
| 社交传播功能未实现 | v1.0 增长核心缺失 | M08-M11 |
| 激励视频奖励未实现 | MVP 变现主入口缺失，广告发奖未校验 | M12 |
| 自动化与 GUI 验证不足 | 只能证明局部 POC，不能证明完整 MVP | M13-M16 |

## 5. MVP 任务看板

| ID | 任务 | 线 | 优先级 | 状态 | 目标日期 | 依赖 |
| --- | --- | --- | --- | --- | --- | --- |
| M01 | Telemetry Hook Integration | 开发/观测 | P0 | Ready | 5/09 | T12 |
| M02 | L2/L3/SUPER Client Prediction UI | 开发/客户端 | P0 | Ready | 5/10 | T06A/T07A |
| M03 | Settlement Reveal + Reward Claim UI | 开发/客户端 | P0 | Ready | 5/10 | T09/T10 |
| M04 | Minimal Inventory + Equipment Display | 开发/客户端 | P1 | Ready | 5/11 | O03/T10 |
| M05 | CloudBase Persistent Store v0 | 开发/后端 | P0 | Ready | 5/13 | T02/T09/T10 |
| M06 | CloudBase Idempotency + Transaction Tests | 开发/后端 | P0 | Ready | 5/14 | M05 |
| M07 | Fixture Sync + Data Source Adapter | 开发/数据 | P0 | Ready | 5/15 | O02/M05 |
| M08 | Poster MVP: Promotion + Prediction + PK | 开发/社交 | P0 | Ready | 5/18 | O03/M03/M04 |
| M09 | Group Prediction Card + Group Rank MVP | 开发/社交 | P0 | Ready | 5/20 | M02/M05 |
| M10 | Friend PK Simulation MVP | 开发/社交 | P1 | Ready | 5/21 | M04/M05 |
| M11 | Leaderboard MVP | 开发/社交 | P1 | Ready | 5/22 | M05/M07 |
| M12 | Rewarded Video Double Reward | 开发/变现 | P0 | Ready | 5/24 | M03/M06 |
| M13 | Feature Flags + Compliance Gates | 开发/合规 | P0 | Ready | 5/24 | O01/M05/M12 |
| M14 | MVP Automated Regression Suite | 测试 | P0 | Ready | 5/25 | M01-M13 |
| M15 | Cocos/微信开发者工具 Full QA | 测试 | P0 | Ready | 5/27 | M14 |
| M16 | Settlement Load Test + Disaster Drill | 测试/后端 | P0 | Ready | 5/29 | M06/M07 |
| M17 | 100-300 人灰度与问题清零 | 运营/测试 | P0 | Ready | 5/31 | M15/M16 |
| M18 | Launch RC Checklist | 发布 | P0 | Ready | 6/05 | M17 |

## 6. 推荐推进顺序

```text
Wave A：5/08-5/13
M01 -> M02 -> M03 -> M04 -> T11 内部试玩复核

Wave B：5/13-5/17
M05 -> M06 -> M07，补齐真实 CloudBase 与赛事数据基础

Wave C：5/18-5/24
M08 -> M09 -> M10 -> M11 -> M12 -> M13，补齐 MVP 传播和广告奖励

Wave D：5/25-6/05
M14 -> M15 -> M16 -> M17 -> M18，完成自动回归、GUI QA、压测、灰度、RC
```

## 7. MVP 完成门禁

MVP 只能在同时满足下列条件后标记完成：

- 新用户 5 分钟内完成创建球员、查看赛程、提交至少 L1 预测。
- L2/L3/SUPER 至少可在客户端完成表单提交，并有错误提示和锁盘态。
- 一场比赛可完成：录结果 -> 结算 -> pending reward -> claim -> inventory -> 属性升级。
- 重复提交、重复结算、重复领奖、并发升级均不会重复发奖或扣错资源。
- CloudBase dev/staging 具备真实集合、索引、权限和事务验证记录。
- 三类静态海报和群预测卡片至少有一条完整分享回流路径。
- 激励视频完整观看才发奖，中途退出不发奖，发奖幂等。
- 支付/通行证入口在所有环境默认关闭。
- Cocos Preview 和微信开发者工具完成主流程手工 QA。
- 自动回归、CloudBase smoke、结算压测、合规检查均有记录。
- 灰度未解决 P0 为 0，P1 均有负责人和降级方案。

## 8. 回报格式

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
