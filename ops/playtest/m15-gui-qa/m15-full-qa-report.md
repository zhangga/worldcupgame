# M15 Cocos/WeChat Full QA Report

执行日期：2026-05-12；UX01C 复跑：2026-05-13
执行人：Codex
状态：UX01C Portrait Evidence Captured / M15-P1-003 Fixed Manual Verified / UX01-P1-001 Fixed Code-side（Cocos P1/P2 已代码侧修复；UX01B 确认 Cocos Preview / Project Settings 旧 1280x720 来自未重启的 Cocos 进程内存态；UX01C 已补 Cocos 与微信开发者工具 portrait 正式证据，微信开发者工具纯 GUI 手点可推进 canvas；review 动态群分享/广告入口显隐已纳入自动覆盖）
隐私口径：仅使用 mock 用户 `测试用户`、mock 球员 `小夏`，未记录手机号、微信号或可识别私人信息。

## 1. 环境

| 项 | 记录 |
| --- | --- |
| 设备 | macOS 14.4.1, arm64 |
| Cocos Creator | 3.8.8 |
| Cocos Preview | `http://127.0.0.1:7456/`；UX01C 正式截图按 720x1280 portrait 验收 |
| 浏览器视口 | Chrome DevTools local page, 1200x896, DPR 2 |
| 微信开发者工具 | Stable 2.01.2510290, base library 3.15.2，服务端口已开启 |
| 微信模拟器 | iPhone 12/13 (Pro) 93%，小游戏模式，portrait；UX01C 已完成 GUI 手点复跑 |
| 账号/数据 | mock API、本地 preview、无真实用户资料 |

环境证据：`evidence/M15-COCOS-017-env-preview.txt`、`evidence/M15-WECHAT-001-cli-open.txt` 至 `evidence/M15-WECHAT-020-runtime-detail-recording.mov`、`evidence/UX01-COCOS-BLOCK-001-preview-still-1280x720-after-rebuild.txt`、`evidence/UX01B-COCOS-CONFIG-SOURCE-001-after-restart.txt`、`evidence/UX01-WECHAT-004-main-flow-portrait-full.mov`

## 2. 结论摘要

| 平台 | 结论 | 说明 |
| --- | --- | --- |
| Cocos Preview | Pass / Portrait Evidence Captured / UX01-P1-001 Fixed Code-side | UX01C 已补 `UX01-COCOS-001` 至 `UX01-COCOS-005` 正式 portrait 截图；新手、赛程、比赛详情、球员主页均为 720x1280。`UX01-COCOS-005` 为修复前功能开关截图；当前代码已让 feature gate 从场景根节点覆盖动态 fallback，并由 `M15:gui-entrypoints` 验证 review 隐藏群分享/广告、gray/production 打开时可见、review 保留 poster。 |
| 微信开发者工具 | Pass / Manual Verified | portrait 模拟器中纯 GUI 手点可推进 canvas；已补 `UX01-WECHAT-001` 至 `UX01-WECHAT-004`，覆盖创建球员、赛程、比赛详情、L1/L2/L3、球员主页、结算/领奖、升级、海报、群分享、广告入口。 |
| UX01 竖屏改造 | Portrait Evidence Captured / UX01-P1-001 Fixed Code-side | `Main.scene`、repo settings、Cocos Preview、Project Settings 和 wechatgame artifact 均已按 720x1280 / portrait 完成证据闭环；`M15-P1-003` 已解除；`UX01-P1-001` 代码侧已关闭，后续 RC 手点可补一张修复后功能开关截图。 |

## 2.1 UX01 竖屏复核补充

| 项 | 结论 | 证据/编号 |
| --- | --- | --- |
| 竖屏基准 | `720x1280`，安全内容宽约 `640` | `UX01-CFG-001` |
| Cocos Preview 诊断 | 重建 wechatgame 后，构建产物已为 `720x1280` / `portrait`；UX01B 确认 live Preview 的旧 Default `1280x720` 和 Project Settings UI 旧值来自未重启的 Cocos 进程内存态。退出并重新打开 Cocos Creator 后，Preview root HTML 输出 `设计分辨率 (720X1280)`，`settings.js` 输出 `screen.designResolution={width:720,height:1280,policy:4}`，Project Settings UI 显示设计宽度 720、设计高度 1280 | `UX01-COCOS-BLOCK-001`、`UX01-COCOS-BLOCK-002`、`UX01B-COCOS-CONFIG-SOURCE-001` |
| 新手首屏布局 | 顶部“夏日足球杯”，中部模板摘要，底部创建按钮已代码侧改为竖屏坐标 | `UX01-COCOS-001`、`UX01-WECHAT-001`，Pass |
| 赛程页布局 | 标题/状态在上，赛程列表在中，比赛按钮纵向排列，球员主页入口在底部 | `UX01-COCOS-002`、`UX01-WECHAT-002`，Pass |
| 比赛详情布局 | 比赛信息在上，L1/L2/L3/SUPER 分组按钮在中下，返回赛程在底部 | `UX01-COCOS-003`、`UX01-WECHAT-003`，Pass |
| 球员主页布局 | 资料/资源/装备、领奖、升级、社交/广告按竖向分区排列 | `UX01-COCOS-004`、`UX01-WECHAT-004`，Pass |
| 功能开关 | review 默认隐藏广告、群分享、PK、榜单、支付/通行证；poster 保持可见；gray/production 开关打开时群分享、PK 和广告入口可见 | `UX01-COCOS-005` 为修复前截图；`M15:gui-entrypoints` 已覆盖 review/gray/production 动态 fallback 显隐，Pass |

