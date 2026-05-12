# M15 Cocos/WeChat Full QA Report

执行日期：2026-05-12  
执行人：Codex  
状态：Needs Manual Touch Rerun（Cocos P1/P2 已代码侧修复；微信开发者工具已加载小游戏，自动化点击注入仍需人工手点复核）  
隐私口径：仅使用 mock 用户 `测试用户`、mock 球员 `小夏`，未记录手机号、微信号或可识别私人信息。

## 1. 环境

| 项 | 记录 |
| --- | --- |
| 设备 | macOS 14.4.1, arm64 |
| Cocos Creator | 3.8.8 |
| Cocos Preview | `http://127.0.0.1:7456/`, 设计分辨率 1280x720 |
| 浏览器视口 | Chrome DevTools local page, 1200x896, DPR 2 |
| 微信开发者工具 | Stable 2.01.2510290, base library 3.15.2，服务端口已开启 |
| 微信模拟器 | iPhone 12/13 (Pro) 93%，小游戏模式，landscape |
| 账号/数据 | mock API、本地 preview、无真实用户资料 |

环境证据：`evidence/M15-COCOS-017-env-preview.txt`、`evidence/M15-WECHAT-001-cli-open.txt` 至 `evidence/M15-WECHAT-020-runtime-detail-recording.mov`

## 2. 结论摘要

| 平台 | 结论 | 说明 |
| --- | --- | --- |
| Cocos Preview | Partial Pass / Code Fix Verified | 首轮截图已覆盖新手、赛程、比赛详情、L1/L2/L3/SUPER 提交、领奖、升级。复测修复已补赛程到球员主页、球员主页回赛程、海报、群分享、广告双倍入口和 review/dev 功能开关的代码侧回归。 |
| 微信开发者工具 | Partial Pass / Manual Touch Rerun Required | 本机服务端口开启后，`client/build/wechatgame/` 已用微信开发者工具加载为小游戏模式；新手页、赛程页、比赛详情可见，Cocos 事件层可推进创建球员和打开详情。外部自动化点击未进入小游戏 canvas，完整纯 GUI 手点主流程仍需人工复核。 |

## 3. Cocos Preview 步骤记录

| 步骤 | 覆盖点 | 操作 | 证据编号 | 结果 |
| --- | --- | --- | --- | --- |
| COCOS-01 | Editor/Main.scene | 打开 Cocos Creator 3.8.8，加载 `client` 项目与 `Main.scene` | `M15-COCOS-001`、`M15-COCOS-002` | Pass |
| COCOS-02 | 新用户 | 打开 Preview，展示选角页，点击创建球员 | `M15-COCOS-003`、`M15-COCOS-004` | Pass，项目名缺失见 `M15-P2-001` |
| COCOS-03 | 赛程/详情 | 从今日赛程进入比赛详情 | `M15-COCOS-004`、`M15-COCOS-005` | Pass |
| COCOS-04 | L3 | 在第一场提交 L3 事件预测 | `M15-COCOS-010` | Pass |
| COCOS-05 | 返回赛程 | 从详情返回赛程 | `M15-COCOS-013` | Pass |
| COCOS-06 | L1/L2/SUPER | 进入第二场，提交 L1、L2、SUPER | `M15-COCOS-018`、`M15-COCOS-019`、`M15-COCOS-020`、`M15-COCOS-022` | Pass |
| COCOS-07 | 结算/领奖 | 调试 route 进入球员主页，查看待领奖励，点击领取 | `M15-COCOS-014`、`M15-COCOS-015` | Functional Pass / GUI Blocked，见 `M15-P1-001` |
| COCOS-08 | 升级 | 领取后点击进攻升级，训练点与属性刷新 | `M15-COCOS-016` | Functional Pass / GUI Blocked，见 `M15-P1-001`、`M15-P2-002` |
| COCOS-09 | 装备展示 | 查看外观、基础装备、装备券占位 | `M15-COCOS-014`、`M15-COCOS-015` | Pass |
| COCOS-10 | 海报/群分享/广告入口 | 检查 `Main.scene` 入口节点与 feature-gated 节点 | `M15-COCOS-021` | Fail，见 `M15-P1-002` |
| COCOS-11 | telemetry | Preview console 观察到 `onboarding_start`、`player_created`、`match_viewed`、`prediction_submitted`、`attribute_upgraded` | `M15-COCOS-023` | Pass |

