# 选角与球员创建流程 v0

创建日期：2026-04-28  
适用任务：T05 选角与球员创建流程

## 1. 目标

新用户进入游戏后，在 1 分钟内完成单主角球员创建，随后进入今日赛程与预测入口。流程强调“选一个喜欢的足球分身”，不要求用户理解真实足球战术。

## 2. 流程状态

```text
未创建 not_created
  -> 编辑中 editing
  -> 提交中 submitting
  -> 已创建 created
  -> 主页 home
```

状态说明：

- `not_created`：登录后发现 `onboardingCompleted = false`。
- `editing`：用户编辑模板、姓名、国家/地区、发型、队服色、初始装备。
- `submitting`：客户端调用 `player.create`，按钮置为保存中。
- `created`：后端返回 Player 和 Inventory，客户端展示创建成功。
- `home`：进入主界面或今日赛程。

## 3. 默认值

- 默认球员名：客户端可预填“小夏”，用户可改。
- 默认模板：`balanced_rookie`，展示名“均衡新星”。
- 默认国家/地区：`CN`。
- 默认发型：`hair_default`。
- 默认队服色：`uniform_green`。
- 默认初始装备：`boots_basic`。

## 4. 模板

6 个模板只改变初始属性分布，不制造明显强弱差距。所有模板五项属性总量控制在接近区间，避免误导用户认为某一模板是付费或数值最优解。

| ID | 展示名 | 定位 | 说明 |
| --- | --- | --- | --- |
| `balanced_rookie` | 均衡新星 | 中场/默认 | 五项平均，适合第一次游玩 |
| `sharp_striker` | 锋线尖刀 | 前锋 | 进攻和技术更突出 |
| `steady_guardian` | 稳健铁卫 | 后卫 | 防守和体能更突出 |
| `midfield_brain` | 中场大脑 | 中场 | 技术和心态更突出 |
| `endless_runner` | 跑动机器 | 跑动型 | 体能更突出 |
| `calm_captain` | 冷静队长 | 队长型 | 心态更突出 |

## 5. 外观与装备

发型：

- `hair_short`：清爽短发
- `hair_curl`：活力卷发
- `hair_buzz`：利落寸头
- `hair_side`：侧分发型
- `hair_tail`：运动发带
- `hair_default`：默认发型

队服色：

- `uniform_blue`：海湾蓝
- `uniform_red`：热血红
- `uniform_green`：草地绿
- `uniform_white`：主场白
- `uniform_black`：夜赛黑
- `uniform_yellow`：阳光黄
- `uniform_orange`：活力橙
- `uniform_purple`：星光紫
- `uniform_teal`：清风青
- `uniform_sky`：天空蓝
- `uniform_pink`：冲刺粉
- `uniform_gray`：训练灰

初始装备：

- `boots_basic`：基础球鞋
- `guard_basic`：训练护腿板
- `gloves_basic`：练习手套

阶段 0B 初始装备只作为外观占位，不进入属性、奖励或付费逻辑。

## 6. 校验规则

- 球员名 2-12 个可见字符。
- 球员名不能包含换行、制表符、`<`、`>`。
- 模板、发型、队服色、初始装备必须来自客户端白名单。
- 国家/地区使用两位大写代码。
- 提交给后端的 `player.create` 只包含合同已有字段：`name`、`templateId`、`appearance.hairId`、`appearance.uniformColorId`、`appearance.countryCode`。
- `initialEquipmentId` 暂不提交后端，避免新增后端不存在的奖励或库存字段。

## 7. UI 组件拆分

阶段 0B Cocos 最小拆分：

- `OnboardingController`：页面控制器，维护草稿、切换选项、提交创建。
- `OnboardingOptions`：模板、发型、队服色和初始装备白名单。
- `OnboardingStateMachine`：创建流程状态。
- `OnboardingValidation`：客户端轻校验。
- `OnboardingPresenter`：把状态转成展示文案，并把草稿转成 `player.create` 请求。
- `PlayerHomeController`：已创建球员的最小展示入口。

## 8. 验收口径

- 用户可使用默认值直接创建，不懂球也能完成。
- 创建请求映射到 Player 合同，不新增后端字段。
- 模板属性有差异，但没有明显“最强模板”暗示。
- 创建失败展示第一条可理解错误。
