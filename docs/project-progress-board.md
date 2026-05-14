# 项目进度看板

更新日期：2026-05-13
项目：夏日足球杯
目标上线：2026-06-11
当前规划口径：MVP 功能完成与测试
主计划：`docs/plans/mvp-completion-plan.md`

## 1. 当前压缩上下文

后续讨论和派单默认只引用下面这段。

```text
阶段 0B 已完成工程骨架、shared 类型规则、CloudBase 合同、Cocos 启动、假赛程、L1 POC、选角流程、合规/数据源/美术/冷启动文档。
阶段 1 已完成核心 POC：客户端场景接线、L1/L2/L3/SUPER 提交合同、今日赛程与 L1/L2/L3/SUPER 最小预测 UI、admin 假结果录入、settlement/reward/claim、player.upgrade、赛后领奖到训练点升级 fallback UI、最小外观/装备只读展示、CloudBase store 边界和 smoke 脚本、fake CloudBase 幂等事务测试、fixture sync/data source adapter、本地 fixture 回放、三类静态海报模板和预览、群预测分享卡回流和群榜 TOP3、好友 PK 固定 seed 模拟和战报摘要、全服每日榜和隐私降级、结算双倍资源激励视频、远程功能开关和合规门禁、MVP 自动回归命令、M15/UX01C 竖屏 Cocos/微信开发者工具 GUI 手点复核、M16 本地 10k 结算压测和灾备演练、M17 灰度执行包、T11 试玩材料、T12 telemetry POC、M01 telemetry 真实触发点。
当前主要缺口：M17 真实灰度数据未产生；M18 RC 检查未执行；M05/M06 CloudBase live smoke 未执行；M13 remoteConfigs/adRewardGrants live 索引未验证；真实 API key/live 样例未验证；飞书私有表和飞书证据目录已确认但 U001-U020 匿名映射未建，`client:gray` 目标环境仍待确认。
关键决策：项目名为夏日足球杯；支付/通行证默认关闭；重复预测提交拒绝；API-Football 主源、football-data.org 备源；L1/L2 淘汰赛不含点球大战；MVP/POTM 不自动结算；阶段 1 段位分暂用消耗训练点累加。
```

## 2. 已完成任务与文档索引

历史长回报不再复制。新 subagent 只看本表、当前任务卡和对应文档；追溯过程再看 `docs/archive/` 和 git 历史。

