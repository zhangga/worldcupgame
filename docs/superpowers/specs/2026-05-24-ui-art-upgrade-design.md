# 夏日足球杯 UI / 美术完整换肤设计

日期：2026-05-24  
目标版本：v1.0 首发产品版  
设计状态：待用户 review  
适用范围：竖屏手机 UI、美术资源、GPT Image 2 资产生产管线、Cocos 接入与上线验收

## 1. 背景与目标

当前项目已经完成可玩的 v1.0 功能闭环：创建球员、赛程、L1/L2/L3/SUPER 预测、锁盘、结算、领奖、升级、装备展示、海报、群回流、PK、榜单、激励视频双倍、功能开关、自动回归和多项发布门禁。下一步目标不是单点补图，而是把现有 MVP 升级成具备正式上线质感的微信小游戏。

本轮做 **完整换肤版**：允许同时调整美术资产、资源 manifest、Cocos UI 布局、主题、动效和验收门禁。项目仍维持 **竖版手机风格**，主 UI 画布按 `720x1280` portrait 推进。

最终体验目标：

- 打开主页即可感到“我在养一个原创足球主角”。
- 预测、结算、升级、装备、分享海报像同一套运动卡牌系统。
- 美术表现达到上线状态，而不是研发占位状态。
- 素材和文案满足合规红线，不靠近官方赛事、真实球星、真实球队或博彩表达。

## 2. 主视觉方向

主方向锁定为 **Collector Arena + 夏日明亮感**。

含义：

- Collector Arena：主角主页像一张可成长的球员卡，段位、属性、装备、结算和海报具备收藏、成长、可晒的感受。
- 夏日明亮感：整体仍使用草地绿、天空蓝、阳光黄、热血红等明亮色彩，保持轻松、年轻、社交友好的气质。

避免：

- 暗黑硬核体育数据工具感。
- 博彩、盘口、投注、彩票暗示。
- FIFA、World Cup 官方表达、官方奖杯轮廓、真实球队队徽、真实球星肖像。
- 横屏主机游戏式布局。

## 3. 竖屏硬约束

所有游戏内 UI 样板、Cocos 布局和 WDT 验收以 `720x1280` 竖屏为主。

布局原则：

- 顶部：玩家状态、段位、轻量导航、重要倒计时。
- 中部：主角 Hero Card、当前成长状态、核心信息。
- 底部：预测、升级、领取、分享等主要操作入口。
- 单手浏览优先，按钮和入口不挤到屏幕边缘。
- 文字不依赖超小字号，长昵称和长段位名要有换行或截断策略。

海报仍沿用现有 `1080x1440` 竖版分享图体系；海报画布不改变游戏主 UI 的 `720x1280` 口径。

## 4. 第一阶段样板：Player Home

第一阶段只做 **Player Home 核心样板**，采用 **Hero Card First** 布局。

Player Home 是整套换肤的母版。它需要先跑通这些事情：

- 主角卡牌视觉是否成立。
- 角色立绘、段位徽章、属性图标、装备图标是否统一。
- 预测入口、升级入口、分享入口是否清楚。
- Cocos 资源加载、缺图 fallback、压缩和 WDT 竖屏验收是否可靠。

Player Home 样板包含：

- `720x1280` 竖屏背景。
- 主角 Hero Card。
- 默认角色 `balanced_rookie` 立绘与头像裁切。
- 当前段位徽章。
- 五项属性展示。
- 装备 chips。
- 训练点与升级入口。
- 今日预测入口。
- 分享或海报入口。
- 缺图 fallback。

## 5. GPT Image 2 资产生产管线

采用 **GPT Image 2 生成高质量底稿 + 人工/脚本统一工程化处理**。

GPT Image 2 不直接产可上线最终资源，而是产高质量源素材；后处理负责一致性、透明背景、锚点、描边、尺寸、压缩、命名和 Cocos 接入。

官方口径参考：

- GPT Image 2 支持文本和图像输入、图像输出，可用于高质量图像生成与编辑。
- Image generation guide 建议单张生成/编辑用 Image API，多轮迭代编辑可用 Responses API。
- 项目实际管线以 Image API 的 generation/edit 为主，Responses API 仅作为多轮视觉探索和评审辅助。

参考链接：

- https://developers.openai.com/api/docs/models/gpt-image-2
- https://developers.openai.com/api/docs/guides/image-generation

