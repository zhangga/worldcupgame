# 球员养成与资源分配

更新日期：2026-05-08
范围：T10 Player Growth + Resource Allocation
阶段：阶段 1 主循环 MVP

## 1. 目标

T10 衔接 T09 的结算领奖结果，让用户领取 `training_point` 后，可以把训练点分配到单主角的 5 项属性，并在满足阈值时触发段位变化。

阶段 1 只要求跑通闭环：

- 领取奖励后库存中有 `training_point`。
- 用户选择 5 项属性之一升级。
- 服务端校验资源余额和升级成本。
- 服务端扣训练点、加属性、重算 `rankScore` 和 `rank`。
- 客户端展示升级结果；若晋升，只触发占位事件，不做最终动效。

## 2. 属性

5 项属性沿用 shared 口径：

| 字段 | 展示名 | 阶段 1 用途 |
| --- | --- | --- |
| `attack` | 进攻 | 成长展示 |
| `defense` | 防守 | 成长展示 |
| `technique` | 技术 | 成长展示 |
| `stamina` | 体能 | 成长展示 |
| `mentality` | 心态 | 成长展示 |

阶段 1 不引入技能、位置克制、实时 PK 加成。属性只用于可见成长和段位阈值。

## 3. 升级成本

单项属性默认每次升 1 级。成本公式沿用 `packages/shared/src/rules/upgrade-cost.ts`：

```ts
5 + Math.floor(currentValue / 10) * 3
```

多级升级的成本是逐级累加。T10 客户端控制器只暴露单级升级方法；后续若做“一键分配”，仍应走同一服务端校验。

服务端必须校验：

- `playerId` 属于当前登录用户。
- `attribute` 必须是 5 项属性之一。
- `levels` 为 1-99 的整数，T10 默认 1。
- 升级后属性不得超过 99。
- `inventory.balances.training_point` 必须大于或等于升级成本。

资源不足返回：

```text
INSUFFICIENT_RESOURCE
```

## 4. 段位

段位仍使用 shared 阈值：

| 字段 | 展示名 | 最小 rankScore | 最小五项总属性 |
| --- | --- | ---: | ---: |
| `training_camp` | 训练营 | 0 | 0 |
| `reserve` | 预备队 | 300 | 80 |
| `starter` | 主力 | 800 | 120 |
| `core` | 核心 | 1600 | 170 |
| `legend` | 传奇 | 3000 | 230 |
| `king` | 球王 | 5000 | 300 |

T10 POC 中，`rankScore` 按本次消耗的训练点累加：

```text
newRankScore = oldRankScore + spentTrainingPoints
```

然后用 `newRankScore` 和升级后的五项属性总和重算 `newRank`。这让“领奖 -> 分配训练点 -> 属性/段位变化”可以在假数据中跑通。后续若引入单独 `rank_score` 资源，应在 shared 和云函数中统一调整，不由客户端自行换算。

## 5. player.upgrade 返回

`player.upgrade` 成功返回：

```ts
{
  player,
  inventory,
  oldRank,
  newRank,
  oldRankScore,
  newRankScore,
  oldAttributes,
  newAttributes,
  spentTrainingPoints,
  promoted
}
```

其中：

- `inventory.balances.training_point` 已扣除本次成本。
- `newAttributes[attribute]` 已增加 `levels`。
- `player.rank` 与 `player.rankScore` 已更新。
- `promoted` 只表示本次 `oldRank !== newRank`，不负责播放动效。

## 6. 客户端展示

客户端新增资源分配 view model：

- 展示当前训练点余额。
- 展示 5 项属性当前值、下一级值、升级成本。
- 根据余额给出“升级”或“训练点不足”状态。
- 使用占位资产 ID 表达属性图标和晋升特效占位。

最小控制器：

- `upgradeAttack`
- `upgradeDefense`
- `upgradeTechnique`
- `upgradeStamina`
- `upgradeMentality`

控制器调用 `api.player.upgrade`，成功后用返回的 `player` 和 `inventory` 刷新页面。错误码映射：

| 错误码 | 展示文案 |
| --- | --- |
| `INSUFFICIENT_RESOURCE` | 训练点不足 |
| `ATTRIBUTE_INVALID` | 属性不符合规则 |
| `PLAYER_NOT_FOUND` | 球员不存在 |

## 7. 晋升动画占位

T10 不做最终动效。若 `promoted === true`，客户端只触发：

```text
player_growth_promotion_placeholder
```

事件 payload 包含旧段位、新段位、本次消耗训练点和占位特效 ID。后续接正式动画时监听该事件即可。

## 8. 美术占位

对齐 O03，缺正式图时不阻塞功能：

- 属性图标使用 `placeholder_attribute_icon`。
- 训练点徽章使用 `placeholder_training_point_badge`。
- 晋升特效使用 `placeholder_promotion_fx`。

阶段 1 验收只要求不出现空白或破图。正式属性图标、段位徽章和晋升动画进入后续美术替换。

## 9. 手动验证步骤

1. 使用 T09 结算并领取奖励，确认库存增加 `training_point`。
2. 打开球员主页或资源分配入口，确认训练点余额展示正确。
3. 点击任一属性升级，确认训练点扣减、属性增加。
4. 使用接近阈值的假数据，确认升级后触发 `player_growth_promotion_placeholder`。
5. 使用训练点不足的假数据，确认返回并展示 `INSUFFICIENT_RESOURCE`。
