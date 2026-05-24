# v1.0 首发产品版开发计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在 2026-06-11 前把“夏日足球杯”从本地 MVP 升级为真实环境可上线、玩法清楚、UI 有正式项目质感的首发产品版 v1.0。

**Architecture:** 继续沿用 Cocos Creator 3.x + TypeScript 客户端、CloudBase 云函数/数据库、`packages/shared` 共享规则。开发主线先清真实环境卡点，再推进产品化 UI、社交传播、稳定性和 RC；运营灰度、飞书联系人、外部证据目录并行推进，但不阻塞开发主线。

**Tech Stack:** Cocos Creator 3.x、TypeScript、CloudBase Node.js 云函数、微信小游戏 API、API-Football、football-data.org、`node tools/test/mvp-regression.mjs`。

---

## 1. 当前压缩上下文

后续讨论默认只引用本节，不再展开历史长任务回报。

```text
已完成：工程骨架、shared 类型/规则、CloudBase 函数合同、本地 memory/cloudbase store 边界、Cocos 竖屏 720x1280 启动流、选角、L1/L2/L3/SUPER 预测提交、锁盘、admin 录结果、结算/领奖/升级、最小装备展示、telemetry、三类静态海报模板、群预测回流、PK 模拟、排行榜、激励视频双倍、功能开关、MVP 自动回归、Cocos/WDT GUI 主流程、M16 本地 10k 结算压测。
已部分完成但需复核：UX02/UX Game-Feel Player Home 视觉已进入当前分支，且已补 `ops/release/ux-game-feel-evidence-index.json` 机检索引、`ops/release/ux-game-feel-review-intake-contract.json` 人工复核 intake、真实脱敏 review report CLI 校验入口和 template skeleton / placeholder fatal guard；`client/settings/v2/packages/information.json` 已纳入自动读数，当前 customSplash/removeSplash 均为 enable=true 且 complete=false，仍需 fresh 720x1280 Cocos/WDT 人工复核、UX owner sign-off 和发布 owner 确认；M17 飞书匿名映射准备完成，且已补 `ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json`、`OPS-01:m17-mapping-review-intake` 脱敏复核门禁、真实脱敏 review report CLI 校验入口、template skeleton / placeholder fatal guard 和 `OPS-02:m17-dryrun-readiness-guard`，当前 `canInviteDryRun=false`、`canExpand100Plus=false`，仍需主线程复核 20/20 行、运营链路 smoke 和真实 Dry Run 数据。
当前开发缺口：CloudBase dev/staging live smoke、真实赛事 API live sample、运行时海报 WDT 保存/分享证据、真实群回流 code2Session live 与 WDT/真机证据、PK GUI 手点和候选选择 fresh 证据、榜单定时缓存 live、完整 telemetry live、staging 级压测、RC 发布门禁。
产品边界：支付、通行证、商店、技能系统、2v2、复杂战队、资源互赠、传奇报告不阻塞 v1.0 首发。
合规边界：项目名“夏日足球杯”；不使用 FIFA/World Cup 官方表达、真实球星/队徽/IP、博彩/下注/彩票表达；支付/通行证所有环境默认关闭。
```

## 2. 已完成任务压缩索引

| 类别 | 已完整能力 | 后续只看 |
| --- | --- | --- |
| 工程地基 | T00-T05A：目录、README、shared 类型、CloudBase 合同、Cocos 启动、选角、假赛程/L1 POC | `README.md`、`docs/architecture/client-app.md`、`docs/api/cloud-functions.md` |
| 核心玩法 MVP | T06A-T12、M01-M04：多层预测、admin 录结果、结算/领奖、属性升级、装备展示、telemetry | `docs/product/prediction-flow.md`、`docs/product/player-growth.md`、`docs/architecture/settlement.md` |
| 后端与数据 POC | M05-M07：store 边界、幂等事务测试、fixture adapter、本地回放 | `cloudbase/database/m05-indexes.json`、`ops/data-source/README.md` |
| 社交与变现 MVP | M08-M13：静态海报、群预测回流、PK 模拟、排行榜、广告双倍、功能开关 | `docs/product/social-v1.md`、`ops/compliance/README.md` |
| 测试与 UI | M14-M16、UX01、UX02：自动回归、GUI QA、本地压测、竖屏与游戏感 UI | `docs/plans/mvp-test-plan.md`、`ops/playtest/m15-gui-qa/` |
| 运营灰度包 | M17：灰度执行包、招募日历、匿名映射准备、证据边界 | `ops/playtest/m17-gray-rollout/` |

## 3. 推进原则

- 先解决会卡住后续开发的技术卡点，再做下一波功能。
- 开发线只依赖可验证技术输入：环境、密钥、索引、配置、接口结果。
- 运营线继续推进灰度、联系人、飞书记录、素材授权和审核材料，但不作为开发主线前置阻塞。
- 客户端不自行计算奖励、段位分、锁盘、广告发奖或排行榜名次；这些以后端/shared 为准。
- 所有新增入口必须可被 `config.getClientConfig` 远程关闭。

## 4. Wave 0：开发卡点清零（5/17-5/19）

### W0-01 CloudBase Live Smoke & Indexes

**目标：** 在 dev/staging CloudBase 环境跑通预测提交、结算、领奖、升级、广告发奖、remoteConfigs、leaderboard/admin 所需索引。

**写入范围：** `cloudbase/`、`docs/architecture/database.md`、`docs/architecture/settlement.md`、`docs/plans/mvp-test-plan.md`、`ops/playtest/`。

**验收：**

- `M05_STORE_MODE=cloudbase TCB_ENV=<dev-or-staging-env> node cloudbase/functions/m05-cloudbase-smoke.test.mjs` 有记录。
- `M06_LIVE_CLOUDBASE=1 TCB_ENV=<dev-or-staging-env> node tools/seed/m06-cloudbase-idempotency.test.mjs` 有记录。
- `remoteConfigs.id`、`adRewardGrants.idempotencyKey`、结算/领奖/预测唯一键均有索引状态。
- 失败项必须记录错误、集合名、索引名、requestId 和降级口径。

#### W0-01 静态门禁记录（2026-05-17）

当前结论：

- 已补齐 `cloudbase/database/m05-indexes.json`，版本为 `w0-01-live-indexes-v1`。
- 索引清单现在覆盖核心集合、W0-03 `remoteConfigs`、W0-04 `adminAuditLogs` / `adminCompensationRecords`、W2 `posterMetas` / `leaderboards`、广告 `adRewardWatches` / `adRewardGrants`、群回流 `predictions.sourceGroupKey + matchId`。
- 新增 `cloudbase/database/w0-01-index-manifest.test.mjs`，用于在 live 前静态校验索引清单完整性。
- 新增 `tools/seed/w0-01-cloudbase-live-smoke-preflight.mjs`，用于在拿到 dev/staging 环境后先检查 `TCB_ENV`、索引清单版本、唯一索引摘要和 live smoke 命令；输出只包含环境名和脱敏摘要，不输出密钥。
- 新增 `tools/seed/w0-01-cloudbase-live-smoke-suite.mjs`，用于环境到位后按 index manifest、本地门禁、M05/M06 live smoke 顺序执行，并输出脱敏命令结果报告；支持 `--output <path>` 或 `W0_01_OUTPUT_PATH=<path>` 写入脱敏证据报告；缺 `TCB_ENV` 时只返回 `blocked_missing_environment`，不运行命令。
- W0-01 preflight 现在额外输出 `requiredLocalGates` 和 `liveCoverageRequirements`，覆盖 W0-03 remoteConfigs、W0-04 admin 审计/补偿、W2-04 榜单缓存、W3-03 数据源延迟/广告/海报/榜单灾备，以及核心预测-结算-领奖-升级 live 链路。
- 新增 `ops/release/w0-01-cloudbase-live-evidence-index.json`，把 dev/staging 索引部署、M05/M06 live smoke、remoteConfigs live、admin/settlement ops、auth/group session、poster/ad/leaderboard live 依赖、rollback/cleanup 拆成可机检证据项；当前状态为 `blocked_missing_live_run`，所有真实 live 项仍列入 `missingEvidence`。
- 2026-05-18 已为 W0-01 所有未通过 live flow 补齐 `collectionPlaybook`：索引部署、核心 smoke、幂等事务、remoteConfigs、admin/settlement ops、auth/group session、poster/ad/leaderboard 依赖、rollback/cleanup 都有操作步骤、只记录 evidence id / requestId 摘要 / owner 结论、禁止提交原始 CloudBase payload 和数据导出，并写明无法采证时的降级决策。
- 新增 `tools/release/w0-01-cloudbase-live-evidence-index.test.mjs`，校验证据索引覆盖必查 live flow、缺失项、owner/dueAt、降级口径、采证 playbook，并禁止原始证据路径、私密身份和凭据。
- 新增 `ops/release/w0-01-live-smoke-report-intake-contract.json` 和 `tools/release/w0-01-live-smoke-report-intake.test.mjs`，用于验证真实 live smoke 脱敏报告在写回 evidence index 前是否满足版本、`TCB_ENV`、M05/M06 live command exit 0、`verification.liveSmokeComplete=true`、template skeleton / placeholder 和脱敏规则；`tools/release/w0-01-live-smoke-report-intake.mjs` 现支持 `--validate <report> --output <result>`，可直接校验真实报告并输出脱敏 intake result；通过后只进入 owner review 候选，不自动关闭 live 缺口。
- 2026-05-19 新增 `ops/release/w0-01-cloudbase-live-review-intake-contract.json`、`tools/release/w0-01-cloudbase-live-review-intake.mjs` 和 `tools/release/w0-01-cloudbase-live-review-intake.test.mjs`，要求 8 个 CloudBase live flow 的 owner review 写回前运行 `node tools/release/w0-01-cloudbase-live-review-intake.mjs --validate ops/release/w0-01-cloudbase-live-review-intake-report.json --output ops/release/w0-01-cloudbase-live-review-intake-result.json`，输出 `ops/release/w0-01-cloudbase-live-review-intake-result.json` 并校验 evidence key、owner conclusion、redactionVerified、environmentCoverageAccepted、cleanupVerified、template skeleton / placeholder 和原始 payload/数据导出脱敏。
- 本地回归已新增 W0-01 静态索引、live preflight、live suite、live evidence index、live smoke report intake 和 live review intake 检查；2026-05-19 已追加 `ops/release/w0-external-readiness-snapshot.json`、`W0:external-readiness-snapshot`、`W0:external-readiness-env-probe`、`W4-02:client-compliance-copy` 和 `W4-02:remote-switch-closure`，当前机器仍缺 `TCB_ENV`，但 owner handoff 命令、输出索引和 `node tools/release/w0-external-readiness-currentness.mjs --print` + `node tools/release/w0-external-readiness-snapshot.mjs --checked-at 2026-05-24T12:00:00+08:00 --print` 实操探针已固化，且 all-present / partial-present env 动态 readiness 已纳入门禁；2026-05-20 已追加 snapshot `freshness`，标记持久快照落后当前 review date 并要求 live 命令前重新跑当前 env 探针；no-writeback chain 加入后当前完整基准更新为 128/128 Pass。
- 真实 CloudBase smoke 未运行：当前本机未检测到 `TCB_ENV`。仍需在 dev/staging 环境按 W0-01 playbook 和 preflight 输出的命令补跑，并用 `--output ops/release/w0-01-cloudbase-live-smoke-report.<env>.json` 保存脱敏报告，先通过 `node tools/release/w0-01-live-smoke-report-intake.mjs --validate ops/release/w0-01-cloudbase-live-smoke-report.<env>.json --output ops/release/w0-01-live-smoke-report-intake-result.<env>.json` 和 `node tools/release/w0-01-cloudbase-live-review-intake.mjs --validate ops/release/w0-01-cloudbase-live-review-intake-report.json --output ops/release/w0-01-cloudbase-live-review-intake-result.json` 核验，再把 requestId 摘要写回 live evidence index；若 owner review 仍是 `templateOnly=true` / `draft_template_not_evidence` 或含未替换 `<redacted ...>` 占位符，会被判为 `blocked_unsafe_review_record`，不能写回 W0-01 live evidence。

- 2026-05-21 追加校正：`ops/release/v1-launch-blocker-crosswalk.json` 的开放 requirement row 现在也携带 completion audit 的 `dependsOnRequirementIds`，`ops/release/v1-launch-action-queue.json` 优先读取 crosswalk row 的依赖字段，确保 crosswalk / action queue / completion audit 三个 owner 入口的前置条件一致。

涉及文件：

- `cloudbase/database/m05-indexes.json`
- `cloudbase/database/w0-01-index-manifest.test.mjs`
- `tools/seed/w0-01-cloudbase-live-smoke-preflight.mjs`
- `tools/seed/w0-01-cloudbase-live-smoke-preflight.test.mjs`
- `tools/seed/w0-01-cloudbase-live-smoke-suite.mjs`
- `tools/seed/w0-01-cloudbase-live-smoke-suite.test.mjs`
- `ops/release/w0-01-cloudbase-live-evidence-index.json`
- `tools/release/w0-01-cloudbase-live-evidence-index.test.mjs`
- `ops/release/w0-01-live-smoke-report-intake-contract.json`
- `tools/release/w0-01-live-smoke-report-intake.mjs`
- `tools/release/w0-01-live-smoke-report-intake.test.mjs`
- `ops/release/w0-01-cloudbase-live-review-intake-contract.json`
- `ops/release/w0-01-cloudbase-live-review-intake-result.json`
- `tools/release/w0-01-cloudbase-live-review-intake.mjs`
- `tools/release/w0-01-cloudbase-live-review-intake.test.mjs`
- `tools/test/mvp-regression.mjs`
- `tools/test/mvp-regression.manifest.test.mjs`

预检命令：

```bash
node tools/seed/w0-01-cloudbase-live-smoke-preflight.mjs
```

环境到位后：

```bash
TCB_ENV=<dev-or-staging-env> node tools/seed/w0-01-cloudbase-live-smoke-preflight.mjs
TCB_ENV=<dev-or-staging-env> node tools/seed/w0-01-cloudbase-live-smoke-suite.mjs --output ops/release/w0-01-cloudbase-live-smoke-report.<env>.json
node tools/release/w0-01-live-smoke-report-intake.mjs --validate ops/release/w0-01-cloudbase-live-smoke-report.<env>.json --output ops/release/w0-01-live-smoke-report-intake-result.<env>.json
M05_STORE_MODE=cloudbase TCB_ENV=<dev-or-staging-env> node cloudbase/functions/m05-cloudbase-smoke.test.mjs
M06_LIVE_CLOUDBASE=1 TCB_ENV=<dev-or-staging-env> node tools/seed/m06-cloudbase-idempotency.test.mjs
```

### W0-02 Data Source Live Sample

**目标：** 用真实 API-Football / football-data.org key 验证 3-5 条 fixture 样例字段，并固化缺字段进入 `needs_review`。

**写入范围：** `cloudbase/functions/match/`、`ops/data-source/README.md`、`docs/architecture/database.md`、`docs/plans/mvp-test-plan.md`。

**验收：**

- 记录 kickoff、lockAt、比分、比赛状态、阶段、red_card、late_goal、clean_sheet 字段映射。
- 无法稳定得到的字段不进入自动结算；写入 `needsManualReview` / `needs_review` 降级。
- 不提交 API key、原始 token 或不可公开响应。

#### W0-02 工具门禁记录（2026-05-17）

当前结论：

- 已新增 `tools/seed/w0-02-live-sample.mjs`。拿到 key 后可直接请求 API-Football 和 football-data.org，并输出脱敏后的字段映射摘要。
- API-Football 请求使用官方 2026 指南中的 `https://v3.football.api-sports.io/fixtures?league=1&season=2026` 口径；football-data.org 请求使用官方 v4 competition matches 口径 `https://api.football-data.org/v4/competitions/WC/matches?season=2026`。
- 输出只包含 endpoint、状态、样例数量、映射结果、`needs_review` 原因、special event 类型和脱敏 headers，不保存 API key、token 或原始 payload。
- 支持 `--output <path>` 或 `W0_02_OUTPUT_PATH=<path>` 写入 `w0-02-live-sample-report-20260518` 脱敏证据报告；报告只保留白名单摘要字段，落盘前会再次替换 env 中的 key/token/secret 值，并剔除 raw payload/raw fixtures。
- 输出新增 `fieldCoverage` / `requiredFieldCoverage` 覆盖矩阵，用于确认 `kickoffAt`、`lockAt`、`status`、`stage`、`score`、`clean_sheet`、`red_card`、`late_goal`、`needs_review` 是否在 3-5 条真实样例中被证明；缺失字段会进入 `missingFields`，作为 live sample 未闭环项。
- 无 key 时脚本返回 `blocked_missing_credentials`，列出缺失的 `API_FOOTBALL_KEY`、`FOOTBALL_DATA_TOKEN`，退出码为 2；只有一个 provider 凭据到位时会请求可用 provider 并输出 `status="partial_sampled"`、`verification.missingProviders`，但 `ok=false` 且 release gate 继续阻塞。
- 新增 `tools/seed/w0-02-live-sample.test.mjs`，覆盖 URL 构造、字段映射、字段覆盖矩阵、`events_missing` 降级、header 脱敏、凭据缺失判断、单源 partial sample 和证据报告二次脱敏落盘。
- 新增 `ops/release/w0-02-data-source-live-evidence-index.json`，把 provider 凭据、API-Football 主源样例、football-data 备源样例、跨源字段覆盖、`needs_review` 人工复核降级、配额/限频方案和脱敏报告存储拆成可机检证据项；当前状态为 `blocked_missing_live_sample`。
- 2026-05-18 已为 W0-02 所有未通过 flow 补齐 `collectionPlaybook`：凭据就绪、主源样例、备源样例、跨源字段覆盖、`needs_review` 人工复核、配额限频和脱敏报告存储都有操作步骤、只记录 sanitized report id / provider status / 字段覆盖摘要 / owner 结论、禁止提交原始 provider payload，并写明无法采证时的降级决策。
- 新增 `tools/release/w0-02-data-source-live-evidence-index.test.mjs`，校验证据索引覆盖必查 provider、必查字段、缺失项、owner/dueAt、降级口径、采证 playbook，并禁止原始证据路径、私密身份和凭据。
- 新增 `ops/release/w0-02-live-sample-report-intake-contract.json` 和 `tools/release/w0-02-live-sample-report-intake.test.mjs`，用于验证真实 provider sample 脱敏报告在写回 evidence index 前是否满足版本、双源采样、字段覆盖、`verification.liveSampleComplete`、template skeleton / placeholder 和脱敏规则；`tools/release/w0-02-live-sample-report-intake.mjs` 现支持 `--validate <report> --output <result>`，可直接校验真实 provider report 并输出脱敏 intake result；`partial_sampled` 可作为部分 owner review 候选，但不能关闭生产 gate。
- 2026-05-19 新增 `ops/release/w0-02-data-source-live-review-intake-contract.json`、`tools/release/w0-02-data-source-live-review-intake.mjs` 和 `tools/release/w0-02-data-source-live-review-intake.test.mjs`，要求 7 个数据源 live flow 的 owner review 写回前运行 `node tools/release/w0-02-data-source-live-review-intake.mjs --validate ops/release/w0-02-data-source-live-review-intake-report.json --output ops/release/w0-02-data-source-live-review-intake-result.json`，输出 `ops/release/w0-02-data-source-live-review-intake-result.json` 并校验 evidence key、双 provider、字段覆盖、owner conclusion、redactionVerified、providerCoverageAccepted、fieldCoverageAccepted、fallbackDecisionAccepted、quotaPlanAccepted、template skeleton / placeholder 和原始 provider payload / 凭据脱敏。
- 本地回归已新增 W0-02 工具检查、live evidence index、live sample report intake 和 live sample review intake 检查；2026-05-19 已追加 `ops/release/w0-external-readiness-snapshot.json`、`W0:external-readiness-snapshot`、`W0:external-readiness-env-probe`、`W4-02:client-compliance-copy` 和 `W4-02:remote-switch-closure`，当前机器仍缺 `API_FOOTBALL_KEY` 与 `FOOTBALL_DATA_TOKEN`，但 owner handoff 命令、输出索引和 `node tools/release/w0-external-readiness-currentness.mjs --print` + `node tools/release/w0-external-readiness-snapshot.mjs --checked-at 2026-05-24T12:00:00+08:00 --print` 实操探针已固化，且 all-present / partial-present provider env 动态 readiness 和 key/token 脱敏已纳入门禁；2026-05-20 已追加 snapshot `freshness`，提醒 D owner 在 live sample 前重新跑当前 provider env 探针；no-writeback chain 加入后当前完整基准更新为 128/128 Pass。
- 真实 API live sample 未运行：当前本机未检测到 provider 凭据。仍需凭据到位后按 playbook 补跑，把脱敏报告写入 `ops/data-source/w0-02-live-sample-report.json`，先通过 `node tools/release/w0-02-live-sample-report-intake.mjs --validate ops/data-source/w0-02-live-sample-report.json --output ops/data-source/w0-02-live-sample-report-intake-result.json` 和 `node tools/release/w0-02-data-source-live-review-intake.mjs --validate ops/release/w0-02-data-source-live-review-intake-report.json --output ops/release/w0-02-data-source-live-review-intake-result.json` 核验，再把摘要写回 live evidence index；若只先拿到主源或备源凭据，可先记录 `partial_sampled` 脱敏报告，但不能视为 W0-02 完成；若 owner review 仍是 `templateOnly=true` / `draft_template_not_evidence` 或含未替换 `<redacted ...>` 占位符，会被判为 `blocked_unsafe_review_record`，不能写回 W0-02 data-source live evidence。

