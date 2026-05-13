# UX01 Portrait Evidence Index

更新日期：2026-05-13
任务：UX01C Portrait GUI Capture + Manual Touch Rerun
状态：Portrait Evidence Captured / M15-P1-003 Fixed Manual Verified / UX01-P1-001 Fixed Code-side

## 1. 竖屏基准

| 项 | 口径 |
| --- | --- |
| 设计基准 | 720x1280 |
| 安全内容宽度 | 约 640 |
| Cocos 场景 | `client/assets/scenes/Main.scene` Canvas/UITransform 为 720x1280 |
| 项目设置 | `client/settings/v2/packages/project.json` designResolution 为 720x1280 |
| 微信构建方向 | `client/settings/v2/packages/builder.json` wechatgame orientation 为 portrait |
| 代码侧断言 | `M15:gui-entrypoints` 覆盖竖屏基准、入口节点，以及 UX01-P1-001 review/gray/production 动态功能开关显隐 |

## 1.1 UX01B 配置源头结论

UX01B 确认旧 `1280x720` 不是 repo 内仍有生效配置，而是 UX01 外部修改
`client/settings/v2/packages/project.json` 后，已运行的 Cocos Creator 3.8.8 进程仍在
用启动时的内存态生成 Preview HTML 和 Project Settings UI。退出并重新打开 Cocos Creator 后，
未清理任何本机 cache/profile，Cocos Preview root HTML 已输出 `设计分辨率 (720X1280)`，
`settings.js` 已输出 `screen.designResolution={width:720,height:1280,policy:4}`，
Project Settings UI 已显示设计宽度 `720`、设计高度 `1280`。

本次只读检查了 `client/profiles/v2/packages/project.json` 和
`client/profiles/v2/packages/device.json`：两者只有 `__version__`，没有旧分辨率或
`defaultDevice` 覆盖；未提交 `client/profiles/`、`client/temp/`、`client/library/` 或
`client/build/`。

## 2. 已有证据

| 编号 | 类型 | 内容 | 状态 |
| --- | --- | --- | --- |
| UX01-CFG-001 | 自动检查 | `M15GuiEntrypoints.test.mjs` 读取 Main.scene、project/builder settings，验证 720x1280 与 portrait | 已接入 |
| UX01-CFG-002 | 类型检查 | `tsc -p client/tsconfig.json --noEmit` 验证竖屏布局代码可编译 | 已通过 |
| UX01-CFG-003 | 自动回归 | `node tools/test/mvp-regression.mjs` 验证 UX01 未打断 MVP 26 项回归 | 已通过，26/26 |
| UX01-CFG-004 | Diff 检查 | `git diff --check` 验证提交前无空白错误 | 已通过 |
| UX01-COCOS-DIAG-001 | Cocos Preview 诊断截图 | `evidence/UX01-COCOS-001-onboarding-portrait.png`，浏览器视口 720x1280，但 Preview 工具栏仍显示设计分辨率 1280x720 | 不作为通过证据 |
| UX01-COCOS-DIAG-002 | Cocos Preview 诊断截图 | `evidence/UX01-COCOS-001-onboarding-iphone14-portrait.png`，选择 iPhone 14 Pro portrait 后运行态仍沿用旧缩放 | 不作为通过证据 |
| UX01-COCOS-BLOCK-001 | 重建后配置/缓存阻塞记录 | `evidence/UX01-COCOS-BLOCK-001-preview-still-1280x720-after-rebuild.txt`，Cocos wechatgame 重建后 `client/build/wechatgame/src/settings.json` 已为 720x1280、`game.json` 已为 portrait，但 live Cocos Preview HTML 仍输出 `设计分辨率 (1280X720)` 与 Default device 1280x720 | Blocked |
| UX01-COCOS-BLOCK-002 | 重建后 Preview 截图 | `evidence/UX01-COCOS-BLOCK-002-preview-after-rebuild-iphone14-still-scaled.png`，Preview 仍只能作为诊断图，不作为 UX01-COCOS 正式通过截图 | Blocked |
| UX01B-COCOS-CONFIG-SOURCE-001 | 配置源头复核 | `evidence/UX01B-COCOS-CONFIG-SOURCE-001-after-restart.txt`，确认旧值来自 Cocos 进程内存态；重启 Cocos 后 Preview root HTML、`settings.js` 和 Project Settings UI 均为 720x1280 | Pass |
| UX01B-COCOS-DIAG-001 | 重启后 Preview 诊断截图 | `evidence/UX01B-COCOS-DIAG-001-preview-toolbar-720x1280.png`，headless 浏览器以 720x1280 抓取 Preview；仅作为视口/toolbar 诊断，不替代正式 GUI 手点截图 | Diagnostic |
| UX01-COCOS-001 | Cocos Preview 正式截图 | `evidence/UX01-COCOS-001-onboarding-portrait-formal.png`，新手首屏 portrait，720x1280 | Pass |
| UX01-COCOS-002 | Cocos Preview 正式截图 | `evidence/UX01-COCOS-002-match-center-portrait-formal.png`，赛程页 portrait，720x1280 | Pass |
| UX01-COCOS-003 | Cocos Preview 正式截图 | `evidence/UX01-COCOS-003-match-detail-portrait-formal.png`，比赛详情 portrait，720x1280 | Pass |
| UX01-COCOS-004 | Cocos Preview 正式截图 | `evidence/UX01-COCOS-004-player-home-portrait-formal.png`，球员主页 portrait，720x1280 | Pass |
| UX01-COCOS-005 | Cocos Preview 正式截图 | `evidence/UX01-COCOS-005-feature-flags-review-portrait-formal.png`，review 功能开关 portrait | Pre-fix Evidence / Fixed Code-side：runtime review 截图记录了原问题，当前已由 `M15:gui-entrypoints` 自动覆盖 |
| UX01-P1-001-FIX-001 | 自动检查 | `M15GuiEntrypoints.test.mjs` 验证 review 隐藏 `GroupPredictionRoot`/`AdRewardRoot`、review 保留 poster、gray/production 开关打开时群分享和广告入口可见；同时要求 `AppBootstrap` 从场景根节点应用 feature gate | Pass |
| UX01-WECHAT-001 | 微信开发者工具截图 | `evidence/UX01-WECHAT-001-onboarding-portrait.png`，portrait 首屏 | Pass |
| UX01-WECHAT-002 | 微信开发者工具截图 | `evidence/UX01-WECHAT-002-match-center-portrait.png`，赛程页 portrait | Pass |
| UX01-WECHAT-003 | 微信开发者工具截图 | `evidence/UX01-WECHAT-003-match-detail-portrait.png`，比赛详情 portrait | Pass |
| UX01-WECHAT-004 | 微信开发者工具录屏 | `evidence/UX01-WECHAT-004-main-flow-portrait-full.mov`，75 秒 portrait 主流程手点录屏；旧 `UX01-WECHAT-004-main-flow-portrait.mov` 保留为前段录屏 | Pass |

