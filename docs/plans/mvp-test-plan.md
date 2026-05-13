# MVP Test Plan

更新日期：2026-05-13
项目：夏日足球杯
当前状态：M14 自动回归已完成并纳入 M15 GUI 入口检查；M15 Cocos P1/P2 已代码侧修复；UX01C 已补 Cocos Preview 与微信开发者工具 portrait 正式证据；微信开发者工具纯 GUI 手点主流程已通过，`M15-P1-003` 为 Fixed / Manual Verified；M16 本地 10k 结算压测和灾备演练已通过；`UX01-P1-001` 已代码侧修复并纳入 `M15:gui-entrypoints` review/gray/production 可见性覆盖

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
| `M09` | M09 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/social/m09-social.test.mjs` |
| `M10` | M10 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/pk/m10-pk-simulate.test.mjs` |
| `M11` | M11 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/leaderboard/m11-leaderboard.test.mjs` |
| `M12` | M12 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/ad/m12-rewarded-video.test.mjs` |
| `M13` | M13 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/config/m13-feature-flags.test.mjs` |
| `client:cocos-boundary` | client | `npm exec --yes --package=tsx -- tsx tools/client-tests/cocos-assets-boundary.test.mjs` |
| `M15:gui-entrypoints` | M15 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/app/M15GuiEntrypoints.test.mjs` |

## 4. 边界说明

- M14 默认只跑 repeatable local / memory / fake CloudBase 检查，不依赖真实 CloudBase 凭据或真实赛事 API key。
- M05/M06 live CloudBase smoke、M07 live API sample 仍属于后续环境补跑；Cocos Preview 和微信开发者工具 GUI 验收已由 M15/UX01C 形成当前证据闭环。
- `M08` 会刷新 `tools/poster-preview/poster-preview.html`，用于确认三类静态海报预览仍可生成。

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
