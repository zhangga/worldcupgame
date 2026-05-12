# MVP Test Plan

更新日期：2026-05-12  
项目：夏日足球杯  
当前状态：M14 自动回归已完成并纳入 M15 GUI 入口检查；M15 Cocos P1/P2 已代码侧修复；微信开发者工具已加载小游戏并完成事件层诊断，纯 GUI 手点主流程仍需人工复核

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
| M15 GUI 入口 | `M15:gui-entrypoints` |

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
- M05/M06 live CloudBase smoke、M07 live API sample、Cocos Preview 和微信开发者工具 GUI 验收仍属于后续环境补跑与 M15。
- `M08` 会刷新 `tools/poster-preview/poster-preview.html`，用于确认三类静态海报预览仍可生成。

## 5. M15 GUI QA 核验范围

M15 不重复判断业务规则是否正确，而是验证真实 GUI 路径、节点显隐、点击反馈、截图/录屏和缺陷登记。

| 场景 | 必查点 |
| --- | --- |
| 新用户与选角 | 打开 Main.scene、创建球员、进入主页，首屏项目名为“夏日足球杯” |
| 赛程与预测 | 查看今日赛程、进入比赛详情、提交 L1/L2/L3/SUPER、锁盘态按钮隐藏、错误文案可见 |
| 赛果与成长 | mock 领奖、训练点刷新、属性升级、段位/属性变化展示 |
| 装备展示 | 发型、队服色、基础装备、装备券占位均不空白，不出现购买/支付入口 |
| 海报与社交 | 晋升卡、神预测卡、PK 战报入口可打开；群分享回流在开关允许时能进比赛详情 |
| 功能开关 | review 默认隐藏广告、群分享、榜单，支付/通行证始终不可见，海报可见 |
| 广告入口 | `ad.enabled=false` 时隐藏；`ad.enabled=true` mock 场景能触发完整观看和失败兜底 |
| telemetry | 关键路径点击时控制台或 mock buffer 可看到对应事件，无敏感字段 |

每条 GUI 记录至少包含：平台、版本、步骤编号、截图/录屏编号、结果、缺陷等级。真实联系方式、手机号、微信号和可识别私人信息不得写入仓库。

## 6. M15 GUI QA 执行记录

执行日期：2026-05-12  
执行报告：`ops/playtest/m15-gui-qa/m15-full-qa-report.md`  
证据目录：`ops/playtest/m15-gui-qa/evidence/`

| 平台 | 当前结论 | 证据 | 后续动作 |
| --- | --- | --- | --- |
| Cocos Preview | Partial Pass / Code Fix Verified | `M15-COCOS-001` 至 `M15-COCOS-023`，`M15:gui-entrypoints` | P1/P2 已代码侧修复；建议在 Preview 热重载后补 COCOS-07 至 COCOS-10 复测截图 |
| 微信开发者工具 | Partial Pass / Manual Touch Rerun Required | `M15-WECHAT-001` 至 `M15-WECHAT-020` | 服务端口已开启，构建产物已在小游戏模式加载；外部自动化点击未进入 Cocos canvas，需要人工手点复核完整主流程并补录屏 |

M15 已覆盖并截图：新手创建、今日赛程、比赛详情、L1/L2/L3/SUPER 提交、mock 领奖、训练点刷新、属性升级、基础外观/装备展示。微信开发者工具已截图覆盖新手首屏、赛程页、比赛详情，并通过 Cocos 事件层诊断确认 `player_created`、`match_viewed` 可触发。

M15 缺陷复测状态：

- `M15-P0-001`：Fixed。服务端口开启后 `cli islogin` 通过，`client/build/wechatgame/` 已在微信开发者工具中以小游戏模式加载。
- `M15-P1-001`：Fixed Code-side。已补赛程到球员主页和球员主页回赛程入口，纳入 `M15:gui-entrypoints`。
- `M15-P1-002`：Fixed Code-side。已补海报、群分享、广告双倍 fallback 入口，并验证 dev/review 功能开关。
- `M15-P1-003`：Open。微信模拟器外部自动化点击未推进 Cocos canvas；事件层 emit 可推进业务，需人工手点复核完整微信端主流程。若人工手点也失败，再升级为产品 P0。
- `M15-P2-001`：Fixed Code-side。选角首屏保留“夏日足球杯”项目名。
- `M15-P2-002`：Fixed Code-side。球员主页领奖/升级区域已压缩并上移。
- `M15-P2-003`：Open / Observe。微信开发者工具控制台出现 `webapi_getwxaasyncsecinfo:fail` 内部错误；当前不阻塞场景加载和事件层主流程，需在真机或后续基础库复测中观察。
