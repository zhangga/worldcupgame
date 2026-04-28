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
