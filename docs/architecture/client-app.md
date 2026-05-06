# 客户端架构与启动流 v0

创建日期：2026-04-28
适用任务：T03 Cocos 客户端启动流骨架、T05A Client Scene Wiring
工程：Cocos Creator 3.8.x + TypeScript

## 1. 目标

T03 的目标是给后续 T05 选角、T07 赛程和预测 UI 提供稳定入口，不在客户端写死结算、奖励或锁盘规则。当前交付以 mock API 跑通启动状态为主，真实 CloudBase 接入保留同名接口。

## 2. 目录边界

```text
client/assets/scripts/
  app/
    AppBootstrap.ts       # Cocos 启动组件，负责初始化平台、API、全局状态和场景路由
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
      OnboardingController.ts # 选角 UI 控制器，由 AppBootstrap 注入 ApiClient
      OnboardingEntry.ts
    match/
      MatchCenterEntry.ts     # 赛程中心入口，由 AppBootstrap 注入状态快照
    player/
      PlayerHomeController.ts # 玩家主页入口，由 AppBootstrap 注入状态快照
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
  -> onboardingCompleted ? defaultReadyRoute : onboarding
  -> AppBootstrap 根据 route 显隐 OnboardingRoot / MatchCenterRoot / PlayerHomeRoot
  -> AppBootstrap 向页面控制器注入同一个 ApiClient 和 AppState 快照
```

`AppBootstrap.useMockApi` 默认开启，所以 CloudBase 未就绪时也可以在 Cocos Preview 中跑启动流。关闭 `useMockApi` 后会走 `CloudBaseApiClient`，默认按单模块云函数 + `action` 字段调用，例如 `name: "auth", data: { action: "login" }`。如果 T02 后续决定每个 action 独立云函数，只需要替换 `CloudBaseApiClient.call()` 的映射。

`AppBootstrap.defaultReadyRoute` 默认为 `match_center`。如果阶段 1 想让已创建球员的用户先看主页，可在 Inspector 中改为 `player_home`；新用户仍固定进入 `onboarding`。

## 4. T05A 场景挂载与路由

T05A 后，客户端只允许 `AppBootstrap` 创建长期 `ApiClient`。页面控制器不能再各自创建 mock store 或 mock client：

- `OnboardingController.configure({ api, onCompleted })` 接收 App 层注入的 `ApiClient`。提交 `player.create` 成功后，把 `player` 和 `inventory` 回传给 `AppBootstrap`，由 App 层更新 `AppStore` 并导航到 `defaultReadyRoute`。
- `MatchCenterEntry.configure({ api, onOpenPlayerHome })` 共享同一个 `ApiClient`，当前只展示 App 层传入的今日赛程状态，后续 T07A 可继续用同一注入点读取详情和提交预测。
- `PlayerHomeController.configure({ api, onOpenMatchCenter })` 共享同一个 `ApiClient`，当前展示 App 层传入的球员和资源状态。

推荐 Cocos 节点结构：

```text
Canvas
  AppBootstrap              # 挂 AppBootstrap.ts
  OnboardingRoot            # 挂 OnboardingController.ts
  MatchCenterRoot           # 挂 MatchCenterEntry.ts
  PlayerHomeRoot            # 挂 PlayerHomeController.ts
```

`AppBootstrap` 的 route 显隐规则：

- `route.name === "onboarding"`：仅 `OnboardingRoot.active = true`。
- `route.name === "match_center"`：仅 `MatchCenterRoot.active = true`。
- `route.name === "player_home"`：仅 `PlayerHomeRoot.active = true`。
- `boot`、`error` 或其他暂未实现 route：三个 feature root 都隐藏，只保留启动状态文字。

挂载方式二选一：

1. 在 Inspector 里手动把 `onboardingRoot`、`matchCenterRoot`、`playerHomeRoot` 以及三个 controller 字段拖到 `AppBootstrap`。
2. 按上面的节点名放在 `AppBootstrap` 同级或子级，运行时会自动查找 `OnboardingRoot`、`MatchCenterRoot`、`PlayerHomeRoot` 并读取对应组件。