运行命令：

```bash
API_FOOTBALL_KEY=<redacted> FOOTBALL_DATA_TOKEN=<redacted> node tools/seed/w0-02-live-sample.mjs --output ops/data-source/w0-02-live-sample-report.json
node tools/release/w0-02-live-sample-report-intake.mjs --validate ops/data-source/w0-02-live-sample-report.json --output ops/data-source/w0-02-live-sample-report-intake-result.json
node tools/release/w0-02-data-source-live-review-intake.mjs --validate ops/release/w0-02-data-source-live-review-intake-report.json --output ops/release/w0-02-data-source-live-review-intake-result.json
```

可选环境变量：

- `API_FOOTBALL_LEAGUE`，默认 `1`。
- `API_FOOTBALL_SEASON`，默认 `2026`。
- `FOOTBALL_DATA_COMPETITION`，默认 `WC`。
- `FOOTBALL_DATA_SEASON`，默认 `2026`。

涉及文件：

- `tools/seed/w0-02-live-sample.mjs`
- `tools/seed/w0-02-live-sample.test.mjs`
- `ops/release/w0-02-data-source-live-evidence-index.json`
- `tools/release/w0-02-data-source-live-evidence-index.test.mjs`
- `ops/release/w0-02-live-sample-report-intake-contract.json`
- `tools/release/w0-02-live-sample-report-intake.mjs`
- `tools/release/w0-02-live-sample-report-intake.test.mjs`
- `ops/release/w0-02-data-source-live-review-intake-contract.json`
- `ops/release/w0-02-data-source-live-review-intake-result.json`
- `tools/release/w0-02-data-source-live-review-intake.mjs`
- `tools/release/w0-02-data-source-live-review-intake.test.mjs`
- `ops/data-source/README.md`

### W0-03 Client Config Freeze

**目标：** 固化 `client:review`、`client:gray`、`client:production` 三套配置，支付/通行证全关，广告/海报/群分享/榜单可远程关闭。

**写入范围：** `cloudbase/functions/config/`、`docs/architecture/database.md`、`ops/compliance/README.md`、`docs/plans/mvp-test-plan.md`。

**验收：**

- review：`payment=false`、`pass=false`、`ad=false`、`groupShare=false`、`pk=false`、`leaderboard=false`、`subscribe=false`、`poster=true`。
- gray/production：支付/通行证仍关闭；广告/海报/群分享/榜单/订阅提醒都有 owner、reason、version。
- 客户端读取失败仍 fail-closed。

#### W0-03 完成记录（2026-05-17）

当前结论：

- `client:review`、`client:gray`、`client:production` 已固化到 `cloudbase/functions/config/client-config-presets.json`。
- 支付和通行证在服务端配置合并层强制关闭；即使远程 `remoteConfigs` 误填 `payment.enabled=true` 或 `pass.enabled=true`，返回给客户端仍为 `false`。
- review 默认关闭广告、群分享、PK、榜单、订阅提醒，保留海报；gray/production 默认开启广告、海报、群分享、PK、榜单、订阅提醒，且每个开关都有 owner、reason、version。
- 客户端读取失败仍走 `normalizeClientFeatureConfig()` 的 fail-closed 安全默认值。
- 本地回归已新增 W0-03 检查；`node tools/test/mvp-regression.mjs` 当前基准为 32/32 Pass。
- 真实 `remoteConfigs` 文档写入和索引验证未运行，归 W0-01 live smoke 覆盖。

涉及文件：

- `cloudbase/functions/config/client-config-presets.json`
- `cloudbase/functions/config/index.js`
- `cloudbase/functions/config/m13-feature-flags.test.mjs`
- `cloudbase/functions/config/w0-03-client-config-freeze.test.mjs`
- `tools/test/mvp-regression.mjs`
- `tools/test/mvp-regression.manifest.test.mjs`

### W0-04 Admin Settlement Ops

**目标：** 把 admin 结果录入、人工复核、结算重试、补发/回滚审计纳入开发闭环。

**写入范围：** `cloudbase/functions/admin/`、`cloudbase/functions/settlement/`、`docs/api/admin-tools.md`、`docs/architecture/settlement.md`、`tools/test/`。

**验收：**

- admin 操作必须写 `requestId`、`operator`、`reason`、`matchId`、`affectedPredictionIds`。
- 主备比分冲突进入人工复核，不自动覆盖结果。
- 结算重试只补未结算用户，重复触发不重复发奖。
- 补发/回滚只写审计和补偿记录，不直接绕过 inventory 幂等规则。

#### W0-04 完成记录（2026-05-17）

当前结论：

- `admin.setMatchResult` 已写入 `requestId`、`operator`、`reason`、`matchId`、`affectedPredictionIds` 审计字段。
- 结果冲突进入 `needs_review`，写 `manual_review` audit；`settlement.settleMatch` 返回 `MATCH_NEEDS_REVIEW` 并阻止自动结算。
- `admin.retrySettlement` 只委托 `settlement.settleMatch` 补跑未结算 prediction，不直接写 reward 或 inventory。
- `reward_reissue` / `rollback_settlement` 只写 audit 和 compensation record，不绕过 rewards、settlements、inventories 幂等规则。
- 本地回归已新增 W0-04 检查；`node tools/test/mvp-regression.mjs` 当前基准为 31/31 Pass。
- CloudBase live smoke 未运行，归 W0-01 覆盖。

涉及文件：

- `cloudbase/functions/admin/index.js`
- `cloudbase/functions/admin/w0-04-admin-settlement-ops.test.mjs`
- `cloudbase/functions/settlement/index.js`
- `docs/api/admin-tools.md`
- `docs/architecture/settlement.md`
- `tools/test/mvp-regression.mjs`
- `tools/test/mvp-regression.manifest.test.mjs`
- `tools/seed/t08-admin-settlement.test.mjs`

### W0-05 Current Worktree Intake

**目标：** 复核当前工作区已有的 `poster/admin/pk/social/mvp-regression` 相关未提交代码，判定归属 W0/W2/W3 或退回返工。

**写入范围：** 只写报告到 `docs/plans/v1-launch-product-plan.md` 或 `docs/plans/mvp-test-plan.md`；代码由对应任务 owner 继续处理。

**验收：**

- 列出每个未提交代码文件所属任务 ID、当前测试、是否可合并。
- 不覆盖其他 subagent 的代码。

#### W0-05 Intake 记录（2026-05-17）

当前结论：

- `git status --short --untracked-files=all` 中没有 `cloudbase/functions/admin`、`cloudbase/functions/pk`、`cloudbase/functions/social`、`cloudbase/functions/poster`、`tools/test` 的未提交代码差异；这些目标目录当前相对 `HEAD` 为 clean。
- 本地 `main` 相对 `origin/main` 领先 2 个提交；其中 `origin/main..HEAD` 已包含 `admin/pk/social/poster/mvp-regression` 代码增量。为避免重复派单，本次把这些本地已提交但尚未同步到远端的代码也纳入归属盘点。
- 当前 dirty worktree 另有 `AGENTS.md`、进度/运营文档、`docs/plans/mvp-test-plan.md`、`docs/plans/v1-launch-product-plan.md` 和 `client/settings/v2/packages/information.json`；除本 W0-05 允许写入的两个计划文件外，其余文件本次不改动。
- 未发现未合并冲突文件；`git diff --check` 和目标代码 delta 的 `git diff --check origin/main..HEAD -- cloudbase/functions/admin cloudbase/functions/pk cloudbase/functions/social cloudbase/functions/poster tools/test` 均无输出。

本次验证结果：

- `node tools/test/mvp-regression.manifest.test.mjs`：Pass。
- `node tools/test/mvp-regression.mjs`：30/30 Pass，覆盖 `admin_compensation`、`poster_runtime`、`group_context`、`pk_opponents`。
- `git ls-files -m -o --exclude-standard cloudbase/functions/admin cloudbase/functions/pk cloudbase/functions/social cloudbase/functions/poster tools/test`：无输出，确认目标代码目录没有未提交 dirty 文件。

| 文件 | 当前状态 | 归属 Wave / 任务 | 当前测试 | 是否可继续 | 冲突与注意点 |
| --- | --- | --- | --- | --- | --- |
| `cloudbase/functions/admin/index.js` | W0-04 已接管并完成本地验收 | W0-04 Admin Settlement Ops；后续关联 W0-01 live smoke、W3-03 Disaster Paths & Compensation | `W0-04`、`M18:admin-compensation`、`node tools/test/mvp-regression.mjs` | 本地可继续；live 行为待 W0-01 验证 | 无 Git 冲突；重点关注真实集合权限、审计集合索引和 requestId 追踪 |
| `cloudbase/functions/admin/m18-compensation-audit.test.mjs` | W0-04 已接管并完成本地验收 | W0-04 Admin Settlement Ops | `npm exec --yes --package=tsx -- tsx cloudbase/functions/admin/m18-compensation-audit.test.mjs` | 保留为补偿审计回归用例 | 无 Git 冲突；测试名仍沿用 M18 历史口径 |
| `cloudbase/functions/poster/index.js` | 本地已提交，未同步远端；当前 worktree clean | W2-01 Runtime Poster Generate/Save/Share | `M08`、`M18:poster-runtime`、`node tools/test/mvp-regression.mjs` | 可继续，作为 W2-01 后端起点 | 无 Git 冲突；目前偏云函数 render/save/meta，客户端保存/分享入口仍需 W2-01 补齐 |
| `cloudbase/functions/poster/m18-poster-runtime.test.mjs` | 本地已提交，未同步远端；当前 worktree clean | W2-01 Runtime Poster Generate/Save/Share | `npm exec --yes --package=tsx -- tsx cloudbase/functions/poster/m18-poster-runtime.test.mjs` | 可继续，纳入 W2-01 测试清单 | 无 Git 冲突；需在 W2-01 继续覆盖失败文案和真实素材降级 |
| `cloudbase/functions/social/index.js` | 本地已提交，未同步远端；当前 worktree clean | W2-02 Real Group Context With Fallback | `M09`、`M18:group-context`、`node tools/test/mvp-regression.mjs` | 可继续，作为 W2-02 后端起点 | 无 Git 冲突；客户端 `shareTicket` 接入、解密失败路径展示和过期策略仍需 W2-02 owner 复核 |
| `cloudbase/functions/social/m18-group-context.test.mjs` | 本地已提交，未同步远端；当前 worktree clean | W2-02 Real Group Context With Fallback | `npm exec --yes --package=tsx -- tsx cloudbase/functions/social/m18-group-context.test.mjs` | 可继续，纳入 W2-02 测试清单 | 无 Git 冲突；不得加入分享得奖励或强分享口径 |
| `cloudbase/functions/pk/index.js` | 本地已提交，未同步远端；当前 worktree clean | W2-03 PK Opponent Candidates | `M10`、`M18:pk-opponents`、`node tools/test/mvp-regression.mjs` | 可继续，作为 W2-03 后端起点 | 无 Git 冲突；当前只补候选读取，不代表实时 PK 或客户端胜负逻辑 |
| `cloudbase/functions/pk/m18-pk-opponents.test.mjs` | 本地已提交，未同步远端；当前 worktree clean | W2-03 PK Opponent Candidates | `npm exec --yes --package=tsx -- tsx cloudbase/functions/pk/m18-pk-opponents.test.mjs` | 可继续，纳入 W2-03 测试清单 | 无 Git 冲突；需保留无好友链时的 AI/榜单兜底 |
| `tools/test/mvp-regression.mjs` | W0-04 后已更新 | W0-05 测试盘点；W4-02 Launch RC Checklist；覆盖 W0-04、W2-01、W2-02、W2-03 | `node tools/test/mvp-regression.mjs`、`node tools/test/mvp-regression.manifest.test.mjs` | 可继续；当前配置为 31 项检查 | 无 Git 冲突；后续任务新增检查时必须同步 manifest 和测试计划 |
| `tools/test/mvp-regression.manifest.test.mjs` | 本地已提交，未同步远端；当前 worktree clean | W0-05 测试盘点；W4-02 Launch RC Checklist | `node tools/test/mvp-regression.manifest.test.mjs` | 可继续，作为回归 manifest 自检 | 无 Git 冲突；新增 coverage tag 会影响 RC 门禁，后续任务新增检查时必须同步本文件和测试计划 |

范围外 dirty 文件处理：

| 文件 | 建议归属 | 本次处理 | 冲突与注意点 |
| --- | --- | --- | --- |
| `client/settings/v2/packages/information.json` | UX Game-Feel GUI Review 或 W4-01 Build Matrix | 不修改 | 该文件启用了 Cocos custom/remove splash 表单 SID，可能影响构建/审核口径；不要和 W0-05 文档盘点混合合入，需 owner 确认 |
| `AGENTS.md`、`docs/project-progress-board.md`、`docs/subagent-dispatch-quickstart.md`、`docs/plans/mvp-completion-plan.md`、`ops/playtest/**` | 计划迁移与 M17 运营线 | 不修改 | 不属于 W0-05 写入范围；保留给对应 owner 或主线程统一收口 |

下一步派单顺序建议：

1. W0-01 CloudBase Live Smoke & Indexes：验证真实集合、索引、事务和权限，特别关注新增 admin audit、needs_review guard、retrySettlement、补发/回滚审计、`posterMetas` 及社交/PK 读取依赖是否需要索引。
2. W0-02 Data Source Live Sample：补真实赛事字段与 `needs_review` 降级，给 W0-04 的人工复核链路提供真实输入。
3. UX Game-Feel GUI Review：单独按 `ops/release/ux-game-feel-evidence-index.json` 和 `ops/release/ux-game-feel-review-intake-contract.json` 复核 `client/settings/v2/packages/information.json` 和 UX02 Player Home fresh 720x1280 Cocos/WDT 人工视觉；人工材料先运行 `node tools/release/ux-game-feel-review-intake.mjs --validate ops/release/ux-game-feel-review-intake-report.json --output ops/release/ux-game-feel-review-intake-result.json`，并确认不是 `templateOnly` / `draft_template_not_evidence` 或未替换 `<redacted ...>` 占位符，不与 W0-05 合并处理。
4. W2-01、W2-02、W2-03：Wave 0 卡点清完后，分别以当前本地 poster/social/pk 代码为起点继续补客户端入口、失败文案、降级策略和产品文档。

## 5. Wave 1：核心玩法产品化（5/20-5/24）

### W1-01 Core UI Productization

**目标：** 首屏、选角、主页、赛程、比赛详情、预测、领奖、升级统一为正式 720x1280 游戏 UI。

**写入范围：** `client/assets/scripts/app/`、`client/assets/scripts/features/onboarding/`、`client/assets/scripts/features/match/`、`client/assets/scripts/features/player/`、`client/assets/scripts/ui/`、`docs/product/`。

**验收：**

- 无调试型 fallback 文案。
- 加载态、空态、错误态、按钮禁用态齐全。
- `node tools/test/mvp-regression.mjs` 通过。
- Cocos Preview/WDT 720x1280 截图覆盖首屏、赛程、比赛详情、球员主页。

#### W1-01 核心 UI 状态门禁记录（2026-05-18）

当前结论：

- 已新增 `client/assets/scripts/ui/GameUiState.ts`，统一首屏、赛程、比赛详情、预测面板、球员主页、领奖、升级的 loading / empty / error / disabled 文案。
- Onboarding、Match Center、Player Home、Settlement Claim、Resource Allocation 已改为消费共享 `CORE_UI_STATE_COPY`，避免继续散落调试型 fallback 文案。
- 新增 `tools/client-tests/features/app/W1CoreUiProductization.test.mjs`，校验核心 UI 面具备四类状态文案、文案不含 `fallback/debug/placeholder/占位/调试`，并确认运行时 UI 层实际消费共享文案。
- 新增 `tools/client-tests/features/app/W1RuntimeFallbackCopy.test.mjs`，校验 AppBootstrap 赛后分享区与 PosterMvpEntry 兜底分支不再暴露 `mock` / `占位` 玩家可见文案；当前群榜、广告双倍和海报分享兜底均使用首发口径。
- `M04:inventory-ui` 已扩展覆盖 Player Home 外观/装备文案产品化：未知发型/队服不回显内部 ID，装备展示不暴露 `placeholder` 阶段资源语义，基础装备输出正式 `equipment_*_icon_v1` 资源 ID，空装备状态展示“暂无已装装备”。
- 本地回归已新增 `W1-01:core-ui-productization` 与 `W1-01:runtime-fallback-copy` 检查；no-writeback chain 加入后，2026-05-23 完整基准更新为 128/128 Pass。
- 已新增 `ops/release/w1-core-flow-gui-evidence-index.json`、`tools/release/w1-core-flow-gui-evidence-index.test.mjs`、`ops/release/w1-core-flow-review-intake-contract.json` 和 `tools/release/w1-core-flow-review-intake.test.mjs`，把首屏、赛程、比赛详情/预测、领奖、升级和赛后分享区的 fresh Cocos Preview/WDT 720x1280 证据列为 `needs_review`，并要求 no-overlap、tap-target、production-copy 验收点、脱敏采证 playbook 和 manual review intake 校验；`tools/release/w1-core-flow-review-intake.mjs` 现支持 `--validate <review> --output <result>`，可直接校验真实脱敏 Wave 1 GUI review report 并输出 `ops/release/w1-core-flow-review-intake-result.json`；2026-05-20 追加 template skeleton / placeholder fatal guard 和 evidence ref 质量门禁，`templateOnly=true`、`status=draft_template_not_evidence`、未替换 `<redacted ...>` 占位符，或 required evidence ref 缺正确 `sourceType`、`result=accepted`、`rawMediaCommitted=false`，均不能作为 W1 fresh GUI 证据写回候选。

涉及文件：

- `client/assets/scripts/ui/GameUiState.ts`
- `tools/client-tests/features/app/W1CoreUiProductization.test.mjs`
- `tools/client-tests/features/app/W1RuntimeFallbackCopy.test.mjs`
- `client/assets/scripts/app/AppBootstrap.ts`
- `client/assets/scripts/features/social/PosterMvpEntry.ts`
- `client/assets/scripts/features/onboarding/OnboardingPresenter.ts`
- `client/assets/scripts/features/onboarding/OnboardingOptions.ts`
- `client/assets/scripts/features/match/MatchCenterEntry.ts`
- `client/assets/scripts/features/player/PlayerHomeController.ts`
- `client/assets/scripts/features/player/PlayerViewModel.ts`
- `tools/client-tests/features/player/PlayerInventoryViewModel.test.mjs`
- `client/assets/scripts/features/player/ResourceAllocationController.ts`
- `client/assets/scripts/features/settlement/SettlementClaimController.ts`

### W1-02 Prediction State Upgrade

**目标：** 每场比赛清楚展示 L1/L2/L3/SUPER 的可提交、已提交、锁盘、结算中、已结算状态。

**写入范围：** `client/assets/scripts/features/match/`、`client/assets/scripts/features/prediction/`、`docs/product/prediction-flow.md`。

**验收：**

- 特殊事件只根据服务端合同或 feature flag 展示。
- 重复提交、锁盘、非法事件、比赛下线均有中文错误文案。
- 客户端不硬开 MVP/POTM。

#### W1-02 状态模型门禁记录（2026-05-17）

当前结论：

- `MatchDetailViewModel` 已新增 `predictionLevelStates`，统一输出 L1/L2/L3/SUPER 的 `available`、`submitted`、`locked`、`settling`、`settled` 五态。
- Match Center 详情文案和按钮显隐已改为消费 `predictionLevelStates`，后续正式 UI 可直接按状态渲染，不需要重新推导锁盘/提交/结算口径。
- 新增 `getAvailableSpecialEventOptions()`，当前只返回 `clean_sheet`、`red_card`、`late_goal`，测试明确排除 MVP/POTM、点球等未进入 v1.0 自动结算口径的事件。
- 新增 `tools/client-tests/features/match/MatchViewModels.test.mjs`，覆盖可提交、已提交、锁盘、结算中、已结算和特殊事件列表。
- 本地回归已新增 W1-02 检查；`node tools/test/mvp-regression.mjs` 当前基准为 36/36 Pass。
- Cocos/WDT 720x1280 人工截图未补，实际按钮/文本视觉已纳入 `ops/release/w1-core-flow-gui-evidence-index.json` 的 `match_detail_prediction_states` 采证 playbook，仍需 Wave 1 GUI 复核。

