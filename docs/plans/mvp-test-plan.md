# MVP Test Plan

更新日期：2026-05-17
项目：夏日足球杯
当前状态：M14 自动回归已完成并纳入 M15 GUI 入口检查；M15 Cocos P1/P2 已代码侧修复；UX01C 已补 Cocos Preview 与微信开发者工具 portrait 正式证据；微信开发者工具纯 GUI 手点主流程已通过，`M15-P1-003` 为 Fixed / Manual Verified；M16 本地 10k 结算压测和灾备演练已通过；`UX01-P1-001` 已代码侧修复并纳入 `M15:gui-entrypoints` review/gray/production 可见性覆盖；M17 灰度执行包已建立；M17-DryRun 已确认飞书私有表、飞书证据目录、测试入口和 P1 代号 owner，U001-U020 匿名映射准备状态和字段口径已明确，真实联系人完整性仍需主线程在飞书复核，不能放量到 100+

## 1. 自动回归命令

从仓库根目录运行：

```bash
node tools/test/mvp-regression.mjs
```

失败排查时可打开实时输出：

```bash
node tools/test/mvp-regression.mjs --verbose
```

该命令会顺序执行全部检查，并在末尾输出 `MVP Regression Summary`。摘要包含：

- 总数、通过数、失败数。
- M14 必需覆盖点是否已由通过的检查覆盖。
- 每个任务模块的 `PASS` / `FAILED` 状态。
- 失败模块、失败命令、退出码和输出尾部，便于定位到任务模块。

## 2. M14 覆盖矩阵

| 覆盖点 | 回归来源 |
| --- | --- |
| shared typecheck | `typecheck:shared` |
| client typecheck | `typecheck:client` |
| 新用户 | `M03:reward-ui`、`M04:inventory-ui` |
| 预测提交 | `T04`、`T06A`、`M02:prediction-ui`、`M09` |
| 录结果 | `T08`、`M05:store-boundary`、`M05:memory-smoke`、`M07` |
| 结算 | `T08`、`T09`、`M05:store-boundary`、`M05:memory-smoke`、`M06` |
| 领奖 | `T09`、`M03:reward-ui`、`M05:store-boundary`、`M05:memory-smoke`、`M06` |
| 升级 | `T10`、`M04:inventory-ui`、`M05:store-boundary`、`M05:memory-smoke`、`M06` |
| 重复保护 | `T04`、`T06A`、`T08`、`T09`、`M05:memory-smoke`、`M06`、`M12` |
| 广告双倍 | `M12` |
| 功能开关 | `M13` |
| telemetry | `T12:client`、`T12`、`M01:telemetry-hooks` |
| M05-M13 新脚本 | `M05:store-boundary`、`M05:memory-smoke`、`M06`、`M07`、`M08`、`M09`、`M10`、`M11`、`M12`、`M13` |
| M15 GUI 入口 | `M15:gui-entrypoints`，含 UX01-P1-001 review/gray/production 动态入口显隐 |

## 3. 当前 M14 检查清单