### 5.1 生产步骤

1. Style seed
   先生成 1 张 Player Home 视觉样板和 1 张 `balanced_rookie` 角色样板，确认卡牌质感、线条、比例、色彩。

2. 候选生成
   每个 P0 资产生成 3-4 个候选。只选轮廓、气质、手机缩略图可读性最稳的候选进入处理。

3. 工程化处理
   对选中素材做统一裁切、透明边清理、2-4px 外轮廓、锚点对齐、色彩校正、PNG/WebP 导出和压缩。

4. 小屏校验
   在 `512x512`、`256x256`、`128x128` 三档检查角色、徽章和装备可读性。

5. Cocos 接入
   进入 `client/assets/resources/art/core/` 或后续分包目录，并通过资源 manifest 使用稳定资源 ID。

6. 来源记录
   每个上线资产保留 prompt、模型、生成时间、候选选择原因、后处理记录、源图路径、Cocos 资源 ID 和合规检查结论。

### 5.2 第一批 P0 资产

Player Home 样板优先资产：

| 资源 ID | 用途 | 建议规格 |
| --- | --- | --- |
| `bg_player_home_arena_v1` | Player Home 竖屏背景 | 720x1280 或可切片 WebP |
| `ui_player_card_frame_v1` | 主角卡牌底框 | 720 竖屏内适配 PNG |
| `player_template_balanced_rookie_1024_source` | 默认角色源图 | 1024 PNG 源 |
| `player_template_balanced_rookie_512` | 游戏内角色/头像 | 512 PNG |
| `rank_badge_training_v1` | 训练营徽章 | 128/256 PNG |
| `rank_badge_youth_v1` | 青训徽章 | 128/256 PNG |
| `rank_badge_starter_v1` | 主力徽章 | 128/256 PNG |
| `rank_badge_star_v1` | 明星徽章 | 128/256 PNG |
| `rank_badge_ace_v1` | 王牌徽章 | 128/256 PNG |
| `rank_badge_king_v1` | 球王徽章 | 128/256 PNG |
| `stat_icon_attack_v1` | 攻属性 | 128 PNG |
| `stat_icon_defense_v1` | 防属性 | 128 PNG |
| `stat_icon_technique_v1` | 技属性 | 128 PNG |
| `stat_icon_stamina_v1` | 体属性 | 128 PNG |
| `stat_icon_mentality_v1` | 心属性 | 128 PNG |
| `equipment_boots_basic_v1` | 基础球鞋 | 256 PNG |
| `equipment_boots_speed_v1` | 疾风球鞋 | 256 PNG |
| `equipment_boots_power_v1` | 重炮球鞋 | 256 PNG |
| `equipment_guard_basic_v1` | 训练护腿板 | 256 PNG |
| `equipment_guard_sturdy_v1` | 稳固护腿板 | 256 PNG |
| `equipment_gloves_basic_v1` | 练习手套 | 256 PNG |
| `resource_training_point_v1` | 训练点 | 128 PNG |
| `fx_upgrade_glow_v1` | 升级光效 | 512 PNG 静态光效；序列帧不进入阶段 1 阻塞项 |
| `placeholder_player_silhouette_v1` | 角色缺图 fallback | 512 PNG |
| `placeholder_equipment_v1` | 装备缺图 fallback | 256 PNG |
| `placeholder_badge_v1` | 徽章缺图 fallback | 128 PNG |

## 6. UI 改造阶段

### 阶段 1：Player Home 样板

目标：完成最终质感的竖屏主角卡牌首页。

改造内容：

- 新增 art core 目录和资源 manifest。
- 接入 Player Home 背景、卡牌框、角色、徽章、属性图标、装备图标。
- 调整 Player Home Cocos 布局为 Hero Card First。
- 加入缺图 fallback 和资源加载失败兜底。
- 保留当前远程开关和业务数据来源，不让客户端自行计算奖励、段位分或结算。

验收：

- Cocos Preview `720x1280` 截图无重叠。
- WDT `720x1280` 截图无重叠。
- 头像在 `128x128` 下能辨认。
- 训练点、段位、装备、预测入口清楚。
- 无调试文案、无破图、无官方赛事或博彩暗示。

### 阶段 2：核心链路换肤

目标：把 Player Home 的视觉语言扩到核心路径。

范围：