涉及文件：

- `client/assets/scripts/features/match/MatchViewModels.ts`
- `client/assets/scripts/features/match/MatchCenterEntry.ts`
- `tools/client-tests/features/match/MatchViewModels.test.mjs`
- `docs/product/prediction-flow.md`

### W1-03 Settlement Reveal & Growth Flow

**目标：** 结算揭晓、奖励领取、训练点分配、属性升级、段位晋升形成连续流程。

**写入范围：** `client/assets/scripts/features/settlement/`、`client/assets/scripts/features/player/`、`docs/product/player-growth.md`。

**验收：**

- 晋升触发轻动效或稳定动效 preset，不只显示调试文本。
- 领奖后 inventory 和训练点刷新，升级后属性/段位刷新。
- 重复领奖显示“奖励已领取”并刷新列表。

#### W1-03 晋升 Moment 门禁记录（2026-05-17）

当前结论：

- 已新增 `toPromotionMomentViewModel()`，把升级返回里的 `promoted=true` 转成可展示的晋升 moment：`段位晋升`、`旧段位 → 新段位`、训练点消耗说明、`promotion_rank_burst_v1` 动效 preset 和 1800ms 时长。
- Player Home fallback UI 已新增 `PromotionMomentBannerLabel`，晋升时显示正式横幅并播放轻量高亮反馈；控制器触发正式 `player_growth_promotion` 事件，供后续动画监听。
- `SettlementClaimViewModel` 已新增下一步 CTA：待领奖显示“领取赛果奖励”，领奖后显示“去分配训练点”，无奖励时显示“等待赛后结算”。
- `SettlementClaimController` 已补重复领奖处理：`REWARD_ALREADY_CLAIMED` 会显示“奖励已领取”，并重新拉取 `settlement.listMine({})` 刷新奖励列表。
- 新增 `tools/client-tests/features/player/ResourceAllocationViewModel.test.mjs`，校验普通升级不展示晋升 moment、晋升 view model 序列化结果不含 `placeholder/debug`、属性图标输出正式 `iconAssetId`、动效 preset 稳定。
- `tools/client-tests/features/settlement/SettlementClaimViewModel.test.mjs` 已覆盖赛后奖励下一步 CTA、重复领奖的 `shouldRefreshRewards=true` 口径，以及训练点分配入口输出正式 `iconAssetId` 而非 placeholder 资源字段。
- 本地回归已新增 W1-03 检查；新增时回归基准为 35/35 Pass，当前完整回归随 W1-02 扩展为 36/36 Pass。
- Cocos/WDT 720x1280 人工截图未补，领奖、升级和晋升 moment 已纳入 `ops/release/w1-core-flow-gui-evidence-index.json` 的 `settlement_claim_reveal` 与 `growth_upgrade_flow` 采证 playbook，仍需随 Wave 1 GUI 复核一起确认实际视觉。

涉及文件：

- `client/assets/scripts/features/player/ResourceAllocationViewModel.ts`
- `client/assets/scripts/features/player/ResourceAllocationController.ts`
- `client/assets/scripts/features/player/PlayerHomeController.ts`
- `client/assets/scripts/features/settlement/SettlementClaimViewModel.ts`
- `client/assets/scripts/features/settlement/SettlementClaimController.ts`
- `tools/client-tests/features/player/ResourceAllocationViewModel.test.mjs`
- `tools/client-tests/features/settlement/SettlementClaimViewModel.test.mjs`
- `tools/client-tests/features/app/M15GuiEntrypoints.test.mjs`
- `docs/product/player-growth.md`

#### UX Game-Feel Evidence Gate 记录（2026-05-18）

当前结论：

- 新增 `ops/release/ux-game-feel-evidence-index.json`，把 UX02 必看的 Onboarding、Match Center、Match Detail、Player Home、Settlement Claim、Growth Upgrade、Poster/Share Entry、Feature Flags Review 拆成可机检证据面。
- 索引明确复用 UX01/M15 的 portrait 基线，但不把旧 Player Home 截图当作 UX02 game-feel 通过证据；`player_home_game_feel` 当前为 `needs_review`。
- 缺失项为 fresh Cocos Preview 720x1280 Player Home game-feel 截图、fresh WDT 720x1280 Player Home 截图或录屏、UX owner sign-off，以及 `client/settings/v2/packages/information.json` 发布 owner 确认。
- `client/settings/v2/packages/information.json` 已由 `UX-GUI:game-feel-evidence` 自动读取当前状态：customSplash/removeSplash 均为 `enable=true`、`complete=false`，release 索引只记录表单 host 与 SID 脱敏状态，不写入原始 `sid` 链接；发布 owner 仍需在 Cocos Creator release UI 确认。
- 2026-05-18 已为 `player_home_game_feel` 和 Cocos information profile owner 确认补齐 `collectionPlaybook`：包含 Cocos Preview/WDT 720x1280 采证步骤、只记录 evidence id / 平台 / viewport / owner 结论、禁止提交原始截图/录屏和原始 SID URL，并写明无法采证时的降级决策。
- 新增 `tools/release/ux-game-feel-evidence-index.test.mjs`，校验证据索引不引用 `ops/playtest/**/evidence/` 原始文件、不包含私密身份/凭据/合规禁词，并确保未通过项列出 `missingEvidence` 和采证 playbook。
- 新增 `ops/release/ux-game-feel-review-intake-contract.json` 和 `tools/release/ux-game-feel-review-intake.test.mjs`，用于验证人工复核记录在写回 evidence index 前是否包含 fresh Cocos/WDT 720x1280 evidence id、UX owner sign-off、Cocos information profile release-owner 确认、必查 visual checks，并拒绝 template skeleton、未替换 `<redacted ...>` 占位符、原始截图/录屏路径或未脱敏 SID URL；2026-05-20 追加 evidence ref 质量门禁，required evidence ref 必须带正确 `sourceType`、`result=accepted` 和 `rawMediaCommitted=false`；`tools/release/ux-game-feel-review-intake.mjs` 现支持 `--validate <review> --output <result>`，可直接校验真实脱敏 UX review report 并输出 `ops/release/ux-game-feel-review-intake-result.json`。
- 2026-05-22 追加 GUI review fresh cutoff：`ops/release/w1-core-flow-review-intake-contract.json` 与 `ops/release/ux-game-feel-review-intake-contract.json` 都要求真实人工 report 带 `reviewedAt` 且不早于 `freshReviewNotBefore=2026-05-22T00:00:00+08:00`；`ops/release/v1-launch-gui-evidence-preflight.json`、`ops/release/v1-launch-gui-owner-checklist.json` 和 `ops/release/v1-launch-gui-review-draft-pack.json` 也会把该 cutoff 透出给 E owner 填报；旧版或 stale report 会被拒绝为 `blocked_unsafe_review_record`，不能写回 W1/UX GUI evidence index。
- 本地回归已新增 `UX-GUI:game-feel-evidence` 和 `UX-GUI:game-feel-review-intake` 检查；no-writeback chain 加入后，2026-05-23 完整基准更新为 128/128 Pass。

涉及文件：

- `ops/release/ux-game-feel-evidence-index.json`
- `tools/release/ux-game-feel-evidence-index.test.mjs`
- `ops/release/ux-game-feel-review-intake-contract.json`
- `tools/release/ux-game-feel-review-intake.mjs`
- `tools/release/ux-game-feel-review-intake.test.mjs`
- `tools/test/mvp-regression.mjs`
- `tools/test/mvp-regression.manifest.test.mjs`

## 6. Wave 2：社交传播产品化（5/25-5/30）

### W2-01 Runtime Poster Generate/Save/Share

**目标：** 晋升卡、神预测卡、PK 战报从 JSON/SVG 预览升级为游戏内可生成、可保存、可分享图片。

**写入范围：** `cloudbase/functions/poster/`、`client/assets/scripts/features/social/`、`tools/poster-preview/`、`docs/product/social-v1.md`、`docs/api/cloud-functions.md`。

**验收：**

- 保持现有三类模板字段合同。
- 输出可分享图片路径和 `posterMeta`。
- 海报失败有可理解文案和重试/稍后生成方案。
- 素材走 `art-social` 分包或明确本地占位。

#### W2-01 客户端运行时海报门禁记录（2026-05-18）

当前结论：

- `PosterMvpEntry` 已从纯占位分享升级为优先调用 `poster.renderConfig -> poster.savePosterMeta -> platform.saveImageToPhotosAlbum -> platform.shareAppMessage`。
- `ApiClient`、`MockApiClient`、`CloudBaseApiClient` 已补 `poster.renderConfig` 和 `poster.savePosterMeta` 接口；Mock 路径返回稳定 `imagePath`、`posterMeta` 和 `sharePayload`。
- 新增 `PosterRuntimeFlow`，统一生成、保存、重复保存幂等、分享 payload 和错误文案。
- 三类海报和 PK 战报继续保留 `miniProgramCodePlaceholder` 字段名作为合同，但玩家可见值已统一为“扫码回到夏日足球杯”；`M08` 预览与 `W2-01:poster-runtime-flow` 均禁止 copy/sample/html 中出现“占位”。
- `poster.savePosterMeta` 失败时客户端展示“海报暂时保存失败，请稍后重试”，不会透出 `posterMetas` 或底层异常文本。
- 本地回归已新增 `W2-01:poster-runtime-flow` 检查；2026-05-18 已运行 `node tools/test/mvp-regression.mjs`，当时基准为 52/52 Pass。

#### W2-01 平台保存相册门禁记录（2026-05-18）

当前结论：

- `PlatformAdapter` 已补 `saveImageToPhotosAlbum(imagePath)` 可选能力；微信环境由 `CocosPlatformAdapter` 调用 `wx.saveImageToPhotosAlbum`，编辑器/浏览器稳定返回不支持。
- `PosterRuntimeFlow.savePosterImageToAlbum()` 统一处理保存成功、不支持、授权拒绝和平台失败；错误文案固定为用户可理解文本，不暴露底层异常或 `cloud://` 图片路径。
- `PosterMvpEntry` 运行时海报成功生成并保存元数据后，会先尝试保存到相册，再继续发起 `shareAppMessage`；保存相册失败不阻塞分享。
- `W2-01:poster-runtime-flow` 已扩展覆盖平台保存成功、不支持、失败脱敏和分享 payload。真实微信开发者工具/真机保存到相册截图或录屏仍需在 RC GUI 阶段补证据。

涉及文件：

- `client/assets/scripts/features/social/PosterRuntimeFlow.ts`
- `client/assets/scripts/features/social/PosterMvpEntry.ts`
- `tools/client-tests/features/social/PosterRuntimeFlow.test.mjs`
- `client/assets/scripts/services/api/ApiClient.ts`
- `client/assets/scripts/services/api/ApiTypes.ts`
- `client/assets/scripts/services/api/MockApiClient.ts`
- `client/assets/scripts/services/api/CloudBaseApiClient.ts`

### W2-02 Real Group Context With Fallback

**目标：** 群预测支持真实微信分享回流；shareTicket 解密失败时稳定降级到 mock key，用户路径不变。

**写入范围：** `cloudbase/functions/social/`、`client/assets/scripts/features/social/`、`docs/product/social-v1.md`、`docs/api/cloud-functions.md`。

**验收：**

- 新增 `resolveGroupContext` 或等价合同。
- 不做分享得奖励。
- sourceGroupKey 可追溯来源和过期策略。

#### W2-02 客户端群上下文运行时门禁记录（2026-05-18）

当前结论：

- 后端 `social.resolveGroupContext` 保留 `wechat_group`、`provided`、`mock` 三种来源模式；真实解密不可用或缺字段时返回稳定 fallback。
- 新增客户端 `GroupContextRuntime`，当 launch query 为 `source=group_prediction_card` 且包含 `matchId` 时，会优先调用 `social.resolveGroupContext`。
- `PlatformAdapter` 已补 `getShareInfo(shareTicket)` 可选能力；微信环境由 `CocosPlatformAdapter` 调用 `wx.getShareInfo` 获取 `encryptedData` 和 `iv`，再交给 `social.resolveGroupContext`。
- 当平台已拿到 `encryptedData/iv` 时，客户端不会把 query 里的 mock/provided `sourceGroupKey` 一起提交给后端，避免抢先走 provided fallback 而绕过真实群解密。
- 服务端已补 AES-128-CBC 解密门禁：`social.resolveGroupContext` 可使用服务端 `wechatSessions.openid` 对应的 session key 解密 `encryptedData/iv`，从 `openGId` 派生不可逆 `sourceGroupKey`；客户端请求不接受 session key。
- 索引清单已补 `wechatSessions.openid` 唯一索引和 `wechatSessions.updatedAt` 普通索引，供 W0-01 live smoke 创建/验证。
- `shareTicket` 解密不可用时降级到 `mock_group_summer_cup`；后端调用失败时优先保留合法 query `sourceGroupKey`，否则同样降级到 mock key，用户仍进入同一场比赛详情。
- `AppBootstrap` 和 `GroupPredictionMvpEntry` 已接入运行时解析；从群卡回流后提交预测会继续透传解析后的 `sourceGroupKey`。
- 本地回归已扩展 `W2-02:group-context-runtime` 检查，覆盖 `shareTicket -> wx.getShareInfo -> encryptedData/iv -> social.resolveGroupContext`，以及后端失败、无群信息和非群分享路径。
- 本地回归已新增 `W2-02:group-rank-runtime-flow`，覆盖群榜 TOP3 展示、分享 payload 不含奖励、空态文案和群榜失败文案脱敏；`GroupPredictionMvpEntry.refreshGroupRank()` 失败时不再透传服务端 `response.message`。
- `auth.login` 已补服务端实现，会接收客户端传来的 `wx.login` code，并在服务端 code2Session 成功或云函数上下文提供 session key 时刷新 `wechatSessions`；响应不返回 session key。
- 本地回归已新增 `W2-02:auth-session` 检查，覆盖 `users` 创建/更新、`wechatSessions` 创建/刷新、`getProfile` 返回本人球员/库存，以及无 session key 时不写会话集合。
- W0-01 live preflight 已把 `W2-02:auth-session` 纳入必跑本地门禁，并把 `auth.login + social.resolveGroupContext + users/wechatSessions` 列入 live coverage；W4-02 RC checklist 已新增 `RC-P1-006` 跟踪真实 code2Session 和群解密证据。
- 真实微信群标识解密仍需 `WECHAT_APPID` / `WECHAT_APP_SECRET` 和 CloudBase live 环境补跑 code2Session、`wechatSessions` 写入、WDT/真机回流证据；当前 mock/provided fallback 路径不受影响。

涉及文件：

- `client/assets/scripts/features/social/GroupContextRuntime.ts`
- `client/assets/scripts/features/social/GroupPredictionMvpEntry.ts`
- `client/assets/scripts/app/AppBootstrap.ts`
- `client/assets/scripts/services/platform/PlatformAdapter.ts`
- `client/assets/scripts/services/platform/CocosPlatformAdapter.ts`
- `client/assets/scripts/services/api/ApiClient.ts`
- `client/assets/scripts/services/api/ApiTypes.ts`
- `client/assets/scripts/services/api/MockApiClient.ts`
- `client/assets/scripts/services/api/CloudBaseApiClient.ts`
- `tools/client-tests/features/social/GroupContextRuntime.test.mjs`
- `cloudbase/functions/social/index.js`
- `cloudbase/functions/social/m18-group-context.test.mjs`
- `cloudbase/functions/auth/index.js`
- `cloudbase/functions/auth/w2-02-auth-session.test.mjs`
- `cloudbase/database/m05-indexes.json`

### W2-03 PK Opponent Candidates

**目标：** 在 `pk.simulate` 外补对手候选读取能力，候选来自群榜、全服榜或最近互动。

**写入范围：** `cloudbase/functions/pk/`、`client/assets/scripts/features/social/`、`docs/product/social-v1.md`。

**验收：**

- 没有微信好友链时仍能推荐 AI/榜单对手。
- 客户端只展示战报和海报，不自行决定胜负。

#### W2-03 客户端 PK 对手候选门禁记录（2026-05-18）

当前结论：

- 后端 `pk.listOpponentCandidates` 继续作为候选来源，优先同一群预测入口，其次全服榜单/AI 练习候选；没有微信好友链时仍能返回可用推荐。
- 新增客户端 `FriendPkOpponentFlow`，负责把候选 DTO 转成可展示行、选择默认候选，并调用 `pk.simulate` 生成战报。
- `FriendPkOpponentFlow` 已新增 `toFriendPkOpponentSceneViewModel()`，把候选列表产品化为“好友 PK”场景标题、候选选择按钮、主按钮“发起 PK 战报”和次按钮“换一批对手”；空态会禁用主按钮，不展示客户端侧胜负判断。
- `ApiClient`、`MockApiClient`、`CloudBaseApiClient` 已新增 `pk.listOpponentCandidates` / `pk.simulate`；Mock 路径可稳定返回群内、全服和 AI 候选。
- `FriendPkMvpEntry` 已补 `loadOpponentCandidates()`、`selectOpponent()`、`simulateWithSelectedOpponent()`，并在 fallback UI 中展示候选选择和 PK 战报按钮；客户端只提交选中候选 ID，比分、胜负和事件仍以后端 `pk.simulate` 为准。
- 客户端 PK 失败文案已收敛为“PK 战报生成失败，请稍后重试”，不会向玩家暴露 `simulate`、堆栈或“模拟失败”等底层信息。
- `AppBootstrap` 赛后分享区已新增 `FriendPkRoot` / `FriendPkMvpRoot`、`FriendPkRefreshButton` 和 `FriendPkButton`，并接入 `pk.enabled` 远程开关；review 关闭，gray/production 默认开启且可远程关闭。
- 本地回归已新增 `W2-03:pk-opponent-flow` 检查；2026-05-18 已运行 `node tools/test/mvp-regression.mjs`，当前基准为 54/54 Pass。
- 已新增 `ops/release/w2-03-pk-gui-evidence-index.json`、`tools/release/w2-03-pk-gui-evidence-index.test.mjs`、`ops/release/w2-03-pk-gui-review-intake-contract.json`、`tools/release/w2-03-pk-gui-review-intake.test.mjs` 和真实 `--validate` CLI，要求 PK 入口、候选选择、换一批/空态/失败、服务端战报生成的 fresh Cocos Preview/WDT 720x1280 证据写回前先运行 `node tools/release/w2-03-pk-gui-review-intake.mjs --validate ops/release/w2-03-pk-gui-review-intake-report.json --output ops/release/w2-03-pk-gui-review-intake-result.json` 输出 `ops/release/w2-03-pk-gui-review-intake-result.json`，并校验 no-overlap、tap-target、production-copy、server-generated battle report、`pk.enabled` fallback、template skeleton / placeholder 和脱敏规则。
- 正式场景按钮模型和 App 入口已进入客户端 fallback UI；真实 Cocos/WDT 手点、触控布局和候选选择视觉证据仍需按 `ops/release/w2-03-pk-gui-evidence-index.json` 补跑。

涉及文件：

- `client/assets/scripts/features/social/FriendPkOpponentFlow.ts`
- `client/assets/scripts/features/social/FriendPkMvpEntry.ts`
- `client/assets/scripts/services/api/ApiClient.ts`
- `client/assets/scripts/services/api/ApiTypes.ts`
- `client/assets/scripts/services/api/MockApiClient.ts`
- `client/assets/scripts/services/api/CloudBaseApiClient.ts`
- `tools/client-tests/features/social/FriendPkOpponentFlow.test.mjs`

### W2-04 Leaderboard Cached Recalculation

**目标：** 固化 `leaderboard.recalculateDaily` 定时缓存，全服段位榜和预测分榜可用。

**写入范围：** `cloudbase/functions/leaderboard/`、`cloudbase/database/`、`client/assets/scripts/features/social/`、`client/assets/scripts/services/api/`、`client/assets/scripts/app/`、`docs/architecture/database.md`、`docs/product/social-v1.md`。

**验收：**

- 客户端只读服务端榜单。
- 好友/战队榜未就绪时显示明确降级文案。
- 异常分数进入过滤/复核。

#### W2-04 定时缓存门禁记录（2026-05-18）

当前结论：