| 任务 | 已完成能力 | 对应文档/入口 | 剩余注意 |
| --- | --- | --- | --- |
| T00-T03 | 仓库结构、shared 类型规则、CloudBase 合同、Cocos 启动骨架 | `README.md`、`docs/architecture/domain-model.md`、`docs/api/cloud-functions.md`、`docs/architecture/client-app.md` | 作为边界参考，不再派发 |
| T04-T05、T05A | 假赛程/L1 POC、选角流程、客户端场景接线 | `docs/product/onboarding-flow.md`、`docs/architecture/client-app.md`、`docs/product/prediction-flow.md` | GUI 回归并入 M15 |
| T06A、M02 | L1/L2/L3/SUPER 预测合同和最小客户端 UI | `docs/product/prediction-rules.md`、`docs/product/prediction-flow.md` | GUI 回归并入 M15 |
| T08-T09、M03 | admin 录结果、结算、pending reward、领奖 UI | `docs/api/admin-tools.md`、`docs/architecture/settlement.md`、`docs/product/player-growth.md` | fake CloudBase 幂等/并发已由 M06 覆盖 |
| T10、M04 | 训练点升级、段位变化、最小外观/装备只读展示 | `docs/product/player-growth.md`、`docs/product/art-scope.md` | 正式视觉替换留给后续美术/海报任务 |
| T12、M01 | telemetry 服务、敏感字段过滤、关键客户端触发点 | `docs/architecture/telemetry.md` | GUI 触发确认并入 M15 |
| M05-M06 | memory/cloudbase store 边界、CloudBase smoke 脚本、索引清单、fake CloudBase 幂等事务测试 | `docs/api/cloud-functions.md`、`docs/architecture/database.md`、`docs/architecture/settlement.md`、`cloudbase/database/m05-indexes.json` | live smoke 待环境凭据 |
| M07 | fixture sync、API-Football/football-data.org adapter、本地 fixture 回放、needs_review 人工复核降级 | `ops/data-source/README.md`、`docs/architecture/database.md`、`cloudbase/functions/match/README.md` | live API key 和 3-5 条真实样例待补 |
| M08 | 晋升卡、神预测卡、PK 战报三类静态海报模板、预览工具和 Cocos 占位入口 | `docs/product/social-v1.md`、`docs/product/art-scope.md`、`tools/poster-preview/` | 竖屏基础 GUI 已由 M15/UX01C 覆盖；正式 PNG/角色头像/小程序码留后续 |
| M09 | 群预测分享参数、回流解析、选角后进比赛详情、`sourceGroupKey` 透传、单场群榜 TOP3 | `docs/product/social-v1.md`、`cloudbase/functions/social/` | 竖屏入口已由 M15/UX01C 覆盖；真实群标识解密留后续 |
| M10 | 好友 PK 固定 seed 模拟、3-5 条战报事件、客户端摘要、M08 PK 海报字段映射 | `docs/product/social-v1.md`、`cloudbase/functions/pk/` | 正式好友选择 UI、功能开关留后续 |
| M11 | 全服段位分每日榜、predictionScore 口径、TOP50、myEntry、昵称/头像隐私降级、好友/战队榜降级 | `docs/product/social-v1.md`、`cloudbase/functions/leaderboard/` | live 定时重算、索引验证和 `leaderboard.enabled` 留后续 |
| M12 | 结算双倍资源激励视频、微信广告完整观看判断、服务端幂等发奖、失败不发奖且不分享兜底 | `docs/api/cloud-functions.md`、`ops/compliance/README.md`、`client/assets/scripts/features/monetization/` | 入口 GUI 已由 M15/UX01C 覆盖；广告位 ID 和 `adRewardGrants.idempotencyKey` 唯一索引留后续 |
| M13 | 远程功能开关、review/gray/production 配置、fail-closed 默认值、支付/通行证默认关闭、入口隐藏 helper | `ops/compliance/README.md`、`docs/architecture/database.md`、`cloudbase/functions/config/` | remoteConfigs 文档、live 索引和 GUI 隐藏效果留后续 |
| M14 | 一条命令的 MVP 自动回归，串起 shared/client typecheck、T04/T06A/T08/T09/T12、M01-M13 脚本、manifest 覆盖自测 | `docs/plans/mvp-test-plan.md`、`tools/test/mvp-regression.mjs`、`tools/seed/README.md` | 仍不替代 CloudBase live 和真实 API |
| M15、UX01-UX01C | 竖屏 720x1280 改造、Cocos/WDT portrait 正式截图和微信开发者工具手点主流程录屏；M15-P1-003 已 Fixed / Manual Verified | `ops/playtest/m15-gui-qa/m15-full-qa-report.md`、`ops/playtest/m15-gui-qa/ux01-portrait-evidence-index.md`、`docs/plans/mvp-test-plan.md` | UX01-P1-001 已代码侧修复，RC 手点补修复后截图 |
| M16 | 本地 10k 结算压测、数据源延迟/结果冲突/部分失败/重复触发/重复领奖灾备演练，重复发奖数为 0 | `tools/loadtest/README.md`、`docs/plans/mvp-test-plan.md`、`docs/architecture/settlement.md` | dev/staging CloudBase live 压测和索引验证仍待环境凭据 |
| M17 | 灰度执行包、招募日历、漏斗表、P0/P1/P2 台账和 Go/No-Go 口径已建立；飞书私有表、飞书证据目录、测试入口和 P1 代号 owner 已确认 | `ops/playtest/m17-gray-rollout/`、`ops/content-calendar/2026-05-14-to-2026-05-31-m17-gray.md`、`docs/plans/mvp-test-plan.md` | Blocked：U001-U020 匿名映射未建，真实 100-300 人灰度数据未产生；可先做 10-20 人 Dry Run |
| O01-O04 | 合规/支付关闭、数据源口径、美术资产范围、冷启动试玩 SOP | `ops/compliance/README.md`、`ops/data-source/README.md`、`docs/product/art-scope.md`、`ops/playtest/` | 规则和价格类信息提审前复核 |
| 0001-0007 | 已固化决策：项目结构、函数路由、重复提交、支付关闭、名称、数据源等 | `docs/decisions/` | 新决策继续补 ADR |

