# 0001 Project Structure

状态：Accepted  
日期：2026-04-28  
适用范围：阶段 0B 与阶段 1 MVP

## 背景

项目需要在较短周期内完成微信小游戏的核心闭环：赛前预测、服务端锁盘、赛后结算、资源入账、球员养成和分享。多个 subagent 会并行处理客户端、CloudBase、shared 类型、运营调研和工具脚本，因此仓库必须先建立清晰边界，减少文件冲突和职责混淆。

## 决策

采用下面的基础结构：

```text
client/                         # Cocos Creator 3.x 小游戏客户端
cloudbase/                      # CloudBase 云函数、数据库、触发器
packages/shared/                # 前后端共享类型、枚举、规则、schema
ops/                            # 运营、合规、数据源、美术、测试、上线 SOP
tools/                          # seed、压测、海报预览等工具
docs/                           # 产品、架构、API、计划、决策文档
```

技术选择：

- 客户端采用 Cocos Creator 3.x + TypeScript，优先服务微信小游戏交付。
- 后端采用 CloudBase 云函数 + 云数据库，关键操作由服务端控制。
- 前后端共享类型、枚举、规则和 schema 放在 `packages/shared`。
- 运营调研与上线资料放在 `ops`，避免和业务实现混在一起。
- 非运行时工具放在 `tools`，例如 seed、压测和海报预览。

## 原因

- Cocos Creator 3.x 适合小游戏项目，后续可以直接承载场景、资源和 TypeScript 脚本。
- CloudBase 与微信生态集成成本较低，适合快速搭建登录、云函数和云数据库。
- 预测、结算、升级、奖励会影响公平性，需要 shared 层形成稳定合同，避免客户端和服务端各写一套规则。
- `ops` 独立后，合规、数据源、美术资产和冷启动内容可以和开发主线并行推进。
- `docs/api`、`docs/architecture`、`docs/product`、`docs/decisions` 分开后，后续 subagent 可以按文档类型写入，减少互相覆盖。

## 影响

正向影响：

- 后续 T01-T05 和 O01-O03 可以并行启动。
- 新进入的 subagent 能从目录判断代码和文档归属。
- 关键规则有明确归宿，便于服务端锁盘、结算和反作弊。

代价与风险：

- T00 阶段只建立目录边界，不提供可运行工程。
- Cocos、CloudBase 和 shared 包的具体初始化仍依赖后续任务完成。
- 如果后续发现 CloudBase 或 Cocos 约束不满足上线需求，需要新增决策记录说明调整原因。

## 后续动作

- T01 在 `packages/shared` 补齐类型、常量、规则和 schema。
- T02 在 `cloudbase` 与 `docs/api` 补齐数据库和云函数合同。
- T03 在 `client` 补齐 Cocos 客户端启动流骨架。
- O01-O03 在 `ops` 补齐合规、数据源和美术资产管线。
