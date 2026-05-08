# admin 云函数

职责：

- `admin.setMatchResult`：内部测试和运营后台录入假比赛最终结果。

写入集合：

- `matches`

关键规则：

- 当前 POC 使用 `__mockAdmin: true`、`context.ADMIN === true` 或 `context.role === "admin"` 作为管理员权限占位。
- 普通客户端不能调用，未带管理员权限返回 `AUTH_REQUIRED`。
- 同一结果重复录入保持幂等。
- 已录入结果后提交不同结果返回 `MATCH_RESULT_CONFLICT`，后续需人工确认覆盖策略。
- 不录入官方 MVP/POTM 字段。
