# 领域模型 v0

创建日期：2026-04-28
适用任务：T01 Shared 类型与核心规则 v0
代码入口：`packages/shared/src/index.ts`

## 1. 范围

本模型只覆盖阶段 1 主循环：

```text
User -> Player -> Match -> Prediction -> Settlement -> Reward -> Inventory
```

同时保留轻量 `Team`，用于后续微信群入口、群预测或战队排行的最小承载。T01 不引入技能系统、2v2 搭档、支付权益、广告奖励校验或真实数据源适配。

## 2. 对象关系

### User

`User` 是微信登录后的账号主体，使用 `openid` 作为微信侧身份锚点。一个用户阶段 1 默认只绑定一个主角球员，通过 `playerId` 关联 `Player`。`currentTeamId` 仅作为后续战队或群入口的轻量关联，不表达复杂队伍玩法。

### Player

`Player` 是核心养成对象。阶段 1 采用单主角模型，包含：

- `templateId`：创建时选择的球员模板。
- `appearance`：发型、队服色、国家/地区等轻量外观配置。
- `attributes`：五项属性，当前固定为进攻、防守、技术、体能、心态。
- `rank` 与 `rankScore`：段位展示与晋升计算字段。
- `totalTrainingPointsSpent`：便于后续数值调参和异常排查。

段位顺序固定为：训练营、预备队、主力、核心、传奇、球王。

### Match

`Match` 是预测和结算的比赛源。阶段 1 可以由 mock 或手工录入产生，字段已预留 `source` 以便 T02/O02 对接真实数据源。关键时间字段：

- `kickoffAt`：比赛开赛时间。
- `lockAt`：预测锁盘时间，默认口径为开赛前 15 分钟。

客户端只能展示 `Match` 状态，不能自行决定锁盘是否通过。

### Prediction

`Prediction` 记录用户对单场比赛的一次预测。阶段 1 支持四个层级：

- `L1`：胜平负。
- `L2`：胜平负 + 比分。
- `L3`：胜平负 + 比分 + 特殊事件。
- `SUPER`：神预测，使用 L3 结构并允许补充 `confidenceTag`。

重复提交采用何种策略由 T02/T04 的云函数合同定稿。shared 只定义数据结构和输入校验。

### Settlement

`Settlement` 表示某条预测的结算结果。它必须包含 `idempotencyKey`，用于服务端确保重复结算不会重复发奖。结算状态不由客户端写入。

### Reward

`Reward` 是奖励发放记录，来源可以是预测结算、初始赠送或后台调整。奖励内容统一为 `RewardItem`：

- `resource`：训练点、金币、段位积分、装备券。
- `inventory_item`：装备或外观道具。

当前奖励计算是占位规则，数值只用于阶段 1 MVP 跑通闭环。

### Inventory

`Inventory` 记录用户资源余额和物品。训练点消耗、奖励入账、装备状态都应由后端原子更新，客户端只展示结果。

### Team

`Team` 是阶段 1 的轻量战队模型，只包含名称、拥有者、成员和邀请码。它不是 2v2 搭档系统，也不承载复杂群排行规则。

## 3. 后端为准原则

以下逻辑以后端和 shared 规则为准，客户端不得自行判定最终结果：

- 预测锁盘：以服务端时间和 `match.lockAt` 判断。
- 预测结算：以服务端保存的比赛结果和 `Prediction.pick` 判断。
- 奖励发放：以 `Settlement.idempotencyKey` 防重复。
- 资源扣减：属性升级必须由服务端检查库存并原子扣减。
- 段位晋升：使用 `rankScore` 和五项属性总和共同判断。

客户端可以使用 shared 函数进行展示预估，但最终落库和奖励以 CloudBase 云函数返回为准。

## 4. shared 文件边界

```text
packages/shared/src/types/       # User、Player、Match、Prediction、Reward、Settlement、Inventory、Team
packages/shared/src/constants/   # 段位、属性名、预测层级、比赛阶段、错误码、资源类型
packages/shared/src/rules/       # 段位阈值、初始模板属性、奖励占位、升级成本占位
packages/shared/src/schemas/     # 创建球员、提交预测、升级属性输入校验
```

导入入口统一为：

```ts
import { Player, validateCreatePlayerInput } from "@worldcupgame/shared";
```

## 5. 尚未定稿字段

这些字段已保留最小结构，但需要后续任务定稿：

- `Match.source.provider` 与真实数据源字段映射：等待 O02/T02。
- `Prediction` 重复提交策略：覆盖还是拒绝，等待 T04/T02。
- `L3` 特殊事件可用性：依赖数据源是否稳定提供点球、红牌、绝平等事件。
- `SUPER` 神预测的产品规则：当前沿用 L3 结构加 `confidenceTag`。
- `Reward` 数值：当前仅为阶段 1 占位，需要 T09 调整。
- `PlayerRankDefinition` 的 `minRankScore` 与 `minOverallAttributes`：当前为可跑通的草案阈值，需要内部试玩后校准。
- `Team` 与微信群关系：当前只保留轻量战队字段，等待社交功能方案。