- `leaderboard.recalculateDailyAll` 已新增为系统/admin 专用入口，可一次性重算并缓存全服 `rankScore` 与 `predictionScore` 每日榜。
- `leaderboard.getDaily` 继续只读服务端榜单；当缓存存在时返回 `rankSource="cached_daily"`，不会因为后续源数据变化在客户端侧伪造名次。
- 好友榜/战队榜仍返回 `mock_unavailable` 与正式降级文案，不伪造关系链；战队榜玩家文案已从阶段占位口径收敛为“战队榜暂未开放，先看全服每日榜”。
- `ApiClient`、`MockApiClient`、`CloudBaseApiClient` 已补 `leaderboard.getDaily` 客户端合同；`AppBootstrap` 赛后分享区已新增 `LeaderboardRoot` / `LeaderboardMvpRoot`、`LeaderboardButton` 和 `LeaderboardPredictionButton`，分别读取全服段位分每日榜和预测分每日榜。
- 客户端 `LeaderboardViewModel` 已补运行时展示门禁：好友/战队未开放时显示明确降级文案，榜单失败统一展示“榜单暂时加载失败，请稍后再试；预测和成长流程不受影响”，不透传 `mock`、`MVP`、集合名、堆栈或调试信息。
- `leaderboard.enabled` 继续控制榜单入口显隐：review 默认关闭，gray/production 默认开启且可远程关闭；`M15:gui-entrypoints` 已覆盖动态 fallback 节点显隐。
- 赛后分享区布局已抽出 `PostMatchShareBandLayout` 纯模型，`W2-GUI:post-match-share-band-layout` 机检 poster、群榜、PK、每日榜、广告和订阅提醒入口在 720x1280 fallback 布局内不越界、不重叠。
- 新增 `cloudbase/functions/leaderboard/w2-04-cached-recalculation.test.mjs`，覆盖双榜定时缓存、缓存读取、普通用户不能触发重算。
- 本地回归已新增 `W2-04:leaderboard-cache` 检查；`node tools/test/mvp-regression.mjs` 当前基准为 43/43 Pass。
- 2026-05-18 追加客户端入口、W2-GUI 布局门禁和榜单运行时文案门禁后，已运行 `M15:gui-entrypoints`、`W2-04:leaderboard-cache`、`W2-04:leaderboard-runtime-flow`、`M13`、`W0-03`、`W4-01`、client/shared typecheck 和完整 `node tools/test/mvp-regression.mjs`；当时完整基准随 W2-05 订阅运行态门禁更新为 71/71 Pass，no-writeback chain 加入后当前基准为 128/128 Pass。
- 真实 staging 定时任务、`leaderboards` 集合索引和 WDT/真机榜单手点证据仍归 W0-01/W4-02 live evidence 补齐。

### W2-05 Subscribe Settlement Reminder Placeholder

**目标：** 订阅消息只做“赛后结算提醒”技术占位，模板未获批时入口隐藏。

**写入范围：** `cloudbase/functions/subscribe/`、`client/assets/scripts/`、`docs/api/cloud-functions.md`、`ops/compliance/README.md`。

**验收：**

- 模板 ID 缺失时入口隐藏。
- 用户未授权时不反复打扰。

#### W2-05 订阅提醒占位与运行态门禁记录（2026-05-18）

当前结论：

- `config.getClientConfig` 已新增 `subscribe.enabled` 和 `subscribe.settlementReminder`；支付/通行证仍强制关闭，订阅提醒可被远程关闭。
- `subscribe.getSettlementReminderConfig` 在模板 ID 缺失时返回 `available=false`、`templateStatus="missing"`、`hiddenReason="template_missing"`，客户端入口隐藏。
- `subscribe.recordSettlementReminderPreference` 只记录授权偏好占位；用户拒绝时返回 `shouldRequestAgain=false` 和“已关闭赛后提醒，不再打扰”。
- 新增 `toSettlementReminderSubscribeViewModel()`，模板缺失或开关关闭时隐藏入口；用户拒绝后不再触发授权请求。
- 新增 `SettlementReminderSubscribeFlow`，模板就绪时调用 `platform.requestSubscribeMessage(templateId)`，再把 `authorized/denied` 写回 `subscribe.recordSettlementReminderPreference`；平台失败或服务端失败只展示“赛后提醒暂时无法开启，请稍后再试”，不透传模板 ID、底层接口名或堆栈。
- `CocosPlatformAdapter` 已接入 `wx.requestSubscribeMessage`；`accept/acceptWithAudio` 记为 authorized，其余拒绝、封禁或过滤状态记为 denied。
- `AppBootstrap` 赛后分享区新增 `SubscribeReminderRoot` / `SettlementReminderButton` 运行入口，入口继续受 `subscribe.enabled`、模板状态和 `getClosedFeatureEntryNodeNames()` 控制；模板缺失或审核中时隐藏。
- `PostMatchShareBandLayout` 已为订阅提醒预留稳定 slot，`W2-GUI:post-match-share-band-layout` 覆盖海报、群榜、PK、每日榜、广告和订阅提醒在 720x1280 fallback 布局中不越界、不重叠。
- 本地回归已新增 `W2-05:subscribe-placeholder`、`W2-05:subscribe-view-model` 和 `W2-05:subscribe-runtime-flow` 检查；2026-05-18 已运行 `node tools/test/mvp-regression.mjs`，当时完整基准更新为 71/71 Pass，no-writeback chain 加入后当前基准为 128/128 Pass。

涉及文件：

- `cloudbase/functions/subscribe/index.js`
- `cloudbase/functions/subscribe/w2-05-subscribe-placeholder.test.mjs`
- `client/assets/scripts/features/subscribe/SettlementReminderSubscribeViewModel.ts`
- `client/assets/scripts/features/subscribe/SettlementReminderSubscribeFlow.ts`
- `tools/client-tests/features/subscribe/SettlementReminderSubscribeViewModel.test.mjs`
- `tools/client-tests/features/subscribe/SettlementReminderRuntimeFlow.test.mjs`
- `client/assets/scripts/services/api/ApiClient.ts`
- `client/assets/scripts/services/api/ApiTypes.ts`
- `client/assets/scripts/services/platform/PlatformAdapter.ts`
- `client/assets/scripts/services/platform/CocosPlatformAdapter.ts`
- `client/assets/scripts/app/AppBootstrap.ts`
- `client/assets/scripts/app/PostMatchShareBandLayout.ts`
- `cloudbase/functions/config/client-config-presets.json`

## 7. Wave 3：上线级稳定性与风控（5/31-6/04）

### W3-01 Anti-Cheat & Server Guards

**目标：** 服务端保护锁盘、重复提交、结算、领奖、广告、升级、排行榜、昵称内容安全。

**验收：** 所有关键操作有服务端校验、幂等键、异常日志和用户可理解错误文案。

#### W3-01 排行榜异常分数门禁记录（2026-05-17）

当前结论：

- `leaderboard.recalculateDaily` 已对全服 `rankScore` 和 `predictionScore` 做服务端异常分过滤。
- `rankScore > 20000` 或当日 `predictionScore > 1000` 不进入榜单 `entries`，而是进入 `reviewItems`，并累加 `filteredCount`。
- 新增 `cloudbase/functions/leaderboard/w3-01-leaderboard-guards.test.mjs`，覆盖异常段位分和异常预测分不会成为榜首，且会留下复核摘要。
- 榜单公开昵称/球员名已增加内容安全过滤：命中 FIFA/World Cup/官方赛事/IP、真实球星或博彩类禁用表达时，用 `夏日球员N` 降级展示，不返回头像 URL，并在 `reviewItems` 写 `profile_text_forbidden`。
- `player.upgrade` 已增加服务端状态守卫：负属性、越界属性、负训练点、越界段位分，或升级后段位分越界，会返回 `PLAYER_STATE_INVALID`，不扣资源、不改属性，并写入 `securityReviewLogs`。
- 新增 `cloudbase/functions/player/w3-01-player-upgrade-guards.test.mjs`，覆盖异常属性、异常训练点、异常段位分和升级后段位分越界。
- `match.getDetail` 与 `prediction.submit` 已统一使用服务端比赛状态守卫：仅 `scheduled` 且未锁盘可提交。若 `live`、`finished`、`settled`、`cancelled`、`postponed` 或数据源 `needs_review` 仍被客户端强行提交，返回 `MATCH_LOCKED`，不写 prediction，并写入 `securityReviewLogs` 的 `prediction_submit_guard`。
- 新增 `cloudbase/functions/prediction/w3-01-prediction-submit-guards.test.mjs`，覆盖非 scheduled 比赛不展示可提交、强行提交被拒绝且记录安全复核日志。
- 本地回归已新增 `W3-01:leaderboard-guards`、`W3-01:player-upgrade-guards` 与 `W3-01:prediction-submit-guards` 检查；2026-05-18 已运行 `node tools/test/mvp-regression.mjs`，当前基准为 58/58 Pass。
- 仍需后续 live smoke 验证真实 `leaderboards` 集合索引、定时重算和复核记录运营链路。

### W3-02 Telemetry Completion

**目标：** 补齐启动、选角、赛程、预测、锁盘失败、结算、领奖、升级、海报、群回流、PK、榜单、广告完整观看、关键错误事件。

**验收：** payload 白名单无手机号、真实姓名、位置、完整群名、原始头像 URL 等敏感字段。

#### W3-02 事件合同与运行时 hook 门禁记录（2026-05-17）

当前结论：

- `TelemetryService` 已补齐 W3 事件合同：`app_started`、`schedule_viewed`、`poster_generated`、`group_share_opened`、`pk_report_viewed`、`leaderboard_viewed`、`rewarded_video_completed`、`critical_error`。
- 新增事件全部走事件级字段白名单；群回流只允许 `sourceGroupKey`，不允许完整群名；海报/榜单不允许原始头像 URL；关键错误不允许 stack、手机号、openid。
- 新增 `tools/client-tests/services/telemetry/TelemetryCoverage.test.mjs`，覆盖 W3 事件存在性和敏感字段过滤。
- 新增 `tools/client-tests/features/telemetry/W3RuntimeTelemetryHooks.test.mjs`，覆盖启动、赛程、海报、群回流、PK、榜单、广告完整观看、领奖、关键错误的 helper payload 和源码接线门禁。
- `settlement.settleMatch` 已接入 `settlement_triggered` telemetry POC，新增 `cloudbase/functions/settlement/w3-02-settlement-telemetry.test.mjs` 覆盖首次结算和重复触发幂等计数。
- `telemetry.log` 云函数已同步支持 W3 新事件，避免从 mock transport 切到云函数时拒绝新事件。
- 新增 `ops/release/w3-02-telemetry-live-evidence-index.json`，把 telemetry live 落库、TTL/保留周期、导出权限、WDT 可见性和 live 隐私样例拆成可机检证据项；当前状态为 `blocked_live_evidence`，本地门禁均为 `pass`，live 项仍列入 `missingEvidence`。
- 2026-05-18 已为所有未通过 live requirement 补齐 `collectionPlaybook`：包含操作步骤、只记录 evidence id / requestId 摘要 / owner 结论、禁止提交原始 telemetry payload，并写明无法采证时的发布降级决策。
- 新增 `ops/release/w3-02-telemetry-live-review-intake-contract.json` 和 `tools/release/w3-02-telemetry-live-review-intake.test.mjs`，要求 5 个 telemetry live requirement 的人工 review 在写回 evidence index 前先运行 `node tools/release/w3-02-telemetry-live-review-intake.mjs --validate ops/release/w3-02-telemetry-live-review-intake-report.json --output ops/release/w3-02-telemetry-live-review-intake-result.json` 输出 `ops/release/w3-02-telemetry-live-review-intake-result.json`，并校验缺失 evidence key、owner conclusion、redactionVerified、WDT 720x1280 viewport、template skeleton / placeholder、原始 payload 不入库和私密字段脱敏；`templateOnly=true`、`status=draft_template_not_evidence` 或未替换 `<redacted ...>` 占位符不能作为 telemetry live evidence 写回候选。
- 新增 `tools/release/w3-02-telemetry-live-evidence-index.test.mjs`，校验证据索引覆盖本地门禁、live 必查项、owner/dueAt/降级口径、采证 playbook，并禁止原始证据路径、私密身份和凭据。
- 本地回归已新增 W3-02 runtime、settlement、telemetry live evidence 和 telemetry live review intake 检查；no-writeback chain 加入后，2026-05-23 完整基准更新为 128/128 Pass。
- 仍需后续按 playbook live 验证 telemetry 落库、TTL/保留周期、导出权限、Cocos/WDT 手点可见性和 live 隐私样例；这些缺口现由 `ops/release/w3-02-telemetry-live-evidence-index.json` 跟踪。

涉及文件：

- `client/assets/scripts/services/telemetry/TelemetryService.ts`
- `client/assets/scripts/app/AppTelemetry.ts`
- `client/assets/scripts/features/social/SocialTelemetry.ts`
- `client/assets/scripts/features/monetization/MonetizationTelemetry.ts`
- `client/assets/scripts/features/settlement/SettlementTelemetry.ts`
- `cloudbase/functions/telemetry/index.js`
- `cloudbase/functions/settlement/index.js`
- `tools/client-tests/services/telemetry/TelemetryCoverage.test.mjs`
- `tools/client-tests/features/telemetry/W3RuntimeTelemetryHooks.test.mjs`
- `cloudbase/functions/settlement/w3-02-settlement-telemetry.test.mjs`
- `ops/release/w3-02-telemetry-live-evidence-index.json`
- `ops/release/w3-02-telemetry-live-review-intake-contract.json`
- `ops/release/w3-02-telemetry-live-review-intake-result.json`
- `tools/release/w3-02-telemetry-live-evidence-index.test.mjs`
- `tools/release/w3-02-telemetry-live-review-intake.mjs`
- `tools/release/w3-02-telemetry-live-review-intake.test.mjs`
- `docs/architecture/telemetry.md`

### W3-03 Disaster Paths & Compensation

**目标：** 数据源延迟、主备冲突、部分结算失败、广告失败、海报失败、榜单失败都有降级文案和后台补偿方式。

**验收：** `docs/architecture/settlement.md`、`docs/api/admin-tools.md`、`docs/plans/mvp-test-plan.md` 有演练记录。

#### W3-03 榜单失败降级门禁记录（2026-05-18）

当前结论：

- `leaderboard.getDaily` 在榜单缓存读取或服务端重算异常时，不再向客户端抛出异常；改为返回 `rankSource="degraded_unavailable"`、`degraded=true`、`degradedReason="leaderboard_unavailable"` 和空榜文案。
- 用户文案为“榜单暂时加载失败，请稍后再试；预测和成长流程不受影响”，确保榜单故障不阻断预测、结算、领奖和成长主链路。
- 后台补偿方式：技术值班或系统任务在存储恢复后重新触发 `leaderboard.recalculateDailyAll`，补写当日 `rankScore` / `predictionScore` 双榜缓存。
- 新增 `cloudbase/functions/leaderboard/w3-03-leaderboard-disaster.test.mjs`，覆盖 CloudBase store 读取失败时的降级响应。
- 本地回归已新增 `W3-03:leaderboard-disaster` 检查；后续加上 `W3-03:poster-disaster` 后，`node tools/test/mvp-regression.mjs` 当前基准为 45/45 Pass。

#### W3-03 海报保存失败降级门禁记录（2026-05-18）

当前结论：

- `poster.savePosterMeta` 在 `posterMetas` 读取或写入异常时，不再向客户端抛出底层异常；改为返回 `INTERNAL_ERROR` 和用户文案“海报暂时保存失败，请稍后重试”。
- 响应保留当前请求的 `requestId`，不向客户端暴露集合名、索引名或底层异常文本。
- 后台补偿方式：海报运行时配置仍可重新生成，用户可稍后重试保存；若 CloudBase live 连续失败，技术值班按 `requestId` 和云函数日志排查 `posterMetas` 集合权限、索引与写入可用性。
- 新增 `cloudbase/functions/poster/w3-03-poster-disaster.test.mjs`，覆盖 CloudBase store 读取失败时的降级响应。
- 本地回归已新增 `W3-03:poster-disaster` 检查。

#### W3-03 结算部分失败重试降级门禁记录（2026-05-18）

当前结论：

- `settlement.settleMatch` 遇到单场部分 prediction 结算异常时，仍保持已成功 prediction 的 settlement/reward，不重复发奖。
- 响应新增 `degraded=true`、`degradedReason="settlement_partial_failure"`、`retryAction="admin.retrySettlement"`、用户文案和 operator 补偿提示。
- 失败 prediction 保持 `submitted` 并出现在 `pendingPredictions`；修复异常数据后，`admin.retrySettlement` 只补未结算 prediction，已结算用户计入 `skippedCount`。
- 新增 `cloudbase/functions/settlement/w3-03-partial-failure.test.mjs`，覆盖部分失败、修复后补跑、audit 记录和 match 最终进入 `settled`。
- 本地回归已新增 `W3-03:settlement-partial-failure` 检查；`node tools/test/mvp-regression.mjs` 当前基准为 46/46 Pass。

#### W3-03 数据源延迟降级门禁记录（2026-05-18）

当前结论：

- `settlement.settleMatch` 在比赛尚无最终比分或状态未到 `finished/settled` 时，保持 `SETTLEMENT_NOT_READY`，不创建 settlement/reward，也不改变 prediction 状态。
- 用户文案改为“结算中，赛果确认后发放奖励”，与客户端等待态一致。
- 后台补偿方式：等待主源/备源给出一致结果，或由 admin 人工录入赛果后再次触发同一 `matchId`，恢复正常结算。
- 新增 `cloudbase/functions/settlement/w3-03-data-source-delay.test.mjs`，覆盖无赛果不发奖、补齐赛果后恢复结算。
- 本地回归已新增 `W3-03:data-source-delay` 检查；`node tools/test/mvp-regression.mjs` 当时基准为 48/48 Pass。

#### W3-03 广告奖励服务端失败降级门禁记录（2026-05-18）

当前结论：

- `ad.verifyReward` 在 `rewards`、`adRewardGrants` 或 `adRewardWatches` 读写异常时，不再向客户端抛底层异常；改为返回 `INTERNAL_ERROR` 和文案“广告奖励暂时不可用，请稍后再试”。
- `ad.grantReward` 在完整观看后的服务端发奖事务异常时，返回 `INTERNAL_ERROR` 和文案“广告奖励暂时发放失败，请稍后重试”，不暴露集合名或底层错误。
- 既有客户端仍保持广告中途退出、加载失败、展示失败、SDK reject 时不调用 `ad.grantReward`，也不触发分享兜底。
- 后台补偿方式：用户稍后重试；若连续失败，技术值班按 `requestId` 检查 `adRewardWatches`、`adRewardGrants.idempotencyKey` 唯一索引、库存写入权限和广告位配置。
- 新增 `cloudbase/functions/ad/w3-03-ad-disaster.test.mjs`，覆盖 verify/grant 存储异常时的稳定降级响应。
- 本地回归已新增 `W3-03:ad-disaster` 检查；`node tools/test/mvp-regression.mjs` 当前基准为 47/47 Pass。

### W3-04 Staging Load Test

**目标：** 在本地 10k 已通过基础上，补 CloudBase live 索引和事务验证；按热门比赛赛后 100k 预测目标准备。

**验收：** 重复触发不重复发奖；部分失败可重试；CloudBase live 不出现缺索引阻塞。

#### W3-04 100k profile 门禁记录（2026-05-18）

当前结论：

