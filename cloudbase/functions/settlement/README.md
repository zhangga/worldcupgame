# settlement 云函数

职责：

- `settlement.listMine`：读取当前用户结算记录和待领奖励。
- `settlement.claim`：领取奖励，原子更新 `rewards` 与 `inventories`。
- `settlement.settleMatch`：后端或 admin 触发的单场比赛结算入口。T08 POC 只生成待处理预测列表，不做判定和发奖。
- `settlement.enqueue`：T08 POC 的 `settlement.settleMatch` 别名。

写入集合：

- `settlements`
- `rewards`
- `inventories`
- `predictions`
- `matches`

事务要求：

- `settlement.settleMatch` 使用 `idempotencyKey` 防重复结算。
- `settlement.claim` 必须防止重复领奖。
- T08 POC 使用内存 `settlementJobs` 保持重复触发幂等；真正的 `settlements`、`rewards` 写入留给 T09。
