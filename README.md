# 2026 足球大赛微信小游戏

这是一个绑定真实足球赛事节奏的微信小游戏项目。当前仓库处于阶段 0B 补地基冲刺，目标是在 2026-04-30 前补齐工程骨架，并在 2026-05-13 前完成内部可玩的预测、结算、养成主循环 MVP。

外部传播避免使用 FIFA、World Cup、世界杯官方标识与官方赛事名称。当前内部文档统一使用“足球大赛”作为项目口径。

## 项目目标

v1.0 优先跑通下面的核心闭环：

```text
赛前预测 -> 服务端锁盘 -> 赛后结算 -> 资源入账 -> 单主角球员养成 -> 海报/群分享
```

阶段 0B 只做地基和最小可运行闭环，不追求完整 UI 动效、真实支付、真实广告、真实赛事同步或完整海报系统。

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

当前 T00 只建立目录边界和文档入口，业务代码由后续任务在各自写入范围内补齐。

## 启动方式占位

当前仓库还没有可运行客户端或云函数，实现任务将在 T01-T05 中补齐。

- 客户端：T03 完成后，用 Cocos Creator 3.x 打开 `client/`。
- CloudBase：T02 完成后，按 `cloudbase/` 和 `docs/api/` 的说明配置 dev 环境。
- shared 包：T01 完成后，按 `packages/shared/` 的说明安装依赖并运行类型检查。
- seed 与工具：T04 及后续任务完成后，按 `tools/` 内说明执行。

## 协作规范

进入仓库工作的 agent/subagent 请先阅读：

1. `AGENTS.md`
2. `docs/2026-football-mini-game-dual-track-plan.md`
3. `docs/project-progress-board.md`
4. `docs/subagent-dispatch-quickstart.md`
5. 本次分配的具体任务卡

每个任务只修改任务卡指定的写入范围。必须越界时，在任务回报里说明原因，并保持改动最小。

## 交付规则

- 每次任务完成后，按 `docs/project-progress-board.md` 第 4 节的任务回报格式说明状态、改动文件、验收方式和遗留问题。
- 阶段 0B 优先建立稳定边界，不提前实现未分配的业务逻辑。
- 影响奖励、锁盘、结算、升级、支付、广告的规则以后端和 shared 为准。
- 客户端可以 mock 数据，但不要新增后端合同里不存在的奖励字段。
- 本地密钥、环境变量和构建产物不得提交。

## 下一步

T00 完成后，建议并行推进：

- T01：Shared 类型与核心规则 v0。
- T02：CloudBase 数据模型与函数合同。
- T03：Cocos 客户端启动流骨架。
- O01-O03：合规、数据源、美术资产管线调研。
