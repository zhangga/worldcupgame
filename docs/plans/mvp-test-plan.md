# MVP Test Plan

更新日期：2026-05-23
项目：夏日足球杯
当前状态：M14 自动回归已完成并纳入 M15 GUI 入口检查；M15 Cocos P1/P2 已代码侧修复；UX01C 已补 Cocos Preview 与微信开发者工具 portrait 正式证据；微信开发者工具纯 GUI 手点主流程已通过，`M15-P1-003` 为 Fixed / Manual Verified；M16 本地 10k 结算压测和灾备演练已通过；`UX01-P1-001` 已代码侧修复并纳入 `M15:gui-entrypoints` review/gray/production 可见性覆盖；W0-01 已补 CloudBase live evidence index、live smoke report intake 和 CloudBase live review intake 自动检查，W0-02 已补 data source live evidence index、sample report intake 和 live review intake 自动检查，W0 外部输入 readiness snapshot/env probe/currentness 已补齐当前 `TCB_ENV` / provider 凭据缺口、后续命令、all-present / partial-present 动态 readiness、key/token 脱敏和 2026-05-23 live 前 owner probe 当前性；W1-01 已补核心 UI loading/empty/error/disabled 状态文案、运行时 fallback 玩家可见文案和 Player Home 外观/装备玩家文案自动检查，W1-02 已补预测层级五态自动检查，W1-03 已补晋升 moment 产品化自动检查，W1-GUI 已补 Wave 1 产品化主流程 fresh Cocos/WDT evidence index、manual review intake 自动检查和真实脱敏 review report CLI 校验入口；UX-GUI 已补 Player Home game-feel evidence index 和 manual review intake 自动检查，并自动读取 Cocos information profile 的 customSplash/removeSplash 状态；W2-02 已补群上下文客户端运行时 fallback 自动检查，W2-03 已补 PK 推荐对手客户端 flow、PK GUI evidence index 和 manual review intake 自动检查，W2-04 已补榜单双榜定时缓存自动检查，W2-05 已补订阅提醒占位和运行态授权入口自动检查；W3-01 已补预测提交状态守卫、排行榜异常分过滤、榜单昵称内容安全和升级异常状态守卫自动检查；W3-03 已补数据源延迟、结算部分失败、广告服务端失败、榜单失败和海报保存失败降级自动检查；W3-04 已补 100k 热门比赛 dry-run profile、staging load evidence index 和 staging load review intake 自动检查；W4-01 已补 review/gray/production 构建矩阵自动检查；W4-02 已补 RC checklist、平台证据索引、平台证据 review intake、readiness summary、owner handoff、review snapshot、release decision guard、v1 completion audit、CloudBase live evidence、data source live evidence、staging load、UX game-feel、W1 GUI intake 和 PK GUI intake 风险台账自动检查；M17 灰度执行包已建立；M17-DryRun 已确认飞书私有表、飞书证据目录、测试入口和 P1 代号 owner，U001-U020 匿名映射准备状态和字段口径已明确，并新增 OPS-01 映射复核 intake template skeleton / placeholder fatal guard 与 OPS-02 Dry Run readiness guard 自动检查；真实联系人完整性仍需主线程在飞书复核，当前 guard 不允许邀请 Dry Run 或放量到 100+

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
| 新用户 | `W1-01:core-ui-productization`、`M03:reward-ui`、`M04:inventory-ui` |
| 预测提交 | `W1-01:core-ui-productization`、`T04`、`T06A`、`W3-01:prediction-submit-guards`、`M02:prediction-ui`、`W1-02:prediction-states`、`M09` |
| 录结果 | `T08`、`M05:store-boundary`、`M05:memory-smoke`、`M07` |
| 结算 | `T08`、`T09`、`M05:store-boundary`、`M05:memory-smoke`、`M06` |
| 领奖 | `W1-01:core-ui-productization`、`T09`、`M03:reward-ui`（含下一步 CTA 和重复领奖刷新口径）、`M05:store-boundary`、`M05:memory-smoke`、`M06` |
| 升级 | `W1-01:core-ui-productization`、`T10`、`M04:inventory-ui`、`W1-03:promotion-moment`、`UX-GUI:game-feel-evidence`、`M05:store-boundary`、`M05:memory-smoke`、`M06` |
| 重复保护 | `T04`、`T06A`、`T08`、`T09`、`M05:memory-smoke`、`M06`、`M12` |
| 广告双倍 | `M12` |
| 功能开关 | `M13`、`W0-03:client-config-freeze`、`W4-02:remote-switch-closure` |
| 构建矩阵 | `W4-01:build-matrix` |
| RC 清单 | `W4-02:rc-checklist`、`W4-02:platform-evidence-index`、`W4-02:platform-evidence-review-intake`、`W4-02:client-compliance-copy`、`W4-02:remote-switch-closure`、`W4-02:readiness-summary`、`W4-02:owner-handoff`、`W4-02:owner-review-template-pack`、`W4-02:v1-blocker-crosswalk`、`W4-02:v1-action-queue`、`W4-02:v1-owner-next-actions`、`W4-02:v1-local-ready-slice`、`W4-02:v1-gui-tooling-readiness`、`W4-02:v1-gui-tooling-currentness`、`W4-02:v1-release-safety-scan`、`W4-02:v1-gui-submission-integrity`、`W4-02:artifact-freshness`、`W4-02:review-snapshot`、`W4-02:release-decision-guard`、`W4-02:v1-completion-audit`、`W4-02:release-owner-downgrade-intake`、`W0-01:live-evidence-index`、`W0-01:live-smoke-report-intake`、`W0-01:live-review-intake`、`W0-02:live-evidence-index`、`W0-02:live-sample-report-intake`、`W0-02:live-sample-review-intake`、`W0:external-readiness-snapshot`、`W0:external-readiness-env-probe`、`W0:external-readiness-currentness`、`OPS-01:m17-mapping-review-intake`、`OPS-02:m17-dryrun-readiness-guard`、`W1-GUI:core-flow-evidence`、`W1-GUI:core-flow-review-intake`、`UX-GUI:game-feel-evidence`、`UX-GUI:game-feel-review-intake`、`W2-03:pk-gui-evidence`、`W2-03:pk-gui-review-intake`、`W3-02:telemetry-live-review-intake`、`W3-04:staging-load-review-intake` |
| Wave 0 外部输入 readiness | `W0:external-readiness-snapshot`、`W0:external-readiness-env-probe`、`W0:external-readiness-currentness` |
| M17 映射与 Dry Run guard | `OPS-01:m17-mapping-review-intake`、`OPS-02:m17-dryrun-readiness-guard` |
| CloudBase live evidence | `W0-01:index-manifest`、`W0-01:live-preflight`、`W0-01:live-suite`、`W0-01:live-evidence-index`、`W0-01:live-smoke-report-intake`、`W0-01:live-review-intake` |
| 数据源 live evidence | `W0-02:live-sample-helper`、`W0-02:live-evidence-index`、`W0-02:live-sample-report-intake`、`W0-02:live-sample-review-intake`、`W3-03:data-source-delay` |
| 运行时海报 | `M18:poster-runtime`、`W2-01:poster-runtime-flow`、`W3-03:poster-disaster` |
| 群分享回流 | `W2-02:auth-session`、`M18:group-context`、`W2-02:group-context-runtime`、`W2-02:group-rank-runtime-flow` |
| 好友 PK 对手 | `M18:pk-opponents`、`W2-03:pk-opponent-flow`、`W2-03:pk-gui-evidence`、`W2-03:pk-gui-review-intake` |
| Wave 2 GUI 布局 | `W2-GUI:post-match-share-band-layout` |
| Wave 1 GUI 证据 | `W1-GUI:core-flow-evidence`、`W1-GUI:core-flow-review-intake` |
| 运行时 fallback 文案 | `W1-01:runtime-fallback-copy` |
| Player Home 外观/装备文案 | `M04:inventory-ui` |
| 订阅提醒占位 | `W2-05:subscribe-placeholder`、`W2-05:subscribe-view-model`、`W2-05:subscribe-runtime-flow` |
| telemetry | `T12:client`、`W3-02:telemetry-coverage`、`W3-02:runtime-hooks`、`W3-02:settlement-telemetry`、`W3-02:telemetry-live-evidence`、`W3-02:telemetry-live-review-intake`、`T12`、`M01:telemetry-hooks` |
| 灾备降级 | `W3-03:data-source-delay`、`W3-03:settlement-partial-failure`、`W3-03:ad-disaster`、`W3-03:leaderboard-disaster`、`W3-03:poster-disaster` |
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
| `W3-01:prediction-submit-guards` | W3-01 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/prediction/w3-01-prediction-submit-guards.test.mjs` |
| `T08` | T08 | `npm exec --yes --package=tsx -- tsx tools/seed/t08-admin-settlement.test.mjs` |
| `T09` | T09 | `npm exec --yes --package=tsx -- tsx tools/seed/t09-settlement-reward.test.mjs` |
| `T10` | T10 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/player/player-upgrade.test.mjs` |
| `W3-01:player-upgrade-guards` | W3-01 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/player/w3-01-player-upgrade-guards.test.mjs` |
| `T12:client` | T12 | `npm exec --yes --package=tsx -- tsx tools/client-tests/services/telemetry/TelemetryService.test.mjs` |
| `W3-02:telemetry-coverage` | W3-02 | `npm exec --yes --package=tsx -- tsx tools/client-tests/services/telemetry/TelemetryCoverage.test.mjs` |
| `W3-02:runtime-hooks` | W3-02 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/telemetry/W3RuntimeTelemetryHooks.test.mjs` |
| `W3-02:settlement-telemetry` | W3-02 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/settlement/w3-02-settlement-telemetry.test.mjs` |
| `W3-02:telemetry-live-evidence` | W3-02 | `node tools/release/w3-02-telemetry-live-evidence-index.test.mjs` |
| `W3-02:telemetry-live-review-intake` | W3-02 | `node tools/release/w3-02-telemetry-live-review-intake.test.mjs` |
| `W3-03:settlement-partial-failure` | W3-03 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/settlement/w3-03-partial-failure.test.mjs` |
| `W3-03:data-source-delay` | W3-03 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/settlement/w3-03-data-source-delay.test.mjs` |
| `T12` | T12 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/telemetry/telemetry-log.test.mjs` |
| `M01:telemetry-hooks` | M01 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/prediction/TelemetryHookPayload.test.mjs` |
| `M02:prediction-ui` | M02 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/prediction/PredictionController.test.mjs` |
| `W1-01:core-ui-productization` | W1-01 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/app/W1CoreUiProductization.test.mjs` |
| `W1-01:runtime-fallback-copy` | W1-01 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/app/W1RuntimeFallbackCopy.test.mjs` |
| `W1-02:prediction-states` | W1-02 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/match/MatchViewModels.test.mjs` |
| `M03:reward-ui` | M03 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/settlement/SettlementClaimViewModel.test.mjs` |
| `M04:inventory-ui` | M04 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/player/PlayerInventoryViewModel.test.mjs` |
| `W1-03:promotion-moment` | W1-03 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/player/ResourceAllocationViewModel.test.mjs` |
| `W1-GUI:core-flow-evidence` | W1-GUI | `node tools/release/w1-core-flow-gui-evidence-index.test.mjs` |
| `W1-GUI:core-flow-review-intake` | W1-GUI | `node tools/release/w1-core-flow-review-intake.test.mjs` |
| `UX-GUI:game-feel-evidence` | UX-GUI | `node tools/release/ux-game-feel-evidence-index.test.mjs` |
| `UX-GUI:game-feel-review-intake` | UX-GUI | `node tools/release/ux-game-feel-review-intake.test.mjs` |
| `M05:store-boundary` | M05 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/m05-store-boundary.test.mjs` |
| `M05:memory-smoke` | M05 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/m05-cloudbase-smoke.test.mjs` |
| `W0-01:index-manifest` | W0-01 | `node cloudbase/database/w0-01-index-manifest.test.mjs` |
| `W0-01:live-preflight` | W0-01 | `node tools/seed/w0-01-cloudbase-live-smoke-preflight.test.mjs` |
| `W0-01:live-suite` | W0-01 | `node tools/seed/w0-01-cloudbase-live-smoke-suite.test.mjs` |
| `W0-01:live-evidence-index` | W0-01 | `node tools/release/w0-01-cloudbase-live-evidence-index.test.mjs` |
| `W0-01:live-smoke-report-intake` | W0-01 | `node tools/release/w0-01-live-smoke-report-intake.test.mjs` |
| `W0-01:live-review-intake` | W0-01 | `node tools/release/w0-01-cloudbase-live-review-intake.test.mjs` |
| `M06` | M06 | `npm exec --yes --package=tsx -- tsx tools/seed/m06-cloudbase-idempotency.test.mjs` |
| `M07` | M07 | `npm exec --yes --package=tsx -- tsx tools/seed/m07-fixture-replay.test.mjs` |
| `W0-02:live-sample-helper` | W0-02 | `node tools/seed/w0-02-live-sample.test.mjs` |
| `W0-02:live-evidence-index` | W0-02 | `node tools/release/w0-02-data-source-live-evidence-index.test.mjs` |
| `W0-02:live-sample-report-intake` | W0-02 | `node tools/release/w0-02-live-sample-report-intake.test.mjs` |
| `W0-02:live-sample-review-intake` | W0-02 | `node tools/release/w0-02-data-source-live-review-intake.test.mjs` |
| `M08` | M08 | `npm exec --yes --package=tsx -- tsx tools/poster-preview/poster-preview.test.mjs` |
| `M18:poster-runtime` | W2-01 / M18 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/poster/m18-poster-runtime.test.mjs` |
| `W2-01:poster-runtime-flow` | W2-01 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/social/PosterRuntimeFlow.test.mjs` |
| `W3-03:poster-disaster` | W3-03 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/poster/w3-03-poster-disaster.test.mjs` |
| `M09` | M09 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/social/m09-social.test.mjs` |
| `W2-02:auth-session` | W2-02 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/auth/w2-02-auth-session.test.mjs` |
| `M18:group-context` | W2-02 / M18 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/social/m18-group-context.test.mjs` |
| `W2-02:group-context-runtime` | W2-02 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/social/GroupContextRuntime.test.mjs` |
| `W2-02:group-rank-runtime-flow` | W2-02 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/social/GroupPredictionRuntimeFlow.test.mjs` |
| `M10` | M10 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/pk/m10-pk-simulate.test.mjs` |
| `M18:pk-opponents` | W2-03 / M18 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/pk/m18-pk-opponents.test.mjs` |
| `W2-03:pk-opponent-flow` | W2-03 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/social/FriendPkOpponentFlow.test.mjs` |
| `W2-03:pk-gui-evidence` | W2-03 | `node tools/release/w2-03-pk-gui-evidence-index.test.mjs` |
| `W2-03:pk-gui-review-intake` | W2-03 | `node tools/release/w2-03-pk-gui-review-intake.test.mjs` |
| `W2-GUI:post-match-share-band-layout` | W2-GUI | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/app/PostMatchShareBandLayout.test.mjs` |
| `M11` | M11 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/leaderboard/m11-leaderboard.test.mjs` |
| `W2-04:leaderboard-cache` | W2-04 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/leaderboard/w2-04-cached-recalculation.test.mjs` |
| `W2-04:leaderboard-runtime-flow` | W2-04 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/social/LeaderboardRuntimeFlow.test.mjs` |
| `W3-01:leaderboard-guards` | W3-01 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/leaderboard/w3-01-leaderboard-guards.test.mjs` |
| `W3-03:leaderboard-disaster` | W3-03 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/leaderboard/w3-03-leaderboard-disaster.test.mjs` |
| `M12` | M12 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/ad/m12-rewarded-video.test.mjs` |
| `W3-03:ad-disaster` | W3-03 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/ad/w3-03-ad-disaster.test.mjs` |
| `W3-04:loadtest-profile` | W3-04 | `node tools/loadtest/w3-04-loadtest-profile.test.mjs` |
| `W3-04:staging-load-evidence` | W3-04 | `node tools/release/w3-04-staging-load-evidence-index.test.mjs` |
| `W3-04:staging-load-review-intake` | W3-04 | `node tools/release/w3-04-staging-load-review-intake.test.mjs` |
| `W2-05:subscribe-placeholder` | W2-05 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/subscribe/w2-05-subscribe-placeholder.test.mjs` |
| `W2-05:subscribe-view-model` | W2-05 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/subscribe/SettlementReminderSubscribeViewModel.test.mjs` |
| `W2-05:subscribe-runtime-flow` | W2-05 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/subscribe/SettlementReminderRuntimeFlow.test.mjs` |
| `M13` | M13 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/config/m13-feature-flags.test.mjs` |
| `W0-03:client-config-freeze` | W0-03 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/config/w0-03-client-config-freeze.test.mjs` |
| `M18:admin-compensation` | W0-04 / M18 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/admin/m18-compensation-audit.test.mjs` |
| `W0-04:admin-settlement-ops` | W0-04 | `npm exec --yes --package=tsx -- tsx cloudbase/functions/admin/w0-04-admin-settlement-ops.test.mjs` |
| `client:cocos-boundary` | client | `npm exec --yes --package=tsx -- tsx tools/client-tests/cocos-assets-boundary.test.mjs` |
| `W4-01:build-matrix` | W4-01 | `node tools/build/w4-01-build-matrix.test.mjs` |
| `W4-02:rc-checklist` | W4-02 | `node tools/release/w4-02-rc-checklist.test.mjs` |
| `W4-02:platform-evidence-index` | W4-02 | `node tools/release/w4-02-platform-evidence-index.test.mjs` |
| `W4-02:platform-evidence-review-intake` | W4-02 | `node tools/release/w4-02-platform-evidence-review-intake.test.mjs` |
| `W4-02:client-compliance-copy` | W4-02 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/app/ComplianceCopyBoundary.test.mjs` |
| `W4-02:remote-switch-closure` | W4-02 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/app/RemoteSwitchClosure.test.mjs` |
| `W4-02:readiness-summary` | W4-02 | `node tools/release/w4-02-readiness-summary.test.mjs` |
| `W4-02:owner-handoff` | W4-02 | `node tools/release/w4-02-owner-handoff.test.mjs` |
| `W4-02:owner-review-template-pack` | W4-02 | `node tools/release/w4-02-owner-review-template-pack.test.mjs` |
| `W4-02:v1-blocker-crosswalk` | W4-02 | `node tools/release/v1-launch-blocker-crosswalk.test.mjs` |
| `W4-02:v1-action-queue` | W4-02 | `node tools/release/v1-launch-action-queue.test.mjs` |
| `W4-02:v1-owner-next-actions` | W4-02 | `node tools/release/v1-launch-owner-next-actions.test.mjs` |
| `W4-02:v1-local-ready-slice` | W4-02 | `node tools/release/v1-launch-local-ready-slice.test.mjs` |
| `W4-02:v1-gui-tooling-readiness` | W4-02 | `node tools/release/v1-launch-gui-tooling-readiness.test.mjs` |
| `W4-02:v1-gui-tooling-currentness` | W4-02 | `node tools/release/v1-launch-gui-tooling-currentness.test.mjs` |
| `W4-02:v1-release-safety-scan` | W4-02 | `node tools/release/v1-launch-release-safety-scan.test.mjs` |
| `W4-02:v1-gui-submission-integrity` | W4-02 | `node tools/release/v1-launch-gui-submission-integrity.test.mjs` |
| `W4-02:v1-ops-decision-submission-integrity` | W4-02 | `node tools/release/v1-launch-ops-decision-submission-integrity.test.mjs` |
| `W4-02:v1-submission-readiness-index` | W4-02 | `node tools/release/v1-launch-submission-readiness-index.test.mjs` |
| `W4-02:v1-closure-readiness-index` | W4-02 | `node tools/release/v1-launch-closure-readiness-index.test.mjs` |
| `W4-02:artifact-freshness` | W4-02 | `node tools/release/w4-02-artifact-freshness.test.mjs` |
| `W4-02:review-snapshot` | W4-02 | `node tools/release/w4-02-review-snapshot.test.mjs` |
| `W4-02:release-decision-guard` | W4-02 | `node tools/release/w4-02-release-decision-guard.test.mjs` |
| `W4-02:v1-completion-audit` | W4-02 | `node tools/release/v1-launch-completion-audit.test.mjs` |
| `W4-02:release-owner-downgrade-intake` | W4-02 | `node tools/release/w4-02-release-owner-downgrade-intake.test.mjs` |
| `W0:external-readiness-snapshot` | W0 | `node tools/release/w0-external-readiness-snapshot.test.mjs` |
| `W0:external-readiness-env-probe` | W0 | `node tools/release/w0-external-readiness-env-probe.test.mjs` |
| `W0:external-readiness-currentness` | W0 | `node tools/release/w0-external-readiness-currentness.test.mjs` |
| `W0:external-submission-integrity` | W0 | `node tools/release/v1-launch-w0-external-submission-integrity.test.mjs` |
| `OPS-01:m17-mapping-review-intake` | OPS-01 | `node tools/release/m17-mapping-review-intake.test.mjs` |
| `M15:gui-entrypoints` | M15 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/app/M15GuiEntrypoints.test.mjs` |

