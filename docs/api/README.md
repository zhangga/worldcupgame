# API 文档

本目录记录 CloudBase 云函数接口、通用响应格式、错误码、权限边界和前后端合同。

阶段 0B 约定：

- T02 负责补齐 CloudBase 数据模型与函数合同。
- T04 及后续任务可以在接口合同基础上补充 POC 或 mock 行为。
- 影响预测提交、锁盘、结算、领奖、升级、支付、广告奖励的接口必须以后端合同为准。

建议文档：

- `cloud-functions.md`：云函数请求、响应、错误码和权限边界。
- `errors.md`：跨端通用错误码说明。
- `mock-contracts.md`：客户端 mock 与后端合同的对应关系。

通用响应格式以后续 T02 定稿为准，当前占位口径为：

```ts
type ApiResponse<T> = {
  ok: boolean
  data?: T
  errorCode?: string
  message?: string
  requestId: string
}
```