备注：`M15-COCOS-006`、`M15-COCOS-007`、`M15-COCOS-008`、`M15-COCOS-011`、`M15-COCOS-012` 为坐标校准过程截图；最终通过截图为上表所列编号。

## 4. 微信开发者工具步骤记录

| 步骤 | 覆盖点 | 操作 | 证据编号 | 结果 |
| --- | --- | --- | --- | --- |
| WX-01 | 工具版本 | 读取微信开发者工具版本 | `M15-WECHAT-001` | Pass |
| WX-02 | CLI 初始化 | 用户打开微信开发者工具后，开启安全设置里的服务端口并重跑 `cli islogin` | `M15-WECHAT-004` 至 `M15-WECHAT-006` | Pass：`login:true`，IDE server 可用 |
| WX-03 | 打开构建产物 | 执行 `cli open --project client/build/wechatgame`，修正为小游戏模式并重开 | `M15-WECHAT-007` 至 `M15-WECHAT-010` | Pass：工具显示“小游戏模式” |
| WX-04 | 新用户首屏 | 微信模拟器加载 onboarding，首屏显示“夏日足球杯”和“创建球员” | `M15-WECHAT-011` | Pass |
| WX-05 | 自动化通道 | 启动 `cli auto --auto-port`，连接 automation websocket | `M15-WECHAT-012`、`M15-WECHAT-013` | Partial：Tool 信息可读，mini-game `App.*` 自动化接口超时 |
| WX-06 | 外部点击注入 | 通过系统点击、窗口坐标点击、CGEvent 点击 onboarding 按钮 | `M15-WECHAT-014` 至 `M15-WECHAT-017` | Blocked：界面未推进，需人工手点复核 |
| WX-07 | 事件层创建球员 | 在 `gameContext` 验证 `CreatePlayerButton` 节点与组件，emit Cocos click 事件 | `M15-WECHAT-018` | Diagnostic Pass：`player_created` 埋点出现，进入赛程页 |
| WX-08 | 事件层比赛详情 | 通过 `MatchCenterEntry.openMatchByIndex(0)` 打开比赛详情 | `M15-WECHAT-019`、`M15-WECHAT-020` | Diagnostic Pass：`match_viewed` 埋点出现，详情页可见 |
| WX-09 | 纯 GUI 主流程 | 新手、L1/L2/L3、结算、领奖、升级、海报、群分享、广告入口 | `M15-WECHAT-011` 至 `M15-WECHAT-020` | Needs Manual Rerun：自动化无法证明真实手点路径 |

## 5. 缺陷登记

| ID | 等级 | 模块 | 现象 | 影响 | 证据 | 建议 |
| --- | --- | --- | --- | --- | --- | --- |
| M15-P0-001 | P0 | WeChat DevTools | 首轮 CLI 初始化失败且缺少可确认导入的小游戏运行态 | 微信开发者工具主流程 GUI QA 无法开始 | `M15-WECHAT-001` 至 `M15-WECHAT-011` | Fixed：服务端口开启后 `cli islogin` 通过，构建产物已在工具中以小游戏模式加载 |
| M15-P1-001 | P1 | Cocos Preview navigation | 新手创建后落到赛程页，首轮 GUI 没有通往球员主页的可见入口；领奖、升级只能通过调试 route 激活验证 | 主流程无法从“预测”自然走到“结算/领奖/升级” | `M15-COCOS-013`、`M15-COCOS-014`、`M15-COCOS-015`、`M15-COCOS-016` | Fixed Code-side：已补 `OpenPlayerHomeButton` 和 `OpenMatchCenterButton`，由 `M15:gui-entrypoints` 与完整 MVP 回归验证 |
| M15-P1-002 | P1 | Social/monetization GUI | `Main.scene` 只包含 `MatchCenterRoot`、`PlayerHomeRoot`，首轮未包含 `PosterRoot`、`GroupPredictionRoot`、`AdRewardRoot` 等入口节点 | 海报、群分享、广告双倍的开关显隐与 GUI 主流程无法验收 | `M15-COCOS-021` | Fixed Code-side：`AppBootstrap` 已创建海报、群分享、广告双倍 fallback 入口，并按 dev/review 功能开关显隐 |
| M15-P1-003 | P1 | WeChat GUI QA harness | 微信模拟器中外部自动化点击未推进 Cocos canvas；事件层 emit 可推进业务，说明业务接线可用但纯 GUI 手点仍未被自动化证明 | 阻塞微信端 Full QA 的“真实点击路径”结论，不能直接判定 Done | `M15-WECHAT-014` 至 `M15-WECHAT-019` | 需要人工在当前开发者工具窗口手点 onboarding/赛程/详情/球员主页入口，并补录屏；若人工手点也失败，再升级为产品 P0 |
| M15-P2-003 | P2 | WeChat DevTools runtime | 控制台出现 `webapi_getwxaasyncsecinfo:fail` SDK 内部错误 | 当前不阻塞场景加载和事件层主流程，但会污染错误计数 | `M15-WECHAT-011`、`M15-WECHAT-018`、`M15-WECHAT-019` | 保留观察；若真机调试仍出现，再按微信基础库兼容问题追踪 |
| M15-P2-001 | P2 | Onboarding branding | Preview 选角首屏未显示“夏日足球杯”；项目名只在 boot/fallback 状态设置 | 与 M15 测试计划“首屏项目名”检查不一致 | `M15-COCOS-003` | Fixed Code-side：选角标题保留“夏日足球杯” |
| M15-P2-002 | P2 | Player home layout | 球员主页 1280x720 下资源分配文案与按钮区域拥挤，升级按钮贴近/被底部遮挡 | 可读性和点击确认成本高，影响 GUI 验收截图质量 | `M15-COCOS-014`、`M15-COCOS-016` | Fixed Code-side：领奖/升级区域上移并压缩高度，按钮离底部更远 |

