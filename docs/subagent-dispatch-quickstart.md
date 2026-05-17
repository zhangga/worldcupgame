# Subagent 派单速览

更新日期：2026-05-17
项目：夏日足球杯
当前口径：首发产品版 v1.0 产品化与真实环境上线
总看板：`docs/project-progress-board.md`
主计划：`docs/plans/v1-launch-product-plan.md`

## 1. 必读入口

新任务默认只看：

1. `AGENTS.md`
2. `docs/project-progress-board.md`
3. `docs/plans/v1-launch-product-plan.md`
4. 本次任务卡

历史 MVP 计划 `docs/plans/mvp-completion-plan.md` 只用于追溯 M01-M18，不再作为新任务主入口。`docs/archive/` 只用于追溯阶段 0B/阶段 1。

统一派单开头：

```text
请先阅读 AGENTS.md、docs/project-progress-board.md、docs/plans/v1-launch-product-plan.md。
本任务以 docs/plans/v1-launch-product-plan.md 的 Wave 任务卡为准。
不要使用 docs/archive/ 下的历史文件作为新任务依据，归档文件只用于追溯。
严格遵守任务写入范围；如果必须改范围外文件，回报中说明原因并保持最小改动。
完成后按 AGENTS.md 的任务回报格式返回。
```

## 2. 当前压缩上下文

```text
项目：夏日足球杯。MVP 本地功能已跑通：创建球员、赛程、L1/L2/L3/SUPER 预测、锁盘、录结果、结算、领奖、升级、装备展示、静态海报、群回流、PK、榜单、广告双倍、功能开关、自动回归、GUI QA、本地 10k 压测。现在目标升级为 2026-06-11 首发产品版 v1.0：先清 CloudBase live、真实数据源、配置、admin/settlement 运维卡点，再产品化 UI、社交传播、风控压测和 RC。支付/通行证/商店/技能/2v2/传奇报告不进首发阻塞项。
```

## 3. 派单原则

- 先派 Wave 0 技术卡点，再派 Wave 1/2 功能产品化。
- 运营灰度和飞书复核并行推进，不阻塞开发主线。
- 任何影响奖励、锁盘、结算、升级、广告发奖、排行榜的逻辑以后端/shared 为准。
- 新增入口必须可被 `config.getClientConfig` 远程关闭。
- 不要实现支付、通行证、商店购买、技能系统、2v2、传奇报告。
- 不要使用官方赛事/IP/真实球星/博彩彩票表达。
- 不要把 `ops/playtest/**/evidence/` 原始截图/录屏提交到仓库。

## 4. 当前推荐派发顺序

| 顺序 | ID | 任务 | 可并行 | 备注 |
| --- | --- | --- | --- | --- |
| 1 | W0-01 | CloudBase Live Smoke & Indexes | 可与 W0-02/W0-03 并行 | 最大开发卡点；需覆盖 W0-04 新增 admin/settlement 审计路径 |
| 2 | W0-02 | Data Source Live Sample | 可并行 | 需要 API key；无 key 时输出降级结论 |
| 3 | W0-03 | Client Config Freeze | 可并行 | 固化 review/gray/production |
| 4 | UX-GUI | UX Game-Feel GUI Review | 可并行 | Cocos/WDT 人工看 720x1280 玩家主页，并确认 Cocos splash 配置 |
| 5 | W1-01 | Core UI Productization | 依赖 UX 复核结论 | 正式 UI 编排 |
| 6 | W2-01/W2-02/W2-03 | 海报、群回流、PK 候选 | 可分别复核 | 本地基线已有部分代码，需要对应 owner 接管验收 |

## 5. 可复制派单提示词

### W0-05 Current Worktree Intake

状态：Done。保留本提示词只用于追溯，不再派发。

```text
请执行 W0-05 Current Worktree Intake。

请先阅读 AGENTS.md、docs/project-progress-board.md、docs/plans/v1-launch-product-plan.md。当前工作区已有未提交代码，涉及 cloudbase/functions/admin、cloudbase/functions/pk、cloudbase/functions/social、cloudbase/functions/poster、tools/test/mvp-regression 等。请只做盘点和归属，不改业务逻辑，不回滚他人改动。

写入范围：docs/plans/v1-launch-product-plan.md、docs/plans/mvp-test-plan.md。
验收：列出每个未提交代码文件所属 Wave/任务、当前测试、是否可继续、是否存在冲突；给出下一步派单顺序。
```

