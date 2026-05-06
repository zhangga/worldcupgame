# 0004 客户端选角路由集成时机

日期：2026-04-28

## 状态

Accepted

## 背景

T03 已完成 `AppBootstrap` 启动骨架，负责平台初始化、mock/CloudBase API 创建、登录、读取用户和今日赛程。

T05 已完成可挂载的 `OnboardingController`、选角状态机、校验、选项数据和 `player.create` 请求映射。当前 `OnboardingController` 可独立挂载到 Cocos 场景中，用于验证选角流程。

下一步 T06/T07 会继续推进预测和赛程 UI。此时有两个选择：

- 立刻把 `OnboardingController` 硬接到 `AppBootstrap`。
- 等 Cocos 场景 UI 编排时统一接入路由和节点切换。

## 决策

T05 阶段不把 `OnboardingController` 硬接进 `AppBootstrap`。

客户端路由集成放到下一步场景集成任务中完成，建议并入 T07 或拆一个轻量任务 `T05A Client Scene Wiring`：

- `AppBootstrap` 继续拥有启动、登录、初始数据和顶层 route。
- 场景层根据 route 显示/隐藏 `OnboardingController`、`MatchCenterEntry`、`PlayerHomeController` 等节点。
- 页面控制器不要各自创建独立长期 API 实例；后续应由场景/应用层注入同一个 `ApiClient` 或提供共享入口。

## 原因

- T05 的目标是完成选角流程和请求映射，不是最终场景编排。
- 过早硬接会把启动流程、选角 UI、赛程 UI 耦合在一个组件里，影响 T07 并行开发。
- 当前独立挂载方式已经满足阶段 0B 验收。
- 场景 UI 统一接入时可以一次性处理节点显示、路由切换、共享 API、错误提示和返回主页。

## 对后续任务的要求

- T07 或 `T05A` 需要把 `onboardingCompleted=false` 路由到选角节点。
- `player.create` 成功后必须刷新 App 状态，并切到 `match_center` 或主页。
- `OnboardingController` 需要支持接收外部注入的 `ApiClient`，避免和 `AppBootstrap` 使用不同 mock store。
- 没有 Cocos Preview 验证前，不把“完整页面路由”视为完成。

## 后续关闭

2026-05-07 已完成 T05A Client Scene Wiring：`Main.scene` 已创建并保存，Canvas 下 `AppBootstrap`、`OnboardingRoot`、`MatchCenterRoot`、`PlayerHomeRoot` 四个节点和脚本挂载结构正确，Cocos Preview 运行无报错。因此本决策中的路由集成和 Preview 验证要求已关闭；后续 T07A 可直接在该场景结构上继续接比赛详情和 L1 预测 UI。