- `tools/loadtest/m16-settlement-loadtest.mjs` 新增 `--profile=hot-match-100k`，默认 `predictions=100000`、`failures=370`、`claimSample=256`。
- 新增 `--dry-run`，用于快速输出机器可读压测计划，不写入 memory store，不触发大批量结算。
- dry-run 输出 `acceptanceTarget="hot_match_100k_predictions"`、`liveRequired=true` 和 staging live 必查项：settlement/reward 唯一索引、CloudBase transaction/retry、重复触发不重复发奖。
- 新增 `tools/loadtest/w3-04-loadtest-profile.test.mjs`，覆盖 100k profile 计划和敏感信息不输出。
- 新增 `ops/release/w3-04-staging-load-evidence-index.json`，把 staging 环境、唯一索引、事务重试、重复触发幂等、部分失败重试、SLO/error budget 和回滚清理拆成可机检证据项；当前状态为 `blocked_staging_live`，dry-run 为 `pass`，真实 staging 运行仍列入 `missingEvidence`。
- 2026-05-18 已为所有未通过 staging/live requirement 补齐 `collectionPlaybook`：包含操作步骤、只记录 evidence id / staging alias / requestId 或指标摘要 / owner 结论、禁止提交原始压测指标或数据导出，并写明无法采证时的降级决策。
- 新增 `tools/release/w3-04-staging-load-evidence-index.test.mjs`，校验 100k profile、live 必查项、owner/dueAt、降级口径、采证 playbook，并禁止原始证据路径、凭据和合规禁词。
- 2026-05-19 新增 `ops/release/w3-04-staging-load-review-intake-contract.json`、`tools/release/w3-04-staging-load-review-intake.mjs` 和 `tools/release/w3-04-staging-load-review-intake.test.mjs`，要求真实 staging 压测 review 写回前运行 `node tools/release/w3-04-staging-load-review-intake.mjs --validate ops/release/w3-04-staging-load-review-intake-report.json --output ops/release/w3-04-staging-load-review-intake-result.json`，输出 `ops/release/w3-04-staging-load-review-intake-result.json` 并校验 7 个 requirement 的 evidence key、owner conclusion、redactionVerified、metricSummaryAccepted、rollbackVerified、template skeleton / placeholder 和原始指标/数据导出脱敏；`templateOnly=true`、`status=draft_template_not_evidence` 或未替换 `<redacted ...>` 占位符不能作为 staging load evidence 写回候选。
- 本地回归已新增 `W3-04:loadtest-profile`、`W3-04:staging-load-evidence` 和 `W3-04:staging-load-review-intake` 检查；no-writeback chain 加入后，2026-05-23 完整基准更新为 128/128 Pass。
- 真实 CloudBase staging 100k 压测仍需在 W0-01 live smoke、索引部署、rollback owner 和执行窗口确认后按 playbook 补跑。

涉及文件：

- `tools/loadtest/m16-settlement-loadtest.mjs`
- `tools/loadtest/w3-04-loadtest-profile.test.mjs`
- `ops/release/w3-04-staging-load-evidence-index.json`
- `tools/release/w3-04-staging-load-evidence-index.test.mjs`
- `ops/release/w3-04-staging-load-review-intake-contract.json`
- `ops/release/w3-04-staging-load-review-intake-result.json`
- `tools/release/w3-04-staging-load-review-intake.mjs`
- `tools/release/w3-04-staging-load-review-intake.test.mjs`
- `tools/loadtest/README.md`

## 8. Wave 4：RC 冻结与发布准备（6/05-6/10）

### W4-01 Build Matrix

**目标：** 生成 review、gray、production 三个构建配置。

**验收：** 审核包默认关闭广告、群分享、PK、榜单，支付/通行证全关；保留预测-结算-成长-海报路径。

#### W4-01 构建矩阵门禁记录（2026-05-18）

当前结论：

- 已新增 `client/build-matrix/w4-01-build-matrix.json`，显式生成 `review`、`gray`、`production` 三套 wechatgame 构建矩阵。
- 三套矩阵均固定 `orientation="portrait"`、设计分辨率 `720x1280`，并引用现有 `client/settings/v2/packages/builder.json` 和 `client/settings/v2/packages/project.json`。
- `review` 使用 `client:review` remote config，默认关闭广告、群分享、PK、榜单、订阅提醒，支付/通行证/商店入口全关；保留 `prediction`、`settlement`、`player_growth`、`poster` 主路径。
- `gray` / `production` 使用 `client:gray` / `client:production` remote config，支付/通行证仍关闭；广告、海报、群分享、PK、榜单、订阅提醒均标记为可远程关闭。
- 新增 `tools/build/w4-01-build-matrix.test.mjs`，校验矩阵和 W0-03 `client-config-presets`、Cocos builder/project 设置一致。
- 本地回归已新增 `W4-01:build-matrix` 检查；2026-05-18 已运行 `node tools/test/mvp-regression.mjs`，当前基准为 55/55 Pass。
- `tools/test/mvp-regression.mjs` 已改为复用本地缓存的 `tsx` / `typescript` CLI，避免每个检查重复 `npm exec` 解析；本轮完整回归可在本机快速完成。
- `client/settings/v2/packages/information.json` 中 Cocos splash entitlement 表单仍需 UX/RC owner 在 GUI 或发布前人工确认；当前自动读数显示 customSplash/removeSplash 均开启但表单未完成，本矩阵不改动本机 profile/cache。

涉及文件：

- `client/build-matrix/w4-01-build-matrix.json`
- `tools/build/w4-01-build-matrix.test.mjs`
- `tools/test/mvp-regression.mjs`
- `tools/test/mvp-regression.manifest.test.mjs`

### W4-02 Launch RC Checklist

**目标：** 完成发布候选检查清单和最终风险台账。

**验收：**

- 自动回归、shared/client typecheck、CloudBase live smoke、数据源 live sample、Cocos/WDT 手点、海报分享、广告完整观看、榜单重算全部有记录。
- 未解决 P0 为 0。
- P1 有降级开关、owner、截止时间。
- 6/11 开幕日只做稳定性响应，不发布大功能。

#### W4-02 RC 清单门禁记录（2026-05-18）

当前结论：

