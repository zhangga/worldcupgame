# prediction 云函数

职责：

- `prediction.submit`：提交 L1/L2/L3/SUPER 预测。
- `prediction.listMine`：查询当前用户预测列表。
- `prediction.getMineForMatch`：查询当前用户对单场比赛的预测。

写入集合：

- `predictions`

关键规则：

- 锁盘判断以服务端时间和 `matches.lockAt` 为准。
- 同一 `userId + matchId + level` 重复提交直接拒绝。
