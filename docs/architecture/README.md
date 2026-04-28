# 架构文档

本目录记录客户端、后端、shared 领域层、数据库和跨模块边界。

阶段 0B 约定：

- 客户端架构由 T03 在 `client-app.md` 中补齐。
- 领域模型由 T01 在 `domain-model.md` 中补齐。
- 数据库结构由 T02 在 `database.md` 中补齐。
- 技术选型和不可逆决策放入 `docs/decisions/`。

架构文档要优先说明边界和合同，避免提前写超出阶段 1 MVP 的复杂设计。

建议文档：

- `client-app.md`：启动流、路由、API 客户端、平台适配和 mock 入口。
- `domain-model.md`：User、Player、Match、Prediction、Settlement、Reward、Inventory、Team 的关系。
- `database.md`：CloudBase 集合、索引、权限和禁止客户端直写的边界。