当前派单入口：`docs/subagent-dispatch-quickstart.md`。当前总计划：`docs/plans/mvp-completion-plan.md`。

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
| UX01-P1-001 修复后仍缺 RC 手点确认 | 代码侧已纳入 M15:gui-entrypoints review/gray/production 可见性覆盖；下次 RC 手点补修复后截图 | M18 |
| M17 真实灰度未执行 | 当前公开记录进入人数、首预测、闭环、分享/PK/广告有效操作均为 0；不能标 Done | M17 |
| M17 Dry Run 匿名映射未建 | 飞书私有表和飞书证据目录已确认，但 U001-U020 匿名映射未建；`client:gray` 目标环境仍待 `E` 确认 | M17 |
| M05/M06 CloudBase live smoke 未执行 | dev/staging 真实集合读写与事务路径尚未用凭据跑通 | 环境准备 |
| M13 live 配置与索引未验证 | remoteConfigs 文档、remoteConfigs.id 唯一索引、adRewardGrants.idempotencyKey 唯一索引仍待 dev/staging 确认 | 环境准备/M18 |
| 真实 API key/live 样例未验证 | M07 已有本地 fixture 回放，但还不能证明真实接口字段稳定 | 环境准备/M18 |
| 环境验证不足 | 自动回归和本地 10k 压测已覆盖本地 POC；仍不能替代真实 CloudBase 和真实赛事 API | M18 |

## 5. MVP 任务看板

| ID | 任务 | 线 | 优先级 | 状态 | 目标日期 | 依赖 |
| --- | --- | --- | --- | --- | --- | --- |
| M01 | Telemetry Hook Integration | 开发/观测 | P0 | Done | 5/09 | T12 |
| M02 | L2/L3/SUPER Client Prediction UI | 开发/客户端 | P0 | Done | 5/10 | T06A/T07A |
| M03 | Settlement Reveal + Reward Claim UI | 开发/客户端 | P0 | Done | 5/10 | T09/T10 |
| M04 | Minimal Inventory + Equipment Display | 开发/客户端 | P1 | Done | 5/11 | O03/T10 |
| M05 | CloudBase Persistent Store v0 | 开发/后端 | P0 | Done | 5/13 | T02/T09/T10 |
| M06 | CloudBase Idempotency + Transaction Tests | 开发/后端 | P0 | Done | 5/14 | M05 |
| M07 | Fixture Sync + Data Source Adapter | 开发/数据 | P0 | Done | 5/15 | O02/M05 |
| M08 | Poster MVP: Promotion + Prediction + PK | 开发/社交 | P0 | Done | 5/18 | O03/M03/M04 |
| M09 | Group Prediction Card + Group Rank MVP | 开发/社交 | P0 | Done | 5/20 | M02/M05 |
| M10 | Friend PK Simulation MVP | 开发/社交 | P1 | Done | 5/21 | M04/M05 |
| M11 | Leaderboard MVP | 开发/社交 | P1 | Done | 5/22 | M05/M07 |
| M12 | Rewarded Video Double Reward | 开发/变现 | P0 | Done | 5/24 | M03/M06 |
| M13 | Feature Flags + Compliance Gates | 开发/合规 | P0 | Done | 5/24 | O01/M05/M12 |
| M14 | MVP Automated Regression Suite | 测试 | P0 | Done | 5/25 | M01-M13 |
| M15 | Cocos/微信开发者工具 Full QA | 测试 | P0 | Done | 5/27 | M14 |
| M16 | Settlement Load Test + Disaster Drill | 测试/后端 | P0 | Done | 5/29 | M06/M07 |
| M17 | 100-300 人灰度与问题清零 | 运营/测试 | P0 | Blocked | 5/31 | M15/M16 |
| M18 | Launch RC Checklist | 发布 | P0 | Ready | 6/05 | M17 |

## 6. 推荐推进顺序

```text
Wave A：5/08-5/13
M01-M14 已完成终端验收；T11/M15 做 M01-M04/M08-M13 GUI 复核

Wave B：5/13-5/17
真实 API key/live 样例和 CloudBase live smoke 等环境凭据后补跑

Wave C：5/18-5/24
M13 已完成，补齐 MVP 功能开关

Wave D：5/25-6/05
M14/M15/M16 已完成；M17 执行包就绪但真实数据未产生，当前先补 U001-U020 匿名映射，再做 10-20 人 Dry Run、CloudBase live smoke、API live sample 和 `client:gray` 目标环境确认，最后决定是否放量到 100+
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
