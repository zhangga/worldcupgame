# settlement 云函数

职责：

- `settlement.listMine`：读取当前用户结算记录和待领奖励。
- `settlement.claim`：领取 pending reward，并更新本地 POC inventory。
- `settlement.settleMatch`：后端或 admin 触发的单场比赛结算入口。T09 POC 会判定预测、生成 settlement 和 pending reward。
- `settlement.enqueue`：`settlement.settleMatch` 别名。

写入集合：

- `settlements`
- `rewards`
- `inventories`
- `predictions`
- `matches`

事务要求：

- `settlement.settleMatch` 使用 `idempotencyKey` 防重复结算。
- `settlement.claim` 必须防止重复领奖。
- T09 POC 使用内存 `settlements`、`rewards`、`inventories` 跑通闭环；正式 CloudBase 实现需要事务和唯一索引。
