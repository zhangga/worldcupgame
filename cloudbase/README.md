# CloudBase Backend

本目录承载 CloudBase 云函数、数据库、触发器和后端部署说明。

T02 只建立数据模型与函数合同，不实现完整业务逻辑。后续任务应在各自函数目录内补充实现，并保持接口与 `docs/api/cloud-functions.md` 一致。

## 目录

```text
cloudbase/
  database/
    collections.md              # 集合字段、索引、权限边界
  functions/
    auth/                       # 登录与用户资料
    player/                     # 球员创建、读取、升级
    prediction/                 # 预测提交与查询
    match/                      # 赛程读取与比赛详情
    settlement/                 # 结算查询与领奖
```

## 后端原则

- 关键写操作必须走云函数，不允许客户端直写关键集合。
- 预测锁盘使用服务端时间判断，规则为 `kickoffAt - 15min`。
- 结算和领奖必须幂等，重复触发不能重复发奖。
- 云函数统一返回 `ApiResponse<T>`，格式见 `docs/api/cloud-functions.md`。