| ID | 模块 | 命令 |
| --- | --- | --- |
| `typecheck:shared` | shared | `npm exec --yes --package=typescript -- tsc -p packages/shared/tsconfig.json --noEmit` |
| `typecheck:client` | client | `npm exec --yes --package=typescript@5.4.5 -- tsc -p client/tsconfig.json --noEmit` |
| `M14:manifest` | M14 | `node tools/test/mvp-regression.manifest.test.mjs` |
| `T04` | T04 | `npm exec --yes --package=tsx -- tsx tools/seed/t04-poc.test.mjs` |
| `T06A` | T06A | `npm exec --yes --package=tsx -- tsx tools/seed/t06a-prediction-contract.test.mjs` |
| `T08` | T08 | `npm exec --yes --package=tsx -- tsx tools/seed/t08-admin-settlement.test.mjs` |
| `T09` | T09 | `npm exec --yes --package=tsx -- tsx tools/seed/t09-settlement-reward.test.mjs` |
| `T10` | T10 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/player/player-upgrade.test.mjs` |
| `T12:client` | T12 | `npm exec --yes --package=tsx -- tsx tools/client-tests/services/telemetry/TelemetryService.test.mjs` |
| `T12` | T12 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/telemetry/telemetry-log.test.mjs` |
| `M01:telemetry-hooks` | M01 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/prediction/TelemetryHookPayload.test.mjs` |
| `M02:prediction-ui` | M02 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/prediction/PredictionController.test.mjs` |
| `M03:reward-ui` | M03 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/settlement/SettlementClaimViewModel.test.mjs` |
| `M04:inventory-ui` | M04 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/player/PlayerInventoryViewModel.test.mjs` |
| `M05:store-boundary` | M05 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/m05-store-boundary.test.mjs` |
| `M05:memory-smoke` | M05 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/m05-cloudbase-smoke.test.mjs` |
| `M06` | M06 | `npm exec --yes --package=tsx -- tsx tools/seed/m06-cloudbase-idempotency.test.mjs` |
| `M07` | M07 | `npm exec --yes --package=tsx -- tsx tools/seed/m07-fixture-replay.test.mjs` |
| `M08` | M08 | `npm exec --yes --package=tsx -- tsx tools/poster-preview/poster-preview.test.mjs` |
| `M18:poster-runtime` | W2-01 / M18 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/poster/m18-poster-runtime.test.mjs` |
| `M09` | M09 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/social/m09-social.test.mjs` |
| `M18:group-context` | W2-02 / M18 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/social/m18-group-context.test.mjs` |
| `M10` | M10 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/pk/m10-pk-simulate.test.mjs` |
| `M18:pk-opponents` | W2-03 / M18 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/pk/m18-pk-opponents.test.mjs` |
| `M11` | M11 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/leaderboard/m11-leaderboard.test.mjs` |
| `M12` | M12 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/ad/m12-rewarded-video.test.mjs` |
| `M13` | M13 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/config/m13-feature-flags.test.mjs` |
| `M18:admin-compensation` | W0-04 / M18 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/admin/m18-compensation-audit.test.mjs` |
| `W0-04:admin-settlement-ops` | W0-04 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/admin/w0-04-admin-settlement-ops.test.mjs` |
| `client:cocos-boundary` | client | `npm exec --yes --package=tsx -- tsx tools/client-tests/cocos-assets-boundary.test.mjs` |
| `M15:gui-entrypoints` | M15 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/app/M15GuiEntrypoints.test.mjs` |

## 4. 边界说明

- M14 默认只跑 repeatable local / memory / fake CloudBase 检查，不依赖真实 CloudBase 凭据或真实赛事 API key。
- M05/M06 live CloudBase smoke、M07 live API sample 仍属于后续环境补跑；Cocos Preview 和微信开发者工具 GUI 验收已由 M15/UX01C 形成当前证据闭环。
- `M08` 会刷新 `tools/poster-preview/poster-preview.html`，用于确认三类静态海报预览仍可生成。
- W0-05 复核时，`tools/test/mvp-regression.mjs` 配置为 30 项检查，包含 `M18:poster-runtime`、`M18:group-context`、`M18:pk-opponents`、`M18:admin-compensation`，当时结果为 30/30 Pass。
- W0-04 完成后，`tools/test/mvp-regression.mjs` 新增 `W0-04:admin-settlement-ops`，当前基准为 31 项检查。2026-05-17 已运行 `node tools/test/mvp-regression.mjs`，结果为 31/31 Pass；后续派单和 RC 门禁以本节当前 31 项清单为准。

## 5. M15 GUI QA 核验范围

M15 不重复判断业务规则是否正确，而是验证真实 GUI 路径、节点显隐、点击反馈、截图/录屏和缺陷登记。

### UX01 竖屏 GUI QA 口径

UX01 后，客户端 GUI 验收统一按竖屏手机视口执行：

- 设计基准：`720x1280`，安全内容宽度按约 `640` 处理。
- 项目设置：`Main.scene` 的 Canvas/UITransform 为 `720x1280`；Cocos 项目设计分辨率为 `720x1280`；微信小游戏构建方向为 `portrait`。
- 可点区域：主流程按钮高度不小于约 `44`，预测、领奖、升级、海报/群分享/广告 fallback 入口不得互相遮挡。
- Cocos Preview：使用竖屏模拟器或浏览器竖屏窗口截图，至少覆盖新手首屏、赛程页、比赛详情、球员主页、功能开关入口。
- 微信开发者工具：重新构建后以小游戏模式加载，模拟器切为竖屏，至少手点新手首屏、赛程页、比赛详情页；完整手点链路仍归入 `M15-P1-003` 复核。

| 场景 | 必查点 |
| --- | --- |
| 新用户与选角 | 打开 Main.scene、创建球员、进入主页，首屏项目名为“夏日足球杯” |
| 赛程与预测 | 查看今日赛程、进入比赛详情、提交 L1/L2/L3/SUPER、锁盘态按钮隐藏、错误文案可见 |
| 赛果与成长 | mock 领奖、训练点刷新、属性升级、段位/属性变化展示 |
| 装备展示 | 发型、队服色、基础装备、装备券占位均不空白，不出现购买/支付入口 |
| 海报与社交 | 晋升卡、神预测卡、PK 战报入口可打开；群分享回流在开关允许时能进比赛详情 |
| 功能开关 | review 默认隐藏广告、群分享、榜单，支付/通行证始终不可见，海报可见；动态 fallback 节点和静态节点使用同一 gate |
| 广告入口 | `ad.enabled=false` 时隐藏；`ad.enabled=true` mock 场景能触发完整观看和失败兜底 |
| telemetry | 关键路径点击时控制台或 mock buffer 可看到对应事件，无敏感字段 |

每条 GUI 记录至少包含：平台、版本、步骤编号、截图/录屏编号、结果、缺陷等级。真实联系方式、手机号、微信号和可识别私人信息不得写入仓库。

### UX02 MVP Game UI Upgrade 验收口径

UX02 在 UX01 竖屏基准上只升级客户端展示层，不改变预测、结算、领奖、升级、广告发奖或功能开关合同。

- 视觉方向：明亮夏日球场主视觉，预测与成长模块使用卡片/战术板结构；不得出现官方赛事/IP、真实球队/球星或博彩暗示。
- 程序化素材：首轮只使用 Cocos `Node`、`Label`、`Button`、`Graphics` 和轻量 tween，不新增 PNG 首包素材。
- 必查场景：boot splash、选角 hero/selector、赛程卡、比赛详情预测卡、球员主页 hero、训练点钱包、属性条、领奖/升级卡、赛后分享 band。
- 功能开关：`PosterRoot`、`GroupPredictionRoot`、`AdRewardRoot`、`RewardedVideoRoot` 等节点名保持稳定，review 下群分享/广告隐藏，poster 保持可见。
- 自动检查：`M15:gui-entrypoints` 必须覆盖 UX02 UI kit helper、夏日背景、赛后分享 band、竖屏 touch target 和 review/gray/production 显隐。

## 6. M15 GUI QA 执行记录

执行日期：2026-05-12；UX01C 复跑：2026-05-13
执行报告：`ops/playtest/m15-gui-qa/m15-full-qa-report.md`
证据目录：`ops/playtest/m15-gui-qa/evidence/`

| 平台 | 当前结论 | 证据 | 后续动作 |
| --- | --- | --- | --- |
| Cocos Preview | Pass / Portrait Evidence Captured / UX01-P1-001 Fixed Code-side | `M15-COCOS-001` 至 `M15-COCOS-023`，`UX01-COCOS-001` 至 `UX01-COCOS-005`，`M15:gui-entrypoints` | 新手首屏、赛程页、比赛详情、球员主页 portrait 通过；`UX01-COCOS-005` 为修复前 review runtime 截图，当前已由 `M15:gui-entrypoints` 覆盖 review 隐藏群分享/广告、gray/production 打开时可见、review 保留 poster |
| 微信开发者工具 | Pass / Manual Verified | `M15-WECHAT-001` 至 `M15-WECHAT-020`，`UX01-WECHAT-001` 至 `UX01-WECHAT-004` | portrait 模拟器中纯 GUI 手点可推进 canvas；主流程录屏覆盖创建球员、L1/L2/L3、结算/领奖、升级、海报、群分享、广告入口 |
| UX01 竖屏改造 | Portrait Evidence Captured / M15-P1-003 Fixed | `ops/playtest/m15-gui-qa/ux01-portrait-evidence-index.md`，`UX01B-COCOS-CONFIG-SOURCE-001`，`UX01-WECHAT-004`，`M15:gui-entrypoints` | wechatgame artifact、Cocos Preview live HTML、`settings.js`、Project Settings UI、WDT portrait 手点均已闭环；不再因 `M15-P1-003` 停止 M16 |

M15 已覆盖并截图：新手创建、今日赛程、比赛详情、L1/L2/L3/SUPER 提交、mock 领奖、训练点刷新、属性升级、基础外观/装备展示。UX01C 已补 Cocos portrait 正式截图 `UX01-COCOS-001` 至 `UX01-COCOS-005`，微信开发者工具 portrait 截图/录屏 `UX01-WECHAT-001` 至 `UX01-WECHAT-004`，并在 WDT 控制台观察到 `player_created`、`match_viewed`、`prediction_submitted`。

M15 缺陷复测状态：

- `M15-P0-001`：Fixed。服务端口开启后 `cli islogin` 通过，`client/build/wechatgame/` 已在微信开发者工具中以小游戏模式加载。
- `M15-P1-001`：Fixed Code-side。已补赛程到球员主页和球员主页回赛程入口，纳入 `M15:gui-entrypoints`。
- `M15-P1-002`：Fixed Code-side。已补海报、群分享、广告双倍 fallback 入口；UX01C 曾另开 `UX01-P1-001` 跟踪 review runtime 动态节点显隐，本次已代码侧关闭。
- `M15-P1-003`：Fixed / Manual Verified。微信开发者工具 portrait 模拟器中纯 GUI 手点可推进 Cocos canvas，录屏 `UX01-WECHAT-004-main-flow-portrait-full.mov` 覆盖创建球员、L1/L2/L3、结算/领奖、升级、海报、群分享、广告入口；无需升级 P0，可进入 M16。
- `UX01-P1-001`：Fixed Code-side / Automated Verified。根因是 `AppBootstrap` 只从自身子树查找 feature-gated 节点，未覆盖挂在 sibling `PlayerHomeRoot` 下的动态 fallback；已改为从场景根节点扫描所有同名入口节点，并新增 `M15:gui-entrypoints` review/gray/production 可见性断言。下次 RC 手点可补替换 `UX01-COCOS-005` 修复后截图。
- `M15-P2-001`：Fixed Code-side。选角首屏保留“夏日足球杯”项目名。
- `M15-P2-002`：Fixed Code-side。球员主页领奖/升级区域已压缩并上移。
- `M15-P2-003`：Open / Observe。微信开发者工具控制台出现 `webapi_getwxaasyncsecinfo:fail` 内部错误；当前不阻塞场景加载和事件层主流程，需在真机或后续基础库复测中观察。

## 7. M16 结算压测与灾备演练

执行日期：2026-05-13
工具入口：`tools/loadtest/m16-settlement-loadtest.mjs`
说明：本轮使用本地 memory store 调用现有 `settlement.settleMatch`、`settlement.claim` 和 `admin.setMatchResult` 入口，不依赖真实 CloudBase 凭据或真实赛事 API key；live CloudBase smoke 仍按 M05/M06 后续环境补跑。

运行命令：

```bash
npm exec --yes --package=tsx -- tsx tools/loadtest/m16-settlement-loadtest.mjs
node tools/test/mvp-regression.mjs
```

压测结果：

| 场景 | 预测数 | 耗时 | 失败数 | 重试结果 | 重复发奖数 | 结论 |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| 数据源延迟 | 128 | 3ms | 0 | 补齐结果后结算 128 条 | 0 | 无比分时返回 `SETTLEMENT_NOT_READY`，不生成 settlement/reward |
| 结果冲突 | 128 | 0ms | 0 | 不触发结算 | 0 | 第二来源写入不同比分返回 `MATCH_RESULT_CONFLICT`，进入人工复核 |
| 10k 批量结算 + 部分失败 | 10,000 | 1,343ms | 37 | 修复坏数据后补结算 37 条 | 0 | 首轮结算 9,963 条，失败预测保留 pending |
| 重复触发 | 10,000 | 322ms | 0 | 新增结算 0 条，跳过 10,000 条 | 0 | 幂等键生效，未重复创建 reward |
| 重复领奖抽样 | 64 | 2ms | 64 次重复领取被拒 | 不重复入账 | 0 | 第二次领取返回 `REWARD_ALREADY_CLAIMED` |

汇总指标：

- 生成假预测：10,000 条。
- 首轮 settlement 文档：9,963 条；retry 后 settlement 文档：10,000 条。
- reward 文档：10,000 条。
- `settlements.idempotencyKey` 重复数：0。
- `rewards.sourceType/sourceId/userId` 重复数：0。
- MVP 自动回归：26/26 通过。

灾备流程：

| 异常 | 系统动作 | 用户提示/运营动作 | 恢复条件 |
| --- | --- | --- | --- |
| 数据源延迟，无最终比分 | `settlement.settleMatch` 返回 `SETTLEMENT_NOT_READY`，不创建奖励 | 客户端显示“结算中，赛果确认后发放奖励”；运营在后台观察主源/备源状态 | 主源或备源给出一致最终比分，或 admin 人工录入 |
| 主源/备源结果冲突 | admin 写入第二个不同结果时返回 `MATCH_RESULT_CONFLICT`，暂停结算 | 后台标记 `needs_review`；运营人工复核比分、加时赛口径和特殊事件 | 人工确认最终结果，并保留 reviewEvidence 后再触发结算 |
| 部分预测结算失败 | 已成功 prediction 保持 settled；失败 prediction 保持 submitted/pending | 客户端继续显示未完成部分“结算中”；不要展示可领取奖励 | 修复坏数据或规则字段后重跑同一 matchId，只补未结算 prediction |
| 重复触发结算 | 已结算 prediction 按 idempotencyKey 跳过 | 无需用户感知；后台记录 skippedCount | skippedCount 等于已结算数且 rewardCount=0 |
| 重复领奖/网络重试 | 第二次 `claim` 返回 `REWARD_ALREADY_CLAIMED`，库存不增加 | 客户端刷新奖励列表和 inventory；提示“奖励已领取” | 以服务端 reward 状态和 inventory 为准 |

M16 结论：本地 repeatable 压测满足 MVP 验收；进入 M17 前仍需在 dev/staging CloudBase 环境补跑 live smoke，确认唯一索引和真实集合权限已部署。

## 8. M17 100-300 人灰度与问题清零

创建日期：2026-05-13
执行入口：`ops/playtest/m17-gray-rollout/m17-gray-rollout-command-center.md`
当前报告：`ops/playtest/m17-gray-rollout/m17-gray-rollout-report.md`
Dry Run 报告：`ops/playtest/m17-gray-rollout/m17-dryrun-report.md`
招募日历：`ops/content-calendar/2026-05-14-to-2026-05-31-m17-gray.md`
种子池扩容：`ops/playtest/seed-user-pool.md` 第 7 节

### 8.1 当前状态

M17 当前为 Execution Ready / Awaiting Real Gray Data。仓库内尚未出现真实灰度进入人数、首预测完成数、闭环完成数、分享/PK/广告入口有效操作、私有联系方式表索引或外部证据目录索引，因此不能把 M17 判定为 Done。

M17-DryRun 已做前置核查并补齐匿名映射准备：飞书私有表、飞书证据目录、Dry Run 入口和 P1 代号 owner 已确认；U001-U020 的公开匿名状态、字段口径、P0 前置关闭证据口径和运营记录链路 smoke 口径已明确。真实联系人完整性仍需主线程在飞书复核，复核前不发真实邀请。是否放量到 100+，取决于 Dry Run 真实数据、live smoke/降级确认、P0=0 和 P1 执行结果齐备。

### 8.2 M17 验收门槛

| 项目 | 目标 | 当前公开记录 | 状态 |
| --- | ---: | ---: | --- |
| 进入人数 | >= 100 | 0 | 未达标 |
| 首预测完成 | >= 50 | 0 | 未达标 |
| 结算/领奖/升级闭环 | >= 30 | 0 | 未达标 |
| 分享入口有效操作 | >= 20 或明确降级 | 0 | 未达标 |
| PK 入口有效操作 | >= 20 或明确降级 | 0 | 未达标 |
| 广告入口有效操作 | >= 20 或明确降级 | 0 | 未达标 |
| 未解决 P0 | 0 | 0 | 当前公开台账满足，但需真实灰度复核 |
| P1 owner/截止时间 | 100% | 4/4 | 当前台账满足角色 owner 与截止时间 |

### 8.2.1 M17-DryRun 验收门槛

| 项目 | 目标 | 当前公开记录 | 状态 |
| --- | ---: | ---: | --- |
| 进入人数 | 10-20 | 0 | 未执行 |
| 首预测完成 | >= 8 | 0 | 未执行 |
| 结算/领奖/升级闭环 | >= 5 | 0 | 未执行 |
| 分享入口操作 | 记录操作或降级结论 | 0 | 未执行 |
| PK 入口操作 | 记录操作或降级结论 | 0 | 未执行 |
| 广告入口操作 | 记录操作或降级结论 | 0 | 未执行 |
| 未解决产品 P0 | 0 | 0 | 当前公开台账满足，但未经过 Dry Run 验证 |
| 执行前置 P0 | 0 | 1 个待飞书主线程复核 | `M17-DRYRUN-BLOCK-001` 可按 Dry Run 报告证据口径关闭 |
| P1 代号 owner 和截止时间 | 100% | 4/4 | 已补齐代号 owner，仍待实际执行 |

### 8.3 前置阻塞与处理口径

| 编号 | 等级 | 风险 | 负责人角色 | 截止时间 | 当前处理 |
| --- | --- | --- | --- | --- | --- |
| M17-DRYRUN-BLOCK-001 | P0 | U001-U020 匿名映射字段口径已准备；真实联系人映射需主线程在飞书私有表复核 | `ZZQ` / `A` | 2026-05-14 12:00 | 关闭证据：`FEISHU-M17-MAP-001` 20/20 行完整、仓库无真实联系人、`FEISHU-M17-OPS-001` 链路 smoke 通过 |
| M17-GATE-001 | P1 | dev/staging CloudBase live smoke 未记录通过 | `C` | 2026-05-15 18:00 | 未通过前不得宣布真实环境 M17 Done；可用 mock/staging 降级 |
| M17-GATE-002 | P1 | 真实 API key/live 样例未记录通过 | `D` | 2026-05-15 18:00 | 未通过前使用人工假结果，真实数据源不计入 M17 |
| M17-GATE-003 | P1 | 真实 Dry Run 记录链路口径已准备，待飞书 smoke 复核 | `A` | 2026-05-14 12:00 | 复核通过后可发 U001-U020 邀请；失败则不执行真实 Dry Run |
| M17-GATE-004 | P1 | `client:gray` 目标环境功能开关需确认，当前暂用 mock | `E` | 2026-05-15 18:00 | 无法确认时关闭广告、群分享、榜单，仅测核心闭环 |
| M15-P2-003 | P2 | 微信开发者工具内部错误观察项 | `E` | 2026-05-24 18:00 | 真机灰度若复现且影响用户，升级 P1 |

### 8.4 漏斗记录要求

每个批次必须至少记录：

- 邀请数、进入数、创建球员数、首预测完成数。
- 结算查看、领奖完成、属性升级完成。
- 分享、PK、广告入口有效操作；若使用 mock 或降级，必须在结论列标明。
- P0/P1/P2 新增数、缺陷编号、负责人角色、截止时间。
- 匿名用户反馈摘要，不写真实联系方式、完整昵称、群名或原始截图。

### 8.5 Go/No-Go 口径

| 结论 | 条件 |
| --- | --- |
| Go | 进入 >=100、首预测 >=50、闭环 >=30；分享/PK/广告各 >=20 或明确降级；P0=0；P1 全部有 owner 和截止时间；无合规误解集中发生 |
| Conditional Go | 核心闭环达标，但社交/广告入口使用 mock 降级，或仍有非阻塞 P1；可进入 M18 RC，但必须带降级清单 |
| No-Go | 样本不足、主循环不达标、未解决 P0、重复发奖/错误扣资源、P1 无 owner/截止、或用户普遍误解为博彩/现金奖励 |

截至 2026-05-16 的建议：No-Go to 100+；Conditional Go to Dry Run after mapping review。恢复路径是先由主线程复核飞书私有表 U001-U020 20/20 行真实联系人映射，再由 `A` 执行匿名运营记录链路 smoke，`C` / `D` / `E` 并行补 live/API/gray 结果或降级结论。
