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
已部分完成但需复核：UX02/UX Game-Feel Player Home 视觉已进入当前分支，仍需 720x1280 Cocos/WDT 人工复核；M17 飞书匿名映射准备完成，仍需主线程复核 20/20 行和运营链路 smoke。
当前开发缺口：CloudBase dev/staging live smoke、真实赛事 API live sample、review/gray/production 远程配置固化、admin/settlement 补偿审计、运行时海报生成保存分享、真实群回流降级、PK 对手候选、榜单定时缓存、完整 telemetry、staging 级压测、RC 发布门禁。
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

### W0-02 Data Source Live Sample

**目标：** 用真实 API-Football / football-data.org key 验证 3-5 条 fixture 样例字段，并固化缺字段进入 `needs_review`。

**写入范围：** `cloudbase/functions/match/`、`ops/data-source/README.md`、`docs/architecture/database.md`、`docs/plans/mvp-test-plan.md`。

**验收：**

- 记录 kickoff、lockAt、比分、比赛状态、阶段、red_card、late_goal、clean_sheet 字段映射。
- 无法稳定得到的字段不进入自动结算；写入 `needsManualReview` / `needs_review` 降级。
- 不提交 API key、原始 token 或不可公开响应。

### W0-03 Client Config Freeze

**目标：** 固化 `client:review`、`client:gray`、`client:production` 三套配置，支付/通行证全关，广告/海报/群分享/榜单可远程关闭。

**写入范围：** `cloudbase/functions/config/`、`docs/architecture/database.md`、`ops/compliance/README.md`、`docs/plans/mvp-test-plan.md`。

**验收：**

- review：`payment=false`、`pass=false`、`ad=false`、`groupShare=false`、`leaderboard=false`、`poster=true`。
- gray/production：支付/通行证仍关闭；广告/海报/群分享/榜单都有 owner、reason、version。
- 客户端读取失败仍 fail-closed。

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
3. W0-03 Client Config Freeze：冻结 review/gray/production，保证 W2 的海报、群分享、榜单、广告都能 fail-closed。
4. UX Game-Feel GUI Review：单独复核 `client/settings/v2/packages/information.json` 和 UX02 720x1280 人工视觉，不与 W0-05 合并处理。
5. W2-01、W2-02、W2-03：Wave 0 卡点清完后，分别以当前本地 poster/social/pk 代码为起点继续补客户端入口、失败文案、降级策略和产品文档。

## 5. Wave 1：核心玩法产品化（5/20-5/24）

### W1-01 Core UI Productization

**目标：** 首屏、选角、主页、赛程、比赛详情、预测、领奖、升级统一为正式 720x1280 游戏 UI。

**写入范围：** `client/assets/scripts/app/`、`client/assets/scripts/features/onboarding/`、`client/assets/scripts/features/match/`、`client/assets/scripts/features/player/`、`client/assets/scripts/ui/`、`docs/product/`。

**验收：**

- 无调试型 fallback 文案。
- 加载态、空态、错误态、按钮禁用态齐全。
- `node tools/test/mvp-regression.mjs` 通过。
- Cocos Preview/WDT 720x1280 截图覆盖首屏、赛程、比赛详情、球员主页。

### W1-02 Prediction State Upgrade

**目标：** 每场比赛清楚展示 L1/L2/L3/SUPER 的可提交、已提交、锁盘、结算中、已结算状态。

**写入范围：** `client/assets/scripts/features/match/`、`client/assets/scripts/features/prediction/`、`docs/product/prediction-flow.md`。

**验收：**

- 特殊事件只根据服务端合同或 feature flag 展示。
- 重复提交、锁盘、非法事件、比赛下线均有中文错误文案。
- 客户端不硬开 MVP/POTM。

### W1-03 Settlement Reveal & Growth Flow

**目标：** 结算揭晓、奖励领取、训练点分配、属性升级、段位晋升形成连续流程。

**写入范围：** `client/assets/scripts/features/settlement/`、`client/assets/scripts/features/player/`、`docs/product/player-growth.md`。

**验收：**

- 晋升触发轻动效或稳定占位动效，不只显示调试文本。
- 领奖后 inventory 和训练点刷新，升级后属性/段位刷新。
- 重复领奖显示“奖励已领取”并刷新列表。

## 6. Wave 2：社交传播产品化（5/25-5/30）

### W2-01 Runtime Poster Generate/Save/Share

**目标：** 晋升卡、神预测卡、PK 战报从 JSON/SVG 预览升级为游戏内可生成、可保存、可分享图片。

**写入范围：** `cloudbase/functions/poster/`、`client/assets/scripts/features/social/`、`tools/poster-preview/`、`docs/product/social-v1.md`、`docs/api/cloud-functions.md`。

