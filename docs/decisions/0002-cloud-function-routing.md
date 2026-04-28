# 0002 CloudBase 云函数路由方式

日期：2026-04-28

## 状态

Accepted

## 背景

T02 的接口合同允许两种落地方式：

- 按模块建云函数，例如 `auth`、`player`、`match`，请求体里带 `action`。
- 按 action 建独立云函数，例如 `authLogin`、`playerCreate`。

T03 客户端启动骨架已经按模块函数调用，例如：

```ts
wx.cloud.callFunction({
  name: "auth",
  data: {
    action: "login",
    ...request,
  },
})
```

阶段 0B 和阶段 1 的重点是快速跑通主循环，函数数量不宜过早膨胀。

## 决策

阶段 0B 和阶段 1 采用“单模块函数 + action”方式：

- `auth`：`login`、`getProfile`、`upsertProfile`
- `player`：`create`、`getMine`、`upgrade`、`equip`
- `match`：`getToday`、`getDetail`
- `prediction`：`submit`、`listMine`
- `settlement`：`listMine`、`claim`

客户端保持 `name: moduleName`，请求体带 `action`。

## 原因

- 与 T03 当前 `CloudBaseApiClient` 保持一致，不需要额外改客户端调用层。
- 减少阶段 0B/1 云函数目录和部署配置数量。
- 便于在模块内复用鉴权、参数校验、错误包装和日志。
- 后续如果某个 action 出现高并发或权限隔离需求，可以拆成独立函数，不改变客户端 API interface，只调整 `CloudBaseApiClient.call()` 映射。

## 约束

- 每个模块函数内部必须显式白名单校验 `action`。
- 管理员、定时任务、支付/广告回调等高权限入口后续应单独评估，不默认混入普通客户端模块函数。
- 普通客户端请求不得传入 openid，身份仍以后端运行上下文为准。

