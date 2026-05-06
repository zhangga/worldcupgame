# O03 Asset List v1

更新时间：2026-05-02
适用项目：夏日足球杯
写入范围：`ops/art/`

## 1. 目标

把 v1.0 必需美术拆成首包、分包、占位三类，保证阶段 1 不等图、阶段 2 有清楚外包范围，并控制微信小游戏首包体积。

执行原则：

- 首包只放新手创建、今日赛程、L1 预测、资源分配所需的低体积资产。
- 海报模板、稀有外观、动态特效、传奇报告素材默认走分包。
- 阶段 1 可用占位图完成闭环，阶段 2 再替换成精修资产。
- 不使用 FIFA、World Cup 官方视觉、真实球队队徽、真实球星肖像或可识别奖杯造型。

## 2. 包体策略

| 分类 | 目标用途 | 体积预算 | 加载时机 | 说明 |
| --- | --- | --- | --- | --- |
| 首包 art-core | 启动、选角、基础头像、L1 预测、属性升级 | 压缩后不超过 1.5 MB | 首次进入 | 项目总首包目标仍按 4 MB 控制，art-core 要给代码和字体留空间 |
| 分包 art-social | 晋升卡、神预测卡、PK 战报、群预测卡片 | 压缩后不超过 2 MB | 首次进入分享/海报页 | 不阻塞阶段 1 闭环 |
| 分包 art-cosmetic | 进阶鞋、护具、赛中新增外观 | 单批不超过 1 MB | 进入外观/装备页 | 每周新增也走分包 |
| 分包 art-report | 传奇报告长图模板、赛季总结贴纸 | 单独评估 | 7/1 前接入 | v1.2 范围，阶段 1 不制作 |
| 占位 placeholder | 研发联调、无图兜底、审核前降级 | 尽量复用单张 atlas | 首包 | 灰阶轮廓和纯色图形即可 |

## 3. 命名与目录约定

建议 Cocos 资源目录：

```text
client/assets/resources/art/core/
client/assets/resources/art/social/
client/assets/resources/art/cosmetic/
client/assets/resources/art/placeholders/
```

文件命名：

```text
{domain}_{slot}_{id}_{size}.{ext}
player_template_balanced_rookie_512.png
player_hair_hair_short_256.png
equipment_boots_boots_basic_256.png
poster_promotion_static_1080x1440.png
```

交付格式：

- UI、头像、装备：PNG，透明背景，sRGB。
- 图标：PNG 优先；若用于 UI 矢量缩放，可另附 SVG 源文件。
- 源文件：Figma、PSD、AI 三选一，必须保留分层。
- Atlas：阶段 2 再由客户端统一打包，不要求外包方直接交 Cocos atlas。

## 4. 首包资产清单

| ID | 资产 | 数量 | 规格 | 优先级 | 包 | 说明 |
| --- | --- | ---: | --- | --- | --- | --- |
| brand_title | 夏日足球杯标题字 | 1 | PNG 1024x256，透明背景 | P0 | 首包 | 启动页和主页使用，不做官方赛事风格 |
| icon_app_temp | 小游戏临时图标 | 1 | PNG 1024x1024 | P0 | 首包 | 审核前可替换，不含真实球队元素 |
| bg_pitch_light | 轻量球场背景 | 1 | PNG/WebP 1280x720 | P0 | 首包 | 选角、赛程页共用，避免重图 |
| ui_panel_core | 基础 UI 九宫格/按钮 | 1 组 | PNG 512 atlas | P0 | 首包 | 只含通用按钮、标签、进度条 |
| player_body_base | Q 版球员基础身体 | 1 | PNG 512x512 | P0 | 首包 | 用队服色 tint 生成 12 色，不单独出 12 张身体 |
| player_shadow | 头像地面影子 | 1 | PNG 256x128 | P1 | 首包 | 可用纯色椭圆占位 |
| rank_badge_placeholder | 段位徽章占位 | 6 | PNG 128x128 | P1 | 首包 | 训练营到球王，阶段 1 可简化 |
| stat_icon_set | 五项属性图标 | 5 | PNG 128x128 | P0 | 首包 | 攻防技体心或当前属性命名对应 |
| prediction_icon_set | L1 胜平负图标 | 3 | PNG 128x128 | P0 | 首包 | home/draw/away |
| resource_training_point | 训练点图标 | 1 | PNG 128x128 | P0 | 首包 | T09/T10 领取和升级使用 |

