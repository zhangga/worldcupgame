# match 云函数

职责：

- `match.getToday`：读取今日赛程。
- `match.getDetail`：读取单场比赛详情。
- `match.listByDate`：按日期读取赛程。
- `match.syncFixtures`：系统/admin 同步外部赛事 fixture 到 `matches`。

读取集合：

- `matches`

写入边界：

- 普通客户端函数不写入比赛结果。
- 赛事同步只能由系统/admin 调用 `syncFixtures`。
- 人工结果录入和状态推进仍由 admin 负责。

## T04 POC

当前 `index.js` 使用 `tools/seed/mock-matches.json` 的假赛程，并按“单模块函数 + action”路由：

- `action: "getToday"`：按 `timezone` 读取服务端当日赛程。
- `action: "listByDate"`：按 `YYYY-MM-DD` 读取赛程。
- `action: "getDetail"`：读取比赛详情和当前用户已提交预测。

本地测试可传 `__mockNow` 固定服务端时间。正式环境不得信任客户端时间。

## M07 Fixture Sync

`syncFixtures` 支持：

- `provider: "api_football"`：主源 API-Football/API-SPORTS fixture 响应。
- `provider: "football_data_org"`：备源 football-data.org match 响应。

请求示例：

```js
{
  __mockSystem: true,
  action: "syncFixtures",
  provider: "api_football",
  fixtures: []
}
```

同步规则：

- 稳定 match id 为 `${provider}_${sourceMatchId}`。
- `lockAt` 由 `kickoffAt - 15min` 服务端计算。
- API-Football 写 `source.provider = "api_football"`。
- football-data.org 写 `source.provider = "backup"` 且 `source.sourceName = "football_data_org"`。
- 完赛且比分、事件字段完整时写入 `score` 和 `result.specialEvents`。
- MVP/POTM 或评分字段不进入 `specialEvents`，不会触发自动结算。
- 完赛但比分/事件/阶段字段缺失时写 `status = "needs_review"`、`needsManualReview = true`，现有 settlement 不会自动发奖。

本地 fixture 回放：

```bash
node tools/seed/m07-fixture-replay.test.mjs
```