- 启动 / 首屏。
- 选角。
- 赛程中心。
- 比赛详情。
- L1/L2/L3/SUPER 预测五态。
- 结算领奖。
- 训练点分配 / 属性升级。

验收：

- 新用户 5 分钟核心路径截图覆盖完整。
- 加载态、空态、错误态、禁用态都有正式视觉。
- 预测页信息层级清楚，不因装饰影响提交与锁盘理解。
- 结算页有明确命中、训练点、段位变化和晋升反馈。

### 阶段 3：社交传播资产

目标：用同一套视觉系统完成强分享。

范围：

- 晋升海报。
- 神预测海报。
- PK 战报。
- 群预测分享图。

约束：

- 海报保持 `1080x1440` 竖版安全区。
- 头像、昵称、段位、比分、命中率、小程序码不画死在底图里。
- 长昵称、极端比分、长段位名都要压力测试。

### 阶段 4：收口与上线证据

目标：完成上线级证据闭环。

范围：

- 资产压缩和首包/分包检查。
- 合规扫描。
- Cocos Preview / WDT `720x1280` 人工证据。
- release evidence index 写回。
- `ops/art` prompt 和来源记录。

## 7. 目录与工程约定

建议资源目录：

```text
client/assets/resources/art/core/
client/assets/resources/art/social/
client/assets/resources/art/cosmetic/
client/assets/resources/art/placeholders/
client/assets/resources/art/manifest/
```

建议记录目录：

```text
ops/art/generated/
ops/art/prompts/
ops/art/review/
ops/art/source-log/
```

资源命名：

```text
{domain}_{slot}_{id}_{version}.{ext}
player_template_balanced_rookie_512.png
rank_badge_youth_v1.png
equipment_boots_speed_v1.png
poster_promotion_static_1080x1440.png
```

工程原则：

- UI 通过资源 ID 读取，不在业务代码散落文件路径。
- 缺图统一 fallback，不出现空白或破图。
- 首包 `art-core` 控制在 1.5 MB 级别。
- 海报、大背景、高分辨率角色源图默认走分包或不进首包。
- 业务公平规则仍以后端/shared 为准，UI 不自行计算奖励、锁盘、段位分。

## 8. 合规与安全

禁止出现：

- FIFA 官方标识。
- World Cup 官方表达作为产品外宣核心。
- 世界杯官方徽章、吉祥物、奖杯轮廓或视觉系统。
- 真实球星姓名、肖像、可识别形象。
- 真实球队队徽、真实国家队球衣细节。
- 彩票、投注、下注、博彩表达或视觉暗示。
- 付费、通行证、商店购买入口。

推荐表达：

- 夏日足球杯。
- 夏日足球盛典。
- 冠军预测官。
- 趣味预测。
- 我的足球传奇。

## 9. 成功标准

本轮 UI / 美术升级完成时，应满足：

- `720x1280` 竖屏截图中，一眼能看出是足球主角养成 + 预测。
- Player Home 像一张可成长的球员卡，不再像功能拼板。
- 角色、徽章、属性图标、装备、海报背景像同一套游戏。
- 小屏可读，按钮和文本不重叠。
- 缺图、资源加载失败和远程关闭都有正式兜底。
- GPT Image 2 产物来源、prompt、选择原因和合规结论可追溯。
- Cocos Preview / WDT fresh 证据能关闭 Wave 1 / UX GUI 的 visual review 缺口。
- 不引入 v1.0 范围外功能：支付、通行证、商店、技能系统、2v2、复杂战队、资源互赠、传奇报告。

## 10. 未纳入本轮

这些内容不进入本轮首发换肤阻塞项：

- 3D 球员。
- 全自由捏脸。
- 大型动态技能特效。
- 支付皮肤商店。
- 传奇报告长图全量素材。
- 真实赛事官方素材。
- 真实球星或真实球队授权素材。

## 11. 待实施计划拆解

用户 review 本设计后，下一步进入实施计划，建议拆成：

1. Player Home 视觉样板资源生成与评审。
2. art manifest、fallback 和资源目录接入。
3. Player Home Cocos Hero Card First 布局改造。
4. 头像/徽章/装备小屏与包体校验。
5. Wave 1 核心链路扩展换肤。
6. 社交海报与分享图换肤。
7. WDT 竖屏人工采证和 release evidence 写回。
