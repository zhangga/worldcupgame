# M17 100-300 人灰度与问题清零报告

报告日期：2026-05-16
项目：夏日足球杯
状态：Needs Review / Mapping Prepared / Review Intake Gate Done / Awaiting Real Gray Data

## 1. 摘要

本轮已完成 M17 灰度执行包和记录口径，但尚未完成真实 100-300 人灰度。2026-05-16 追加完成 M17-DryRun 匿名映射准备后，主线程已确认私有联系方式表使用飞书文档、外部证据目录使用飞书文件夹、Dry Run 入口为微信开发者工具 / staging 小游戏，并补齐 P1 代号 owner 和截止时间；U001-U020 的公开匿名状态、字段口径和运营记录链路口径已明确。2026-05-19 已补 M17 mapping review intake，复核结论写回前必须先通过脱敏、安全和 Dry Run 条件校验；真实联系人映射完整性仍需主线程在飞书私有表复核。

因此当前结论是：M17 不可标记 Done；M17-DryRun 也不可标记 Done。放量到 100+ 前必须先由主线程复核 U001-U020 私有映射和运营记录链路，执行 10-20 人真实 Dry Run，并回填匿名汇总数据。

## 2. 当前指标

| 指标 | 验收线 | 当前公开记录 | 结论 |
| --- | ---: | ---: | --- |
| 进入人数 | >= 100 | 0 | 未达标 |
| 首预测完成数 | >= 50 | 0 | 未达标 |
| 结算/领奖/升级闭环 | >= 30 | 0 | 未达标 |
| 分享入口有效操作 | >= 20 或明确降级 | 0 | 未达标 |
| PK 入口有效操作 | >= 20 或明确降级 | 0 | 未达标 |
| 广告入口有效操作 | >= 20 或明确降级 | 0 | 未达标 |
| 未解决 P0 | 0 | 0 | 当前公开台账满足，仍需真实灰度复核 |
| P1 owner/截止时间 | 100% | 4/4 | 当前公开台账满足角色 owner 与截止时间 |

## 2.1 M17-DryRun 当前指标

Dry Run 报告：`ops/playtest/m17-gray-rollout/m17-dryrun-report.md`

| 指标 | Dry Run 验收线 | 当前公开记录 | 结论 |
| --- | ---: | ---: | --- |
| 进入人数 | 10-20 | 0 | 未执行 |
| 首预测完成数 | >= 8 | 0 | 未执行 |
| 结算/领奖/升级闭环 | >= 5 | 0 | 未执行 |
| 分享入口操作 | 记录操作或降级结论 | 0 | 未执行 |
| PK 入口操作 | 记录操作或降级结论 | 0 | 未执行 |
| 广告入口操作 | 记录操作或降级结论 | 0 | 未执行 |
| 未解决产品 P0 | 0 | 0 | 当前公开台账满足，但未经过 Dry Run 验证 |
| 执行前置 P0 | 0 | 1 个待飞书主线程复核；仓库 intake 门禁已补齐 | `M17-DRYRUN-BLOCK-001` 可按 Dry Run 报告证据口径关闭 |
| P1 代号 owner 和截止时间 | 100% | 4/4 | 已补齐代号 owner，仍待实际执行 |

## 3. 已完成

- 基于 O04 种子池扩展了 M17 匿名编号段和招募配比。
- 基于 M15/M16 结论整理了灰度准入条件、放量规则和停止规则。
- 建立了漏斗记录、用户反馈、社交/PK/广告入口有效操作与降级口径。
- 建立了 P0/P1/P2 问题清零台账，当前 P1 均有负责人角色和截止时间。
- 建立了 5/14-5/31 灰度招募和反馈内容日历。
- 更新了 `docs/plans/mvp-test-plan.md` 的 M17 状态和 Go/No-Go 口径。
- 追加建立了 M17-DryRun 报告，并在本次更新中把 U001-U020 匿名映射准备状态从 Mapping Pending 改为 Mapping Prepared / Needs Review；私有表、外部证据目录、测试入口和 P1 代号 owner 已确认。
- 补齐 U001-U020 公开匿名映射状态、飞书私有表字段口径、P0 前置关闭证据口径和运营记录链路 smoke 口径；真实联系人仍只保存在飞书私有表。
- 追加 `ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json`、`tools/release/m17-mapping-review-intake.test.mjs` 和真实 report CLI 校验入口，要求飞书复核结论写回前先运行 `node tools/release/m17-mapping-review-intake.mjs --validate ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json --output ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json`，校验 20/20 行数、匿名 smoke、证据目录权限/打码/撤回流程、owner 结论、template skeleton / placeholder 阻断和脱敏规则；OPS-02 guard 会继续校验 result 版本、reviewVersion、ready flows 和脱敏 refs。

## 4. 当前 P1/P2 台账

| 编号 | 等级 | 模块 | 负责人角色 | 截止时间 | 状态 |
| --- | --- | --- | --- | --- | --- |
| M17-DRYRUN-BLOCK-001 | P0 | U001-U020 匿名映射 | `ZZQ` / `A` | 2026-05-14 12:00 | Needs Review / Intake Gate Done |
| M17-GATE-001 | P1 | CloudBase live smoke | `C` | 2026-05-15 18:00 | Open |
| M17-GATE-002 | P1 | 真实 API live sample | `D` | 2026-05-15 18:00 | Open |
| M17-GATE-003 | P1 | 运营记录链路 | `A` | 2026-05-14 12:00 | Needs Review |
| M17-GATE-004 | P1 | `client:gray` 功能开关 | `E` | 2026-05-15 18:00 | Open |
| M15-P2-003 | P2 | 微信开发者工具内部错误观察项 | `E` | 2026-05-24 18:00 | Observe |

说明：`M17-DRYRUN-BLOCK-001` 是运营执行前置阻塞，不代表产品内主循环 P0；关闭条件为主线程复核 `FEISHU-M17-MAP-001`、`FEISHU-M17-OPS-001` 和 `FEISHU-M17-EVIDENCE-001`，且脱敏 review report 先通过 `node tools/release/m17-mapping-review-intake.mjs --validate ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json --output ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json`，未关闭前本次 Dry Run 不能发真实邀请。

## 5. Go/No-Go

当前建议：No-Go to 100+；Conditional Go to Dry Run after mapping review。

可以开始的动作：

1. 主线程复核飞书文档中 U001-U020 20/20 行真实联系人映射，只在仓库写匿名 Evidence ID 和汇总。
2. `A` 执行一条匿名运营记录链路 smoke，确认私有表、反馈记录、证据目录和公开 Evidence ID 可串联。
3. 非模板、无未替换 `<redacted ...>` 占位符的脱敏 review report 先通过 `node tools/release/m17-mapping-review-intake.mjs --validate ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json --output ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json`，再重新生成 OPS-02 guard 校验 result 完整性；只把 Evidence ID、20/20 行数摘要、owner 结论、intake result 和 Dry Run 条件结论写回公开报告。
4. `C` / `D` / `E` 分别补 CloudBase live smoke、真实 API live sample、`client:gray` 目标环境确认，或提交降级结论。
5. 先执行 10-20 人 Dry Run，确认产品 P0=0、记录链路可用。
6. Dry Run 达标后再决定是否放量到 100+。

## 6. 证据边界

公开仓库只保留报告、匿名编号、汇总指标和非识别性反馈。真实联系方式、完整昵称、群名、头像、原始截图和录屏不进入 git。