- 已新增 `ops/release/w4-02-rc-checklist.json`，集中记录自动回归、typecheck、CloudBase live、数据源 live、Cocos/WDT 手点、海报分享、广告完整观看、榜单重算、构建矩阵和 release day policy。
- W4-02 RC checklist 已为所有非 `pass` gate 补齐 `collectionPlaybook`，并为所有开放 P1 风险补齐 `resolutionPlaybook`：每项都要求 operator steps、只记录脱敏 evidence id / requestId 摘要 / owner 结论、禁止提交原始证据文件，并写明 fallback decision 或处置出口。
- 已新增 `ops/release/w4-02-platform-evidence-index.json`，把 Cocos/WDT、海报保存分享、群 code2Session 解密、PK GUI、广告完整观看和榜单重算拆为可机检证据索引；Cocos/WDT 现引用 `ops/release/w1-core-flow-gui-evidence-index.json`，旧 M15/UX01 证据仅作为 baseline，Wave 1 fresh 主流程证据仍为 `needs_review`；海报/广告/榜单仍为 `pass_local`，群 code2Session 仍为 `blocked`，PK GUI 仍为 `needs_review`，所有未闭环项列入 `missingEvidence` 和远程降级开关。
- 已新增 `ops/release/w4-02-platform-evidence-review-intake-contract.json` 和 `tools/release/w4-02-platform-evidence-review-intake.test.mjs`，要求 6 个平台 flow 的红线人工 review 在写回 evidence index 前先校验缺失 evidence key、owner conclusion、remote switch fallback、WDT/Cocos 720x1280 viewport、原始证据不入库、template skeleton / placeholder 和合规脱敏；`tools/release/w4-02-platform-evidence-review-intake.mjs` 现支持 `--validate <review> --output <result>`，可直接校验真实脱敏 platform review report 并输出 `ops/release/w4-02-platform-evidence-review-intake-result.json`。
- W4-02 平台证据索引已为所有未通过平台 flow 补 `collectionPlaybook`：包含 operator steps、只记录字段、禁止记录项、输出索引和 fallback decision，确保后续 WDT/真机/live 采证不提交原始截图/录屏、私密字段或完整 provider payload。
- 已新增 `tools/release/w4-02-readiness-summary.mjs` 和 `ops/release/w4-02-readiness-summary.json`，从 RC checklist 与 8 个 release evidence index 汇总当前 `no_go_to_production` 决策、7 个生产阻塞 gate、3 个必需平台 flow blocker、3 个灰度/远程关闭 feature、10 个开放 P1、8 个证据索引缺口、下一轮 owner review queue 和 `m17_mapping_review` 并行运营复核；该摘要显式提升 `group_code2session_decrypt`，只保存脱敏索引和 owner 队列，不保存原始截图、payload 或凭据。
- 已新增 `tools/release/w4-02-owner-handoff.mjs` 和 `ops/release/w4-02-owner-handoff.json`，从 readiness summary、RC checklist 和平台证据索引生成 owner 分组交接包，覆盖 13 个 RC/platform review item 加 1 个 OPS follow-up 的执行命令、输出索引、只可记录字段、禁止记录字段和 fallback decision；其中 `cloudbase_live_smoke`、`data_source_live_sample` 和 `group_code2session_decrypt` 的外部采证入口被显式提升，C/D owner 的命令清单已把 `node tools/release/w0-external-readiness-currentness.mjs --print` + `node tools/release/w0-external-readiness-snapshot.mjs --checked-at 2026-05-24T12:00:00+08:00 --print` 实操探针和 W0 external readiness snapshot/env probe 静态门禁放在真实 live 命令前，E/社交/商业化 owner 的命令清单已把 W4-02 platform evidence review intake 真实 report `--validate` 命令放在平台证据写回前，A owner 的命令清单已把 OPS-01 mapping review intake 真实 report `--validate` 和 OPS-02 readiness guard 命令放在 M17 Dry Run/100+ 灰度前。
- 已新增 `tools/release/w4-02-review-snapshot.mjs` 和 `ops/release/w4-02-review-snapshot.json`，滚动生成 2026-05-20 overdue no-go review，按全局 review 顺序列出 10 个生产前必关 item、3 个可远程关闭灰度 item、1 个 parallel OPS follow-up、owner agenda、completion audit 状态、v1 blocker crosswalk、action queue、owner next actions 和 local ready slice 摘要、18:00 same-day owner review rollover 和 no-go 保持条件。
- 补充：`ops/release/w4-02-review-snapshot.json` 现在新增 `reviewWindowStaleness`，在 `2026-05-20T21:00:00+08:00` 复核 `nextReviewAt=2026-05-20T18:00:00+08:00` 已过期，输出 `status=elapsed_no_go_review_window`、`recommendedNextReviewAt=2026-05-21T18:00:00+08:00` 和 `keepsNoGo=true`；这是 release owner 重新排期提醒，不关闭、不替代真实 evidence 或 owner downgrade。
- 补充：`ops/release/v1-launch-completion-audit.json` 现在也把上述 `reviewWindowStaleness` 纳入总审计首屏、`--requirement` 单项视图和 `release_decision_guard.evidence`，明确当前 no-go review 窗口已过期，应重新排到 `2026-05-21T18:00:00+08:00` 后再继续 go/no-go 或降级决策；同时新增 `reviewWindowCurrentness` 与 `w0ExternalReadinessCurrentness` 摘要，引用 2026-05-24T09:00:00+08:00 的 `recommendedNextReviewAt=2026-05-24T18:00:00+08:00`、W0 `currentReviewDate=2026-05-24` 和 `stillNoGo=true`，并把 W0 currentness 写入 CloudBase / data-source requirement evidence；这些字段保持 no-go，不替代真实 live/WDT/飞书证据或 owner downgrade。
- 补充：`release_decision_guard.reviewWindowStaleness` 与 `reviewWindowCurrentness` 现在也透传到 `ops/release/v1-launch-blocker-crosswalk.json`、`ops/release/v1-launch-action-queue.json`、`ops/release/v1-launch-owner-next-actions.json` 和 `ops/release/v1-launch-local-ready-slice.json` 的 release decision action；release owner 从 action queue、owner board 或 dependency waiting slice 进入时，能看到旧过期 slot 以及 2026-05-23T18:00:00+08:00 slot 已过期后的当前 2026-05-24 推荐 slot，应以 currentness 的 `recommendedNextReviewAt=2026-05-24T18:00:00+08:00` 作为下一次 owner review 排期提醒；该字段只提示复核窗口重新排期，保持 `keepsNoGo=true`，不关闭真实 evidence 或 owner downgrade。
- 补充：`ops/release/v1-launch-completion-audit.json` 的 `release_decision_guard` 现在在 `dependsOnRequirementIds` 显式依赖 `release_artifact_safety_scan`，并携带同源 `releaseSafetyScanGuard`；该安全扫描发布 JSON 状态会继续透传到 action queue、owner next actions 和 local ready slice，确保 scan fail 或 `violationCount>0` 时不会被下游交接漏看。
- 补充：`ops/release/v1-launch-completion-audit.json` 的 `release_decision_guard` 现在也在 `dependsOnRequirementIds` 显式依赖 `blocking_input_request_freshness`，并携带同源 `blockingInputRequestFreshnessGuard` / blocking input freshness 状态；该 freshness 会继续透传到 action queue、owner next actions 和 local ready slice，确保输入请求包 freshness 失败或 drift 时继续 no-go。
- 补充：`ops/release/v1-launch-completion-audit.json` 的 `release_decision_guard` 现在还携带 `ownerCommandIntegrityGuard` / owner command 命令完整性，引用 `ops/release/v1-launch-owner-command-integrity.json`，并透传到 action queue、owner next actions 和 local ready；release owner 能在同一条 no-go 链路看到 `scriptMissingCount=0`、`unsafeCommandCount=0`、`outputPathViolationCount=0`、`validatePathViolationCount=0`，该 guard 继续 `stillNoGo=true`，只阻断/提示 no-go，不关闭真实 evidence。
- 补充：`ops/release/v1-launch-completion-audit.json` 的 `release_decision_guard` 现在还携带结构化 `releaseOwnerDowngradeGuard` / release-owner downgrade 降级 guard，并透传到 action queue、owner next actions、local ready 和 blocking input request pack；当前为 `not_recorded` 且记录 `release-owner downgrade intake result is missing`，继续 no-go / `stillNoGo=true`，不是证据、不关闭真实 evidence 或降级决策。
- 已新增 `tools/release/w4-02-release-decision-guard.mjs` 和 `ops/release/w4-02-release-decision-guard.json`，从 review snapshot、RC checklist、readiness summary 和 OPS-02 readiness guard 重新计算发布决策；当 10 个生产前必关 item 仍为 `blocked` / `needs_review` / `pass_local`，或 production evidence index 仍有阻塞 open item 时，`canChangeToGo=false` 且记录状态必须保持 `no_go_to_production`；当前 `evidenceIndexGuard` 记录 7 个生产阻塞型证据索引 / 41 个 open item，`releaseOwnerDowngradeGuard.resultValidationReasons` 记录缺 release-owner downgrade result，`canEnterProductionRc=false`；即使后续 `canChangeToGo=true`，也必须 recorded release decision 与 computed decision 一致后才可进入 production RC，同时 `grayExpansionGuard` 会在 OPS-01 mapping review intake 未 accepted 或 OPS-02 未 ready 时保持 `no_go_to_full_gray`。2026-05-20 追加 release-owner downgrade result 完整性二次校验：手写旧版、过期、缺 target、占位符、模板 skeleton、原始证据/私密身份/凭据或合规禁词 result 都不能覆盖生产阻塞项。
- 已新增 `tools/release/m17-dryrun-readiness-guard.mjs` 和 `ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json`，从 OPS-01 intake result、M17-DryRun 报告和 M17 full gray 报告计算运营放量状态；当前缺 mapping result、Dry Run 数据和 100+ 指标，`canInviteDryRun=false`、`canExpand100Plus=false`，并已纳入 `W4-02:v1-completion-audit`。2026-05-20 追加 OPS-01 result 完整性校验：旧版 result、伪造 task/source、reviewVersion 不匹配、ready flows 不完整、脱敏 refs 缺失或未替换 `<redacted ...>` 占位符都不能触发 Dry Run 邀请。
- 已新增 `tools/release/v1-launch-completion-audit.mjs` 和 `ops/release/v1-launch-completion-audit.json`，从 RC checklist、readiness summary、release decision guard 和 W0 external readiness snapshot 生成目标级完成审计；审计显式纳入 full regression、shared/client typecheck、W4-01 build matrix 和 6/11 release day no-large-feature policy，避免只检查当前 blocker 而漏掉已通过但仍属完成定义的 RC 必需项，并验证 release decision recorded/computed 一致后才允许 `canEnterProductionRc=true`。release decision guard 现在会读取 `ops/release/w4-02-release-owner-downgrade-intake-result.json`，只有完整 accepted、未过期、无 unsafe result validation reason 且覆盖所有当前 production blocker 的 release-owner 降级 result 才能把对应生产必关项和 production evidence index 视为临时覆盖；completion audit 的 `release_decision_guard` requirement 也会直接透出 release-owner downgrade guard 的 `resultValidationReasons`，避免 owner 只看到 production blocker 而漏掉降级 result 缺失或不可信原因；`cloudbase_live_smoke`、`data_source_live_sample`、`wave1_gui_evidence`、`ux_game_feel_review`、`required_platform_flows`、`telemetry_live` 和 `staging_load_test` requirement 现在也会在自身 `evidence` 中列出对应 evidence index 当前状态与 open item 数，帮助 owner 从 completion audit 首屏定位采证对象；`ops/release/v1-launch-completion-audit.json` 的 Wave 1 GUI / UX game-feel / E owner GUI 单项 nextCommands 现在也把 `node tools/release/v1-launch-gui-evidence-preflight.mjs --print` 排在首位，并与 owner board 使用同一成组顺序：W1 capture / W1 intake -> UX capture / UX intake -> `node tools/release/v1-launch-gui-submission-integrity.mjs --print`，避免从 audit 单项视图提前运行提交完整性检查；2026-05-21 追加校正：W1/UX 两条 requirement 现在带 `commandScope.type=coordinated_owner_group` / `scopeId=e_owner_gui_evidence`，并透传到 blocker crosswalk、action queue、owner next actions 和 local ready slice，说明这些 nextCommands 是 E owner GUI 成组命令范围而不是单项 requirement 已关闭；开放生产 requirement 的 completion audit 首屏现在也拆分 `nextCommands` 与 `downgradeCommands`，owner 按 `nextCommands` 跑正常采证 / intake / submission integrity，只有 release owner 明确选择降级替代路径时才运行 `downgradeCommands` 中的 release-owner downgrade intake 与 OPS decision submission integrity；completion audit requirement 行现在也暴露 `dependsOnRequirementIds`：`required_platform_flows` 依赖 `cloudbase_live_smoke` 与 `wave1_gui_evidence`，`telemetry_live` / `staging_load_test` 依赖 `cloudbase_live_smoke`，`release_decision_guard` 依赖当前全部开放生产/OPS requirement，避免 `--requirement` 单项视图把 owner 带去越过前置 live/GUI 证据；`ops/release/v1-launch-completion-audit.json` 现在还暴露 `nextLocalProgress` 本地可推进摘要，列出 noCredentialRequired / readyWithoutPrivateInput / privateInputRequired / externalInputBlocked / dependencyWaiting requirement，且保持 `stillNoGo=true`，不替代真实 WDT/live/飞书证据或 release-owner 降级结论；`node tools/release/v1-launch-completion-audit.mjs --print --requirement cloudbase_live_smoke` 可输出 `requirement_view` 单 requirement 视图，用于定位单项 evidence / nextCommands / openItemIds，但不替代真实证据或完整 completion audit；当前 `releaseOwnerDowngradeGuard.status=not_recorded`，`resultValidationReasons=["release-owner downgrade intake result is missing"]`，并显式列出 10 个未覆盖生产必关项和 7 个未覆盖 production evidence index，`canMarkGoalComplete=false`、`canEnterProductionRc=false`、`canExpandFullGray=false`，W0-01/W0-02 外部输入和 8 个 evidence index 仍开放。
- 补充：`ops/release/w0-external-readiness-snapshot.json` 的 UX-GUI / W1-GUI 本地 fallback 现在先运行 `node tools/release/v1-launch-gui-evidence-preflight.mjs --print` 再进入对应 intake，仍不替代真实 Cocos/WDT 证据。
- 已新增 `tools/release/v1-launch-action-queue.mjs` 和 `ops/release/v1-launch-action-queue.json`，从 completion audit、v1 blocker crosswalk、owner handoff、W0 external readiness snapshot 和 release decision guard 派生 9 条 owner action；队列按 CloudBase 外部输入、数据源外部输入、Wave 1 GUI、UX game-feel、必需平台 flow、telemetry live、staging load、OPS M17 映射复核和 release decision guard 排序，每条 action 都带 owner、category、外部输入/依赖、operator commands、验证命令、template report、输出索引、只可记录字段、禁止记录字段、next checkpoint 和生产必关降级命令。2026-05-20 追加校正：`telemetry_live` 因 live persistence / TTL / export / WDT visibility 依赖 CloudBase dev/staging 环境，必须先等待 `cloudbase_live_smoke`；`required_platform_flows` 依赖 `cloudbase_live_smoke` 与 `wave1_gui_evidence`，避免群 code2Session / decrypt 平台流在 CloudBase live 未证明时误判可关闭；`release_decision_guard` 继承并携带 `ops_m17_mapping_review` 的 M17 mapping review intake report/result、Dry Run readiness guard 和手机号/私有映射表禁止记录边界。2026-05-21 追加校正：`ops/release/v1-launch-blocker-crosswalk.json` 的每个开放 requirement row 也继承 completion audit 的 `dependsOnRequirementIds`，action queue 优先读取 crosswalk row 的依赖字段，避免 crosswalk / action queue / audit 三个视图出现前置条件漂移；`ops/release/v1-launch-action-queue.json` 现在也透出 `templateSafety`，要求每条 action 的模板 skeleton 已被 intake 校验拒绝为 blocked。该队列只把 no-go 证据链转成可执行队列，不关闭真实 CloudBase/API/WDT/飞书证据缺口。
- 已新增 `tools/release/v1-launch-owner-next-actions.mjs` 和 `ops/release/v1-launch-owner-next-actions.json`，从 v1 action queue 生成 owner 维度执行板；它把 9 条 action 分给 C、D、E、release owner、观测负责人、压测负责人和 A，明确 ready / external input blocked / dependency waiting 状态、下一检查点、operator/validate 命令、模板、输出索引、只可记录字段、禁止记录字段和生产必关降级命令；2026-05-20 追加校正：owner board 上游也会标记私有输入边界，其中 `ops_m17_mapping_review` 需要私有 M17 映射源/飞书复核材料，ready action 摘要拆成 `privateInputRequiredActionIds` 与 `readyWithoutPrivateInputActionIds`；`ops/release/v1-launch-owner-next-actions.json` 现在也汇总 `templateSafety`，要求 owner 分组和 action 的模板 skeleton 已被 intake 校验拒绝为 blocked；2026-05-21 追加校正：owner 分组 `templateSafety.templates` 按 reportPath / contractPath / expectedStatus 去重，E owner Wave 1 GUI + UX game-feel 分组只显示 W1 与 UX 两个 report template，不把共享成组命令链重复计为 4 份；`node tools/release/v1-launch-owner-next-actions.mjs --print --owner C` 可输出 owner 视图，并对 summary 和 sourceQueue 做 owner 过滤，只输出该 owner action，不替代真实证据；当前为 3 条 ready、2 条 external input blocked 和 4 条 waiting on dependency。该 owner board 只做下一步导航，不关闭真实 CloudBase/API/WDT/飞书证据缺口。
- 补充：owner handoff、blocker crosswalk、action queue、owner next actions 和 local ready slice 现在把主执行路径与 release-owner 降级替代路径拆开。生产必关项仍在 `downgradeCommands` 暴露 `w4-02-release-owner-downgrade-intake.mjs`，但 E owner 的 Wave 1 GUI / UX game-feel 主命令顺序不再混入降级 intake 或降级后续检查；A owner 的 OPS M17 mapping review 继续在主路径保留 `v1-launch-ops-decision-submission-integrity.mjs`。这只降低 owner 执行误操作风险，不关闭真实 WDT/live/飞书证据缺口。
- 补充：`ops/release/v1-launch-owner-next-actions.json`、`ops/release/v1-launch-local-ready-slice.json` 和 `ops/release/v1-launch-completion-audit.json` 的 Wave 1 GUI / UX 单项 nextCommands 现在把 E owner 的合并命令顺序固定为 GUI preflight -> W1 capture -> W1 intake -> UX capture -> UX intake -> GUI submission integrity，确保 `node tools/release/v1-launch-gui-submission-integrity.mjs --print` 只在 W1/UX 两个 intake result 都生成后运行，避免 owner 过早得到缺 UX report/result 的 blocked 检查；`commandScope.requirementIds=["wave1_gui_evidence","ux_game_feel_review"]` 只说明命令范围，不替代真实 WDT 证据或 evidence index 写回。
- 已更新 `ops/release/w4-02-owner-review-template-pack.json`，M17 mapping review 和 release-owner downgrade 两个真实填报模板现在也标记私有输入边界与私有 M17 映射源禁止记录规则，并新增 `skeletonValidation` / `skeletonsMustFailIntakeValidation`，要求模板 skeleton 必须被对应 intake 校验拒绝为 blocked；owner 可以使用 skeleton 填真实脱敏材料，但不能提交 template skeleton、手机号或私有映射表。
- 已更新 `ops/release/v1-launch-blocker-crosswalk.json`，每个开放 requirement 现在带 `templateSafety`，要求模板 skeleton 被对应 intake 校验拒绝为 blocked；crosswalk 只做真实脱敏材料的 owner 填报导航，不把模板 skeleton 视为证据。
- 已新增 `tools/release/v1-launch-local-ready-slice.mjs` 和 `ops/release/v1-launch-local-ready-slice.json`，只抽出当前无外部凭据且无前置依赖的 Wave 1 GUI、UX game-feel 和 OPS M17 mapping review 行动；2026-05-20 追加校正：`ops_m17_mapping_review` 已进入 `privateInputRequiredActionIds` 私有输入边界，仍需私有 M17 映射源/飞书复核材料，不能把“无外部凭据”理解为“无需私有输入”，Wave 1 GUI 与 UX game-feel 另列入 `readyWithoutPrivateInputActionIds`；`ops/release/v1-launch-local-ready-slice.json` 现在也保留 `templateSafety`，要求 ready action 的模板 skeleton 已被 intake 校验拒绝为 blocked；2026-05-21 追加校正：ready owner 与 `executionPlan` 的 `templateSafety.templates` 同步去重，E owner execution 只显示 W1 + UX 两份 report template；`ops/release/v1-launch-local-ready-slice.json` 现在还新增 `executionPlan` / `minimumEvidenceOutputs`，按 owner 给出最小证据输出、validate 命令顺序、记录/禁止记录边界和模板 skeleton 安全状态，并继续保持 `stillNoGo=true`，不替代真实 WDT/live/飞书证据或 release-owner 降级结论；`node tools/release/v1-launch-local-ready-slice.mjs --print --owner A` 可输出 owner 视图，并对 summary、executionPlan 和 stillBlockedActions 做 owner 过滤，只输出该 owner 行动，同时保持 `stillNoGo=true`，不替代真实证据；`ops/release/v1-launch-gui-evidence-preflight.json` 现在为 E owner GUI 720x1280 采证生成 `captureQueue`，汇总 6 个 W1 surface、Player Home game-feel 和 Cocos information profile 确认项，并保持 `stillNoGo=true`，不替代真实 Cocos/WDT 证据或 owner 签字。
- 补充：`ops/release/v1-launch-gui-evidence-preflight.json` 现在还包含 `reportAssemblyPlan` 填报导航，按 W1/UX intake report 映射 report/result/contract 路径、required evidence keys、required checks、validate command 和禁止记录边界；它是 `generatedReportsAreNotEvidence` 的预检导航，不是证据、不替代真实 Cocos/WDT 采证或关闭门禁。
- 补充：`ops/release/v1-launch-gui-evidence-preflight.json` 和 `ops/release/v1-launch-gui-owner-checklist.json` 的 UX Player Home capture/checklist item 现在继承 `ops/release/ux-game-feel-review-intake-contract.json` 的 6 项 visual checks（playerHomeVisible、promotionMomentVisible、attributeUpgradeFeedbackVisible、noOverlap、tapTargetsUsable、productionCopyOnly），避免 E owner 只看到 evidence key 而漏掉验收动作；这仍不替代 fresh Cocos/WDT 证据、UX owner sign-off 或 evidence index 写回。
- 补充：`ops/release/v1-launch-gui-tooling-readiness.json` 现在作为 E owner 的 GUI tooling / 工具链 readiness 探针，检查 Cocos 720x1280 portrait 项目配置、Main.scene、Cocos/CocosDashboard 和 WDT 应用可用性；当前 `readyForManualGuiCapture=true`、`stillNoGo=true`，只证明本机可进入人工采证，不替代 fresh Cocos/WDT evidence、UX sign-off 或 release owner confirmation。
- 补充：`ops/release/v1-launch-gui-tooling-currentness.json` 现在作为 E owner 的 GUI tooling 当前性门禁，在 2026-05-23 对比已刷新 readiness 生成日 2026-05-23 并输出 `mustRerunToolingProbeBeforeManualCapture=false`、`status=gui_tooling_current_ready_for_manual_capture`、`stillNoGo=true`；`node tools/release/v1-launch-gui-tooling-readiness.mjs --checked-at 2026-05-23T11:35:00+08:00 --print` 可重跑刷新 readiness 版本/时间，但这些 tooling 产物仍不关闭、不替代真实 Cocos/WDT evidence、UX sign-off 或 release owner confirmation。
- 补充：`ops/release/v1-launch-review-window-currentness.json` 现在作为 release owner review window 当前性门禁，2026-05-24T09:00:00+08:00 检查旧 owner review / 复核窗口建议和 2026-05-23T18:00:00+08:00 当日 slot 已过期后输出 `recommendedNextReviewAt=2026-05-24T18:00:00+08:00`、`keepsNoGo=true`、`stillNoGo=true`；这是重新排期 owner review 的脱敏提醒，不替代真实 live/WDT/飞书证据、go/no-go 决策或 release-owner downgrade。
- 补充：`ops/release/w0-external-readiness-currentness.json` 现在作为 C/D owner 的 W0 CloudBase / data-source 外部探针 currentness 门禁，2026-05-24 复核持久 snapshot 的 `currentReviewDate=2026-05-24` 并输出 `status=external_probe_current_but_blocked`、`ownerProbeStaleForCurrentReviewDate=false`、`ownerProbeRequiredBeforeLiveCommands=true`、`canRunW0LiveCommands=false`、`stillNoGo=true`；这是“probe 已刷新但外部 env 仍缺”的脱敏提醒，不关闭、不替代真实 CloudBase/API live 证据。
- 补充：2026-05-24 LR-116 已收敛到 Needs Review：W0 currentness、release review-window currentness、completion audit、owner handoff、review snapshot、crosswalk/action queue/owner next/local ready、blocking input freshness、owner command integrity、no-writeback 和 doc-sync 链路均已按 2026-05-24 artifact/currentness 口径重建并通过 focused release tests；未运行完整 128 项 MVP 回归，且 `ops/release/v1-launch-completion-audit.json` 仍保持 `not_complete` / `canEnterProductionRc=false`，下一步目标是 owner 补齐真实 CloudBase/API/WDT/飞书材料或提交 release-owner downgrade result 后再推进 RC。
- 补充：`ops/release/v1-launch-blocking-input-request-pack.json` 现在作为 release owner 的 blocking input / 输入请求包，把 external 输入、GUI 人工证据、M17 私有输入和 dependency waiting 项拆成 owner dispatch 请求；该包只保留抽象输入类型和 owner 视图命令，`stillNoGo=true`，不是证据、不替代真实 live/WDT/飞书材料，也不关闭任何 requirement。`ops/release/w4-02-owner-handoff.json`、`ops/release/w4-02-review-snapshot.json` 和 `ops/release/v1-launch-completion-audit.json` 现在也挂载该请求包摘要、9 个 request 计数和 `node tools/release/v1-launch-blocking-input-request-pack.mjs --print` 主入口，release owner 可从主交接视图直接进入输入分派，但仍需真实 live/WDT/飞书材料或 owner 降级才能关闭 gate。`ops/release/v1-launch-blocking-input-request-pack-freshness.json` 现在校验请求包与 completion audit、owner handoff、review snapshot 的 request ids / source path / no-close policy 一致，作为脱敏 freshness gate 继续保持 `stillNoGo=true`。
- 补充：`ops/release/w4-02-owner-handoff.json`、`ops/release/w4-02-review-snapshot.json` 和 `ops/release/v1-launch-completion-audit.json` 的 `blockingInputRequests` checkpoint 现在也从 `release_decision_guard` 请求携带同源 `releaseOwnerDowngradeGuard`，当前 `not_recorded` / `release-owner downgrade intake result is missing`；`ops/release/v1-launch-blocking-input-request-pack-freshness.json` 会校验 request pack、completion audit requirement、owner handoff、review snapshot 和 completion audit checkpoint 一致，这只是 no-go 派发可见性，不是证据、不替代真实降级报告或关闭 gate。
- 补充：`ops/release/v1-launch-gui-owner-checklist.json` 现在从 GUI preflight 生成 E owner GUI 采证清单，按 W1/UX 分组列出 evidence key、checks、validate command、输出路径和禁止记录项；它同样是 `generatedReportsAreNotEvidence` 的 owner checklist，不是证据、不替代真实 Cocos/WDT 采证或关闭门禁。
- 补充：`ops/release/v1-launch-gui-review-draft-pack.json` 现在从 GUI owner checklist 和 owner review template pack 生成 E owner W1/UX review draft pack，包含两个 templateOnly skeleton、report/result/contract 路径、validate command、required evidence keys，以及 required evidence ref 的 `sourceType` / `result` / `rawMediaCommitted` 填报字段；这些草稿会被 intake 判为 `blocked_unsafe_review_record`，不是证据、不替代真实 Cocos/WDT 采证或关闭门禁。
- 补充：UX-GUI skeleton 现在不是 generic `surfaces[]` 结构，而是 `ux-game-feel-review-intake.mjs` 可直接校验的扁平 report 结构，包含顶层 `surfaceId`、`orientation`、`viewport`、`evidenceRefs`、`visualChecks` 和 `cocosInformationProfile`；template skeleton 仍会被 intake 阻塞，真实 owner report 只需替换脱敏字段和值。
- 补充：W1-GUI skeleton 也不再使用旧 generic `requiredOrientation` / `requiredViewport` 和数组式 `acceptanceChecks`；现在与 `w1-core-flow-review-intake.mjs` 对齐，顶层包含 `orientation`、`viewport`、`rawMediaCommitted=false` 和 `surfaces[]`，每个 surface 的 `acceptanceChecks` 是 `noOverlap` / `tapTargetsUsable` / `productionCopyOnly` keyed object。template skeleton 仍会被 intake 阻塞，真实 owner report 只需替换脱敏 evidence id、viewport、boolean 和 owner 结论。
- 补充：W2-03 PK GUI skeleton 也不再使用旧 generic `requiredOrientation` / `requiredViewport` 和数组式 `acceptanceChecks`；现在与 `w2-03-pk-gui-review-intake.mjs` 对齐，顶层包含 `orientation`、`viewport`、`remoteSwitch=pk.enabled`、`remoteSwitchFallbackVerified` 和 `rawMediaCommitted=false`，每个 surface 的 `acceptanceChecks` 是 `noOverlap` / `tapTargetsUsable` / `productionCopyOnly` / `serverGeneratedBattleReport` keyed object。template skeleton 仍会被 intake 阻塞，真实 owner report 只需替换脱敏 evidence id、viewport、boolean 和 owner 结论。
- 补充：`ops/release/v1-launch-gui-closure-readiness.json` 现在作为 E owner GUI closure readiness / 写回预检，读取 W1/UX intake result 与证据索引，当前在缺真实 result 时为 `blocked_missing_owner_results`，且保持 `stillNoGo=true`，不是证据、不替代真实 Cocos/WDT 采证或 evidence index 写回。
- 补充：`ops/release/v1-launch-gui-submission-integrity.json` 现在作为 E owner GUI submission integrity / 提交完整性门禁，校验 W1/UX review report 与 intake result 是否成对存在、resultMatchesReport 是否为 validator-derived / validator 生成且未被手写或过期 result 替代；当前在缺真实 report/result 时为 `blocked_missing_owner_reports`，保持 `stillNoGo=true`，不是证据、不替代真实 Cocos/WDT 采证、owner 签字或 evidence index 写回。
- 补充：`ops/playtest/m17-gray-rollout/m17-ops-closure-readiness.json` 现在作为 A owner OPS / M17 closure readiness / Dry Run 闭环预检，读取 OPS-01 intake result 与 OPS-02 guard，当前在缺真实映射 result 时为 `blocked_missing_mapping_result`，且保持 `stillNoGo=true`；它不是证据、不替代真实飞书私有映射复核，并继续禁止记录手机号、私有映射表、原始链接和原始媒体。
- 补充：`ops/release/w0-external-closure-readiness.json` 现在作为 C/D owner W0-01/W0-02 external closure readiness / 写回预检，读取 CloudBase live smoke report intake、CloudBase live review intake、data-source live sample report intake、data-source live review intake 与对应 evidence index；当前在缺真实 result 时为 `blocked_missing_external_results`，且保持 `stillNoGo=true`，不是证据、不替代真实 CloudBase / data-source live 采证或 evidence index 写回，并继续禁止记录原始 CloudBase/provider payload、凭据、私有账号标识和原始平台 payload。
- 补充：`ops/release/v1-launch-w0-external-review-draft-pack.json` 现在作为 C/D owner W0-01/W0-02 CloudBase / data-source external review draft pack，包含 dev/staging CloudBase smoke、CloudBase owner review、data-source live sample 和 data-source owner review 五份 `templateOnly` skeleton、report/result/contract 路径、validate command、required flow / evidence keys；这些草稿会被 intake 判为 `blocked_missing_live_smoke_report`、`blocked_missing_live_sample_report` 或 `blocked_unsafe_review_record`，不是证据、不替代真实 CloudBase / data-source live 采证或关闭门禁。
- 补充：W0-01 / W0-02 live report skeleton 已对齐各自 report intake validator：CloudBase live smoke report 顶层包含 `ok`、`redactedEnv.TCB_ENV`、`missingEnv`、`indexManifest`、`commandPlan`、`commandResults`、`failedCommands` 和 `verification.liveSmokeComplete / commandIds / liveCommandIds / failedCommandIds`；data-source live sample report 顶层包含 `ok`、`availableProviders`、`missingProviders`、`requiredFieldCoverage`、`providers[]` 和 `verification.sampledProviders / missingProviders / missingFields / liveSampleComplete`。这只减少真实 C/D owner 填报时的结构错误，template skeleton 仍会被 intake 阻塞。
- 补充：W0-01 / W0-02 owner review skeleton 现在也不再使用旧 generic flow 字段。CloudBase review 顶层包含 `rawPayloadCommitted=false`，每个 flow 包含 `redactionVerified`、`environmentCoverageAccepted`、`cleanupVerified`、`ownerConclusion`、`rawPayloadCommitted=false` 和 `rawEvidenceCommitted=false`；data-source review 顶层包含 `sampledProviders`、`missingProviders`、`requiredFields`、`missingFields` 和 `rawPayloadCommitted=false`，每个 flow 包含 `redactionVerified`、`providerCoverageAccepted`、`fieldCoverageAccepted`、`fallbackDecisionAccepted`、`quotaPlanAccepted`、`ownerConclusion`、`rawPayloadCommitted=false` 和 `rawEvidenceCommitted=false`。template skeleton 仍会被 intake 阻塞，真实 owner report 只需替换脱敏 evidence id、provider/field 覆盖数组、boolean 和 owner 结论。
- 补充：`ops/release/v1-launch-w0-external-submission-integrity.json` 现在作为 C/D owner W0-01/W0-02 CloudBase / data-source submission integrity / 提交完整性门禁，校验五份 W0 external report/result 是否成对存在、`resultMatchesReport` 是否为 validator-derived / validator 生成且未被手写或过期 result 替代；当前在缺真实 report/result 时为 `blocked_missing_external_reports`，保持 `stillNoGo=true`，不是证据、不替代真实 CloudBase / data-source live 采证、owner 签字或 evidence index 写回。
- 补充：`ops/release/v1-launch-ops-closure-readiness.json` 现在作为 W3-02 / W3-04 / W4-02 telemetry、staging 和 platform closure readiness / 写回预检，读取 telemetry live、staging load 和 required platform flows 的 owner review intake result 与对应 evidence index；当前在缺真实 result 时为 `blocked_missing_ops_results`，且保持 `stillNoGo=true`，不是证据、不替代真实 live/WDT/staging/platform 采证或 evidence index 写回，并继续禁止记录原始 telemetry payload、原始压测指标、原始平台 payload、凭据、私有身份字段和原始媒体。
- 补充：W3-02 telemetry 和 W3-04 staging owner skeleton 已对齐各自 intake validator：telemetry report 顶层包含 `rawPayloadCommitted=false`，每个 requirement 包含 `redactionVerified`、`ownerConclusion`、`rawPayloadCommitted=false` 和 `rawEvidenceCommitted=false`；staging report 顶层包含 `rawMetricsCommitted=false`，每个 requirement 包含 `redactionVerified`、`metricSummaryAccepted`、`rollbackVerified`、`rawMetricsCommitted=false` 和 `rawEvidenceCommitted=false`。这只减少真实 owner 填报时的结构错误，template skeleton 仍会被 intake 阻塞。
- 补充：W4-02 platform evidence owner skeleton 已对齐 `w4-02-platform-evidence-review-intake.mjs`：顶层只保留 `rawEvidenceCommitted=false`，每个 flow 使用 `flowId`、`remoteSwitch`、`remoteSwitchFallbackVerified`、`evidenceRefs`、`ownerConclusion` 和 `rawEvidenceCommitted=false`，不再混入 environment / provider / field / fallback / quota / raw payload / raw metrics generic 字段。template skeleton 仍会被 intake 阻塞，只减少 E/社交/商业化 owner 填真实 platform report 时的结构错误。
- 补充：`ops/release/v1-launch-ops-review-draft-pack.json` 现在作为 W3-02 / W3-04 / W4-02 telemetry、staging 和 platform owner review draft pack，包含三份 `templateOnly` skeleton、report/result/contract 路径、validate command 和 required evidence keys；这些草稿会被 intake 判为 `blocked_unsafe_review_record`，不是证据、不替代真实 live/WDT/staging/platform 采证或关闭门禁。
- 补充：`ops/release/v1-launch-ops-submission-integrity.json` 现在作为 W3-02 / W3-04 / W4-02 telemetry、staging 和 platform submission integrity / 提交完整性门禁，校验三份 OPS report/result 是否成对存在、`resultMatchesReport` 是否为 validator-derived / validator 生成且未被手写或过期 result 替代；当前在缺真实 report/result 时为 `blocked_missing_ops_reports`，保持 `stillNoGo=true`，不是证据、不替代真实 live/WDT/staging/platform 采证、owner 签字或 evidence index 写回。
- 补充：`ops/release/v1-launch-ops-decision-draft-pack.json` 现在作为 A / release owner 的 OPS M17 私有映射与 release-owner downgrade review draft pack，包含 M17 mapping review 和 release-owner downgrade 两份 `templateOnly` skeleton、report/result/contract 路径、validate command、required review / anonymous / downgrade target ids 和私有输入边界；其中 M17 mapping review skeleton 已对齐 `m17-mapping-review-intake.mjs` 的真实 report 形状，顶层使用 `reviewIds`、`rawContactCommitted=false`、`rawFeishuUrlCommitted=false`、`mappingReview`、`opsRecordSmoke`、`evidenceDirectoryReview` 和 `dryRunDecision`，并列出 U001-U020 行级占位；release-owner downgrade skeleton 不再内嵌 `privateInputBoundary` / `doNotRecord` 文案，私有输入边界只保留在 draft 元数据，避免真实降级报告替换占位后仍因 `private mapping table` / `phone number` 模板文字被 intake 判为 unsafe；A owner 填真实脱敏材料时只替换 evidence id、boolean 和 owner 结论，不需要从旧 `reviews[]` 结构手改 JSON；这些草稿会被 intake 判为 `blocked_unsafe_review_record` 或 `blocked_unsafe_downgrade_record`，不是证据、不替代真实飞书私有映射复核、release-owner 降级决策或关闭门禁。
- 补充：`ops/release/v1-launch-ops-decision-draft-pack.json` 现在还把 release-owner 降级草稿所需的 `releaseSafetyScanGuard` 与 `blockingInputRequestFreshnessGuard` 从 release decision guard 透出到 `sourceReleaseDecisionGuard`、`release_owner_downgrade` draft 和 `materializeInstructions.requiredPreflightGuardIds`；release owner 填写 downgrade / 降级报告前必须看到这两个 preflight guard，若安全扫描或 blocking input freshness 失败仍保持 no-go，不替代真实证据或降级决策。
- 补充：`ops/release/v1-launch-ops-decision-submission-integrity.json` 现在作为 A / release owner 的 M17 mapping 与 release-owner downgrade submission integrity / 提交完整性门禁，校验两份 OPS decision report/result 是否成对存在、`resultMatchesReport` 是否为 validator-derived / validator 生成且未被手写或过期 result 替代；当前在缺真实 report/result 时为 `blocked_missing_ops_decision_reports`，保持 `stillNoGo=true`，不是证据、不替代真实飞书私有映射复核、release-owner 降级决策或关闭门禁。
- 补充：`ops/release/v1-launch-ops-decision-draft-pack.json` 现在把同源 `releaseOwnerDowngradeGuard` 透出到 `sourceReleaseDecisionGuard` 和 `release_owner_downgrade` draft；`ops/release/v1-launch-ops-decision-submission-integrity.json` 也把 `releaseOwnerDowngradeGuard` 保留在 `sourceReleaseDecisionGuard` 与 `release_decision_guard` submission 中，当前 `not_recorded` / `release-owner downgrade intake result is missing` 只做 no-go 提醒，不替代真实飞书私有映射复核、release-owner 降级报告或证据关闭。
- 补充：`ops/release/v1-launch-submission-readiness-index.json` 现在作为 release owner 的 aggregate submission readiness / 提交 readiness 索引，汇总 GUI、W0 external、W3/W4 OPS 和 M17/decision 四个 guard 的 12 份 report/result 配对状态；当前为 `blocked_missing_submission_reports` 且保持 `stillNoGo=true`，不是证据、不替代真实 live/WDT/飞书采证、owner 签字、closure readiness 或 evidence index 写回。
- 补充：`ops/release/v1-launch-submission-readiness-index.json` 现在还把 release-owner submission readiness 的 `releasePreflightGuards` 透传到 owner handoff / `submissionReadiness` checkpoint，包含同源 `releaseSafetyScanGuard` 与 `blockingInputRequestFreshnessGuard`；release owner 即使只看 aggregate readiness，也能看到安全扫描和 blocking input freshness 的 no-go 前置门禁，且该索引不替代真实证据或降级决策。
- 补充：`ops/release/v1-launch-closure-readiness-index.json` 现在作为 release owner 的 aggregate closure readiness / 闭环预检写回索引，汇总 GUI、W0 external、W3/W4 OPS 和 M17 closure readiness 的 8 个 requirement 写回状态；当前为 `blocked_missing_closure_results` 且保持 `stillNoGo=true`，不是证据、不替代真实 live/WDT/飞书采证、owner 签字或 evidence index / Dry Run 报告写回。
- 补充：`ops/release/v1-launch-closure-readiness-index.json` 现在还把 `releasePreflightGuards` 从 `ops/release/v1-launch-submission-readiness-index.json` 透传到 owner handoff / `closureReadiness` checkpoint，包含同源 `releaseSafetyScanGuard` 与 `blockingInputRequestFreshnessGuard`；release owner 在做 evidence index 或 Dry Run 写回前也能看到安全扫描和 blocking input freshness 的 no-go 前置门禁，且该索引不替代真实证据或降级决策。
- 补充：`ops/release/w4-02-owner-handoff.json` 现在内嵌 release owner 的 `submissionReadiness` checkpoint，引用 `ops/release/v1-launch-submission-readiness-index.json` 的 4 个 guard / 12 份 report-result 配对摘要，并把 `node tools/release/v1-launch-submission-readiness-index.mjs --print` 作为交接后的总复核命令；当前仍为 `blocked_missing_submission_reports`、`stillNoGo=true`，只做 owner handoff 导航，不关闭、不替代真实证据或 evidence index 写回。
- 补充：`ops/release/w4-02-owner-handoff.json` 现在也内嵌 release owner 的 `closureReadiness` checkpoint，引用 `ops/release/v1-launch-closure-readiness-index.json` 的 4 个 closure guard / 8 个 requirement 写回摘要，并把 `node tools/release/v1-launch-closure-readiness-index.mjs --print` 作为提交完整性之后的总复核命令；当前仍为 `blocked_missing_closure_results`、`stillNoGo=true`，只做 owner handoff 导航，不关闭、不替代真实证据、evidence index 写回或 Dry Run 报告写回。
- 补充：`ops/release/w4-02-owner-handoff.json` 现在也内嵌 release owner 的 `reviewWindowStaleness` 与 `reviewWindowCurrentness` checkpoint；前者直接从 readiness summary 保留当前 no-go owner review 窗口已过期的历史来源，后者引用 2026-05-24T09:00:00+08:00 currentness 并给出 `recommendedNextReviewAt=2026-05-24T18:00:00+08:00` 和 `nextAction`；这些 checkpoint 保持 `keepsNoGo=true`，只提醒 release owner 重新排期复核，不关闭真实 live/WDT/飞书 evidence 或 owner downgrade。
- 补充：`ops/release/w4-02-owner-handoff.json` 现在也内嵌 release owner 的 `releaseSafetyScan` checkpoint，引用 `ops/release/v1-launch-release-safety-scan.json` 的发布 JSON 安全扫描摘要，当前 `violationCount=0`、`stillNoGo=true`，只提醒 release owner 复跑 `node tools/release/v1-launch-release-safety-scan.mjs --print` 并确认交接 JSON 无 raw evidence / credential / private identity / official / 博彩风险，不关闭、不替代真实 live/WDT/飞书 evidence 或 owner downgrade。
- 补充：`ops/release/w4-02-review-snapshot.json` 现在也内嵌 release owner 的 `releaseSafetyScan` checkpoint，引用 `ops/release/v1-launch-release-safety-scan.json` 的发布 JSON 安全扫描摘要，当前 `violationCount=0`、`stillNoGo=true`，只提醒 go/no-go review 现场复核发布 JSON 安全扫描，不关闭、不替代真实 live/WDT/飞书 evidence 或 owner downgrade。
- 补充：`ops/release/w4-02-review-snapshot.json` 现在也内嵌 owner handoff 的 `submissionReadiness` 与 `closureReadiness` aggregate readiness checkpoint，并保留 `releasePreflightGuards` / `releaseSafetyScanGuard` / `blockingInputRequestFreshnessGuard`；release owner 在 go/no-go review 现场能同时看到提交完整性、闭环写回 readiness、安全扫描和 freshness，且这些 checkpoint 继续 `stillNoGo=true`，不替代真实 live/WDT/飞书 evidence、evidence index 写回或 owner downgrade。
- 补充：`ops/release/v1-launch-completion-audit.json` 现在也内嵌来自 `ops/release/w4-02-review-snapshot.json` 的 `submissionReadiness` 与 `closureReadiness` aggregate readiness checkpoint，并保留 `releasePreflightGuards` / `releaseSafetyScanGuard` / `blockingInputRequestFreshnessGuard`；release owner 从 completion audit 首屏即可看到提交完整性、闭环写回 readiness、安全扫描和 freshness，且这些 checkpoint 继续 `stillNoGo=true`，不替代真实 live/WDT/飞书 evidence、evidence index 写回或 owner downgrade。
- 补充：`W4-02:v1-no-writeback-chain` / `tools/release/v1-launch-no-writeback-chain.test.mjs` 现在作为 W4-02 no-writeback chain 门禁，交叉校验 submissionReadiness、closureReadiness、owner handoff、review snapshot 和 completion audit 在缺 12 份 report/result 与 11 个 closure result 时保持一致的 no-writeback / no-go 语义；只要 `canProceedToEvidenceIndexWriteback=false`、`canProceedToAllClosureWriteback=false`、`canApplyAutomatically=false`、`canMarkGoalComplete=false` 或 `canEnterProductionRc=false` 任一链路漂移，完整回归会阻断。该门禁继续 `stillNoGo=true`，仍不关闭真实 live/WDT/飞书 evidence、evidence index 写回或 owner downgrade。
- 补充：`ops/release/w4-02-release-decision-guard.json` 现在新增 `releaseSafetyScanGuard` 不变量，引用 `ops/release/v1-launch-release-safety-scan.json`；只有安全扫描 `pass` 且 `violationCount=0` 时才允许 `canChangeToGo` 进入 release owner go review，若 scan 为 `fail` 或发现泄漏风险会继续 no-go 并阻断 production RC。
- 补充：`ops/release/w4-02-release-decision-guard.json` 现在新增 `ownerCommandIntegrityGuard` / owner command 命令完整性不变量，引用 `ops/release/v1-launch-owner-command-integrity.json` 并作为 `canChangeToGo` / production RC / go 前置条件；只有 `scriptMissingCount=0`、`unsafeCommandCount=0`、`outputPathViolationCount=0`、`validatePathViolationCount=0` 且命令完整性为 pass 时才允许进入 go review，否则继续 no-go 阻断，当前仍保留 `stillNoGo=true`。
- 补充：`ops/release/v1-launch-release-safety-scan.json` 现在作为 release owner 的发布 JSON 安全扫描，覆盖 `ops/release/*.json` 与 `ops/playtest/m17-gray-rollout/*.json`，检查 raw evidence / 原始证据路径、credential / 凭据赋值、private identity / 私密身份、手机号、official/官方赛事和博彩 wording；当前 `violationCount=0` 且保持 `stillNoGo=true`，只证明当前交接产物未发现这些泄漏，不关闭、不替代真实 live/WDT/飞书证据或 release-owner 决策。
- 补充：`ops/release/v1-launch-release-safety-scan.json` 现在还扫描 `ops/playtest/**/evidence/` 原始文件，输出 `rawEvidenceFileCount`；若发现原始截图/原始录屏会 fail 并阻断 no-go/production RC 交接，不允许把原始媒体提交到仓库。
- 补充：`ops/release/v1-launch-release-safety-scan.json` 现在还扫描 `ops/playtest/**/*.md` 脱敏报告，输出 `markdownViolationCount=0`；Markdown 只查 raw path、凭据、openid/unionid/session_key 和手机号泄漏，若发现会 fail 并阻断 no-go/production RC 交接，运营文档里的博彩风险处置说明不等同玩家文案。
- 补充：`ops/release/v1-launch-release-safety-scan.json` 现在还扫描 launch-support JSON / 支撑 JSON，包括 `client/build-matrix/*.json`、`cloudbase/database/*.json`、`cloudbase/functions/config/*.json`、`tools/poster-preview/*.json` 和 `tools/seed/*.json`，输出 `scannedLaunchSupportJsonArtifactCount=6` 与 `launchSupportJsonViolationCount=0`；该扫描检查 raw path、凭据、openid/unionid/session_key、手机号、official wording 和博彩词泄漏，并不误判 CloudBase 索引清单中 `openid` 这类 schema/key 名称，若发现 sensitive leak 会 fail 并阻断 no-go/production RC 交接。
- 补充：`ops/release/v1-launch-release-safety-scan.json` 现在还扫描 source config JSON / 源配置 JSON，包括 `client/package.json`、`client/tsconfig.json`、`client/settings/v2/packages/*.json`、`packages/shared/package.json` 和 `packages/shared/tsconfig.json`，输出 `scannedSourceConfigJsonArtifactCount=11` 与 `sourceConfigJsonViolationCount=0`；该扫描检查 raw path、凭据、openid/unionid/session_key、手机号、official wording 和博彩词泄漏，并不误判安全的 package 名称或配置 key，若发现 sensitive leak 会 fail 并阻断 no-go/production RC 交接。
- 补充：`ops/release/v1-launch-release-safety-scan.json` 现在还扫描 Cocos profile JSON / Cocos 配置 JSON，包括 `client/.creator/*.json` 与 `client/profiles/v2/**/*.json`，输出 `scannedCocosProfileJsonArtifactCount=10` 与 `cocosProfileJsonViolationCount=0`；该扫描检查 raw path、凭据、openid/unionid/session_key、手机号、official wording 和博彩词泄漏，并不误判安全的 Cocos profile 配置 key，若发现 sensitive leak 会 fail 并阻断 no-go/production RC 交接。
- 补充：`ops/release/v1-launch-release-safety-scan.json` 现在还扫描 Cocos asset JSON / Cocos 资源 JSON，包括 `client/assets/**/*.meta`、`client/assets/**/*.scene`、`client/assets/**/*.prefab` 和 `client/assets/**/*.fire`，输出 `scannedCocosAssetJsonArtifactCount=81` 与 `cocosAssetJsonViolationCount=0`；该扫描检查 raw path、凭据、openid/unionid/session_key、手机号、official wording 和博彩词泄漏，并不误判安全的 UUID、importer 或 scene JSON metadata key，若发现 sensitive leak 会 fail 并阻断 no-go/production RC 交接。
- 补充：`ops/release/v1-launch-release-safety-scan.json` 现在还扫描 client runtime TypeScript / 客户端运行时代码，即 `client/assets/scripts/**/*.ts`，输出 `scannedClientRuntimeTypeScriptArtifactCount=62` 与 `clientRuntimeTypeScriptViolationCount=0`；该扫描检查 raw path、凭据、openid/unionid/session_key、手机号、official wording 和博彩词泄漏，并不误判安全 TypeScript identifier、API type 或占位文案，若发现 sensitive leak 会 fail 并阻断 no-go/production RC 交接。
- 补充：`ops/release/v1-launch-release-safety-scan.json` 现在还扫描 CloudBase runtime JavaScript / 云函数运行时代码，即 `cloudbase/functions/**/*.js`，输出 `scannedCloudBaseRuntimeJavaScriptArtifactCount=18` 与 `cloudBaseRuntimeJavaScriptViolationCount=0`；该扫描检查 raw path、凭据、openid/unionid/session_key、手机号、unsafe official/博彩 copy，并不误判安全 JavaScript identifier 或用于拦截用户内容的 `FORBIDDEN_*` compliance filter regex，若发现 sensitive leak 会 fail 并阻断 no-go/production RC 交接。
- 补充：`ops/release/v1-launch-release-safety-scan.json` 现在还扫描 shared package TypeScript / 共享包 TypeScript，即 `packages/shared/src/**/*.ts`，输出 `scannedSharedPackageTypeScriptArtifactCount=29` 与 `sharedPackageTypeScriptViolationCount=0`；该扫描检查 raw path、凭据、openid/unionid/session_key、手机号、official wording 和博彩词泄漏，并不误判安全 TypeScript identifier、type 或 schema key，若发现 sensitive leak 会 fail 并阻断 no-go/production RC 交接。
- 补充：`ops/release/v1-launch-release-safety-scan.json` 现在还扫描 tool-support runtime MJS / 工具运行时代码，包括 `tools/seed/*.mjs`、`tools/poster-preview/*.mjs`、`tools/loadtest/*.mjs` 和 `tools/test/mvp-regression.mjs`，输出 `scannedToolSupportRuntimeMjsArtifactCount=6` 与 `toolSupportRuntimeMjsViolationCount=0`；该扫描检查 raw path、凭据、openid/unionid/session_key、手机号、official wording 和博彩词泄漏，并不误判安全的 import.meta.url CLI 样板、camelCase env 变量名或用于拦截内容的 `FORBIDDEN_*` compliance filter regex，若发现 sensitive leak 会 fail 并阻断 no-go/production RC 交接。
- 补充：`ops/release/v1-launch-release-safety-scan.json` 现在还扫描 poster preview HTML / 海报预览 HTML，即 `tools/poster-preview/*.html`，输出 `scannedPosterPreviewHtmlArtifactCount=1` 与 `posterPreviewHtmlViolationCount=0`；该扫描检查 raw path、凭据、openid/unionid/session_key、手机号、official wording 和博彩词泄漏，并不误判安全的原创海报预览文案，若发现 sensitive leak 会 fail 并阻断 no-go/production RC 交接。
- 补充：`ops/release/v1-launch-release-safety-scan.json` 现在还扫描 release tooling runtime MJS / 发布工具运行时代码，即 `tools/release/*.mjs`（排除 `.test.mjs`），输出 `scannedReleaseToolingRuntimeMjsArtifactCount=48` 与 `releaseToolingRuntimeMjsViolationCount=0`；该扫描检查 raw path、凭据、openid/unionid/session_key、手机号、unsafe copy 泄漏，并不误判安全的 import.meta.url CLI 样板或用于拦截内容的 `FORBIDDEN_*` / 安全正则，若发现 sensitive leak 会 fail 并阻断 no-go/production RC 交接。
- 补充：`ops/release/v1-launch-release-safety-scan.json` 现在还扫描 release-doc Markdown / 交接 Markdown，包括根目录 owner/agent Markdown（`AGENTS.md`、`README.md`）、support Markdown（`client/**/*.md`、`cloudbase/**/*.md`、`packages/**/*.md`、`tools/**/*.md`）、`docs/**/*.md`（排除 `docs/archive/**`）以及 `ops/data-source/**/*.md`、`ops/compliance/**/*.md`、`ops/art/**/*.md` 和 `ops/content-calendar/**/*.md`，输出 `scannedReleaseMarkdownArtifactCount=52` 与 `docMarkdownViolationCount=0`；该扫描只查 raw path、凭据、openid/unionid/session_key 和手机号泄漏，不误判合规/素材文档中作为禁止示例出现的官方 IP 或博彩词，若发现 sensitive leak 会 fail 并阻断 no-go/production RC 交接。
- 补充：`ops/release/v1-launch-release-safety-scan.json` 现在还扫描长跑 harness 的 `task_list.json` 与 `progress.md`，输出 `harnessViolationCount=0`；若记录原始证据路径、raw path、凭据、openid/unionid/session_key、手机号或私密身份会 fail 并阻断 no-go/production RC 交接。
- 补充：`ops/release/v1-launch-release-safety-scan.json` 现在还扫描 `ops/data-source/**/*.json` W0-02 live sample 数据源报告，输出 `dataSourceViolationCount=0`；数据源报告只查 raw path / 原始路径、凭据 credential、openid/unionid/session_key 和手机号泄漏，若发现会 fail 并阻断 no-go/production RC 交接。
- 补充：`ops/release/v1-launch-owner-command-integrity.json` 现在作为 release owner 的 owner command / 命令完整性门禁，汇总 owner handoff、review snapshot、blocker crosswalk、action queue、owner next actions、local ready slice、blocking input request pack、completion audit、submission/closure readiness、GUI/W0/OPS/OPS-decision draft/submission/closure 和 evidence index 中的 command-bearing 交接命令；当前 `artifactCount=41`、`commandCount=1518`、`scriptMissingCount=0`、`unsupportedCommandCount=0`、`unsafeCommandCount=0`、`outputPathViolationCount=0`、`validatePathViolationCount=0`、`envAssignmentViolationCount=0`、`stillNoGo=true`，只证明命令引用和输出路径可复核，不替代真实 live/WDT/飞书证据或关闭门禁。
- 补充：`ops/release/v1-launch-completion-audit.json` 现在把 `owner_command_integrity` / owner command 命令完整性作为目标级 requirement，并让 `release_decision_guard` 的 `dependsOnRequirementIds` 显式依赖它；release owner 在使用 release decision guard 前能看到 `scriptMissingCount=0`、`unsafeCommandCount=0`、`outputPathViolationCount=0`、`validatePathViolationCount=0` 和 `stillNoGo=true`，该 requirement 只证明命令入口安全可复核，不替代真实 live/WDT/飞书证据或关闭门禁。
- 补充：`W4-02:client-compliance-copy` 现在同时扫描玩家可见 TS 源与 Cocos scene/asset 场景资源，拦截官方 IP、博彩、支付、商店和通行证入口文案，避免 `.scene` 中的玩家可见文案绕过审核包合规门禁。
- PK GUI 证据缺口已同步进 W4-02 平台证据 `pk_opponent_gui` flow 和 RC 风险台账 `RC-P1-010`；`pk.enabled` 保持可远程关闭，缺 fresh 证据时只能灰度或关闭。
- 已新增 `ops/release/ux-game-feel-evidence-index.json`，把 UX02 Player Home game-feel fresh 720x1280 Cocos/WDT 证据、UX owner sign-off 和 Cocos information profile 发布确认纳入 `needs_review` 门禁，并在 RC 风险台账新增 `RC-P1-008`。
- W1-GUI fresh 主流程证据缺口已同步进 RC 风险台账 `RC-P1-009`；`cocos_wdt_manual` 现在不再只依赖旧 M15/UX01 baseline，而是要求 `ops/release/w1-core-flow-gui-evidence-index.json` 关闭或有 owner 签字降级；真实人工材料写回前必须先运行 `node tools/release/w1-core-flow-review-intake.mjs --validate ops/release/w1-core-flow-review-intake-report.json --output ops/release/w1-core-flow-review-intake-result.json`，且 `templateOnly=true`、`status=draft_template_not_evidence` 或未替换 `<redacted ...>` 占位符会继续 no-go。
- UX evidence gate 现在会读取 `client/settings/v2/packages/information.json` 并脱敏记录 customSplash/removeSplash 当前开启但表单未完成的状态；RC 风险台账 `RC-P1-003` 已明确发布前必须由 owner 在 Cocos Creator release UI 复核。2026-05-18 已为 Player Home fresh 视觉验收和 Cocos information profile owner 确认补齐采证 playbook。
- 已新增 `ops/release/w0-02-data-source-live-evidence-index.json`，把 provider 凭据、主源/备源 live sample、字段覆盖、`needs_review` 人工复核、配额/限频和脱敏报告纳入 W0-02 release evidence 门禁。
- 当前发布结论为 `no_go_to_production`：本地门禁通过，但 `ops/release/w0-01-cloudbase-live-evidence-index.json` 中的 CloudBase dev/staging live smoke、`ops/release/w0-02-data-source-live-evidence-index.json` 中的真实数据源 live sample、Wave 1 fresh Cocos/WDT 主流程证据、PK GUI 证据、telemetry live evidence、staging 100k load、UX game-feel review、live 平台分享/广告证据仍未闭环。
- 风险台账明确未解决产品 P0 为 0；开放 P1 均有 owner、`dueAt`、降级策略和处置 playbook。
- 6/11 开幕日策略已写入：只允许 P0/P1 修复、功能开关回滚、CloudBase 配置/数据修正、客服与稳定性响应；不发布大功能。
- 新增 `tools/release/w4-02-rc-checklist.test.mjs`，校验 RC checklist 覆盖所有必备门禁、风险台账字段完整、无敏感联系人/凭据/合规禁词。
- 新增 `tools/release/w4-02-platform-evidence-index.test.mjs`，校验证据索引覆盖必备平台流程、未通过流程必须列出缺失证据和采证 playbook、通过流程必须有 WDT/真机/live 证据，且不引用 `ops/playtest/**/evidence/` 原始文件、不包含私密身份或凭据。
- 新增 `tools/release/w4-02-platform-evidence-review-intake.test.mjs`，校验 redacted review intake contract 能区分完整候选、部分候选、远程开关 fallback 缺失、错误 viewport、template skeleton、未替换 `<redacted ...>` 占位符和原始平台 payload/私密字段泄漏，并覆盖 `--validate ops/release/w4-02-platform-evidence-review-intake-report.json --output ops/release/w4-02-platform-evidence-review-intake-result.json` 的真实报告结果输出链路。
- 新增 `tools/release/ux-game-feel-evidence-index.test.mjs`，校验 UX evidence index 的 redaction、必查 surface、Player Home `needs_review` 缺失项和 Cocos information profile owner 确认。
- 新增 `tools/release/w0-02-data-source-live-evidence-index.test.mjs`，校验数据源 evidence index 的 provider、必查字段、缺失项、manual review 降级和脱敏规则。
- 本地回归已新增 `W4-02:rc-checklist`、`W4-02:platform-evidence-index`、`W4-02:platform-evidence-review-intake`、`W4-02:client-compliance-copy`、`W4-02:remote-switch-closure`、`W4-02:readiness-summary`、`W4-02:owner-handoff`、`W4-02:owner-review-template-pack`、`W4-02:v1-blocker-crosswalk`、`W4-02:v1-action-queue`、`W4-02:v1-owner-next-actions`、`W4-02:v1-local-ready-slice`、`W4-02:v1-blocking-input-request-pack`、`W4-02:v1-blocking-input-request-pack-freshness`、`W4-02:v1-harness-blocker-sync`、`W4-02:v1-no-writeback-chain`、`W4-02:v1-owner-command-integrity`、`W4-02:v1-gui-tooling-readiness`、`W4-02:v1-gui-tooling-currentness`、`W4-02:v1-gui-evidence-preflight`、`W4-02:v1-gui-owner-checklist`、`W4-02:v1-gui-review-draft-pack`、`W4-02:v1-gui-submission-integrity`、`W4-02:v1-gui-closure-readiness`、`W4-02:v1-ops-closure-readiness`、`W4-02:v1-ops-review-draft-pack`、`W4-02:v1-ops-submission-integrity`、`W4-02:v1-ops-decision-draft-pack`、`W4-02:v1-ops-decision-submission-integrity`、`W4-02:v1-submission-readiness-index`、`W4-02:v1-closure-readiness-index`、`W4-02:v1-release-safety-scan`、`W4-02:v1-doc-sync`、`W4-02:artifact-freshness`、`W4-02:review-snapshot`、`W4-02:v1-review-window-currentness`、`W4-02:release-decision-guard`、`W4-02:v1-completion-audit`、`W4-02:release-owner-downgrade-intake`、`W0-01:live-evidence-index`、`W0-01:live-smoke-report-intake`、`W0-01:live-review-intake`、`W0-02:live-evidence-index`、`W0-02:live-sample-report-intake`、`W0-02:live-sample-review-intake`、`W0:external-readiness-snapshot`、`W0:external-readiness-env-probe`、`W0:external-closure-readiness`、`W0:external-review-draft-pack`、`W0:external-submission-integrity`、`OPS-01:m17-mapping-review-intake`、`OPS-01:m17-ops-closure-readiness`、`OPS-02:m17-dryrun-readiness-guard`、`W1-GUI:core-flow-evidence`、`W1-GUI:core-flow-review-intake`、`W2-03:pk-gui-evidence`、`W2-03:pk-gui-review-intake`、`W3-02:telemetry-live-review-intake`、`W3-04:staging-load-review-intake`、`UX-GUI:game-feel-evidence` 和 `UX-GUI:game-feel-review-intake` 检查；2026-05-23 已运行 `node tools/test/mvp-regression.mjs`，当前完整基准更新为 128/128 Pass。`ops/release/v1-launch-blocker-crosswalk.json` 现在把 9 个开放目标级 requirement 映射到 owner handoff item、validate report template、submission integrity / 提交完整性门禁、release-owner downgrade path 和 evidence index open items；`ops/release/v1-launch-owner-next-actions.json` 现在把 action queue 归并成 7 个 owner 分组，暴露 ready / external input blocked / dependency waiting 状态、下一检查点、命令、模板、输出索引和记录边界，并在 owner board 上游新增私有输入边界，其中 `ops_m17_mapping_review` 需要私有 M17 映射源；`ops/release/v1-launch-local-ready-slice.json` 现在把 2 个 owner 当前可做的 3 条无外部凭据 action 单独抽出，并新增 `privateInputRequiredActionIds` / `readyWithoutPrivateInputActionIds` 边界，其中 `ops_m17_mapping_review` 需要私有输入和私有 M17 映射源，方便 E 和 A 优先补 fresh GUI / UX / M17 mapping 材料但不误判证据性质；`ops/release/v1-launch-owner-command-integrity.json` 现在校验 5 个 owner 交接/队列/审计产物里的命令引用、占位 env assignment 和 validate/output 路径，当前 `scriptMissingCount=0`、`unsafeCommandCount=0`、`outputPathViolationCount=0`、`validatePathViolationCount=0`、`stillNoGo=true`；`ops/release/v1-launch-gui-tooling-readiness.json` 现在作为 E owner 的 GUI tooling readiness 探针，校验 Cocos 720x1280 portrait 项目配置、Main.scene、Cocos/CocosDashboard 和 WDT 应用可用性，当前 `readyForManualGuiCapture=true`、`canCloseGuiEvidence=false`、`stillNoGo=true`，只证明本机可进入人工采证，不替代 fresh Cocos/WDT evidence、UX sign-off 或 release owner confirmation；`ops/release/v1-launch-gui-tooling-currentness.json` 现在作为 E owner GUI tooling 当前性门禁，2026-05-23 对比已刷新到 2026-05-23 的持久 readiness 后输出 `mustRerunToolingProbeBeforeManualCapture=false`、`status=gui_tooling_current_ready_for_manual_capture`、`stillNoGo=true`，`node tools/release/v1-launch-gui-tooling-readiness.mjs --checked-at 2026-05-23T11:35:00+08:00 --print` 可重跑刷新 readiness 版本/时间，但这些 tooling 产物仍不关闭、不替代真实 Cocos/WDT evidence、UX sign-off 或 release owner confirmation；`ops/release/v1-launch-gui-evidence-preflight.json` 现在把 E owner 的 GUI 720x1280 采证 `captureQueue`、最小 result 输出、GUI tooling readiness/currentness 和 Cocos information profile 风险汇成脱敏预检，并继续保持 `stillNoGo=true`，不替代真实 WDT/live/飞书证据或 release-owner 降级结论；`ops/release/v1-launch-local-ready-slice.json` 现在还新增 `executionPlan` / `minimumEvidenceOutputs`，按 owner 给出最小证据输出、validate 命令顺序、记录/禁止记录边界和模板 skeleton 安全状态，并继续保持 `stillNoGo=true`，不替代真实 WDT/live/飞书证据或 release-owner 降级结论；`telemetry_live` 因 CloudBase live persistence 依赖，已留在 dependency waiting，等待 `cloudbase_live_smoke` 后再推进；`W0-01:live-smoke-report-intake` 会把 `templateOnly=true` / `draft_template_not_evidence` 或未替换 `<redacted ...>` 占位符的 CloudBase live smoke report 阻塞，不能进入 owner review；`W0-01:live-review-intake` 会把同类 CloudBase live review 判为 `blocked_unsafe_review_record`，不能写回 CloudBase live evidence；`W0-02:live-sample-report-intake` 会把同类 data-source live sample report 阻塞，不能进入 owner review；`W0-02:live-sample-review-intake` 会把同类 data-source live review 判为 `blocked_unsafe_review_record`，不能写回数据源 live evidence；`W0:external-submission-integrity` 会把缺 report/result、手写或过期 result、template skeleton、原始 payload、凭据、私密身份、手机号和合规禁词阻塞，不能进入 W0 external closure readiness 或 evidence index 写回；`UX-GUI:game-feel-review-intake` 会把同类 UX review 判为 `blocked_unsafe_review_record`，不能写回 UX game-feel evidence；`W1-GUI:core-flow-review-intake` 会把同类 Wave 1 GUI review 判为 `blocked_unsafe_review_record`，不能写回 W1 core-flow evidence；`W2-03:pk-gui-review-intake` 会把同类 PK GUI review 判为 `blocked_unsafe_review_record`，不能写回 PK GUI evidence；`W3-02:telemetry-live-review-intake` 会把同类 telemetry live review 判为 `blocked_unsafe_review_record`，不能写回 telemetry live evidence；`W3-04:staging-load-review-intake` 会把同类 staging load review 判为 `blocked_unsafe_review_record`，不能写回 staging load evidence；`W4-02:platform-evidence-review-intake` 会把 `templateOnly=true` / `draft_template_not_evidence` 或未替换 `<redacted ...>` 占位符的 platform review 判为 `blocked_unsafe_review_record`，不能写回平台证据；`OPS-01:m17-mapping-review-intake` 会把同类 M17 mapping review 判为 `blocked_unsafe_review_record`，不能写回 Dry Run review 或触发 OPS-02 readiness；`ops/release/v1-launch-ops-decision-submission-integrity.json` 会把缺 M17 / release-owner decision report/result、手写或过期 result、template skeleton、原始证据/私密身份/凭据/合规禁词阻塞，不能进入 M17 closure readiness 或 release decision guard；`W4-02:release-decision-guard` 会在存在当前版本 `w4-02-release-owner-downgrade-intake-result-20260520` / `w4-02-release-owner-downgrade-report-20260520`、完整 accepted、未过期、不是 `templateOnly` skeleton、没有未替换 `<redacted ...>` 占位符、没有原始证据/私密身份/凭据/合规禁词且覆盖当前所有生产阻塞目标的 downgrade result 时桥接降级路径；旧版本 result 会显示为 `stale_or_rejected`，过期 result 会显示为 `expired_or_rejected`，缺 target 的 result 会显示为 `accepted_partial_current_target_coverage`，模板 skeleton 或占位符 report 会被 `W4-02:release-owner-downgrade-intake` 判为 `blocked_unsafe_downgrade_record`，手写 unsafe result 还会被 release decision guard 的 `resultValidationReasons` 阻断，这些都继续 no-go；同时仍要求 recorded release decision 与 computed decision 一致后才允许 production RC；`W4-02:artifact-freshness` 额外保证 RC checklist、readiness summary、owner handoff、review snapshot、release decision guard、completion audit、crosswalk、action queue、owner next actions、local ready slice、GUI review draft pack、GUI submission integrity、GUI closure readiness、W0 external closure readiness、W0 external review draft pack、W0 external submission integrity、W3/W4 ops closure readiness、W3/W4 ops review draft pack、W3/W4 ops submission integrity、OPS/M17 release decision draft pack、OPS decision submission integrity、submission readiness index、closure readiness index、release safety scan 和 M17 OPS closure readiness 的 2026-05-20 rollover metadata 不漂移。这些都只作为交接/复核辅助，不关闭真实证据缺口。

