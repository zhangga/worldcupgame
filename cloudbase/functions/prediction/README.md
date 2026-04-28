# prediction 云函数

职责：

- `prediction.submit`：提交预测。T04 POC 仅实现 L1。
- `prediction.listMine`：查询当前用户预测列表。
- `prediction.getMineForMatch`：查询当前用户对单场比赛的预测。

写入集合：

- `predictions`

关键规则：

- 锁盘判断以服务端时间和 `matches.lockAt` 为准。
- 同一 `userId + matchId + level` 重复提交直接拒绝。

## T04 POC

当前 `index.js` 只允许：

```json
{
  "action": "submit",
  "matchId": "match_mock_001",
  "playerId": "player_t04_user",
  "level": "L1",
  "pick": {
    "level": "L1",
    "outcome": "home_win"
  }
}
```

可选 `outcome` 为 `home_win`、`draw`、`away_win`。

本地测试可传 `__mockOpenid` 模拟登录用户。正式环境必须从 CloudBase/微信上下文解析 openid。