## 3. Cocos Preview 正式截图

| 编号 | 截图内容 | 检查点 | 结果 |
| --- | --- | --- | --- |
| UX01-COCOS-001 | 新手首屏 portrait | 标题、模板摘要、创建球员按钮处于 720x1280 竖屏安全区 | Pass |
| UX01-COCOS-002 | 赛程页 portrait | 今日赛程纵向排列，比赛入口与球员主页入口可见 | Pass |
| UX01-COCOS-003 | 比赛详情 portrait | 比赛信息、L1/L2/L3/SUPER 按钮、返回赛程入口纵向可见 | Pass |
| UX01-COCOS-004 | 球员主页 portrait | 球员资料、待领奖励、升级、海报、群分享、广告入口处于 portrait 布局 | Pass |
| UX01-COCOS-005 | 功能开关 portrait | review 环境应隐藏群分享/广告；该截图为修复前证据，当前代码已从场景根节点覆盖动态 fallback，`M15:gui-entrypoints` 验证 review/gray/production 显隐 | Fixed Code-side / Automated Verified |

## 4. 微信开发者工具截图/录屏

| 编号 | 截图/录屏内容 | 检查点 | 结果 |
| --- | --- | --- | --- |
| UX01-WECHAT-001 | 小游戏 portrait 首屏 | 微信开发者工具 Stable 2.01.2510290，iPhone 12/13 (Pro) portrait，首屏可见并可点 | Pass |
| UX01-WECHAT-002 | 赛程页 portrait | 纯 GUI 点击创建球员后进入赛程页，控制台出现 `player_created` | Pass |
| UX01-WECHAT-003 | 比赛详情 portrait | 纯 GUI 点击第一场比赛后进入详情页，控制台出现 `match_viewed` | Pass |
| UX01-WECHAT-004 | 主流程录屏 | 纯 GUI 手点覆盖创建球员、赛程、比赛详情、L1/L2/L3、返回赛程、球员主页、领奖/刷新、升级、海报、群分享、广告入口 | Pass |

## 5. M15-P1-003 结论

UX01C 已在微信开发者工具 portrait 模拟器内完成纯 GUI 人工手点复跑，并补齐
`UX01-WECHAT-001` 至 `UX01-WECHAT-004`。canvas 可由真实点击推进，已覆盖创建球员、赛程、
比赛详情、L1/L2/L3、球员主页、结算/领奖、升级、海报、群分享和广告入口开关。

`M15-P1-003` 最终状态：Fixed / Manual Verified。无需升级 P0，不再因该项停止 M16。

UX01-P1-001 结论：`UX01-COCOS-005` 为修复前证据。根因是动态 fallback 的
`GroupPredictionRoot`、`AdRewardRoot` 挂在 `PlayerHomeRoot` sibling 下，而原 feature gate
只从 `AppBootstrap` 节点向下查找。当前已改为从场景根节点扫描所有同名入口节点，并由
`M15:gui-entrypoints` 自动验证 review 隐藏群分享/广告、gray/production 可见、review poster
仍可见。后续 RC 手点可补一张修复后的 Cocos Preview 功能开关截图。