**验收：**

- 保持现有三类模板字段合同。
- 输出可分享图片路径和 `posterMeta`。
- 海报失败有可理解文案和重试/稍后生成方案。
- 素材走 `art-social` 分包或明确本地占位。

### W2-02 Real Group Context With Fallback

**目标：** 群预测支持真实微信分享回流；shareTicket 解密失败时稳定降级到 mock key，用户路径不变。

**写入范围：** `cloudbase/functions/social/`、`client/assets/scripts/features/social/`、`docs/product/social-v1.md`、`docs/api/cloud-functions.md`。

**验收：**

- 新增 `resolveGroupContext` 或等价合同。
- 不做分享得奖励。
- sourceGroupKey 可追溯来源和过期策略。

### W2-03 PK Opponent Candidates

**目标：** 在 `pk.simulate` 外补对手候选读取能力，候选来自群榜、全服榜或最近互动。

**写入范围：** `cloudbase/functions/pk/`、`client/assets/scripts/features/social/`、`docs/product/social-v1.md`。

**验收：**

- 没有微信好友链时仍能推荐 AI/榜单对手。
- 客户端只展示战报和海报，不自行决定胜负。

### W2-04 Leaderboard Cached Recalculation

**目标：** 固化 `leaderboard.recalculateDaily` 定时缓存，全服段位榜和预测分榜可用。

**写入范围：** `cloudbase/functions/leaderboard/`、`cloudbase/database/`、`docs/architecture/database.md`、`docs/product/social-v1.md`。

**验收：**

- 客户端只读服务端榜单。
- 好友/战队榜未就绪时显示明确降级文案。
- 异常分数进入过滤/复核。

### W2-05 Subscribe Settlement Reminder Placeholder

**目标：** 订阅消息只做“赛后结算提醒”技术占位，模板未获批时入口隐藏。

**写入范围：** `cloudbase/functions/subscribe/`、`client/assets/scripts/`、`docs/api/cloud-functions.md`、`ops/compliance/README.md`。

**验收：**

- 模板 ID 缺失时入口隐藏。
- 用户未授权时不反复打扰。

## 7. Wave 3：上线级稳定性与风控（5/31-6/04）

### W3-01 Anti-Cheat & Server Guards

**目标：** 服务端保护锁盘、重复提交、结算、领奖、广告、升级、排行榜、昵称内容安全。

**验收：** 所有关键操作有服务端校验、幂等键、异常日志和用户可理解错误文案。

### W3-02 Telemetry Completion

**目标：** 补齐启动、选角、赛程、预测、锁盘失败、结算、领奖、升级、海报、群回流、PK、榜单、广告完整观看、关键错误事件。

**验收：** payload 白名单无手机号、真实姓名、位置、完整群名、原始头像 URL 等敏感字段。

### W3-03 Disaster Paths & Compensation

**目标：** 数据源延迟、主备冲突、部分结算失败、广告失败、海报失败、榜单失败都有降级文案和后台补偿方式。

**验收：** `docs/architecture/settlement.md`、`docs/api/admin-tools.md`、`docs/plans/mvp-test-plan.md` 有演练记录。

### W3-04 Staging Load Test

**目标：** 在本地 10k 已通过基础上，补 CloudBase live 索引和事务验证；按热门比赛赛后 100k 预测目标准备。

**验收：** 重复触发不重复发奖；部分失败可重试；CloudBase live 不出现缺索引阻塞。

## 8. Wave 4：RC 冻结与发布准备（6/05-6/10）

### W4-01 Build Matrix

**目标：** 生成 review、gray、production 三个构建配置。

**验收：** 审核包默认关闭广告、群分享、榜单，支付/通行证全关；保留预测-结算-成长-海报路径。

### W4-02 Launch RC Checklist

**目标：** 完成发布候选检查清单和最终风险台账。

**验收：**

- 自动回归、shared/client typecheck、CloudBase live smoke、数据源 live sample、Cocos/WDT 手点、海报分享、广告完整观看、榜单重算全部有记录。
- 未解决 P0 为 0。
- P1 有降级开关、owner、截止时间。
- 6/11 开幕日只做稳定性响应，不发布大功能。

## 9. 并行运营线

运营线继续推进但不阻塞开发主线：

- FEISHU-M17-MAP-001：复核 U001-U020 20/20 行真实联系人映射。
- FEISHU-M17-OPS-001：跑一条匿名运营记录链路 smoke。
- FEISHU-M17-EVIDENCE-001：确认截图/录屏目录权限、打码要求、撤回流程。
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