### W0-01 CloudBase Live Smoke & Indexes

```text
请执行 W0-01 CloudBase Live Smoke & Indexes。

请先阅读 AGENTS.md、docs/project-progress-board.md、docs/plans/v1-launch-product-plan.md、cloudbase/database/m05-indexes.json、docs/architecture/settlement.md。在 dev/staging CloudBase 环境创建并确认唯一索引后，跑预测提交、结算、领奖、升级、广告发奖、remoteConfigs 和 leaderboard/admin 相关 live smoke。不要触碰生产环境，不提交密钥。

写入范围：cloudbase/、docs/architecture/database.md、docs/architecture/settlement.md、docs/plans/mvp-test-plan.md、ops/playtest/。
验收：记录环境名、索引状态、命令、结果、失败原因、requestId 和是否可进入后续 Wave。
```

### W0-02 Data Source Live Sample

```text
请执行 W0-02 Data Source Live Sample。

请先阅读 AGENTS.md、docs/project-progress-board.md、docs/plans/v1-launch-product-plan.md、ops/data-source/README.md、cloudbase/functions/match/README.md。使用 API-Football 主源和 football-data.org 备源的 dev/staging key 获取 3-5 条真实 fixture 样例，验证 kickoff、lockAt、比分、状态、阶段、red_card、late_goal、clean_sheet 和 needs_review 映射。不要提交 API key 或原始 token；如需保存样例，必须脱敏。

写入范围：cloudbase/functions/match/、ops/data-source/README.md、docs/architecture/database.md、docs/plans/mvp-test-plan.md。
验收：记录请求日期、源、样例数量、字段映射结果、缺失字段、是否进入人工复核和 v1.0 可用结论。
```

### W0-03 Client Config Freeze

```text
请执行 W0-03 Client Config Freeze。

请先阅读 AGENTS.md、docs/project-progress-board.md、docs/plans/v1-launch-product-plan.md、ops/compliance/README.md、cloudbase/functions/config/README.md。固化 client:review、client:gray、client:production 三套配置，支付/通行证全关；广告、海报、群分享、榜单均保留远程关闭能力。客户端读取失败必须 fail-closed。

写入范围：cloudbase/functions/config/、docs/architecture/database.md、ops/compliance/README.md、docs/plans/mvp-test-plan.md。
验收：三套配置矩阵写入文档；config 测试覆盖 review/gray/production；无支付/通行证入口展示。
```

### W0-04 Admin Settlement Ops

状态：Done。保留本提示词只用于追溯，不再派发。

```text
请执行 W0-04 Admin Settlement Ops。

请先阅读 AGENTS.md、docs/project-progress-board.md、docs/plans/v1-launch-product-plan.md、docs/api/admin-tools.md、docs/architecture/settlement.md。补齐 admin 结果录入、人工复核、结算重试、补发/回滚审计。所有操作必须记录 requestId、operator、reason、matchId 和影响范围。不要绕过 settlement/reward/inventory 幂等规则。

写入范围：cloudbase/functions/admin/、cloudbase/functions/settlement/、docs/api/admin-tools.md、docs/architecture/settlement.md、tools/test/。
验收：新增或更新测试覆盖结果冲突、人工复核、重试、补发审计；node tools/test/mvp-regression.mjs 通过。
```

### UX-GUI Review

```text
请执行 UX Game-Feel GUI Review。

请先阅读 AGENTS.md、docs/project-progress-board.md、docs/plans/v1-launch-product-plan.md、ops/playtest/m15-gui-qa/m15-full-qa-report.md。只做 Cocos Creator/微信开发者工具 720x1280 人工复核，不改代码。重点看 Player Home 是否达到“球场上的单主角卡牌”视觉预期，按钮、属性条、装备 chips、奖励区和底部分享区是否无重叠。

写入范围：ops/playtest/m15-gui-qa/、docs/plans/mvp-test-plan.md。
验收：补截图/录屏 Evidence ID 和结论；若失败，列 P0/P1/P2，说明需回到哪个 UI 文件修复。
```

## 6. 已完成任务不再派发

M01-M16、T00-T12、O01-O04、UX01 已完成或形成可追溯材料。只在修 bug 或查历史时读取对应文档，不再复制长回报进新任务上下文。
