# match 云函数

职责：

- `match.getToday`：读取今日赛程。
- `match.getDetail`：读取单场比赛详情。
- `match.listByDate`：按日期读取赛程。

读取集合：

- `matches`

写入边界：

- 普通客户端函数不写入比赛结果。
- 赛事同步、结果录入和状态推进由后续 admin 或同步任务负责。

## T04 POC

当前 `index.js` 使用 `tools/seed/mock-matches.json` 的假赛程，并按“单模块函数 + action”路由：

- `action: "getToday"`：按 `timezone` 读取服务端当日赛程。
- `action: "listByDate"`：按 `YYYY-MM-DD` 读取赛程。
- `action: "getDetail"`：读取比赛详情和当前用户已提交预测。

本地测试可传 `__mockNow` 固定服务端时间。正式环境不得信任客户端时间。