## 5. 球员模板资产

所有模板共用同一基础骨架、锚点和画布，差异体现在姿态、表情、局部造型和卡面小插画。阶段 1 至少交 512 PNG；阶段 2 补 1024 源图。

| 模板 ID | 展示名 | 首包交付 | 分包交付 | 优先级 | 风格提示 |
| --- | --- | --- | --- | --- | --- |
| `balanced_rookie` | 均衡新星 | 512 头像、选角缩略图 | 1024 立绘 | P0 | 亲和、默认、五项均衡 |
| `sharp_striker` | 锋线尖刀 | 512 头像、选角缩略图 | 1024 立绘 | P0 | 前倾、坚定、进攻感 |
| `steady_guardian` | 稳健铁卫 | 512 头像、选角缩略图 | 1024 立绘 | P0 | 站姿稳、肩背厚、可靠 |
| `midfield_brain` | 中场大脑 | 512 头像、选角缩略图 | 1024 立绘 | P0 | 聪明、组织者、眼神专注 |
| `endless_runner` | 跑动机器 | 512 头像、选角缩略图 | 1024 立绘 | P0 | 动势强、轻快、体能感 |
| `calm_captain` | 冷静队长 | 512 头像、选角缩略图 | 1024 立绘 | P0 | 冷静、队长袖标、沉稳 |

## 6. 发型与队服色

### 发型

| ID | 展示名 | 规格 | 优先级 | 包 | 说明 |
| --- | --- | --- | --- | --- | --- |
| `hair_short` | 清爽短发 | PNG 256x256，透明背景 | P0 | 首包 | 与基础头部同锚点 |
| `hair_curl` | 活力卷发 | PNG 256x256，透明背景 | P0 | 首包 | 轮廓清晰，缩小时可辨 |
| `hair_buzz` | 利落寸头 | PNG 256x256，透明背景 | P0 | 首包 | 不依赖细碎纹理 |
| `hair_side` | 侧分发型 | PNG 256x256，透明背景 | P0 | 首包 | 不做真实球星同款 |
| `hair_tail` | 运动发带 | PNG 256x256，透明背景 | P0 | 首包 | 发带可作为识别点 |
| `hair_default` | 默认发型 | PNG 256x256，透明背景 | P0 | 首包 | 默认选项，最稳妥 |

### 队服色

队服色使用客户端 tint，不制作 12 套重复图。美术只需交付白底/中性底基础队服，并提供以下色值的视觉校验截图。

| ID | 名称 | 色值 |
| --- | --- | --- |
| `uniform_blue` | 海湾蓝 | `#2563eb` |
| `uniform_red` | 热血红 | `#dc2626` |
| `uniform_green` | 草地绿 | `#16a34a` |
| `uniform_white` | 主场白 | `#f8fafc` |
| `uniform_black` | 夜赛黑 | `#111827` |
| `uniform_yellow` | 阳光黄 | `#facc15` |
| `uniform_orange` | 活力橙 | `#f97316` |
| `uniform_purple` | 星光紫 | `#7c3aed` |
| `uniform_teal` | 清风青 | `#0f766e` |
| `uniform_sky` | 天空蓝 | `#38bdf8` |
| `uniform_pink` | 冲刺粉 | `#ec4899` |
| `uniform_gray` | 训练灰 | `#64748b` |

## 7. 装备与外观

