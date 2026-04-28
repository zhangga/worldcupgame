# settlement 云函数

职责：

- `settlement.listMine`：读取当前用户结算记录和待领奖励。
- `settlement.claim`：领取奖励，原子更新 `rewards` 与 `inventories`。
- `settlement.settleMatch`：后端或 admin 触发的单场比赛结算入口。

写入集合：

- `settlements`
- `rewards`
- `inventories`
- `predictions`
- `matches`

事务要求：

- `settlement.settleMatch` 使用 `idempotencyKey` 防重复结算。
- `settlement.claim` 必须防止重复领奖。