涉及文件：

- `ops/release/w4-02-rc-checklist.json`
- `ops/release/w4-02-platform-evidence-index.json`
- `ops/release/w4-02-platform-evidence-review-intake-contract.json`
- `ops/release/w4-02-readiness-summary.json`
- `ops/release/v1-launch-blocker-crosswalk.json`
- `ops/release/v1-launch-action-queue.json`
- `ops/release/v1-launch-owner-next-actions.json`
- `ops/release/v1-launch-local-ready-slice.json`
- `ops/release/v1-launch-gui-evidence-preflight.json`
- `ops/release/w4-02-owner-handoff.json`
- `ops/release/w4-02-review-snapshot.json`
- `ops/release/w4-02-release-decision-guard.json`
- `ops/release/w0-01-cloudbase-live-evidence-index.json`
- `ops/release/w0-01-cloudbase-live-review-intake-contract.json`
- `ops/release/w0-01-cloudbase-live-review-intake-result.json`
- `ops/release/w0-02-data-source-live-evidence-index.json`
- `ops/release/w3-02-telemetry-live-review-intake-contract.json`
- `ops/release/w3-02-telemetry-live-review-intake-result.json`
- `ops/release/w3-04-staging-load-evidence-index.json`
- `ops/release/w3-04-staging-load-review-intake-contract.json`
- `ops/release/w3-04-staging-load-review-intake-result.json`
- `ops/release/ux-game-feel-evidence-index.json`
- `tools/release/w4-02-rc-checklist.test.mjs`
- `tools/release/w4-02-platform-evidence-index.test.mjs`
- `tools/release/w4-02-platform-evidence-review-intake.mjs`
- `tools/release/w4-02-platform-evidence-review-intake.test.mjs`
- `tools/release/w4-02-readiness-summary.mjs`
- `tools/release/w4-02-readiness-summary.test.mjs`
- `tools/release/v1-launch-action-queue.mjs`
- `tools/release/v1-launch-action-queue.test.mjs`
- `tools/release/v1-launch-owner-next-actions.mjs`
- `tools/release/v1-launch-owner-next-actions.test.mjs`
- `tools/release/v1-launch-local-ready-slice.mjs`
- `tools/release/v1-launch-local-ready-slice.test.mjs`
- `tools/release/v1-launch-gui-evidence-preflight.mjs`
- `tools/release/v1-launch-gui-evidence-preflight.test.mjs`
- `tools/release/w4-02-owner-handoff.mjs`
- `tools/release/w4-02-owner-handoff.test.mjs`
- `tools/release/w4-02-review-snapshot.mjs`
- `tools/release/w4-02-review-snapshot.test.mjs`
- `tools/release/w4-02-release-decision-guard.mjs`
- `tools/release/w4-02-release-decision-guard.test.mjs`
- `tools/release/w0-01-cloudbase-live-evidence-index.test.mjs`
- `tools/release/w0-01-cloudbase-live-review-intake.mjs`
- `tools/release/w0-01-cloudbase-live-review-intake.test.mjs`
- `tools/release/w0-02-data-source-live-evidence-index.test.mjs`
- `tools/release/w3-04-staging-load-evidence-index.test.mjs`
- `tools/release/w3-04-staging-load-review-intake.mjs`
- `tools/release/w3-04-staging-load-review-intake.test.mjs`
- `tools/release/ux-game-feel-evidence-index.test.mjs`
- `tools/test/mvp-regression.mjs`
- `tools/test/mvp-regression.manifest.test.mjs`

