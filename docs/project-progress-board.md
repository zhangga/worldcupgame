# 项目进度看板

更新日期：2026-05-17
项目：夏日足球杯
目标上线：2026-06-11
当前规划口径：首发产品版 v1.0 产品化与真实环境上线
主计划：`docs/plans/v1-launch-product-plan.md`
历史 MVP 计划：`docs/plans/mvp-completion-plan.md`

## 1. 当前压缩上下文

后续讨论和派单默认只引用下面这段。

```text
已完成：工程骨架、shared 类型/规则、CloudBase 合同、本地 store 边界、Cocos 720x1280 竖屏、选角、L1/L2/L3/SUPER 预测、锁盘、admin 录结果、结算/领奖/升级、装备展示、telemetry、静态海报模板、群预测回流、PK 模拟、排行榜、激励视频双倍、功能开关、MVP 自动回归、Cocos/WDT GUI、M16 本地 10k 压测、W0-04 admin/settlement 审计与人工复核闭环。
需复核：UX02/UX Game-Feel Player Home 已进入当前分支，但还缺 720x1280 人工视觉验收；M17 飞书匿名映射准备完成，但还缺主线程复核 20/20 行和运营链路 smoke。
已盘点：W0-05 已完成 Current Worktree Intake；目标代码目录相对 HEAD clean，本地 main 相对 origin/main 领先 2 个提交，包含 admin/pk/social/poster/mvp-regression 增量。当前开发暂按本地 HEAD 作为基线，不把这些增量重复派发。
当前开发主线：按 Wave 0-4 推进首发产品版 v1.0。Wave 0 已完成 W0-05 和 W0-04；下一步清 CloudBase live、赛事 API live、remoteConfigs 等技术卡点，再做核心玩法 UI 产品化、社交传播产品化、稳定性风控和 RC。
当前运营线：M17-DryRun、100-300 人灰度、飞书联系人/证据目录和种子用户测试并行推进，不阻塞开发继续前进。
边界：支付、通行证、商店、技能系统、2v2、复杂战队、资源互赠、传奇报告不进 v1.0 首发阻塞项。
```

## 2. 已完成任务压缩索引

| 类别 | 完成内容 | 后续引用 |
| --- | --- | --- |
| 工程地基 | T00-T05A：仓库、shared、CloudBase 合同、Cocos 骨架、选角、假赛程/L1 POC | `README.md`、`docs/architecture/client-app.md`、`docs/api/cloud-functions.md` |
| 核心玩法 MVP | T06A-T12、M01-M04：预测、锁盘、录结果、结算、领奖、升级、装备、telemetry | `docs/product/prediction-flow.md`、`docs/product/player-growth.md`、`docs/architecture/settlement.md` |
| 后端/数据 POC | M05-M07：store 边界、幂等测试、fixture adapter、本地数据源回放 | `cloudbase/database/m05-indexes.json`、`ops/data-source/README.md` |
| 社交/变现 MVP | M08-M13：静态海报、群回流、PK、榜单、广告双倍、功能开关 | `docs/product/social-v1.md`、`ops/compliance/README.md` |
| 测试/UI | M14-M16、UX01、UX02：自动回归、GUI QA、本地压测、竖屏与游戏感 UI | `docs/plans/mvp-test-plan.md`、`ops/playtest/m15-gui-qa/` |
| 运营灰度包 | M17：灰度执行包、匿名映射准备、证据边界 | `ops/playtest/m17-gray-rollout/` |

历史长回报不再复制。追溯过程看 `docs/archive/` 和 git 历史。

## 3. 当前缺口

| 缺口 | 影响 | 归属 |
| --- | --- | --- |
| CloudBase live smoke 未完成 | dev/staging 真实集合、索引、事务、权限未证明 | W0-01 |
| 真实赛事 API live sample 未完成 | 真实字段稳定性和 `needs_review` 降级未证明 | W0-02 |
| review/gray/production 远程配置未固化 | 审核包、灰度包、生产包的开关矩阵未证明 | W0-03 |
| admin/settlement live 未验证 | 本地审计、人工复核、重试、补发/回滚测试已通过；真实 CloudBase 环境仍待 W0-01 验证 | W0-01 |
| UX Game-Feel 缺人工预览 | Player Home 游戏质感代码侧通过，但视觉未确认 | Wave 1 / GUI |
| 运行时海报/真实群回流/PK 候选/榜单缓存未产品化 | 社交传播仍停在 POC 或降级状态 | Wave 2 |
| telemetry、反作弊、灾备、staging 压测未上线级闭环 | 进入 RC 前风险较高 | Wave 3 |
| M17 真实灰度未执行 | 用户漏斗、理解成本、分享/PK/广告入口无真实数据 | 运营线 |

