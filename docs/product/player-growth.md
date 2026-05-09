# 球员养成与资源分配

更新日期：2026-05-09
范围：M03 Settlement Reveal + Reward Claim UI、M04 Minimal Inventory + Equipment Display、T10 Player Growth + Resource Allocation
阶段：MVP 功能完成与测试

## 1. 目标

M03 衔接 T09 的结算领奖结果，让用户能先看到赛后 pending reward，领取 `training_point` 后刷新 inventory，再把训练点分配到单主角的 5 项属性，并在满足阈值时触发段位变化。

阶段 1 只要求跑通闭环：

- 赛后奖励列表展示待领取奖励。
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

## 5. 赛后奖励与领取

客户端通过 `settlement.listMine({})` 获取当前用户的结算与奖励：

```ts
{
  settlements,
  rewards
}
```

M03 UI 以 `rewards` 为领奖主数据源：

- `status === "pending"`：展示在“待领取奖励”列表。
- `status === "claimed"`：展示为“已领取”记录。
- `items` 中的 `training_point` 展示为“训练点 +N”。

点击领取时调用：

```ts
api.settlement.claim({
  rewardId
})
```

领取成功返回：

```ts
{
  reward,
  inventory
}
```

客户端用返回的 `inventory` 立即刷新球员主页和资源分配区域。重复领取返回：

```text
REWARD_ALREADY_CLAIMED
```

展示文案为“奖励已领取”。其他领奖错误文案：

| 错误码 | 展示文案 |
| --- | --- |
| `REWARD_ALREADY_CLAIMED` | 奖励已领取 |
| `SETTLEMENT_NOT_READY` | 奖励尚不可领取 |
| `INVENTORY_NOT_FOUND` | 库存不存在 |
| `AUTH_REQUIRED` | 请先登录 |

MockApiClient 在创建球员后提供 1 条 pending reward，奖励为 `training_point +18`，用于本地跑通“领奖 -> 刷新训练点 -> 升级”。

## 6. player.upgrade 返回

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

## 7. 客户端展示

客户端新增赛后领奖 view model：

- 展示待领取奖励数量。
- 展示每条 pending/claimed reward 的资源摘要。
- 点击“领取奖励”后调用 `settlement.claim({ rewardId })`。
- 领取成功后展示领取结果，并刷新 inventory。
- 领取成功后保持在球员主页，同时让资源分配区域使用新 inventory，可直接升级属性。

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

## 8. 晋升动画占位

T10 不做最终动效。若 `promoted === true`，客户端只触发：

```text
player_growth_promotion_placeholder
```

事件 payload 包含旧段位、新段位、本次消耗训练点和占位特效 ID。后续接正式动画时监听该事件即可。

## 9. 美术占位

对齐 O03，缺正式图时不阻塞功能：

- 属性图标使用 `placeholder_attribute_icon`。
- 训练点徽章使用 `placeholder_training_point_badge`。
- 晋升特效使用 `placeholder_promotion_fx`。
- 装备图标使用 `placeholder_equipment_icon`，覆盖 `boots_basic`、`guard_basic`、`gloves_basic`。

阶段 1 验收只要求不出现空白或破图。正式属性图标、段位徽章和晋升动画进入后续美术替换。

## 10. 最小外观与装备展示

M04 在球员主页增加只读展示，不接付费、不新增商店、不做换装：

- 当前发型：读取 `player.appearance.hairId`，映射为选角发型文案；缺失时展示“默认发型占位”。
- 当前队服色：读取 `player.appearance.uniformColorId`，展示色名和 hex；缺失时展示“默认队服色占位”。
- 基础装备：优先展示 `inventory.itemIds` 中的 `boots_basic`、`guard_basic`、`gloves_basic`，每项都使用统一装备占位图标 ID。
- 装备券：若 `inventory.balances.equipment_token` 大于 0，展示“装备券 N”；没有 itemIds 但有装备券时，仍展示统一占位，不出现空白。

MockApiClient 创建球员后默认给：

```ts
itemIds: ["boots_basic", "guard_basic", "gloves_basic"]
balances.equipment_token: 1
```

这只用于本地展示和后续掉落/装备任务衔接，不影响属性、段位、预测或结算公平性。

## 11. 手动验证步骤

1. 使用 mock API 完成创建球员后进入球员主页。
2. 点击“刷新奖励”，确认出现 1 条待领取奖励：`训练点 +18`。
3. 点击“领取奖励”，确认训练点余额刷新为 18，奖励列表变为已领取。
4. 再次领取同一 reward 或通过重复领取测试触发 `REWARD_ALREADY_CLAIMED`，确认展示“奖励已领取”。
5. 点击任一属性升级，确认训练点扣减、属性增加。
6. 使用接近阈值的假数据，确认升级后触发 `player_growth_promotion_placeholder`。
7. 使用训练点不足的假数据，确认返回并展示 `INSUFFICIENT_RESOURCE`。
8. 确认球员主页显示当前发型、队服色、`boots_basic`、`guard_basic`、`gloves_basic` 和装备券占位。