## 4. 边界说明

- M14 默认只跑 repeatable local / memory / fake CloudBase 检查，不依赖真实 CloudBase 凭据或真实赛事 API key。
- M05/M06 live CloudBase smoke、M07 live API sample 仍属于后续环境补跑；Cocos Preview 和微信开发者工具 GUI 验收已由 M15/UX01C 形成当前证据闭环。
- `W0:external-readiness-snapshot` 不尝试连接外部服务，只把当前缺少的 `TCB_ENV`、provider 凭据、owner、命令、输出索引和可继续本地任务固化到 `ops/release/w0-external-readiness-snapshot.json`，用于 RC handoff；`node tools/release/w0-external-readiness-snapshot.mjs --checked-at 2026-05-24T12:00:00+08:00 --print` 可给 owner 在本地 env 已设置时输出当前脱敏 readiness 且不改写持久 snapshot；`W0:external-readiness-env-probe` 额外验证 all-present / partial-present 环境会动态切换 readiness，且不会泄露 API key/token；`W0:external-readiness-currentness` 会生成 `ops/release/w0-external-readiness-currentness.json`，在 2026-05-24 复核持久 snapshot 的 `currentReviewDate=2026-05-24`，输出 `status=external_probe_current_but_blocked`、`ownerProbeStaleForCurrentReviewDate=false` 和 `canRunW0LiveCommands=false`，并保持 `stillNoGo=true`，不关闭真实 CloudBase/API live 采证。
- `M08` 会刷新 `tools/poster-preview/poster-preview.html`，用于确认三类静态海报预览仍可生成。
- W0-05 复核时，`tools/test/mvp-regression.mjs` 配置为 30 项检查，包含 `M18:poster-runtime`、`M18:group-context`、`M18:pk-opponents`、`M18:admin-compensation`，当时结果为 30/30 Pass。
- W0-04 完成后，`tools/test/mvp-regression.mjs` 新增 `W0-04:admin-settlement-ops`，当时基准为 31 项检查。2026-05-17 已运行 `node tools/test/mvp-regression.mjs`，结果为 31/31 Pass。
- W0-03 完成后，`tools/test/mvp-regression.mjs` 新增 `W0-03:client-config-freeze`，当前基准为 32 项检查。W0-03 强制支付/通行证全环境关闭，并冻结 review/gray/production 配置模板；后续派单和 RC 门禁以本节当前 32 项清单为准。
- W0-01 静态门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W0-01:index-manifest`、`W0-01:live-preflight`、`W0-01:live-suite`、`W0-01:live-evidence-index`、`W0-01:live-smoke-report-intake` 和 `W0-01:live-review-intake`。W0-01 preflight 当前会输出必跑本地门禁 `requiredLocalGates` 与真实环境覆盖项 `liveCoverageRequirements`，覆盖 remoteConfigs、admin 审计/补偿、广告、海报、榜单和核心预测-结算-领奖-升级链路；live suite runner 会按 index manifest、本地门禁、M05/M06 live smoke 顺序执行并输出脱敏报告，且支持 `--output` / `W0_01_OUTPUT_PATH` 写入 `w0-01-cloudbase-live-smoke-report-20260518` 脱敏证据报告；live report intake contract 要求真实报告版本、`TCB_ENV`、M05/M06 live command exit 0、`verification.liveSmokeComplete=true` 且不含凭据/私密身份/原始证据路径/合规禁词，才允许进入 owner review；live evidence index 会追踪 dev/staging 索引部署、M05/M06 live requestId、remoteConfigs、admin ops、auth/group、poster/ad/leaderboard、rollback/cleanup 缺口。2026-05-18 追加校验未通过 flow 必须带 `collectionPlaybook`，明确采证步骤、只记录脱敏 evidence id / requestId 摘要和 owner 结论，并禁止提交原始 CloudBase payload；2026-05-19 追加 `ops/release/w0-01-cloudbase-live-review-intake-contract.json`，要求 8 个 CloudBase live flow 的 owner review 在写回 evidence index / RC gate 前先运行 `node tools/release/w0-01-cloudbase-live-review-intake.mjs --validate ops/release/w0-01-cloudbase-live-review-intake-report.json --output ops/release/w0-01-cloudbase-live-review-intake-result.json` 输出 `ops/release/w0-01-cloudbase-live-review-intake-result.json`，并校验缺失 evidence key、owner conclusion、redactionVerified、environmentCoverageAccepted、cleanupVerified 和脱敏规则；live smoke 仍需真实 CloudBase 环境补跑。
- W0-02 工具门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W0-02:live-sample-helper`、`W0-02:live-evidence-index`、`W0-02:live-sample-report-intake` 和 `W0-02:live-sample-review-intake`。该工具现在输出 `fieldCoverage` / `requiredFieldCoverage`，用来检查 `kickoffAt`、`lockAt`、`status`、`stage`、`score`、`clean_sheet`、`red_card`、`late_goal`、`needs_review` 的真实样例覆盖；并支持 `--output` / `W0_02_OUTPUT_PATH` 写入 `w0-02-live-sample-report-20260518` 脱敏证据报告。只有一个 provider 凭据到位时，工具会采样可用 provider 并输出 `status="partial_sampled"` 与 `verification.missingProviders`，但 `ok=false` 且 release gate 继续阻塞；live sample report intake 会区分完整双源报告、`partial_sampled`、无样例阻塞报告和未脱敏 provider token/header，决定是否可写回 evidence index 以及是否仍阻塞生产；live evidence index 追踪 provider 凭据、主源/备源样例、字段覆盖、manual review 降级、配额/限频和脱敏报告缺口。2026-05-18 追加校验未通过 flow 必须带 `collectionPlaybook`，明确采证步骤、只记录 sanitized report id / provider status / 字段覆盖摘要和 owner 结论，并禁止提交原始 provider payload；2026-05-19 追加 `ops/release/w0-02-data-source-live-review-intake-contract.json`，要求 7 个数据源 live flow 的 owner review 在写回 evidence index / RC gate 前先运行 `node tools/release/w0-02-data-source-live-review-intake.mjs --validate ops/release/w0-02-data-source-live-review-intake-report.json --output ops/release/w0-02-data-source-live-review-intake-result.json` 输出 `ops/release/w0-02-data-source-live-review-intake-result.json`，并校验 evidence key、双 provider、字段覆盖、owner conclusion、redactionVerified、providerCoverageAccepted、fieldCoverageAccepted、fallbackDecisionAccepted、quotaPlanAccepted 和脱敏规则；真实 API live sample 仍需 provider 凭据后补跑。
- W3-01 升级异常状态守卫完成后，`tools/test/mvp-regression.mjs` 新增 `W3-01:player-upgrade-guards`，当前基准为 42 项检查。2026-05-17 已运行 `node tools/test/mvp-regression.mjs`，结果为 42/42 Pass。
- W2-04 定时缓存门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W2-04:leaderboard-cache`，用于覆盖系统任务一次重算 rankScore/predictionScore 双榜、缓存读取和普通用户权限拦截。2026-05-18 已运行 `node tools/test/mvp-regression.mjs`，结果为 43/43 Pass。
- W2-04 客户端榜单运行时门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W2-04:leaderboard-runtime-flow`，用于覆盖榜单 TOP50 展示、我的名次、好友/战队未开放正式降级文案、战队榜不暴露“MVP/mock/placeholder”等阶段口径，以及客户端失败态不透传 CloudBase 集合名、堆栈或调试信息。
- W3-03 榜单失败降级门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W3-03:leaderboard-disaster`，用于覆盖榜单存储异常时的空榜降级文案和后台补偿入口说明。2026-05-18 已运行 `node tools/test/mvp-regression.mjs`，结果为 44/44 Pass。
- W3-03 海报保存失败降级门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W3-03:poster-disaster`，用于覆盖海报元数据存储异常时的可重试文案和异常信息隐藏。2026-05-18 已运行 `node tools/test/mvp-regression.mjs`，结果为 45/45 Pass。
- W2-01 客户端运行时海报门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W2-01:poster-runtime-flow`，用于覆盖生成、保存、重复保存幂等、平台保存相册、平台分享 payload、失败文案降级，以及海报默认字段值不暴露“占位”玩家可见文案。`M08` 海报预览门禁也已扩展到禁止 copy/sample/html 出现占位口径。
- W3-03 结算部分失败重试降级门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W3-03:settlement-partial-failure`，用于覆盖部分 prediction 失败时的用户文案、operator 补偿提示和 `admin.retrySettlement` 补跑路径。2026-05-18 已运行 `node tools/test/mvp-regression.mjs`，结果为 46/46 Pass。
- W3-03 广告服务端失败降级门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W3-03:ad-disaster`，用于覆盖 `ad.verifyReward` / `ad.grantReward` 存储异常时的可重试文案和异常信息隐藏。2026-05-18 已运行 `node tools/test/mvp-regression.mjs`，结果为 47/47 Pass。
- W3-03 数据源延迟降级门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W3-03:data-source-delay`，用于覆盖无赛果时不发奖、等待态文案和补齐赛果后恢复结算。2026-05-18 已运行 `node tools/test/mvp-regression.mjs`，结果为 48/48 Pass。
- W3-04 100k 热门比赛 profile 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W3-04:loadtest-profile`，用于覆盖 100k dry-run 压测计划、staging live 必查项和敏感信息不输出。2026-05-18 已运行 `node tools/test/mvp-regression.mjs`，结果为 49/49 Pass。
- W3-04 staging load evidence 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W3-04:staging-load-evidence`，用于覆盖 `ops/release/w3-04-staging-load-evidence-index.json` 中 100k profile、staging 环境、唯一索引、事务重试、重复触发幂等、部分失败重试、SLO 和回滚清理缺口。2026-05-18 追加校验未通过 staging/live requirement 必须带 `collectionPlaybook`，明确采证步骤、只记录脱敏 evidence id / requestId 或指标摘要 / owner 结论，并禁止提交原始压测指标；真实 staging 100k 证据仍需后续补跑。2026-05-19 追加 `W3-04:staging-load-review-intake`，用于覆盖 `ops/release/w3-04-staging-load-review-intake-contract.json`：7 个 staging/live requirement 的人工 review 必须先运行 `node tools/release/w3-04-staging-load-review-intake.mjs --validate ops/release/w3-04-staging-load-review-intake-report.json --output ops/release/w3-04-staging-load-review-intake-result.json` 输出 `ops/release/w3-04-staging-load-review-intake-result.json`，并包含缺失证据 key、owner conclusion、redactionVerified、metricSummaryAccepted、rollbackVerified，且原始压测指标和数据导出不入库，才可作为写回 staging load evidence index 和 RC gate 的候选。2026-05-20 追加 template skeleton / placeholder fatal guard：`templateOnly=true`、`status=draft_template_not_evidence` 或未替换 `<redacted ...>` 占位符即使字段看似完整也会输出 `blocked_unsafe_review_record`，不能作为 staging load evidence 写回候选。
- W2-05 订阅提醒占位门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W2-05:subscribe-placeholder` 和 `W2-05:subscribe-view-model`，用于覆盖模板缺失隐藏、远程开关关闭隐藏、用户拒绝后不再打扰和云函数占位合同。2026-05-18 追加 `W2-05:subscribe-runtime-flow`，覆盖 `platform.requestSubscribeMessage` 平台授权适配、AppBootstrap `SubscribeReminderRoot` / `SettlementReminderButton` 入口、拒绝后不重复请求、失败文案脱敏，以及赛后分享区订阅提醒 slot 不与海报/群榜/PK/每日榜/广告重叠。
- W2-02 客户端群上下文运行时门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W2-02:group-context-runtime`，用于覆盖 `shareTicket -> platform.getShareInfo -> encryptedData/iv -> social.resolveGroupContext`、后端失败时保留合法 query group key、无群信息时 mock 降级以及非群分享启动不拦截默认路径。M18 group context 测试已扩展覆盖服务端使用 `wechatSessions.openid` 对应 session key 解密 `encryptedData/iv` 并派生不可逆 `sourceGroupKey`。W2-02 auth session 门禁新增后，自动回归还覆盖 `auth.login` 刷新 `wechatSessions`、响应不返回 session key 和 `getProfile` 返回本人球员/库存；W0-01 preflight 也会要求 live 环境补验 `auth.login + social.resolveGroupContext`。
- W2-02 群榜运行时门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W2-02:group-rank-runtime-flow`，用于覆盖群榜 TOP3 展示、分享 payload 不含奖励、空态文案，以及 `GroupPredictionMvpEntry.refreshGroupRank()` 失败态不透传 `predictions` 集合名、堆栈、mock/debug 或底层异常。
- W4-02 RC checklist 已更新当前自动回归基准为 101/101，并新增 `RC-P1-006` 跟踪 code2Session 和真实群解密证据、`RC-P1-008` 跟踪 UX02 Player Home game-feel 人工复核证据、`RC-P1-009` 跟踪 Wave 1 产品化主流程 fresh GUI 证据、`RC-P1-010` 跟踪 PK GUI 证据；`cloudbase_live_smoke` gate 现在引用 `ops/release/w0-01-cloudbase-live-evidence-index.json`、`ops/release/w0-01-live-smoke-report-intake-contract.json`、`ops/release/w0-01-cloudbase-live-review-intake-contract.json` 和 `ops/release/w0-01-cloudbase-live-review-intake-result.json`，`data_source_live_sample` gate 现在引用 `ops/release/w0-02-data-source-live-evidence-index.json`、`ops/release/w0-02-live-sample-report-intake-contract.json`、`ops/release/w0-02-data-source-live-review-intake-contract.json` 和 `ops/release/w0-02-data-source-live-review-intake-result.json`，`ux_game_feel_review` gate 现在引用 `ops/release/ux-game-feel-evidence-index.json`、`ops/release/ux-game-feel-review-intake-contract.json` 和 `ops/release/ux-game-feel-review-intake-result.json`，`telemetry_live` gate 现在引用 `ops/release/w3-02-telemetry-live-evidence-index.json`、`ops/release/w3-02-telemetry-live-review-intake-contract.json` 和 `ops/release/w3-02-telemetry-live-review-intake-result.json`，`staging_load_test` gate 现在引用 `ops/release/w3-04-staging-load-evidence-index.json`、`ops/release/w3-04-staging-load-review-intake-contract.json` 和 `ops/release/w3-04-staging-load-review-intake-result.json`，`cocos_wdt_manual` gate 现在引用 `ops/release/w1-core-flow-gui-evidence-index.json`、`ops/release/w1-core-flow-review-intake-contract.json` 和 `ops/release/w1-core-flow-review-intake-result.json` 并保持 `needs_review`，`pk_opponent_gui` gate 现在引用 `ops/release/w2-03-pk-gui-evidence-index.json`、`ops/release/w2-03-pk-gui-review-intake-contract.json`、`ops/release/w2-03-pk-gui-review-intake-result.json` 与 `ops/release/w4-02-platform-evidence-review-intake-contract.json` 并保持 `needs_review`。2026-05-18 追加校验所有非 `pass` gate 必须带 `collectionPlaybook`，所有开放 P1 风险必须带 `resolutionPlaybook`，统一约束 operator steps、脱敏记录字段、禁止原始证据文件和最终 fallback/处置出口；2026-05-19 追加 W4-02 平台证据 review intake、客户端合规文案边界、远程开关关闭门禁、W0-01 CloudBase live review intake 真实 report CLI 校验、W0-02 data-source live review intake 真实 report CLI 校验、W0 external readiness snapshot/env probe、W3-02 telemetry live review intake 真实 report CLI 校验、W3-04 staging load review intake 真实 report CLI 校验、OPS-01 M17 mapping review intake、OPS-02 M17 Dry Run readiness guard、UX-GUI 真实 review report CLI 校验、W1-GUI 真实 review report CLI 校验和 W2-03 PK GUI 真实 review report CLI 校验；2026-05-20 追加 W4-02 release-owner downgrade intake、owner review template pack、v1 blocker crosswalk、v1 action queue、v1 owner next actions 和 v1 local ready slice，要求生产必关项或 production evidence index 走 owner 降级替代路径前先运行 `node tools/release/w4-02-release-owner-downgrade-intake.mjs --validate ops/release/w4-02-release-owner-downgrade-intake-report.json --output ops/release/w4-02-release-owner-downgrade-intake-result.json`，并可用 `ops/release/w4-02-owner-review-template-pack.json` 查找所有 owner report 的 report/output 路径、contract、required IDs 和脱敏 skeleton；`ops/release/v1-launch-blocker-crosswalk.json` 会从 completion audit、owner handoff 和 template pack 反查 9 个开放目标级 requirement 是否都有 owner、validate 模板和生产降级路径；`ops/release/v1-launch-action-queue.json` 会把这些开放 requirement 排成 9 条 owner 行动，标明外部输入、依赖、验证命令、模板、输出索引和降级命令；`ops/release/v1-launch-owner-next-actions.json` 会按 owner 汇总 9 条行动，标明 ready / external input blocked / dependency waiting 状态、下一检查点、模板、输出索引、允许/禁止记录字段和降级命令；`ops/release/v1-launch-local-ready-slice.json` 会从 owner board 抽出 2 个 owner 当前可做的 3 条无外部凭据行动：Wave 1 GUI、UX game-feel 和 OPS M17 mapping review；telemetry live 等待 CloudBase live smoke 后再推进。template pack、crosswalk、action queue、owner next actions 和 local ready slice 只作为填写/复核辅助，不作为证据。
- W2-03 客户端 PK 对手候选门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W2-03:pk-opponent-flow`，用于覆盖候选展示行、群内/全服/AI 来源、正式场景按钮模型、空态禁用发起按钮、API 失败文案脱敏、战报生成失败不暴露 `simulate` / “模拟失败”、Mock API 候选和只调用服务端 `pk.simulate` 生成战报。2026-05-18 后续补 `pk.enabled` 远程开关和 AppBootstrap `FriendPkRoot` / `FriendPkButton` / `FriendPkRefreshButton` 入口，`M13`、`W0-03`、`W4-01` 和 `M15:gui-entrypoints` 已覆盖 review 关闭、gray/production 开启且可远程关闭。
- W2-03 PK GUI evidence 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W2-03:pk-gui-evidence`，用于覆盖 `ops/release/w2-03-pk-gui-evidence-index.json` 中 PK 入口、候选选择、换一批/空态/失败、服务端战报生成的 fresh Cocos Preview/WDT 720x1280 证据缺口、no-overlap/tap-target/production-copy/server-generated battle report 验收点、`pk.enabled` 降级开关和脱敏采证规则；W4-02 平台证据同步新增 `pk_opponent_gui` flow，RC 风险台账新增 `RC-P1-010`。2026-05-19 追加 `W2-03:pk-gui-review-intake`，用于覆盖 `ops/release/w2-03-pk-gui-review-intake-contract.json` 和真实 report CLI：完整 4 个 PK surface 的 Cocos/WDT evidence id、owner conclusion、720x1280 viewport、`pk.enabled` fallback、no-overlap/tap-target/production-copy/server-generated battle report 检查全部通过时，运行 `node tools/release/w2-03-pk-gui-review-intake.mjs --validate ops/release/w2-03-pk-gui-review-intake-report.json --output ops/release/w2-03-pk-gui-review-intake-result.json` 会输出 `ops/release/w2-03-pk-gui-review-intake-result.json`，作为 PK GUI owner review 候选；部分证据、错误 viewport、原始媒体路径或私密身份泄漏会保留阻塞。2026-05-20 追加 template skeleton / placeholder fatal guard：`templateOnly=true`、`status=draft_template_not_evidence` 或未替换 `<redacted ...>` 占位符即使字段看似完整也会输出 `blocked_unsafe_review_record`，不能作为 PK GUI evidence 写回候选。真实 PK GUI 手点仍需后续按 playbook 补跑。
- W2-GUI 赛后分享区布局门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W2-GUI:post-match-share-band-layout`，用于覆盖 poster、群榜、PK、每日榜、广告和订阅提醒入口在 720x1280 fallback 布局内不越界、不重叠，并要求 `AppBootstrap` 消费共享布局模型而不是散落坐标。
- W2-04 客户端榜单入口补齐后，`M15:gui-entrypoints` 扩展覆盖 AppBootstrap `LeaderboardRoot` / `LeaderboardMvpRoot`、`LeaderboardButton` / `LeaderboardPredictionButton` 创建，以及 `leaderboard.enabled` 在 review 关闭、gray/production 开启的动态 fallback 显隐；`W2-04:leaderboard-runtime-flow` 覆盖运行时展示和失败文案脱敏；服务端 `W2-04:leaderboard-cache` 仍负责证明双榜每日缓存、缓存读取和普通用户不能触发重算。
- W4-01 构建矩阵门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-01:build-matrix`，用于覆盖 review/gray/production 三套 wechatgame portrait 构建矩阵、720x1280 设计分辨率、支付/通行证/商店关闭、review 关闭广告/群分享/榜单/订阅，并保留预测-结算-成长-海报主路径。2026-05-18 已运行 `node tools/test/mvp-regression.mjs`，当前基准更新为 55/55 Pass。
- 2026-05-18 起，`tools/test/mvp-regression.mjs` 复用本地缓存的 `tsx` / `typescript` CLI，不再对每个检查重复 `npm exec` 解析；若本机缺少缓存 CLI，按错误提示先运行对应原始 `npm exec` 或设置 `MVP_REGRESSION_TSX_CLI` / `MVP_REGRESSION_TYPESCRIPT_CLI`。
- W4-02 RC checklist 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:rc-checklist`，用于覆盖自动回归、typecheck、CloudBase live、数据源 live、Cocos/WDT、海报、广告、榜单、P0/P1 风险台账和 6/11 冻结策略。
- W4-02 平台证据索引门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:platform-evidence-index`，用于覆盖 `ops/release/w4-02-platform-evidence-index.json` 中 Cocos/WDT、海报保存分享、群 code2Session 解密、广告完整观看和榜单重算的证据 ID、缺失项、采证 playbook、降级开关和脱敏规则。2026-05-18 已运行 `node tools/test/mvp-regression.mjs`，当时基准更新为 61/61 Pass。
- W4-02 平台证据 review intake 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:platform-evidence-review-intake`，用于覆盖 `ops/release/w4-02-platform-evidence-review-intake-contract.json`：6 个平台 flow 的人工 review 必须包含缺失证据 key、owner conclusion、对应 remote switch、fallback verified、原始证据不入库和 WDT/Cocos 720x1280 viewport，才可作为写回平台证据索引的候选。2026-05-19 追加真实 report CLI 校验，平台材料写回前需先运行 `node tools/release/w4-02-platform-evidence-review-intake.mjs --validate ops/release/w4-02-platform-evidence-review-intake-report.json --output ops/release/w4-02-platform-evidence-review-intake-result.json`。2026-05-20 追加 template skeleton / placeholder fatal guard：`templateOnly=true`、`status=draft_template_not_evidence` 或未替换的 `<redacted ...>` 占位符即使字段看似完整也会输出 `blocked_unsafe_review_record`，不能作为平台证据写回候选。
- W4-02 客户端合规文案边界门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:client-compliance-copy`，用于静态扫描 `client/assets/scripts/app`、`client/assets/scripts/features`、`client/assets/scripts/ui` 和 Cocos scene/asset 场景资源，防止审核包玩家可见客户端源出现 FIFA / World Cup / 世界杯官方 IP、真实球星、博彩/彩票/下注/投注/现金奖励或充值/商店/购买/通行证/支付入口文案。
- W4-02 远程开关关闭门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:remote-switch-closure`，用于覆盖 production 远程配置把 poster、groupShare、pk、leaderboard、ad 和 subscribe 关闭后，客户端 managed entry nodes 全部隐藏；同时确认 payment/pass 即使远程误开也会继续强制关闭，客户端 safe default 在配置读取前 fail-closed。
- W4-02 readiness summary 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:readiness-summary`，用于从 RC checklist 和 8 个 release evidence index 生成 `ops/release/w4-02-readiness-summary.json`，汇总 7 个生产阻塞 gate、3 个必需平台 flow blocker、3 个灰度/远程关闭 feature、10 个开放 P1、8 个证据索引缺口、下一轮 owner review queue 和 `m17_mapping_review` 并行运营复核，并显式提升 `group_code2session_decrypt`；该门禁验证只提交脱敏摘要。
- W4-02 owner handoff 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:owner-handoff`，用于从 readiness summary、RC checklist 和 platform evidence index 生成 `ops/release/w4-02-owner-handoff.json`，按 owner 汇总 13 个 RC/platform review item 加 1 个 OPS follow-up 的执行命令、输出索引、只可记录字段、禁止记录字段和 fallback decision；该门禁把 `cloudbase_live_smoke`、`data_source_live_sample`、`group_code2session_decrypt` 和 `m17_mapping_review` 的实操入口显式提升给对应 owner，并要求 C/D owner 在 live 命令前先运行 `node tools/release/w0-external-readiness-currentness.mjs --print` + `node tools/release/w0-external-readiness-snapshot.mjs --checked-at 2026-05-24T12:00:00+08:00 --print` 预检当前脱敏 readiness，同时保留 W0 external readiness snapshot/env probe 自动门禁，C owner 在 CloudBase evidence 写回前先运行 W0-01 CloudBase live review intake 真实 report `--validate` 命令，E/社交/商业化 owner 在平台证据写回前先运行 W4-02 platform evidence review intake 真实 report `--validate` 命令、A owner 在 Dry Run/100+ 灰度前先运行 OPS-01 mapping review intake，再重新生成 OPS-02 Dry Run readiness guard。
- W4-02 owner review template pack 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:owner-review-template-pack`，用于从 `ops/release/w4-02-owner-handoff.json` 抽取全部 `--validate` 命令，生成 `ops/release/w4-02-owner-review-template-pack.json`；该 pack 会把 report path、output path、contract path、owners、itemIds、required IDs、required evidence keys 和 `templateOnly=true` skeleton 归并到一处，帮助 C/D/E/观测/压测/社交/商业化/A owner 填写真实脱敏 report，但不会关闭任何 gate，也禁止把 skeleton 当作已验收证据。2026-05-20 追加 W0-01 live smoke report intake、W0-01 CloudBase live review intake、W0-02 live sample report intake、W0-02 data-source live review intake、UX-GUI game-feel review intake、W1-GUI core flow review intake、W2-03 PK GUI review intake、W3-02 telemetry live review intake、W3-04 staging load review intake、W4-02 platform evidence review intake、OPS-01 M17 mapping review intake 和 release-owner downgrade intake 的 template skeleton fatal guard：`templateOnly=true`、`status=draft_template_not_evidence` 或未替换的 `<redacted ...>` 占位符即使字段看似完整也会输出对应阻塞结果，不能作为 CloudBase live report / review、数据源 live report / review、UX 视觉验收、Wave 1 fresh GUI、PK GUI、telemetry live、staging load、平台证据、M17 mapping review 或降级 result 写回发布门禁。
- W4-02 v1 blocker crosswalk 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:v1-blocker-crosswalk`，用于生成 `ops/release/v1-launch-blocker-crosswalk.json`：它把 `ops/release/v1-launch-completion-audit.json` 中 9 个仍开放的目标级 requirement 映射到 owner handoff item、validate command、template report、release-owner downgrade path 和 evidence index open items，并验证所有开放项都有 owner、所有 validate command 都有 template、所有生产必关行都有降级出口。该 crosswalk 只证明交接链路完整，不关闭真实 CloudBase/API/WDT/飞书证据缺口。
- W4-02 v1 action queue 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:v1-action-queue`，用于生成 `ops/release/v1-launch-action-queue.json`：它从 completion audit、v1 blocker crosswalk、owner handoff、W0 external readiness snapshot 和 release decision guard 派生 9 条 owner action，按外部输入、GUI、平台 live、telemetry、staging、OPS 灰度和 release gate 排序；每条 action 都必须有 owner、operator commands、validate template、next checkpoint、证据索引/输出路径、只可记录字段、禁止记录字段，生产必关 action 还必须暴露 release-owner downgrade command。该 action queue 只把已知 no-go 转成执行队列，不关闭真实 CloudBase/API/WDT/飞书证据缺口。
- W4-02 v1 owner next actions 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:v1-owner-next-actions`，用于从 action queue 生成 `ops/release/v1-launch-owner-next-actions.json`：它把 9 条 action 分给 7 个 owner，区分 3 条 ready、2 条 external input blocked 和 4 条 waiting on dependency；其中 `telemetry_live` 必须先等 `cloudbase_live_smoke`，避免在 CloudBase live 未证明时误判为可直接关闭的本地项；每个 owner 分组都必须有下一检查点、operator/validate 命令、template/output/evidence index、只可记录字段、禁止记录字段和降级命令。该 owner board 只做 owner 执行导航，不替代任何真实证据或 release-owner 降级结论。
- W4-02 v1 local ready slice 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:v1-local-ready-slice`，用于从 owner next actions 生成 `ops/release/v1-launch-local-ready-slice.json`：它只抽取当前不依赖 `TCB_ENV` / provider 凭据、且没有前置依赖的 2 个 owner / 3 条 action，并保留模板、输出索引、允许/禁止记录字段和仍然 no-go 的阻塞摘要。该 slice 只帮助 E 与 A 优先开工，不替代真实 WDT/live/飞书证据；telemetry live 留在 dependency waiting，等 CloudBase live smoke 后再推进。
- W4-02 v1 owner command integrity 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:v1-owner-command-integrity`，用于生成 `ops/release/v1-launch-owner-command-integrity.json`，汇总 owner handoff、review snapshot、blocker crosswalk、action queue、owner next actions、local ready slice、blocking input request pack、completion audit、submission/closure readiness、GUI/W0/OPS/OPS-decision draft/submission/closure 和 evidence index 中的 command-bearing 交接命令；当前扫描 `artifactCount=41` / `commandCount=1518`，校验本地 `node` 或 approved `npm exec --package=tsx -- tsx` 脚本存在，env assignment 只能是 `<...>` 占位或白名单非敏感 literal，`--validate` 与 `--output` 路径只写入脱敏 release/data-source/playtest 目录；当前 `scriptMissingCount=0`、`unsupportedCommandCount=0`、`unsafeCommandCount=0`、`outputPathViolationCount=0`、`validatePathViolationCount=0`、`envAssignmentViolationCount=0`，并保持 `stillNoGo=true`，不替代真实 live/WDT/飞书证据。
- W4-02 v1 GUI tooling readiness 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:v1-gui-tooling-readiness`，用于生成 `ops/release/v1-launch-gui-tooling-readiness.json`，检查 E owner 人工采证前的 Cocos 720x1280 portrait 项目配置、Main.scene、Cocos/CocosDashboard 与 WDT 应用可用性；当前 `readyForManualGuiCapture=true`、`stillNoGo=true`，只证明本机可进入人工采证，不替代 fresh Cocos/WDT evidence、UX sign-off 或 release owner confirmation。
- W4-02 v1 GUI tooling currentness 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:v1-gui-tooling-currentness`，用于生成 `ops/release/v1-launch-gui-tooling-currentness.json`：当前 2026-05-23 检测到持久 readiness 已刷新到 2026-05-23，输出 `status=gui_tooling_current_ready_for_manual_capture`、`mustRerunToolingProbeBeforeManualCapture=false` 和 `stillNoGo=true`；`node tools/release/v1-launch-gui-tooling-readiness.mjs --checked-at 2026-05-23T11:35:00+08:00 --print` 可重跑刷新 readiness 版本/时间，但这些 tooling 产物仍不关闭、不替代真实 Cocos/WDT evidence、UX sign-off 或 release owner confirmation。
- W4-02 v1 review window currentness 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:v1-review-window-currentness`，用于生成 `ops/release/v1-launch-review-window-currentness.json`，在 2026-05-24T09:00:00+08:00 复核 release owner review window 是否仍过期；当前 2026-05-23T18:00:00+08:00 slot 已过期，新的 `recommendedNextReviewAt=2026-05-24T18:00:00+08:00`、`keepsNoGo=true`、`stillNoGo=true`，只提示重新排期 owner review，不替代真实 live/WDT/飞书证据、go/no-go 决策或 release-owner downgrade。
- W0 external readiness currentness 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W0:external-readiness-currentness`，用于生成 `ops/release/w0-external-readiness-currentness.json`：当前 2026-05-24 已把持久 W0 external snapshot 刷新到 `currentReviewDate=2026-05-24`，输出 `status=external_probe_current_but_blocked`、`ownerProbeStaleForCurrentReviewDate=false`、`ownerProbeRequiredBeforeLiveCommands=true`、`blockedTaskIds=["W0-01","W0-02"]`、`missingEnv=["API_FOOTBALL_KEY","FOOTBALL_DATA_TOKEN","TCB_ENV"]`、`canRunW0LiveCommands=false` 和 `stillNoGo=true`，只提醒 C/D owner 在设置或变更 CloudBase/API env 后重新运行当前 owner probe，不替代真实 live 采证或 evidence index 写回。
- W4-02 v1 release safety scan 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:v1-release-safety-scan`，用于生成 `ops/release/v1-launch-release-safety-scan.json`，扫描 `ops/release/*.json`、`ops/playtest/m17-gray-rollout/*.json`、launch-support JSON / 支撑 JSON（`client/build-matrix/*.json`、`cloudbase/database/*.json`、`cloudbase/functions/config/*.json`、`tools/poster-preview/*.json`、`tools/seed/*.json`）、source config JSON / 源配置 JSON（`client/package.json`、`client/tsconfig.json`、`client/settings/v2/packages/*.json`、`packages/shared/package.json`、`packages/shared/tsconfig.json`）、Cocos profile JSON / Cocos 配置 JSON（`client/.creator/*.json`、`client/profiles/v2/**/*.json`）、Cocos asset JSON / Cocos 资源 JSON（`client/assets/**/*.meta`、`client/assets/**/*.scene`、`client/assets/**/*.prefab`、`client/assets/**/*.fire`）、`ops/playtest/**/evidence/`、`ops/playtest/**/*.md`、release-doc Markdown / 交接 Markdown（根目录 owner/agent Markdown：`AGENTS.md`、`README.md`；support Markdown：`client/**/*.md`、`cloudbase/**/*.md`、`packages/**/*.md`、`tools/**/*.md`；`docs/**/*.md`，排除 `docs/archive/**`；以及 `ops/data-source/**/*.md`、`ops/compliance/**/*.md`、`ops/art/**/*.md`、`ops/content-calendar/**/*.md`）、`task_list.json`、`progress.md` 与 `ops/data-source/**/*.json` 中 raw evidence / 原始证据路径、credential / 凭据赋值、private identity / 私密身份、手机号、official/官方赛事和博彩 wording；其中 W0-02 数据源 live sample 报告和 release-doc Markdown 只查 raw path、凭据、openid/unionid/session_key 和手机号泄漏，launch-support JSON 会检查 official wording 和博彩词但不误判 CloudBase 索引清单中 `openid` 这类 schema/key 名称，source config JSON 会检查 raw path、凭据赋值、openid/unionid/session_key、手机号、official wording 和博彩词但不误判安全 package 名称或配置 key，Cocos profile JSON 会检查 raw path、凭据赋值、openid/unionid/session_key、手机号、official wording 和博彩词但不误判安全 Cocos profile 配置 key，Cocos asset JSON 会检查 raw path、凭据赋值、openid/unionid/session_key、手机号、official wording 和博彩词但不误判安全 UUID、importer 或 scene JSON metadata key，当前 `violationCount=0`、`rawEvidenceFileCount=0`、`scannedLaunchSupportJsonArtifactCount=6`、`launchSupportJsonViolationCount=0`、`scannedSourceConfigJsonArtifactCount=11`、`sourceConfigJsonViolationCount=0`、`scannedCocosProfileJsonArtifactCount=10`、`cocosProfileJsonViolationCount=0`、`scannedCocosAssetJsonArtifactCount=81`、`cocosAssetJsonViolationCount=0`、`markdownViolationCount=0`、`scannedReleaseMarkdownArtifactCount=52`、`docMarkdownViolationCount=0`、`harnessViolationCount=0`、`dataSourceViolationCount=0`，但该扫描只证明当前交接产物、launch-support JSON、source config JSON、Cocos profile JSON、Cocos asset JSON、根目录 owner/agent Markdown、support Markdown、非 archive 项目文档、交接 Markdown、长跑 harness 和数据源报告未发现泄漏，保持 `stillNoGo=true`，不关闭真实 live/WDT/飞书证据或 release-owner 决策。
- 补充：`ops/release/v1-launch-release-safety-scan.json` 现在还扫描 client runtime TypeScript / 客户端运行时代码（`client/assets/scripts/**/*.ts`），检查 raw path、凭据赋值、openid/unionid/session_key、手机号、official wording 和博彩词，同时不误判安全 TypeScript identifier、API type 或占位文案；当前 `scannedClientRuntimeTypeScriptArtifactCount=62`、`clientRuntimeTypeScriptViolationCount=0`，若发现 sensitive leak 会 fail 并阻断 no-go/production RC 交接，但该扫描仍只证明当前小游戏包代码未发现泄漏，保持 `stillNoGo=true`，不关闭真实 live/WDT/飞书证据或 release-owner 决策。
- 补充：`ops/release/v1-launch-release-safety-scan.json` 现在还扫描 CloudBase runtime JavaScript / 云函数运行时代码（`cloudbase/functions/**/*.js`），检查 raw path、凭据赋值、openid/unionid/session_key、手机号和 unsafe official/博彩 copy，同时不误判安全 JavaScript identifier 或用于拦截用户内容的 `FORBIDDEN_*` compliance filter regex；当前 `scannedCloudBaseRuntimeJavaScriptArtifactCount=18`、`cloudBaseRuntimeJavaScriptViolationCount=0`，若发现 sensitive leak 会 fail 并阻断 no-go/production RC 交接，但该扫描仍只证明当前云函数运行时代码未发现泄漏，保持 `stillNoGo=true`，不关闭真实 live/WDT/飞书证据或 release-owner 决策。
- 补充：`ops/release/v1-launch-release-safety-scan.json` 现在还扫描 shared package TypeScript / 共享包 TypeScript（`packages/shared/src/**/*.ts`），检查 raw path、凭据赋值、openid/unionid/session_key、手机号、official wording 和博彩词，同时不误判安全 TypeScript identifier、type 或 schema key；当前 `scannedSharedPackageTypeScriptArtifactCount=29`、`sharedPackageTypeScriptViolationCount=0`，若发现 sensitive leak 会 fail 并阻断 no-go/production RC 交接，但该扫描仍只证明当前 shared 规则、schemas 和类型未发现泄漏，保持 `stillNoGo=true`，不关闭真实 live/WDT/飞书证据或 release-owner 决策。
- 补充：`ops/release/v1-launch-release-safety-scan.json` 现在还扫描 tool-support runtime MJS / 工具运行时代码（`tools/seed/*.mjs`、`tools/poster-preview/*.mjs`、`tools/loadtest/*.mjs`、`tools/test/mvp-regression.mjs`），检查 raw path、凭据赋值、openid/unionid/session_key、手机号、official wording 和博彩词，同时不误判安全 import.meta.url CLI 样板、camelCase env 变量名或 `FORBIDDEN_*` compliance filter regex；当前 `scannedToolSupportRuntimeMjsArtifactCount=6`、`toolSupportRuntimeMjsViolationCount=0`，若发现 sensitive leak 会 fail 并阻断 no-go/production RC 交接，但该扫描仍只证明当前工具运行时代码未发现泄漏，保持 `stillNoGo=true`，不关闭真实 live/WDT/飞书证据或 release-owner 决策。
- 补充：`ops/release/v1-launch-release-safety-scan.json` 现在还扫描 poster preview HTML / 海报预览 HTML（`tools/poster-preview/*.html`），检查 raw path、凭据赋值、openid/unionid/session_key、手机号、official wording 和博彩词，同时不误判安全原创海报预览文案；当前 `scannedPosterPreviewHtmlArtifactCount=1`、`posterPreviewHtmlViolationCount=0`，若发现 sensitive leak 会 fail 并阻断 no-go/production RC 交接，但该扫描仍只证明当前静态预览 HTML 未发现泄漏，保持 `stillNoGo=true`，不关闭真实 live/WDT/飞书证据或 release-owner 决策。
- 补充：`ops/release/v1-launch-release-safety-scan.json` 现在还扫描 release tooling runtime MJS / 发布工具运行时代码（`tools/release/*.mjs`，排除 `.test.mjs`），检查 raw path、凭据赋值、openid/unionid/session_key、手机号和 unsafe copy 泄漏，同时不误判安全 import.meta.url CLI 样板或用于拦截内容的 `FORBIDDEN_*` / 安全正则；当前 `scannedReleaseToolingRuntimeMjsArtifactCount=48`、`releaseToolingRuntimeMjsViolationCount=0`，若发现 sensitive leak 会 fail 并阻断 no-go/production RC 交接，但该扫描仍只证明当前发布门禁脚本未发现泄漏，保持 `stillNoGo=true`，不关闭真实 live/WDT/飞书证据或 release-owner 决策。
- W4-02 v1 GUI submission integrity 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:v1-gui-submission-integrity`，用于生成 `ops/release/v1-launch-gui-submission-integrity.json`，校验 E owner W1/UX review report 与 intake result 是否成对存在、`resultMatchesReport` 是否为 validator-derived / validator 生成，并阻塞缺 report/result、手写或过期 result、template skeleton、原始证据路径、凭据、私密身份、手机号和合规禁词；当前为 `blocked_missing_owner_reports` 且保持 `stillNoGo=true`，不是证据、不替代真实 Cocos/WDT 采证、owner 签字或 evidence index 写回。
- W0 external submission integrity 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W0:external-submission-integrity`，用于生成 `ops/release/v1-launch-w0-external-submission-integrity.json`，校验 C/D owner 五份 W0 external report/result 是否成对存在、`resultMatchesReport` 是否为 validator-derived / validator 生成，并阻塞缺 report/result、手写或过期 result、template skeleton、原始 payload 路径、凭据、私密身份、手机号和合规禁词；当前为 `blocked_missing_external_reports` 且保持 `stillNoGo=true`，不是证据、不替代真实 CloudBase / data-source live 采证、owner 签字或 evidence index 写回。
- W4-02 OPS submission integrity 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:v1-ops-submission-integrity`，用于生成 `ops/release/v1-launch-ops-submission-integrity.json`，校验 W3-02 telemetry、W3-04 staging 和 W4-02 platform 三份 OPS report/result 是否成对存在、`resultMatchesReport` 是否为 validator-derived / validator 生成，并阻塞缺 report/result、手写或过期 result、template skeleton、原始 payload/指标/平台路径、凭据、私密身份、手机号和合规禁词；当前为 `blocked_missing_ops_reports` 且保持 `stillNoGo=true`，不是证据、不替代真实 live/WDT/staging/platform 采证、owner 签字或 evidence index 写回。
- W4-02 OPS decision submission integrity 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:v1-ops-decision-submission-integrity`，用于生成 `ops/release/v1-launch-ops-decision-submission-integrity.json`，校验 A / release owner 的 M17 mapping 与 release-owner downgrade 两份 OPS decision report/result 是否成对存在、`resultMatchesReport` 是否为 validator-derived / validator 生成，并阻塞缺 report/result、手写或过期 result、template skeleton、原始证据/私密身份/凭据/合规禁词；当前为 `blocked_missing_ops_decision_reports` 且保持 `stillNoGo=true`，不是证据、不替代真实飞书私有映射复核、release-owner 降级决策、M17 closure readiness 或 release decision guard。
- W4-02 submission readiness index 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:v1-submission-readiness-index`，用于生成 `ops/release/v1-launch-submission-readiness-index.json`，汇总 GUI、W0 external、W3/W4 OPS 和 M17/decision 四个 submission integrity guard 的 12 份 report/result 配对状态；当前为 `blocked_missing_submission_reports` 且保持 `stillNoGo=true`，不是证据、不替代真实 live/WDT/飞书采证、owner 签字、closure readiness 或 evidence index 写回。
- W4-02 closure readiness index 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:v1-closure-readiness-index`，用于生成 `ops/release/v1-launch-closure-readiness-index.json`，汇总 GUI、W0 external、W3/W4 OPS 和 M17 closure readiness 的 8 个 requirement 写回状态；其中 W0 external 的 CloudBase / data-source 写回行也继承 currentness-first 命令顺序：先运行 `node tools/release/w0-external-readiness-currentness.mjs --print`，再运行 `node tools/release/w0-external-readiness-snapshot.mjs --checked-at 2026-05-24T12:00:00+08:00 --print`，最后进入真实 live / sample / intake；当前为 `blocked_missing_closure_results` 且保持 `stillNoGo=true`，不是证据、不替代真实 live/WDT/飞书采证、owner 签字或 evidence index / Dry Run 报告写回。
- W4-02 artifact freshness 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:artifact-freshness`，用于校验 RC checklist、readiness summary、owner handoff、owner review template pack、review snapshot、release decision guard、v1 completion audit、v1 blocker crosswalk、v1 action queue、v1 owner next actions、v1 local ready slice、v1 release safety scan 和 v1 GUI submission integrity 都携带 2026-05-20 artifact stamp；旧 2026-05-19 owner review slot 只能作为 `lastScheduledReviewAt` 留存，当前 `nextReviewAt` 必须为 `2026-05-20T18:00:00+08:00`，并要求 release decision、source chain、completion audit、blocker crosswalk、action queue、owner next actions、local ready slice、release safety scan 和 GUI submission integrity 摘要彼此一致。
- W4-02 review snapshot 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:review-snapshot`，用于生成 `ops/release/w4-02-review-snapshot.json`，滚动生成 2026-05-20 overdue no-go review：10 个生产前必关 item、3 个可远程关闭灰度 item、1 个 parallel OPS follow-up、8 个 owner agenda、completion audit 状态、v1 blocker crosswalk / action queue / owner next actions 摘要、18:00 same-day owner review rollover 和 no-go 保持条件。
- 2026-05-20 追加：`W4-02:review-snapshot` 现在也校验 `reviewWindowStaleness`，在 `2026-05-20T21:00:00+08:00` 标记 `2026-05-20T18:00:00+08:00` owner review 窗口已过期并建议 `2026-05-21T18:00:00+08:00` 下一轮复核；该提示只提醒重新排期，仍保持 no-go，不替代真实证据。
- 2026-05-23 追加：release decision 的 owner-facing 路由现在同时透传 `reviewWindowCurrentness`，在 owner handoff、blocker crosswalk、action queue、owner next actions 和 local ready slice 中显示当前推荐 `recommendedNextReviewAt=2026-05-24T18:00:00+08:00`；旧 `reviewWindowStaleness` 仍保留为历史过期来源，2026-05-23T18:00:00+08:00 slot 已过期，但 release owner 下一次排期应看 currentness，且这些字段仍不关闭、不替代真实证据。
- W4-02 release decision guard 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:release-decision-guard`，用于生成 `ops/release/w4-02-release-decision-guard.json`，按 `mustCloseBeforeProduction` 和 readiness summary 里的 production evidence index 双重重新计算 `canChangeToGo=false`，防止生产前必关项或底层证据索引仍 open 时只改 `releaseDecision` 字段；当前 `releaseOwnerDowngradeGuard.status=not_recorded`、`resultValidationReasons=["release-owner downgrade intake result is missing"]`、`missingCurrentProductionItemIds=10`、`missingCurrentProductionEvidenceIndexPaths=7`、`evidenceIndexGuard` 记录 7 个生产阻塞型 evidence index / 41 个 open item，并新增 `canEnterProductionRc` 防止 `canChangeToGo=true` 但 recorded release decision 仍停在旧状态时被 v1 audit 误判完成；release-owner 降级桥接还会二次校验 result / review 版本必须是当前 `20260520` 口径、每个 target 的 `expiryAt` 必须晚于当前 review snapshot `reviewAt`、result 本身不能是 `templateOnly` / `draft_template_not_evidence`、不能含未替换 `<redacted ...>` 占位符、原始证据路径、私密身份、凭据或合规禁词，旧版本 accepted result 会显示为 `stale_or_rejected`，过期 result 会显示为 `expired_or_rejected`，手写占位符 result 也会继续 no-go 并写入 `resultValidationReasons`；同时以 `grayExpansionGuard` 同时防止 OPS-01 未验收、OPS-02 未 ready 时误放量 M17 Dry Run / 100+ 灰度。
- W4-02 release-owner downgrade intake 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:release-owner-downgrade-intake`，用于生成 `ops/release/w4-02-release-owner-downgrade-intake-contract.json`，把当前 10 个 production required item 与 7 个 production evidence index 都列为 required downgrade target；真实 owner 降级材料必须以脱敏 report 形式写入 `ops/release/w4-02-release-owner-downgrade-intake-report.json`，并先输出 `ops/release/w4-02-release-owner-downgrade-intake-result.json`。2026-05-20 已补 release guard 对该 result 的桥接读取：只有 `version=w4-02-release-owner-downgrade-intake-result-20260520`、`reviewVersion=w4-02-release-owner-downgrade-report-20260520`、`status=accepted_for_release_owner_review`、`canSatisfyReleaseGuardDowngradePath=true`、`expiryAt` 未过期、不是 `templateOnly` skeleton、没有未替换占位符或原始/私密内容，且覆盖所有当前 production blocker 时，guard 才会把对应 production item / evidence index 视为临时覆盖；旧版本 result 会显示为 `stale_or_rejected`，过期 result 会显示为 `expired_or_rejected`，缺 target 的 partial result 会显示为 `accepted_partial_current_target_coverage`，模板 skeleton 或占位符 report 会显示为 `blocked_unsafe_downgrade_record`，手写 unsafe result 会在 release decision guard 的 `resultValidationReasons` 中说明并继续 no-go。即便降级覆盖完整，仍需 recorded release decision 更新后才能进入 production RC。
- W4-02 v1 completion audit 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:v1-completion-audit`，用于生成 `ops/release/v1-launch-completion-audit.json`，从 RC checklist、readiness summary、release decision guard 和 W0 external readiness snapshot 汇总目标级完成状态；审计现在显式记录 full regression、shared/client typecheck、W4-01 build matrix 和 6/11 release day no-large-feature policy 这些已通过但仍属完成定义的目标级 requirement，并要求 `canEnterProductionRc=true` 而不只是 `canChangeToGo=true`。2026-05-20 追加：`release_decision_guard` requirement 会直接透出 release-owner downgrade guard 的 `resultValidationReasons`，当前记录 `release-owner downgrade intake result is missing`，避免 owner 只看到 production blocker 而漏掉降级 result 缺失或不可信原因；同日补强后，`cloudbase_live_smoke`、`data_source_live_sample`、`wave1_gui_evidence`、`ux_game_feel_review`、`required_platform_flows`、`telemetry_live` 和 `staging_load_test` 自身的 `evidence` 也会直接显示对应 evidence index 当前状态与 open item 数，避免 owner 必须跳到 release guard 才知道下一步采证对象。2026-05-23 追加：completion audit 也携带 `reviewWindowCurrentness` 与 `w0ExternalReadinessCurrentness` 摘要，显示 release owner 当前 `recommendedNextReviewAt=2026-05-24T18:00:00+08:00`、W0 `currentReviewDate=2026-05-24` 和 `stillNoGo=true`，并把 W0 currentness 写入 CloudBase / data-source requirement evidence；这些当前性字段不关闭真实 live/WDT/飞书证据。当前 `canMarkGoalComplete=false`，因为 10 个生产前必关项、7 个生产阻塞型 evidence index、4 个灰度扩张项、W0-01/W0-02 外部输入和 8 个 evidence index 仍有开放缺口。
- OPS-01 M17 mapping review intake 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `OPS-01:m17-mapping-review-intake`，用于覆盖 `ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json`：主线程飞书复核材料必须以脱敏 review report 形式给出 `FEISHU-M17-MAP-001`、`FEISHU-M17-OPS-001`、`FEISHU-M17-EVIDENCE-001`，证明 U001-U020 20/20 映射、匿名运营记录 smoke、证据目录权限/打码/撤回流程和 `conditional_go_to_10_20_after_mapping_review` 结论；2026-05-19 追加真实复核材料 CLI 验证入口：`node tools/release/m17-mapping-review-intake.mjs --validate ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json --output ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json`。2026-05-20 追加 template skeleton / placeholder fatal guard：`templateOnly=true`、`status=draft_template_not_evidence` 或未替换 `<redacted ...>` 占位符会输出 `blocked_unsafe_review_record`，不能作为 M17 mapping evidence 或 Dry Run 写回候选。包含真实联系方式、私密标识、原始飞书链接、原始截图/录屏或本地 evidence 路径时也会被拒绝。该门禁只允许进入 Dry Run review，不自动关闭真实飞书复核或放量到 100+。
- OPS-02 M17 Dry Run readiness guard 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `OPS-02:m17-dryrun-readiness-guard`，用于生成 `ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json`：当前缺 `ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json` 时，`canInviteDryRun=false` 且 `canExpand100Plus=false`；2026-05-20 追加 OPS-01 result 完整性校验，只有当前 `m17-mapping-review-intake-result-20260519` 版本、`taskId=OPS-01`、`sourceTaskId=M17-DryRun`、`reviewVersion=m17-mapping-review-report-20260519`、4 个 ready flow 完整、脱敏 refs 为真且无未替换 `<redacted ...>` 占位符时，才允许进入 10-20 人 Dry Run review。即使 OPS-01 后续通过，10-20 人 Dry Run 指标和 100+ 灰度指标未达标前，v1 completion audit 仍会保持 full gray 阻塞。
- W0 external readiness snapshot/env probe/currentness 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W0:external-readiness-snapshot`、`W0:external-readiness-env-probe` 和 `W0:external-readiness-currentness`，用于覆盖 `ops/release/w0-external-readiness-snapshot.json` 与 `ops/release/w0-external-readiness-currentness.json`：当前机器缺 `TCB_ENV`、`API_FOOTBALL_KEY` 和 `FOOTBALL_DATA_TOKEN` 时，明确 W0-01/W0-02 外部输入阻塞、owner、后续命令、输出索引、只可记录字段和禁止记录字段，同时列出 UX-GUI、W1-GUI、OPS-01 作为不依赖外部凭据的可继续本地复核线；`node tools/release/w0-external-readiness-snapshot.mjs --checked-at 2026-05-24T12:00:00+08:00 --print` 可作为 owner 实操探针读取当前 env 并输出脱敏 readiness，不改写 `ops/release/w0-external-readiness-snapshot.json`；env probe 额外验证 all-present / partial-present env 会动态切换到 `ready_for_external_runs` / `blocked_partial_credentials`，且不泄露 provider key/token。2026-05-20 追加 `freshness` 元数据，标记持久快照生成日 `2026-05-19` 已落后当前 review date `2026-05-20`，并要求 C/D owner 在真实 CloudBase/API live 命令前重新运行 owner probe 做当前环境探针；2026-05-24 追加 currentness 刷新，持久 snapshot 已更新到 `currentReviewDate=2026-05-24`，输出 `ownerProbeStaleForCurrentReviewDate=false`、`ownerProbeRequiredBeforeLiveCommands=true`、`status=external_probe_current_but_blocked`、`canRunW0LiveCommands=false` 和 `stillNoGo=true`；该提醒不关闭 W0 gate，也不替代真实 live 采证。no-writeback chain 加入后，2026-05-23 完整自动回归基准更新为 128/128 Pass。
- W4-02 blocking input request pack 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:v1-blocking-input-request-pack`，用于生成 `ops/release/v1-launch-blocking-input-request-pack.json`：该包把 9 个开放 requirement 拆成 external 输入、GUI 人工证据、M17 私有输入和 dependency waiting owner dispatch 请求，只保留抽象 input kind 与 owner 视图命令，`stillNoGo=true`，不是证据、不替代真实 live/WDT/飞书材料，也不关闭任何 requirement。2026-05-23 追加：`tools/release/w4-02-owner-handoff.test.mjs`、`tools/release/w4-02-review-snapshot.test.mjs` 和 `tools/release/v1-launch-completion-audit.test.mjs` 现在验证三份 release owner 主入口都挂载该请求包摘要和 `node tools/release/v1-launch-blocking-input-request-pack.mjs --print`，方便 owner 从主交接视图分派输入请求，但仍保持 no-close 语义。
- W4-02 blocking input request pack freshness 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:v1-blocking-input-request-pack-freshness`，用于生成 `ops/release/v1-launch-blocking-input-request-pack-freshness.json`：该 freshness gate 校验请求包 request ids 与当前 completion audit blocking ids 一致，且 owner handoff、review snapshot、completion audit 三个主入口都引用同一 source path、同一 request 计数和 no-close policy；它只做脱敏 currentness / freshness 复核，`stillNoGo=true`，不是证据、不替代真实 live/WDT/飞书材料，也不关闭任何 requirement。
- W4-02 harness blocker sync 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:v1-harness-blocker-sync`，用于校验 `task_list.json` 的长跑恢复状态与 `ops/release/v1-launch-completion-audit.json` 的 blockingRequirementIds 一致：LR-002 覆盖 W1/UX GUI，LR-106 覆盖 CloudBase live，LR-107 覆盖 data-source live，LR-108 覆盖 OPS M17，LR-109 覆盖 required platform flows，LR-110 覆盖 telemetry live，LR-111 覆盖 staging load，且 LR-003 final RC aggregation 必须依赖这些显式 blocker。该门禁只防止恢复状态漂移，`stillNoGo=true`，不关闭真实 live/WDT/飞书材料或 release decision。
- W4-02 no-writeback chain 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W4-02:v1-no-writeback-chain`，用于校验 submission readiness、closure readiness、owner handoff、review snapshot 和 completion audit 在缺 12 份 report/result 与 11 个 closure result 时保持一致的 no-writeback / no-go 语义：`canProceedToEvidenceIndexWriteback=false`、`canProceedToAllClosureWriteback=false`、`canApplyAutomatically=false`、`canMarkGoalComplete=false`、`canEnterProductionRc=false`。该门禁只防止 owner 提交包到 evidence index / Dry Run 写回链路漂移，不关闭真实 live/WDT/飞书材料或 release decision。
- W3-02 telemetry live evidence 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W3-02:telemetry-live-evidence`，用于覆盖 `ops/release/w3-02-telemetry-live-evidence-index.json` 中 telemetry 本地门禁、live 落库、TTL/保留周期、导出权限、WDT 可见性和 live 隐私样例缺口。2026-05-18 追加校验未通过 live requirement 必须带 `collectionPlaybook`，明确采证步骤、只记录脱敏 evidence id / requestId 摘要和 owner 结论，并禁止提交原始 telemetry payload；2026-05-19 追加 `W3-02:telemetry-live-review-intake`，用于覆盖 `ops/release/w3-02-telemetry-live-review-intake-contract.json`：5 个 live requirement 的人工 review 必须先运行 `node tools/release/w3-02-telemetry-live-review-intake.mjs --validate ops/release/w3-02-telemetry-live-review-intake-report.json --output ops/release/w3-02-telemetry-live-review-intake-result.json` 输出 `ops/release/w3-02-telemetry-live-review-intake-result.json`，并包含缺失证据 key、owner conclusion、redactionVerified、原始 payload 不入库和 WDT 720x1280 viewport，才可作为写回 telemetry live evidence index 的候选。2026-05-20 追加 template skeleton / placeholder fatal guard：`templateOnly=true`、`status=draft_template_not_evidence` 或未替换 `<redacted ...>` 占位符即使字段看似完整也会输出 `blocked_unsafe_review_record`，不能作为 telemetry live evidence 写回候选。真实 live 证据仍需后续补跑。
- W1-01 核心 UI 产品化状态门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W1-01:core-ui-productization`，用于覆盖首屏、赛程、比赛详情、预测面板、球员主页、领奖、升级的 loading / empty / error / disabled 共享文案，以及无调试型 UI 文案。2026-05-18 已运行 `node tools/test/mvp-regression.mjs`，当前基准更新为 57/57 Pass。
- W1-01 运行时 fallback 文案门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W1-01:runtime-fallback-copy`，用于覆盖 AppBootstrap 赛后分享区和 PosterMvpEntry 兜底分支不再暴露 `mock` / `占位` 玩家可见文案，并要求群榜、广告双倍和海报分享使用首发口径。2026-05-18 已运行 `node tools/test/mvp-regression.mjs`，当时完整基准随 W2-05 订阅运行态门禁更新为 71/71 Pass；`W4-02:v1-local-ready-slice` 加入后当前基准为 101/101 Pass。
- W1-01 Player Home 外观/装备文案产品化后，已有 `M04:inventory-ui` 扩展覆盖 `formatPlayerInventoryDisplay()` 和装备 view model 序列化结果不暴露 `placeholder`、`占位`、`阶段 0B`、`debug/调试` 等内部或测试阶段文案；未知发型/队服统一展示“默认发型 / 默认队服色”，基础装备输出正式 `equipment_*_icon_v1` 资源 ID，空装备状态展示“暂无已装装备”。
- W1-GUI core flow evidence 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W1-GUI:core-flow-evidence`，用于覆盖 `ops/release/w1-core-flow-gui-evidence-index.json` 中首屏、赛程、比赛详情/预测、领奖、升级和赛后分享区的 fresh Cocos Preview/WDT 720x1280 证据缺口、no-overlap/tap-target/production-copy 验收点、采证 playbook 和脱敏规则；该门禁会把 W4-02 `cocos_wdt_manual` 从旧 M15 基线提升为 Wave 1 产品化 fresh 证据 `needs_review`。2026-05-19 追加 `W1-GUI:core-flow-review-intake`，用于覆盖 `ops/release/w1-core-flow-review-intake-contract.json`：完整 6 个 surface 的 Cocos/WDT evidence id、owner conclusion、720x1280 viewport 和 no-overlap/tap-target/production-copy 检查全部通过时，才可作为关闭 W1 GUI gate 的 owner review 候选；部分证据、错误 viewport、原始截图/录屏路径或未脱敏 SID 会保留阻塞。2026-05-20 追加 template skeleton / placeholder fatal guard 和 evidence ref 质量门禁：`templateOnly=true`、`status=draft_template_not_evidence`、未替换 `<redacted ...>` 占位符，或 required evidence ref 缺正确 `sourceType`、`result=accepted`、`rawMediaCommitted=false`，均会输出 `blocked_unsafe_review_record`，不能作为 W1 GUI evidence 写回候选。真实 Cocos/WDT 证据写回前需先运行 `node tools/release/w1-core-flow-review-intake.mjs --validate ops/release/w1-core-flow-review-intake-report.json --output ops/release/w1-core-flow-review-intake-result.json`。真实 Cocos/WDT 证据仍需后续按 playbook 补跑。
- UX-GUI game-feel evidence 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `UX-GUI:game-feel-evidence` 和 `UX-GUI:game-feel-review-intake`，用于覆盖 `ops/release/ux-game-feel-evidence-index.json` 与 `ops/release/ux-game-feel-review-intake-contract.json` 中 UX02 必查 surface、Player Home fresh 720x1280 Cocos/WDT 证据缺失项、UX owner sign-off、`client/settings/v2/packages/information.json` 发布 owner 确认和脱敏规则。intake contract 会区分完整 fresh 证据、部分证据、错误 viewport、原始截图/录屏路径和未脱敏 SID URL；2026-05-19 追加真实 UX review report CLI 验证入口：`node tools/release/ux-game-feel-review-intake.mjs --validate ops/release/ux-game-feel-review-intake-report.json --output ops/release/ux-game-feel-review-intake-result.json`。只有完整 Cocos + WDT + UX owner sign-off + release owner confirmation 且 visual checks 全为 true 时，才可作为关闭 UX gate 的 owner review 候选。2026-05-20 追加 template skeleton / placeholder fatal guard 和 evidence ref 质量门禁：`templateOnly=true`、`status=draft_template_not_evidence`、未替换 `<redacted ...>` 占位符，或 required evidence ref 缺正确 `sourceType`、`result=accepted`、`rawMediaCommitted=false`，均会输出 `blocked_unsafe_review_record`，不能作为 UX game-feel evidence 写回候选。2026-05-18 追加自动读取 Cocos information profile，确认 customSplash/removeSplash 当前均为开启但表单未完成，并禁止 release index 保存原始 `sid` 链接；后续又追加校验未通过 UX surface 和 Cocos information profile review 必须带 `collectionPlaybook`，明确采证步骤、只记录 evidence id / 平台 / viewport / owner 结论，并禁止提交原始截图/录屏和原始 SID URL。`W4-02:v1-local-ready-slice` 加入后，2026-05-20 完整自动回归基准更新为 101/101 Pass。
- 2026-05-22 追加 GUI review freshness 门禁：`ops/release/w1-core-flow-review-intake-contract.json` 与 `ops/release/ux-game-feel-review-intake-contract.json` 都要求真实人工 report 带 `reviewedAt` 且不早于 `freshReviewNotBefore=2026-05-22T00:00:00+08:00`；`ops/release/v1-launch-gui-evidence-preflight.json`、`ops/release/v1-launch-gui-owner-checklist.json` 和 `ops/release/v1-launch-gui-review-draft-pack.json` 也会把该 cutoff 透出给 E owner 填报；旧版或 stale report 会被拒绝为 `blocked_unsafe_review_record`，不能写回 W1/UX GUI evidence index。
- W0-01 CloudBase live evidence 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W0-01:live-evidence-index`，用于覆盖 `ops/release/w0-01-cloudbase-live-evidence-index.json` 中 dev/staging live smoke、索引部署、事务幂等、remoteConfigs、admin/settlement、auth/group、poster/ad/leaderboard、rollback/cleanup 缺失项、suite `--output` 脱敏报告要求和脱敏规则。2026-05-18 已运行 `node tools/test/mvp-regression.mjs`，当前基准更新为 65/65 Pass。
- W0-01 live smoke report intake 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W0-01:live-smoke-report-intake`，用于覆盖 `ops/release/w0-01-live-smoke-report-intake-contract.json`，要求 dev/staging 脱敏报告版本为 `w0-01-cloudbase-live-smoke-report-20260518`，包含 `TCB_ENV`、M05/M06 live command exit 0、`verification.liveSmokeComplete=true`，且不含 raw credential、私密身份、原始证据路径或合规禁词；2026-05-19 追加真实报告 CLI 验证入口：`node tools/release/w0-01-live-smoke-report-intake.mjs --validate ops/release/w0-01-cloudbase-live-smoke-report.<env>.json --output ops/release/w0-01-live-smoke-report-intake-result.<env>.json`。2026-05-20 追加 template skeleton / placeholder fatal guard：`templateOnly=true`、`status=draft_template_not_evidence` 或未替换 `<redacted ...>` 占位符即使字段看似完整也会阻塞，不能作为 CloudBase live report 写回候选。真实报告通过 intake 后仍只能作为 owner review 候选，不能自动关闭 W0-01 live 缺口。
- W0-01 CloudBase live review intake 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W0-01:live-review-intake`，用于覆盖 `ops/release/w0-01-cloudbase-live-review-intake-contract.json`：8 个 CloudBase live flow 的人工 review 必须先运行 `node tools/release/w0-01-cloudbase-live-review-intake.mjs --validate ops/release/w0-01-cloudbase-live-review-intake-report.json --output ops/release/w0-01-cloudbase-live-review-intake-result.json` 输出 `ops/release/w0-01-cloudbase-live-review-intake-result.json`，并包含缺失 evidence key、owner conclusion、redactionVerified、environmentCoverageAccepted、cleanupVerified，且原始 CloudBase payload、数据库导出、私密身份和本地原始证据路径不得入库，才可作为写回 evidence index 和 RC gate 的候选。2026-05-20 追加 template skeleton / placeholder fatal guard：`templateOnly=true`、`status=draft_template_not_evidence` 或未替换 `<redacted ...>` 占位符即使字段看似完整也会输出 `blocked_unsafe_review_record`，不能作为 W0-01 live evidence 写回候选。
- W0-02 data source live evidence 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W0-02:live-evidence-index`，用于覆盖 `ops/release/w0-02-data-source-live-evidence-index.json` 中 provider 凭据、主源/备源 live sample、字段覆盖、manual review 降级、配额/限频、脱敏报告存储和脱敏规则。2026-05-18 已运行 `node tools/test/mvp-regression.mjs`，当前基准更新为 66/66 Pass。
- W0-02 live sample report intake 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W0-02:live-sample-report-intake`，用于覆盖 `ops/release/w0-02-live-sample-report-intake-contract.json`：完整双源报告可进入 owner review 并具备生产 gate 候选条件，`partial_sampled` 只允许写入部分证据且保持生产阻塞，无 provider 样例、包含 raw provider token/header、`templateOnly=true`、`status=draft_template_not_evidence` 或未替换 `<redacted ...>` 占位符的报告会被拒绝；2026-05-19 追加真实报告 CLI 验证入口：`node tools/release/w0-02-live-sample-report-intake.mjs --validate ops/data-source/w0-02-live-sample-report.json --output ops/data-source/w0-02-live-sample-report-intake-result.json`。
- W0-02 data-source live review intake 门禁完成后，`tools/test/mvp-regression.mjs` 新增 `W0-02:live-sample-review-intake`，用于覆盖 `ops/release/w0-02-data-source-live-review-intake-contract.json`：7 个数据源 live flow 的人工 review 必须先运行 `node tools/release/w0-02-data-source-live-review-intake.mjs --validate ops/release/w0-02-data-source-live-review-intake-report.json --output ops/release/w0-02-data-source-live-review-intake-result.json` 输出 `ops/release/w0-02-data-source-live-review-intake-result.json`，并包含缺失 evidence key、双 provider/字段覆盖或 owner fallback、owner conclusion、redactionVerified、providerCoverageAccepted、fieldCoverageAccepted、fallbackDecisionAccepted、quotaPlanAccepted，且原始 provider payload、凭据、私密账号标识和本地原始证据路径不得入库，才可作为写回 evidence index 和 RC gate 的候选。2026-05-20 追加 template skeleton / placeholder fatal guard：`templateOnly=true`、`status=draft_template_not_evidence` 或未替换 `<redacted ...>` 占位符即使字段看似完整也会输出 `blocked_unsafe_review_record`，不能作为 W0-02 data-source live evidence 写回候选。
- W3-01 预测提交状态守卫完成后，`tools/test/mvp-regression.mjs` 新增 `W3-01:prediction-submit-guards`，用于覆盖非 `scheduled` 比赛不展示可提交、强行提交返回 `MATCH_LOCKED`、不写 prediction 并写入 `securityReviewLogs`。2026-05-18 已运行 `node tools/test/mvp-regression.mjs`，当前基准更新为 58/58 Pass。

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
| 功能开关 | review 默认隐藏广告、群分享、PK、榜单，支付/通行证始终不可见，海报可见；动态 fallback 节点和静态节点使用同一 gate |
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
- 证据索引：`ops/release/ux-game-feel-evidence-index.json` 已把 UX02 必查 surface 纳入机检；当前 Player Home game-feel 为 `needs_review`，仍缺 fresh Cocos Preview 720x1280 截图、fresh WDT 720x1280 截图或录屏、UX owner sign-off，以及 `client/settings/v2/packages/information.json` 发布 owner 确认。上述未闭环项已补 `collectionPlaybook`，并新增 `ops/release/ux-game-feel-review-intake-contract.json` 和真实 report `--validate` CLI 作为写回索引前的人工证据 intake；后续 GUI Review 按 playbook 只记录 evidence id、平台、viewport、owner 结论和脱敏 profile 状态。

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

2026-05-18 已新增 UX Game-Feel evidence index；2026-05-19 追加 UX game-feel review intake 和真实 report `--validate` CLI：UX01/M15 证据可继续作为 portrait 基线，但不替代 UX02 Player Home game-feel 的 fresh 720x1280 人工视觉验收；后续 GUI Review 需先运行 `node tools/release/ux-game-feel-review-intake.mjs --validate ops/release/ux-game-feel-review-intake-report.json --output ops/release/ux-game-feel-review-intake-result.json` 校验 fresh Cocos/WDT 证据 id、UX owner sign-off、Cocos information profile release-owner 确认和脱敏规则，再写回 evidence index，不提交原始截图/录屏到仓库。

2026-05-19 已新增 W1 core-flow review intake：首屏、赛程、比赛详情/预测、领奖、升级和赛后分享区仍需 fresh Cocos/WDT 720x1280 人工证据；后续 GUI Review 需先运行 `node tools/release/w1-core-flow-review-intake.mjs --validate ops/release/w1-core-flow-review-intake-report.json --output ops/release/w1-core-flow-review-intake-result.json`，校验 6 个 surface 的 evidence id、owner conclusion、viewport、no-overlap、tap-target、production-copy、template skeleton / placeholder 和脱敏规则，再写回 `ops/release/w1-core-flow-gui-evidence-index.json`。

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

### W3-04 100k 热门比赛 profile

W3-04 在 M16 10k 工具上新增 `--profile=hot-match-100k` 和 `--dry-run`。快速门禁：

```bash
node tools/loadtest/w3-04-loadtest-profile.test.mjs
node tools/release/w3-04-staging-load-evidence-index.test.mjs
node tools/release/w3-04-staging-load-review-intake.test.mjs
node tools/release/w3-04-staging-load-review-intake.mjs --validate ops/release/w3-04-staging-load-review-intake-report.json --output ops/release/w3-04-staging-load-review-intake-result.json
```

该门禁确认 dry-run 计划为 `predictions=100000`、`failures=370`、`claimSample=256`、`acceptanceTarget=hot_match_100k_predictions`，且 staging live 前必须验证 settlement/reward 唯一索引、CloudBase transaction/retry 和重复触发不重复发奖。

2026-05-18 已纳入 `tools/test/mvp-regression.mjs`，并新增 `W3-04:staging-load-evidence` 跟踪真实 staging 证据；2026-05-19 追加 `W3-04:staging-load-review-intake`，要求人工 review 在写回证据索引和 RC gate 前先通过真实 report CLI 校验并输出 `ops/release/w3-04-staging-load-review-intake-result.json`。证据索引现在要求每个未通过 staging/live 项都有 `collectionPlaybook`，覆盖环境确认、索引验证、事务重试、重复触发幂等、部分失败重试、SLO/error budget 和回滚清理；review intake 只允许脱敏 evidence id、requestId/指标摘要、rollback/cleanup 结论和 owner conclusion，禁止原始压测指标或数据导出入库。2026-05-20 起，`templateOnly=true`、`status=draft_template_not_evidence` 或未替换 `<redacted ...>` 占位符会被判为 `blocked_unsafe_review_record`，不能作为 staging load evidence 写回候选。真实 CloudBase staging 100k 压测仍需在 live 环境、索引和凭据到位后执行。

## 8. M17 100-300 人灰度与问题清零

创建日期：2026-05-13
执行入口：`ops/playtest/m17-gray-rollout/m17-gray-rollout-command-center.md`
当前报告：`ops/playtest/m17-gray-rollout/m17-gray-rollout-report.md`
Dry Run 报告：`ops/playtest/m17-gray-rollout/m17-dryrun-report.md`
招募日历：`ops/content-calendar/2026-05-14-to-2026-05-31-m17-gray.md`
种子池扩容：`ops/playtest/seed-user-pool.md` 第 7 节

### 8.1 当前状态

M17 当前为 Execution Ready / Awaiting Real Gray Data。仓库内尚未出现真实灰度进入人数、首预测完成数、闭环完成数、分享/PK/广告入口有效操作、私有联系方式表索引或外部证据目录索引，因此不能把 M17 判定为 Done。

M17-DryRun 已做前置核查并补齐匿名映射准备：飞书私有表、飞书证据目录、Dry Run 入口和 P1 代号 owner 已确认；U001-U020 的公开匿名状态、字段口径、P0 前置关闭证据口径和运营记录链路 smoke 口径已明确。2026-05-19 新增 `ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json`、`tools/release/m17-mapping-review-intake.test.mjs` 和 `tools/release/m17-mapping-review-intake.mjs --validate`，主线程复核材料写回前必须先校验 20/20 映射、匿名 smoke、证据目录权限/打码/撤回流程、owner 结论和脱敏规则，并输出 `ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json`；2026-05-20 起该 intake 也会拒绝 template skeleton、`draft_template_not_evidence` 和未替换 `<redacted ...>` 占位符。同日新增 `ops/playtest/m17-gray-rollout/m17-dryrun-readiness-guard.json` 和 `OPS-02:m17-dryrun-readiness-guard`，当前 `canInviteDryRun=false`、`canExpand100Plus=false`，并把缺 mapping result、旧版/伪造/占位符 result、Dry Run 未执行和 100+ 指标未达标纳入 v1 completion audit。真实联系人完整性仍需主线程在飞书复核，复核前不发真实邀请。是否放量到 100+，取决于 Dry Run 真实数据、live smoke/降级确认、P0=0 和 P1 执行结果齐备。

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
| 执行前置 P0 | 0 | 1 个待飞书主线程复核；仓库 intake 门禁已补齐 | `M17-DRYRUN-BLOCK-001` 可按 Dry Run 报告证据口径关闭 |
| P1 代号 owner 和截止时间 | 100% | 4/4 | 已补齐代号 owner，仍待实际执行 |

### 8.3 前置阻塞与处理口径

| 编号 | 等级 | 风险 | 负责人角色 | 截止时间 | 当前处理 |
| --- | --- | --- | --- | --- | --- |
| M17-DRYRUN-BLOCK-001 | P0 | U001-U020 匿名映射字段口径已准备；真实联系人映射需主线程在飞书私有表复核 | `ZZQ` / `A` | 2026-05-14 12:00 | 关闭证据：`FEISHU-M17-MAP-001` 20/20 行完整、仓库无真实联系人、`FEISHU-M17-OPS-001` 链路 smoke 通过，且脱敏 review report 先通过 `tools/release/m17-mapping-review-intake.mjs --validate ... --output ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json` |
| M17-GATE-001 | P1 | dev/staging CloudBase live smoke 未记录通过 | `C` | 2026-05-15 18:00 | 未通过前不得宣布真实环境 M17 Done；可用 mock/staging 降级 |
| M17-GATE-002 | P1 | 真实 API key/live 样例未记录通过 | `D` | 2026-05-15 18:00 | 未通过前使用人工假结果，真实数据源不计入 M17 |
| M17-GATE-003 | P1 | 真实 Dry Run 记录链路口径已准备，待飞书 smoke 复核 | `A` | 2026-05-14 12:00 | 复核通过后可发 U001-U020 邀请；失败则不执行真实 Dry Run |
| M17-GATE-004 | P1 | `client:gray` 目标环境功能开关需确认，当前暂用 mock | `E` | 2026-05-15 18:00 | 无法确认时关闭广告、群分享、PK、榜单，仅测核心闭环 |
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

截至 2026-05-20 的建议：No-Go to Dry Run invite；No-Go to 100+。恢复路径是先由主线程复核飞书私有表 U001-U020 20/20 行真实联系人映射，再由 `A` 执行匿名运营记录链路 smoke，把非模板、无未替换占位符的脱敏 report 通过 OPS-01 intake 输出当前版本 result；之后重新生成 OPS-02 Dry Run readiness guard，确认 result 版本、reviewVersion、ready flows 和脱敏 flags 全部通过后才可邀请 10-20 人，再由 `C` / `D` / `E` 并行补 live/API/gray 结果或降级结论。