## 4. Wave 任务看板

| ID | 任务 | 线 | 优先级 | 状态 | 目标日期 |
| --- | --- | --- | --- | --- | --- |
| W0-01 | CloudBase Live Smoke & Indexes | 后端/环境 | P0 | Ready | 5/19 |
| W0-02 | Data Source Live Sample | 数据源 | P0 | Ready | 5/19 |
| W0-03 | Client Config Freeze | 配置/合规 | P0 | Ready | 5/19 |
| W0-04 | Admin Settlement Ops | 后端/运维 | P0 | Done | 5/17 |
| W0-05 | Current Worktree Intake | 工程管理 | P0 | Done | 5/17 |
| W1-01 | Core UI Productization | 客户端/UI | P0 | Ready | 5/24 |
| W1-02 | Prediction State Upgrade | 客户端/玩法 | P0 | Ready | 5/24 |
| W1-03 | Settlement Reveal & Growth Flow | 客户端/玩法 | P0 | Ready | 5/24 |
| W2-01 | Runtime Poster Generate/Save/Share | 社交/海报 | P0 | In Progress? | 5/30 |
| W2-02 | Real Group Context With Fallback | 社交/群回流 | P0 | In Progress? | 5/30 |
| W2-03 | PK Opponent Candidates | 社交/PK | P1 | In Progress? | 5/30 |
| W2-04 | Leaderboard Cached Recalculation | 社交/榜单 | P1 | Ready | 5/30 |
| W2-05 | Subscribe Settlement Reminder Placeholder | 召回 | P2 | Ready | 5/30 |
| W3-01 | Anti-Cheat & Server Guards | 风控 | P0 | Ready | 6/04 |
| W3-02 | Telemetry Completion | 观测 | P0 | Ready | 6/04 |
| W3-03 | Disaster Paths & Compensation | 灾备 | P0 | Ready | 6/04 |
| W3-04 | Staging Load Test | 压测 | P0 | Ready | 6/04 |
| W4-01 | Build Matrix | 发布 | P0 | Ready | 6/10 |
| W4-02 | Launch RC Checklist | 发布 | P0 | Ready | 6/10 |
| OPS-01 | M17 Mapping Review | 运营 | P0 | Needs Review | 并行 |
| OPS-02 | M17-DryRun / Full Gray | 运营 | P0 | Blocked by OPS-01 | 并行 |

`In Progress?` 表示本地基线已有相关代码，需要对应任务 owner 接管复核，不直接视为完成。

## 5. 近期推荐派发顺序

1. **W0-01 CloudBase Live Smoke & Indexes**：这是最大技术卡点，需覆盖 W0-04 新增的 admin audit、needs_review guard、retrySettlement、补发/回滚审计路径。
2. **W0-02 Data Source Live Sample**：确认真实赛事字段和 `needs_review`。
3. **W0-03 Client Config Freeze**：冻结 review/gray/production 开关矩阵。
4. **UX Game-Feel GUI Review**：只做人工预览复核，决定 UX02/Follow-up 是否 Done，并确认 `client/settings/v2/packages/information.json`。

## 6. 完成门禁

首发 v1.0 进入 RC 前必须满足：

- `node tools/test/mvp-regression.mjs` 通过。
- shared/client TypeScript 检查通过。
- CloudBase live smoke 和关键索引验证有记录。
- 真实 API live sample 或明确人工录结果降级有记录。
- Cocos/WDT 720x1280 主流程截图/录屏有记录。
- 支付/通行证所有环境关闭。
- 社交/广告/榜单/海报均可远程关闭。
- 未解决 P0 为 0；P1 有 owner、截止时间和降级方案。
