# Cloud Functions

T02 仅定义函数目录和合同，不实现完整业务逻辑。

函数目录：

- `auth/`：登录、资料读取和资料更新。
- `player/`：球员创建、读取、升级。
- `prediction/`：预测提交和本人预测查询。
- `match/`：今日赛程和比赛详情。
- `settlement/`：本人结算查询、领奖、后端结算入口。
- `_shared/`：M05 起提供可替换 store、库存入账等后端公共边界。

通用要求：

- 所有函数返回 `ApiResponse<T>`。
- 所有函数生成并返回 `requestId`。
- 写操作必须校验 openid/userId 归属关系。
- 影响奖励、资源、段位、结算的写操作必须具备幂等或事务保护。

M05 store 模式：

- 本地 POC 默认使用 memory store，现有 `tools/seed/*.test.mjs` 不需要 CloudBase 凭据。
- dev/staging 使用 `M05_STORE_MODE=cloudbase` 或事件 `__store: "cloudbase"` 切到真实集合。
- CloudBase smoke：`M05_STORE_MODE=cloudbase TCB_ENV=<env> node cloudbase/functions/m05-cloudbase-smoke.test.mjs`。