## 5. Mock API 范围

`MockApiClient` 的实例由 `AppBootstrap` 统一创建并注入页面。这样新手创建球员后，mock 内存里的 `user/player/inventory` 状态会留在同一个 client 实例中，后续进入赛程或主页不会丢失。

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

## 6. 平台适配

`CocosPlatformAdapter` 只封装运行环境差异：

- 微信小游戏环境：使用 `wx.login`、`wx.getLaunchOptionsSync`、`wx.showToast`、`wx.shareAppMessage`。
- Cocos Preview 或浏览器环境：返回 mock 登录态，并把 toast/share 输出到 console。

客户端不得信任本地 openid。真实用户身份仍由 CloudBase/微信上下文解析。

## 7. Cocos 打开与预览

1. 用 Cocos Creator 3.8.x 打开 `client/`。
2. 如果编辑器提示刷新资产，确认刷新，让 Cocos 为新增脚本生成 `.meta`。
3. 创建或打开一个 2D 场景。
4. 添加 `Canvas`，在 Canvas 下添加空节点 `AppBootstrap`、`OnboardingRoot`、`MatchCenterRoot`、`PlayerHomeRoot`。
5. 给 `AppBootstrap` 节点挂载 `assets/scripts/app/AppBootstrap.ts`。
6. 给 `OnboardingRoot` 挂载 `assets/scripts/features/onboarding/OnboardingController.ts`，给 `MatchCenterRoot` 挂载 `assets/scripts/features/match/MatchCenterEntry.ts`，给 `PlayerHomeRoot` 挂载 `assets/scripts/features/player/PlayerHomeController.ts`。
7. 可选：给每个控制器绑定 Label/EditBox；没有绑定时，`AppBootstrap` 仍会自动创建标题、状态和路由三行兜底文本。
8. 直接 Preview，`useMockApi = true` 时新用户应进入 `onboarding`，`OnboardingRoot` active，其余两个 feature root inactive。
9. 在选角 UI 触发 `OnboardingController.submit()` 后，mock `player.create` 成功，route 应切到 `match_center` 或 Inspector 中配置的 `player_home`。
10. 如果要模拟已有球员回流，建议临时接真实/预置 profile 响应；当 `auth.login` 或 `auth.getProfile` 表示已有球员时，应直接进入 `defaultReadyRoute`。`retryBootstrap()` 会重新创建 API client，主要用于失败重试，不用于保留 mock 内存态。

当前 `client/assets/scenes/Main.scene` 已创建并保存；Canvas 下已有 `AppBootstrap`、`OnboardingRoot`、`MatchCenterRoot`、`PlayerHomeRoot` 四个节点，脚本挂载结构已在 Cocos Preview 中验证通过。

## 8. 后续接入点

- T05A 选角路由：`OnboardingController` 只负责提交和回调，route 和全局状态由 `AppBootstrap` 更新。
- T07 赛程与预测：读取 `api.match.getToday()`、`api.match.getDetail()`，用 `api.prediction.submit()` 提交 L1/L2/L3。
- 阶段 1 埋点：可在 `AppBootstrap.bootstrap()`、API client 和 route 切换处补 telemetry。

## 9. 验收方式

- 人工：Cocos Creator 打开 `client/`，挂载 `AppBootstrap` 后能看到启动页文本。
- 人工：按第 7 节挂载三个 feature root 后，Preview 验证 `onboarding`、`match_center`、`player_home` 三个 route 的 active 显隐。2026-05-07 已验证 Main.scene 可 Preview 且无报错。
- 静态：在仓库根目录运行 TypeScript 检查或使用 Cocos Preview 编译脚本。
- 边界：本任务只修改 `client/` 与本文件，不修改 `cloudbase/` 和 `packages/shared/`。