## 6. 修复复测记录

| 检查 | 命令/动作 | 结果 |
| --- | --- | --- |
| M15 GUI 入口回归 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/app/M15GuiEntrypoints.test.mjs` | Pass |
| client typecheck | `npm exec --yes --package=typescript@5.4.5 -- tsc -p client/tsconfig.json --noEmit` | Pass |
| Cocos asset 边界 | `npm exec --yes --package=tsx -- tsx tools/client-tests/cocos-assets-boundary.test.mjs` | Pass |
| MVP 完整回归 | `node tools/test/mvp-regression.mjs` | Pass：26/26 |
| Cocos 微信小游戏构建 | Cocos Creator 3.8.8 `wechatgame` build | Artifact Generated：生成 `client/build/wechatgame/project.config.json`、`game.json`、`game.js`；后续已由 DevTools 导入并加载确认 |
| 微信开发者工具 CLI 服务端口 | 开启服务端口后执行 `cli islogin` | Pass：`login:true` |
| 微信开发者工具导入构建产物 | `cli open --project client/build/wechatgame` 并重开小游戏模式 | Pass：小游戏运行时可见 |
| 微信开发者工具自动化连接 | `cli auto --auto-port 9420` + `miniprogram-automator` connect | Partial：工具信息可读，mini-game `App.*` 调用超时 |
| 微信开发者工具事件层诊断 | `gameContext` 检查节点、emit onboarding click、调用比赛详情 | Pass：`player_created`、`match_viewed` 出现，赛程和详情页可见 |

## 7. 证据索引

| 编号 | 文件 | 内容 |
| --- | --- | --- |
| M15-COCOS-001 | `evidence/M15-COCOS-001-editor-open.png` | Cocos Editor 初始打开 |
| M15-COCOS-002 | `evidence/M15-COCOS-002-main-scene-open.png` | `Main.scene` 已打开 |
| M15-COCOS-003 | `evidence/M15-COCOS-003-preview-browser.png` | Preview 选角页 |
| M15-COCOS-004 | `evidence/M15-COCOS-004-after-create-player.png` | 创建球员后赛程页 |
| M15-COCOS-005 | `evidence/M15-COCOS-005-match-detail-l1.png` | 比赛详情与 L1/L2/L3/SUPER 按钮 |
| M15-COCOS-010 | `evidence/M15-COCOS-010-submit-x300-retry.png` | L3 预测提交成功 |
| M15-COCOS-013 | `evidence/M15-COCOS-013-return-schedule-corrected.png` | 返回赛程 |
| M15-COCOS-014 | `evidence/M15-COCOS-014-player-home-debug-route.png` | 调试 route 激活球员主页、待领奖励 |
| M15-COCOS-015 | `evidence/M15-COCOS-015-claim-reward-debug-route.png` | 领取奖励成功 |
| M15-COCOS-016 | `evidence/M15-COCOS-016-upgrade-attack-debug-route.png` | 属性升级成功 |
| M15-COCOS-018 | `evidence/M15-COCOS-018-second-match-detail-debug-route.png` | 第二场详情 |
| M15-COCOS-019 | `evidence/M15-COCOS-019-l1-submit-second-match.png` | L1 提交成功 |
| M15-COCOS-020 | `evidence/M15-COCOS-020-l2-submit-second-match.png` | L2 提交成功 |
| M15-COCOS-021 | `evidence/M15-COCOS-021-scene-entrypoints.txt` | Main.scene 入口节点检查 |
| M15-COCOS-022 | `evidence/M15-COCOS-022-super-submit-second-match.png` | SUPER 提交成功 |
| M15-COCOS-023 | `evidence/M15-COCOS-023-console-summary.txt` | Preview console/telemetry 摘要 |
| M15-WECHAT-001 | `evidence/M15-WECHAT-001-cli-open.txt` | 微信开发者工具版本、CLI 初始化与项目导入阻塞 |
| M15-WECHAT-002 | `evidence/M15-WECHAT-002-cocos-build.txt` | Cocos wechatgame 构建日志，已脱敏 appid 与本机路径；产物存在但进程返回 36 |
| M15-WECHAT-003 | `evidence/M15-WECHAT-003-cli-open-build.txt` | 微信开发者工具打开构建产物失败日志，已脱敏本机路径 |
| M15-WECHAT-004 | `evidence/M15-WECHAT-004-cli-islogin-after-open.txt` | 用户打开微信开发者工具后，CLI 提示服务端口未开 |
| M15-WECHAT-005 | `evidence/M15-WECHAT-005-cli-enable-service-port.txt` | 开启服务端口过程记录 |
| M15-WECHAT-006 | `evidence/M15-WECHAT-006-cli-islogin-service-on.txt` | `cli islogin` 通过，IDE server 可用 |
| M15-WECHAT-007 | `evidence/M15-WECHAT-007-cli-open-build-service-on.txt` | 服务端口开启后打开构建产物，发现初始打开为小程序态 |
| M15-WECHAT-008 | `evidence/M15-WECHAT-008-cli-reopen-game-project.txt` | 恢复小游戏构建配置后重新打开项目 |
| M15-WECHAT-009 | `evidence/M15-WECHAT-009-cli-auto.txt` | 微信开发者工具自动化启动记录 |
| M15-WECHAT-010 | `evidence/M15-WECHAT-010-cli-reopen-landscape.txt` | 重新打开 landscape 小游戏 |
| M15-WECHAT-011 | `evidence/M15-WECHAT-011-onboarding-landscape.png` | 微信模拟器 onboarding 首屏 |
| M15-WECHAT-012 | `evidence/M15-WECHAT-012-cli-auto-port.txt` | 自动化端口启动记录 |
| M15-WECHAT-013 | `evidence/M15-WECHAT-013-automator-runtime.txt` | `miniprogram-automator` 可连接工具，但 mini-game `App.*` 调用超时 |
| M15-WECHAT-014 | `evidence/M15-WECHAT-014-after-system-click.png` | 系统点击后 onboarding 未推进 |
| M15-WECHAT-015 | `evidence/M15-WECHAT-015-after-global-button-click.png`、`evidence/M15-WECHAT-015-phone-crop.png` | 坐标校准与点击未推进 |
| M15-WECHAT-016 | `evidence/M15-WECHAT-016-after-button-center-click.png` | 按钮中心点击未推进 |
| M15-WECHAT-017 | `evidence/M15-WECHAT-017-after-cgevent-click.png` | CGEvent 点击未推进 |
| M15-WECHAT-018 | `evidence/M15-WECHAT-018-console-assisted-match-center.png` | Cocos 事件层创建球员后进入赛程 |
| M15-WECHAT-019 | `evidence/M15-WECHAT-019-console-assisted-match-detail.png` | Cocos 事件层打开比赛详情 |
| M15-WECHAT-020 | `evidence/M15-WECHAT-020-runtime-detail-recording.mov` | 微信开发者工具运行态短录屏 |
| M15-FIX-001 | `evidence/M15-FIX-001-mvp-regression.txt` | 修复后完整 MVP 回归输出，26/26 通过 |