UX01C 已在微信开发者工具 portrait 模拟器完成纯人工手点主流程并补录屏。`M15-P1-003` 状态更新为 Fixed / Manual Verified；无需升级 P0，不再停止 M16。

## 2.2 UX01C Portrait GUI Capture

| 编号 | 平台 | 覆盖点 | 证据 | 结果 |
| --- | --- | --- | --- | --- |
| UX01-COCOS-001 | Cocos Preview | 新手首屏 portrait | `evidence/UX01-COCOS-001-onboarding-portrait-formal.png` | Pass |
| UX01-COCOS-002 | Cocos Preview | 赛程页 portrait | `evidence/UX01-COCOS-002-match-center-portrait-formal.png` | Pass |
| UX01-COCOS-003 | Cocos Preview | 比赛详情 portrait | `evidence/UX01-COCOS-003-match-detail-portrait-formal.png` | Pass |
| UX01-COCOS-004 | Cocos Preview | 球员主页 portrait | `evidence/UX01-COCOS-004-player-home-portrait-formal.png` | Pass |
| UX01-COCOS-005 | Cocos Preview | 功能开关 portrait | `evidence/UX01-COCOS-005-feature-flags-review-portrait-formal.png` | Pre-fix Evidence / Fixed Code-side by UX01-P1-001 |
| UX01-WECHAT-001 | 微信开发者工具 | portrait 首屏 | `evidence/UX01-WECHAT-001-onboarding-portrait.png` | Pass |
| UX01-WECHAT-002 | 微信开发者工具 | 赛程页 portrait | `evidence/UX01-WECHAT-002-match-center-portrait.png` | Pass |
| UX01-WECHAT-003 | 微信开发者工具 | 比赛详情 portrait | `evidence/UX01-WECHAT-003-match-detail-portrait.png` | Pass |
| UX01-WECHAT-004 | 微信开发者工具 | 主流程录屏 | `evidence/UX01-WECHAT-004-main-flow-portrait-full.mov` | Pass |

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
| WX-09 | 纯 GUI 主流程 | 新手、L1/L2/L3、结算、领奖、升级、海报、群分享、广告入口 | `UX01-WECHAT-001` 至 `UX01-WECHAT-004` | Pass / Manual Verified：portrait 模拟器真实手点可推进 canvas |

## 5. 缺陷登记

