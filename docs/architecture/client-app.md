# 客户端架构与启动流 v0

创建日期：2026-04-28
适用任务：T03 Cocos 客户端启动流骨架
工程：Cocos Creator 3.8.x + TypeScript

## 1. 目标

T03 的目标是给后续 T05 选角、T07 赛程和预测 UI 提供稳定入口，不在客户端写死结算、奖励或锁盘规则。当前交付以 mock API 跑通启动状态为主，真实 CloudBase 接入保留同名接口。

## 2. 目录边界

```text
client/assets/scripts/
  app/
    AppBootstrap.ts       # Cocos 启动组件，负责初始化平台、API、首屏状态
    AppRouter.ts          # 路由状态和 post-login 路由选择
    AppState.ts           # 全局启动态、用户、球员、赛程、错误态
    AppFeedback.ts        # API envelope 到展示错误的转换
  services/
    api/
      ApiTypes.ts         # 客户端 DTO，字段跟 shared/API 合同对齐
      ApiClient.ts        # typed API client interface
      MockApiClient.ts    # 本地 mock，实现 T02 建议的最小接口
      CloudBaseApiClient.ts
      createApiClient.ts
    platform/
      PlatformAdapter.ts
      CocosPlatformAdapter.ts
      createPlatformAdapter.ts
  features/
    onboarding/
      OnboardingEntry.ts
    match/
      MatchCenterEntry.ts
```

## 3. 启动流程

```text
Cocos Scene
  -> AppBootstrap.start()
  -> createPlatformAdapter()
  -> platform.init()
  -> platform.login()
  -> api.auth.login()
  -> api.auth.getProfile()
  -> api.match.getToday()
  -> onboardingCompleted ? match_center : onboarding
  -> render loading / route / error labels
```

`AppBootstrap.useMockApi` 默认开启，所以 CloudBase 未就绪时也可以在 Cocos Preview 中跑启动流。关闭 `useMockApi` 后会走 `CloudBaseApiClient`，默认按单模块云函数 + `action` 字段调用，例如 `name: "auth", data: { action: "login" }`。如果 T02 后续决定每个 action 独立云函数，只需要替换 `CloudBaseApiClient.call()` 的映射。

## 4. Mock API 范围

`MockApiClient` 已保留统一 envelope：

```ts
type ApiResponse<T> = {
  ok: boolean
  data?: T
  errorCode?: string
  message?: string
  requestId: string
}
```

已实现接口：

- `auth.login`
- `auth.getProfile`
- `player.create`
- `player.getMine`
- `match.getToday`
- `match.getDetail`
- `prediction.submit`
- `prediction.listMine`
- `settlement.listMine`
- `settlement.claim`

mock 中的预测重复提交策略与 T02 一致：同一用户、同一比赛、同一层级重复提交返回 `PREDICTION_DUPLICATE`。锁盘判断使用 `match.lockAt`，但最终上线仍以后端服务端时间为准。

## 5. 平台适配

`CocosPlatformAdapter` 只封装运行环境差异：

- 微信小游戏环境：使用 `wx.login`、`wx.getLaunchOptionsSync`、`wx.showToast`、`wx.shareAppMessage`。
- Cocos Preview 或浏览器环境：返回 mock 登录态，并把 toast/share 输出到 console。

客户端不得信任本地 openid。真实用户身份仍由 CloudBase/微信上下文解析。

## 6. Cocos 打开与预览

1. 用 Cocos Creator 3.8.x 打开 `client/`。
2. 如果编辑器提示刷新资产，确认刷新，让 Cocos 为新增脚本生成 `.meta`。
3. 创建或打开一个 2D 场景。
4. 添加 `Canvas`，在 Canvas 下添加空节点 `AppBootstrap`。
5. 给该节点挂载 `assets/scripts/app/AppBootstrap.ts`。
6. 直接 Preview。没有手动绑定 Label 时，组件会自动创建标题、状态和路由三行文本。

当前工程由 Empty(2D) 模板创建，脚本骨架已经可导入；场景文件和最终 UI 编排留给 T05/T07。

## 7. 后续接入点

- T05 选角：调用 `api.player.create()`，完成后把 route 切到 `match_center`。
- T07 赛程与预测：读取 `api.match.getToday()`、`api.match.getDetail()`，用 `api.prediction.submit()` 提交 L1/L2/L3。
- 阶段 1 埋点：可在 `AppBootstrap.bootstrap()`、API client 和 route 切换处补 telemetry。

## 8. 验收方式

- 人工：Cocos Creator 打开 `client/`，挂载 `AppBootstrap` 后能看到启动页文本。
- 静态：在仓库根目录运行 TypeScript 检查或使用 Cocos Preview 编译脚本。
- 边界：本任务只修改 `client/` 与本文件，不修改 `cloudbase/` 和 `packages/shared/`。