## 9. 并行运营线

运营线继续推进但不阻塞开发主线：

- FEISHU-M17-MAP-001：复核 U001-U020 20/20 行真实联系人映射。
- FEISHU-M17-OPS-001：跑一条匿名运营记录链路 smoke。
- FEISHU-M17-EVIDENCE-001：确认截图/录屏目录权限、打码要求、撤回流程。
- OPS-01 mapping review intake：主线程脱敏复核材料需先通过 `node tools/release/m17-mapping-review-intake.mjs --validate ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json --output ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json`，只允许记录 Evidence ID、20/20 行数、owner 结论、intake result 和 Dry Run 条件结论；`templateOnly=true`、`status=draft_template_not_evidence` 或未替换 `<redacted ...>` 占位符会被判为 `blocked_unsafe_review_record`，不允许写入真实联系人、原始飞书链接或原始截图/录屏。
- OPS-02 Dry Run readiness guard：OPS-01 result 缺失、result 版本/`reviewVersion`/ready flow/脱敏 refs 不满足当前口径、10-20 人 Dry Run 指标缺失或 100+ 指标未达标时，`ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json` 必须保持禁邀和禁全灰。
- M17-DryRun：10-20 人受控灰度。
- M17 Full Gray：100-300 人灰度与问题清零。

## 10. 每日固定验证

开发任务合入前至少运行：

```bash
npm exec --yes --package=typescript -- tsc -p packages/shared/tsconfig.json --noEmit
npm exec --yes --package=typescript@5.4.5 -- tsc -p client/tsconfig.json --noEmit
node tools/test/mvp-regression.mjs
git diff --check
```

涉及 GUI 的任务还必须补 Cocos Preview 或微信开发者工具 720x1280 手点记录。