| ID | 等级 | 模块 | 现象 | 影响 | 证据 | 建议 |
| --- | --- | --- | --- | --- | --- | --- |
| M15-P0-001 | P0 | WeChat DevTools | 首轮 CLI 初始化失败且缺少可确认导入的小游戏运行态 | 微信开发者工具主流程 GUI QA 无法开始 | `M15-WECHAT-001` 至 `M15-WECHAT-011` | Fixed：服务端口开启后 `cli islogin` 通过，构建产物已在工具中以小游戏模式加载 |
| M15-P1-001 | P1 | Cocos Preview navigation | 新手创建后落到赛程页，首轮 GUI 没有通往球员主页的可见入口；领奖、升级只能通过调试 route 激活验证 | 主流程无法从“预测”自然走到“结算/领奖/升级” | `M15-COCOS-013`、`M15-COCOS-014`、`M15-COCOS-015`、`M15-COCOS-016` | Fixed Code-side：已补 `OpenPlayerHomeButton` 和 `OpenMatchCenterButton`，由 `M15:gui-entrypoints` 与完整 MVP 回归验证 |
| M15-P1-002 | P1 | Social/monetization GUI | `Main.scene` 只包含 `MatchCenterRoot`、`PlayerHomeRoot`，首轮未包含 `PosterRoot`、`GroupPredictionRoot`、`AdRewardRoot` 等入口节点 | 海报、群分享、广告双倍的开关显隐与 GUI 主流程无法验收 | `M15-COCOS-021` | Fixed Code-side：`AppBootstrap` 已创建海报、群分享、PK、榜单、广告双倍 fallback 入口；UX01C 曾另开 `UX01-P1-001` 跟踪 review runtime 动态节点显隐，本次已代码侧关闭 |
| M15-P1-003 | P1 | WeChat GUI QA harness | 微信模拟器外部自动化点击未推进 Cocos canvas；UX01C 已在 portrait 模拟器完成纯 GUI 手点复跑，真实点击可推进 canvas | 原阻塞微信端 Full QA 的真实点击路径结论 | `UX01-WECHAT-001` 至 `UX01-WECHAT-004` | Fixed / Manual Verified：覆盖创建球员、L1/L2/L3、结算/领奖、升级、海报、群分享、广告入口；不升级 P0，不停止 M16 |
| UX01-P1-001 | P1 | Feature flags runtime | Cocos Preview review 环境已加载 `mock-m13-review`，但动态 fallback 的 `GroupPredictionRoot`、`AdRewardRoot` 仍可见 | review 包入口显隐存在运行态回归风险；不影响 WDT canvas 手点结论 | `UX01-COCOS-005` | Fixed Code-side / Automated Verified：根因是动态 fallback 节点挂在 `PlayerHomeRoot` sibling 后，feature gate 只从 `AppBootstrap` 节点向下查找；已改为从场景根节点扫描并覆盖所有同名入口节点，`M15:gui-entrypoints` 验证 review 隐藏群分享/广告、gray/production 可见、review poster 可见 |
| M15-P2-003 | P2 | WeChat DevTools runtime | 控制台出现 `webapi_getwxaasyncsecinfo:fail` SDK 内部错误 | 当前不阻塞场景加载和事件层主流程，但会污染错误计数 | `M15-WECHAT-011`、`M15-WECHAT-018`、`M15-WECHAT-019` | 保留观察；若真机调试仍出现，再按微信基础库兼容问题追踪 |
| M15-P2-001 | P2 | Onboarding branding | Preview 选角首屏未显示“夏日足球杯”；项目名只在 boot/fallback 状态设置 | 与 M15 测试计划“首屏项目名”检查不一致 | `M15-COCOS-003` | Fixed Code-side：选角标题保留“夏日足球杯” |
| M15-P2-002 | P2 | Player home layout | 球员主页 1280x720 下资源分配文案与按钮区域拥挤，升级按钮贴近/被底部遮挡 | 可读性和点击确认成本高，影响 GUI 验收截图质量 | `M15-COCOS-014`、`M15-COCOS-016` | Fixed Code-side：领奖/升级区域上移并压缩高度，按钮离底部更远 |

## 6. 修复复测记录

