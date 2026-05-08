# prediction 云函数

职责：

- `prediction.submit`：提交 L1/L2/L3/SUPER 预测。T06A POC 仅做提交校验，不做结算。
- `prediction.listMine`：查询当前用户预测列表。
- `prediction.getMineForMatch`：查询当前用户对单场比赛的预测。

写入集合：

- `predictions`

关键规则：

- 锁盘判断以服务端时间和 `matches.lockAt` 为准。
- 同一 `userId + matchId + level` 重复提交直接拒绝。
- L2/L3/SUPER 的比分必须是 0-20 整数，且 `outcome` 必须与比分一致。
- L3/SUPER 默认只接受 `clean_sheet`、`red_card`、`late_goal`。
- `penalty_awarded`、`comeback`、`no_special_event` 默认 feature flag 关闭；MVP/POTM 不属于合法事件。

## T06A POC

当前 `index.js` 允许：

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

以及：

```json
{
  "action": "submit",
  "matchId": "match_mock_001",
  "playerId": "player_t06a_user",
  "level": "SUPER",
  "pick": {
    "level": "SUPER",
    "outcome": "away_win",
    "homeScore": 0,
    "awayScore": 2,
    "specialEvent": "late_goal",
    "confidenceTag": "last_10_minutes"
  }
}
```

可选 `outcome` 为 `home_win`、`draw`、`away_win`。

本地测试可传 `__mockOpenid` 模拟登录用户。正式环境必须从 CloudBase/微信上下文解析 openid。