阶段 1 可只显示基础装备；v1.0 目标为 3 鞋 + 2 护具。当前客户端已有 `boots_basic`、`guard_basic`、`gloves_basic` 三个初始占位，其中 `gloves_basic` 先保留为守门员氛围占位，不进入 v1.0 装备掉落主清单。

| ID | 名称 | 槽位 | 数量/规格 | 优先级 | 包 | 说明 |
| --- | --- | --- | --- | --- | --- | --- |
| `boots_basic` | 基础球鞋 | boots | PNG 256x256 | P0 | 首包 | 初始默认 |
| `boots_speed` | 疾风球鞋 | boots | PNG 256x256 | P1 | 分包 cosmetic | 速度感外观，不做数值付费暗示 |
| `boots_power` | 重炮球鞋 | boots | PNG 256x256 | P1 | 分包 cosmetic | 射门感外观 |
| `guard_basic` | 训练护腿板 | guard | PNG 256x256 | P0 | 首包 | 初始默认 |
| `guard_sturdy` | 稳固护腿板 | guard | PNG 256x256 | P1 | 分包 cosmetic | 防守感外观 |
| `gloves_basic` | 练习手套 | gloves | PNG 256x256 | P2 | 首包占位 | 当前白名单占位，后续可转守门模板展示 |

## 8. 海报与分享资产

3 类 v1.0 静态海报模板先做可配置 JSON + 背景图 + 装饰贴纸，不做复杂动效。

| 模板 ID | 用途 | 规格 | 优先级 | 包 | 阶段 |
| --- | --- | --- | --- | --- | --- |
| `poster_promotion_static` | 段位晋升卡 | 1080x1440 PNG 背景 + 文本安全区 | P0 | social 分包 | 阶段 2 |
| `poster_magic_hit_static` | 神预测命中卡 | 1080x1440 PNG 背景 + 文本安全区 | P0 | social 分包 | 阶段 2 |
| `poster_pk_report_static` | 好友 PK 战报 | 1080x1440 PNG 背景 + 双头像位 | P0 | social 分包 | 阶段 2 |
| `share_group_prediction_card` | 微信群预测卡片 | 500x400 分享图 | P1 | social 分包 | 阶段 2 |
| `poster_legend_report_base` | 传奇报告长图 | 1080x3000 或按模板切片 | P2 | report 分包 | v1.2 |

每个海报模板必须附：

- 头像安全区坐标。
- 主标题安全区坐标。
- 分数/段位/命中率数字安全区。
- 小程序码预留区。
- 深浅两套文字颜色建议。

## 9. 占位资产

| ID | 规格 | 用途 | 替换时机 |
| --- | --- | --- | --- |
| `placeholder_player_silhouette` | PNG 512x512 | 球员立绘未完成时显示 | 首批模板完成后 |
| `placeholder_equipment` | PNG 256x256 | 装备图缺失时显示 | 装备分包完成后 |
| `placeholder_poster_bg` | PNG 1080x1440 | 海报模板未完成时联调 | 阶段 2 海报开发前 |
| `placeholder_badge` | PNG 128x128 | 段位徽章缺失时显示 | T10 资源分配 UI 前 |

## 10. 优先级

| 优先级 | 必须完成条件 |
| --- | --- |
| P0 | 阶段 1 或阶段 2 核心链路会被卡住；必须优先出图或占位 |
| P1 | v1.0 体验显著加分，但可先用占位 |
| P2 | 赛中或 v1.2 内容，不影响 5/13 内部可玩 |

## 11. 交付检查

- 文件名与客户端 ID 一致。
- 透明 PNG 没有多余白边。
- 所有头像和发型锚点一致。
- 512 头像在 128x128 缩略图下仍可辨认。
- 队服色 tint 后白色、黑色、黄色均能看清轮廓。
- 海报安全区不遮挡头像、比分、段位、小程序码。
- 不包含官方赛事标识、真实球队队徽、真实球星肖像。