| 检查 | 命令/动作 | 结果 |
| --- | --- | --- |
| M15 GUI 入口回归 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/app/M15GuiEntrypoints.test.mjs` | Pass |
| UX01-P1-001 feature gate 回归 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/app/M15GuiEntrypoints.test.mjs` | Pass：覆盖 review 下 `GroupPredictionRoot`/`FriendPkRoot`/`LeaderboardRoot`/`AdRewardRoot` 隐藏、poster 保持可见，gray/production 打开时群分享、PK、榜单和广告入口可见 |
| W1-01 runtime fallback 文案门禁 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/app/W1RuntimeFallbackCopy.test.mjs` | Pass：覆盖赛后分享区与海报兜底分支不暴露 `mock` / `占位` 玩家可见文案 |
| W1-01 Player Home 外观/装备文案 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/player/PlayerInventoryViewModel.test.mjs` | Pass：覆盖装备展示不暴露 `placeholder_equipment_icon` 和测试阶段文案 |
| W2-GUI 赛后分享区布局门禁 | `npm exec --yes --package=tsx -- tsx tools/client-tests/features/app/PostMatchShareBandLayout.test.mjs` | Pass：覆盖 poster、群榜、PK、每日榜和广告入口在 720x1280 fallback 布局内不越界、不重叠 |
| client typecheck | `npm exec --yes --package=typescript@5.4.5 -- tsc -p client/tsconfig.json --noEmit` | Pass |
| Cocos asset 边界 | `npm exec --yes --package=tsx -- tsx tools/client-tests/cocos-assets-boundary.test.mjs` | Pass |
| MVP 完整回归 | `node tools/test/mvp-regression.mjs` | Pass：26/26 |
| Cocos 微信小游戏构建 | Cocos Creator 3.8.8 `wechatgame` build | Artifact Generated：生成 `client/build/wechatgame/project.config.json`、`game.json`、`game.js`；后续已由 DevTools 导入并加载确认 |
| UX01A Cocos wechatgame 重建 | Cocos Creator 3.8.8 `wechatgame` build，进程返回 36 但日志显示 build finished | Partial：`client/build/wechatgame/src/settings.json` 已输出 720x1280，`game.json` 已输出 `deviceOrientation=portrait`；Cocos Preview live HTML 仍为 Default 1280x720，阻塞正式 GUI 证据 |
| UX01B Cocos 配置源头复核 | 全仓旧值搜索、只读检查 `client/profiles/v2/packages/`、重启 Cocos Creator、读取 Preview root HTML / `settings.js` / Project Settings UI | Pass：旧 1280x720 来自未重启的 Cocos 进程内存态；未清理 cache/profile；重启后 Preview Default 为 720x1280，Project Settings UI 为 720/1280 |
| UX01C Cocos portrait 证据 | Chrome DevTools 以 720x1280 portrait 捕获新手首屏、赛程页、比赛详情、球员主页、功能开关 | Pass / Fixed Code-side：`UX01-COCOS-001` 至 `UX01-COCOS-004` 通过；`UX01-COCOS-005` 为 UX01-P1-001 修复前截图，当前由 `M15:gui-entrypoints` 自动验证显隐 |
| UX01C 微信 portrait 手点 | 微信开发者工具 portrait 模拟器纯 GUI 点击创建球员、赛程、比赛详情、L1/L2/L3、球员主页、领奖、升级、海报、群分享、广告入口 | Pass：`UX01-WECHAT-001` 至 `UX01-WECHAT-004`，主流程录屏 74.75 秒 |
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
| UX01-P1-001-FIX-001 | `M15:gui-entrypoints` | 自动验证 review 下动态群分享/广告入口隐藏、poster 保持可见，gray/production 开关打开时群分享和广告入口可见 |
| UX01-CFG-001 | `ux01-portrait-evidence-index.md` | UX01 竖屏配置、布局复核点和待补截图编号索引 |
| UX01-COCOS-BLOCK-001 | `evidence/UX01-COCOS-BLOCK-001-preview-still-1280x720-after-rebuild.txt` | UX01A 重建后 Cocos Preview 仍输出旧 Default 1280x720 的阻塞记录 |
| UX01-COCOS-BLOCK-002 | `evidence/UX01-COCOS-BLOCK-002-preview-after-rebuild-iphone14-still-scaled.png` | UX01A 重建后 Preview 诊断截图，不作为正式通过证据 |
| UX01B-COCOS-CONFIG-SOURCE-001 | `evidence/UX01B-COCOS-CONFIG-SOURCE-001-after-restart.txt` | UX01B 配置源头复核；重启 Cocos 后 Preview / Project Settings 均为 720x1280 |
| UX01B-COCOS-DIAG-001 | `evidence/UX01B-COCOS-DIAG-001-preview-toolbar-720x1280.png` | UX01B 重启后 720x1280 headless Preview 诊断截图，不替代正式 GUI 通过证据 |
| UX01-COCOS-001 | `evidence/UX01-COCOS-001-onboarding-portrait-formal.png` | Cocos Preview 新手首屏 portrait 正式截图 |
| UX01-COCOS-002 | `evidence/UX01-COCOS-002-match-center-portrait-formal.png` | Cocos Preview 赛程页 portrait 正式截图 |
| UX01-COCOS-003 | `evidence/UX01-COCOS-003-match-detail-portrait-formal.png` | Cocos Preview 比赛详情 portrait 正式截图 |
| UX01-COCOS-004 | `evidence/UX01-COCOS-004-player-home-portrait-formal.png` | Cocos Preview 球员主页 portrait 正式截图 |
| UX01-COCOS-005 | `evidence/UX01-COCOS-005-feature-flags-review-portrait-formal.png` | Cocos Preview 功能开关 portrait 修复前截图；UX01-P1-001 已由代码侧和 `M15:gui-entrypoints` 自动回归关闭 |
| UX01-WECHAT-001 | `evidence/UX01-WECHAT-001-onboarding-portrait.png` | 微信开发者工具 portrait 首屏截图 |
| UX01-WECHAT-002 | `evidence/UX01-WECHAT-002-match-center-portrait.png` | 微信开发者工具赛程页 portrait 截图 |
| UX01-WECHAT-003 | `evidence/UX01-WECHAT-003-match-detail-portrait.png` | 微信开发者工具比赛详情 portrait 截图 |
| UX01-WECHAT-004 | `evidence/UX01-WECHAT-004-main-flow-portrait-full.mov` | 微信开发者工具 portrait 主流程手点录屏，74.75 秒 |
