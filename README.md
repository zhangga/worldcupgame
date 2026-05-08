# 夏日足球杯

这是一个绑定真实足球赛事节奏的微信小游戏项目。当前仓库已完成阶段 0B 工程地基和阶段 1 主循环 POC，正在推进可上线测试的 v1.0 MVP 功能完成与测试。

正式项目名：夏日足球杯。

外部传播避免使用 FIFA、World Cup、世界杯官方标识与官方赛事名称。内部可描述“真实足球赛事节奏”和“足球大赛”机制，但默认品牌口径统一为“夏日足球杯”。

## 项目目标

v1.0 优先跑通下面的核心闭环：

```text
赛前预测 -> 服务端锁盘 -> 赛后结算 -> 资源入账 -> 单主角球员养成 -> 海报/群分享
```

当前 MVP 计划优先补齐 L2/L3/SUPER 客户端 UI、赛后揭晓/领奖、CloudBase 持久化、社交海报、群预测、好友 PK、排行榜、激励视频双倍资源、功能开关、自动回归、GUI QA 和压测。支付/通行证默认关闭。

## 技术栈

- 客户端：Cocos Creator 3.x + TypeScript，用于微信小游戏客户端。
- 后端：腾讯云 CloudBase 云函数 + 云数据库。
- 共享层：`packages/shared`，承载前后端共享类型、枚举、规则和 schema。
- 运营与调研：`ops`，承载合规、数据源、美术、测试和上线 SOP。
- 工具脚本：`tools`，承载 seed、压测、海报预览等非业务运行工具。

## 目录结构

```text
client/                         # Cocos Creator 3.x 小游戏客户端
cloudbase/                      # CloudBase 云函数、数据库、触发器
packages/shared/                # 前后端共享类型、枚举、规则、schema
ops/                            # 运营、合规、数据源、美术、测试、上线 SOP
tools/                          # seed、压测、海报预览等工具
docs/
  api/                          # 云函数、接口合同、错误码
  architecture/                 # 客户端、后端、领域模型、数据库架构
  decisions/                    # 技术和产品决策记录
  product/                      # 产品流程、合规口径、美术范围
```

MVP 主计划见 `docs/plans/mvp-completion-plan.md`；当前进度看板见 `docs/project-progress-board.md`。

## 启动与验证

当前客户端和云函数仍以 mock/POC 为主，真实 CloudBase 持久化将在 M05-M06 补齐。

- 客户端：用 Cocos Creator 3.8.x 打开 `client/`。
- CloudBase：按 `cloudbase/`、`docs/api/`、`docs/architecture/database.md` 的说明配置 dev/staging。
- shared 包：运行 `npm exec --yes --package=typescript -- tsc -p packages/shared/tsconfig.json --noEmit`。
- 客户端类型检查：运行 `npm exec --yes --package typescript@5.4.5 -- tsc -p client/tsconfig.json --noEmit`。
- seed 与 POC 测试：按 `tools/seed/README.md` 执行。

## 协作规范

进入仓库工作的 agent/subagent 请先阅读：

1. `AGENTS.md`
2. `docs/2026-football-mini-game-dual-track-plan.md`
3. `docs/project-progress-board.md`
4. `docs/plans/mvp-completion-plan.md`
5. `docs/subagent-dispatch-quickstart.md`
6. 本次分配的具体任务卡

每个任务只修改任务卡指定的写入范围。必须越界时，在任务回报里说明原因，并保持改动最小。

## 交付规则

- 每次任务完成后，按 `docs/project-progress-board.md` 的任务回报格式说明状态、改动文件、验收方式和遗留问题。
- MVP 阶段优先补齐可测试闭环，不提前实现未分配的 v1.1/v1.2 功能。
- 影响奖励、锁盘、结算、升级、支付、广告的规则以后端和 shared 为准。
- 客户端可以 mock 数据，但不要新增后端合同里不存在的奖励字段。
- 本地密钥、环境变量和构建产物不得提交。

## 下一步

按 `docs/plans/mvp-completion-plan.md` 推进 M01-M18。短期优先级：

- M01：Telemetry Hook Integration。
- M02：L2/L3/SUPER Client Prediction UI。
- M03：Settlement Reveal + Reward Claim UI。
- M05-M06：CloudBase 持久化、事务和幂等测试。
