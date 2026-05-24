# M17-DryRun 10-20 人受控灰度报告

报告日期：2026-05-16
项目：夏日足球杯
任务 ID：M17-DryRun
状态：Needs Review / Mapping Prepared / Review Intake Gate Done / Awaiting Dry Run Data

## 1. 摘要

本次更新完成 M17-DryRun 的公开仓库侧匿名映射准备：U001-U020 的匿名编号、来源/用户类型口径、私有飞书字段、证据 ID 口径、执行人代号和下一步 Dry Run 可执行性已经明确。真实姓名、联系方式、完整昵称、群名、头像、截图和录屏不写入仓库。

私有联系方式表和外部证据目录已按主线程口径使用飞书承载。由于本仓库不能保存或证明真实联系人映射，`M17-DRYRUN-BLOCK-001` 暂不直接标 Done；2026-05-19 已补 `ops/playtest/m17-gray-rollout/m17-mapping-review-intake-contract.json`、`tools/release/m17-mapping-review-intake.test.mjs` 和真实 report CLI 校验入口，2026-05-20 追加 template skeleton / placeholder fatal guard，并让 OPS-02 readiness guard 校验 OPS-01 result 版本、task/source、reviewVersion、ready flows 和脱敏 refs。主线程复核结论必须先以非模板、无未替换 `<redacted ...>` 占位符的脱敏 review report 运行 `node tools/release/m17-mapping-review-intake.mjs --validate ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json --output ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json`，再关闭映射阻塞。

当前建议：No-Go to 100+；Conditional Go to 10-20 人 Dry Run after mapping review。真实进入人数、首预测、闭环完成、入口操作和用户反馈仍为 0，不能把 M17 或 M17-DryRun 标 Done。

## 2. 前置确认

| 检查项 | 要求 | 当前公开确认结果 | 结论 |
| --- | --- | --- | --- |
| 私有联系方式表 | 已建立 U001-U020 映射，真实联系方式不进仓库 | 飞书文档已确认；U001-U020 匿名行和字段口径已准备；真实联系人写入与 20/20 行完整性需主线程在飞书复核 | Needs Review |
| 外部证据目录 | 已建立，能按 Evidence ID 存截图/录屏 | 飞书文件夹已确认，可存截图/录屏；仓库只记录 Evidence ID、覆盖点和结论 | Confirmed |
| 运营记录链路 | 私有表、反馈记录、证据目录和公开报告能串联 | 链路口径已明确：匿名 ID -> Dry Run 漏斗 -> 反馈记录 -> Evidence ID -> 公开汇总；需主线程用一条 smoke 记录复核 | Needs Review |
| 复核 intake | 飞书复核结论写回公开仓库前先校验脱敏、安全和 Dry Run 条件 | 已生成 `m17-mapping-review-intake-contract.json`；覆盖 `FEISHU-M17-MAP-001`、`FEISHU-M17-OPS-001`、`FEISHU-M17-EVIDENCE-001`、20/20 行数、owner 结论、template skeleton / placeholder 阻断和禁止原始联系方式/原始媒体路径 | Gate Ready |
| 代号 owner | P1 均有代号 owner 和截止时间 | CloudBase=`C`、API=`D`、运营记录=`A`、client:gray=`E`，截止时间已给出 | Confirmed |
| Dry Run 测试入口 | 能给 10-20 人打开并完成首屏加载 | 微信开发者工具 / staging 小游戏 | Confirmed |
| 灰度开关 | `client:gray` 支付/通行证关闭，高风险入口可远程关闭 | 暂用 mock；目标环境仍需 `E` 确认 | Conditional |

## 3. U001-U020 匿名映射状态

公开仓库只记录匿名状态。真实联系人、邀请人细节、完整昵称、群名和联系方式只允许保存在飞书私有表。

| 用户编号 | 来源 | 用户类型 | 私有映射公开状态 | Dry Run 公开状态 |
| --- | --- | --- | --- | --- |
| U001 | 项目团队同事 | 泛用户 | 待飞书主线程复核 | 待邀请 |
| U002 | 非项目同事 | 泛用户 | 待飞书主线程复核 | 待邀请 |
| U003 | 非项目同事 | 泛用户 | 待飞书主线程复核 | 待邀请 |
| U004 | 朋友和家属 | 泛用户 | 待飞书主线程复核 | 待邀请 |
| U005 | 朋友和家属 | 社交型用户 | 待飞书主线程复核 | 待邀请 |
| U006 | 球迷群熟人 | 轻球迷 | 待飞书主线程复核 | 待邀请 |
| U007 | 球迷群熟人 | 轻球迷 | 待飞书主线程复核 | 待邀请 |
| U008 | 球迷群熟人 | 深球迷 | 待飞书主线程复核 | 待邀请 |
| U009 | 小游戏玩家朋友 | 泛用户 | 待飞书主线程复核 | 待邀请 |
| U010 | 小游戏玩家朋友 | 社交型用户 | 待飞书主线程复核 | 待邀请 |
| U011 | 内容创作者朋友 | 社交型用户 | 待飞书主线程复核 | 待邀请 |
| U012 | 项目团队同事 | 内部观察者 | 待飞书主线程复核 | 待邀请，不计入样本 |
| U013 | 非项目同事 | 泛用户 | 待飞书主线程复核 | 备用 |
| U014 | 朋友和家属 | 泛用户 | 待飞书主线程复核 | 备用 |
| U015 | 球迷群熟人 | 轻球迷 | 待飞书主线程复核 | 备用 |
| U016 | 球迷群熟人 | 深球迷 | 待飞书主线程复核 | 备用 |
| U017 | 小游戏玩家朋友 | 社交型用户 | 待飞书主线程复核 | 备用 |
| U018 | 内容创作者朋友 | 社交型用户 | 待飞书主线程复核 | 备用 |
| U019 | 非项目同事 | 泛用户 | 待飞书主线程复核 | 备用 |
| U020 | 球迷群熟人 | 轻球迷 | 待飞书主线程复核 | 备用 |

私有飞书表字段口径：

| 字段 | 是否进仓库 | 说明 |
| --- | --- | --- |
| `anonymousId` | 是 | U001-U020；公开报告、反馈摘要和缺陷台账统一使用 |
| `realContact` | 否 | 真实姓名、微信、手机号或其他联系方式，只保留在飞书私有表 |
| `contactAliasShort` | 否 | 如需识别联系人，仅在飞书私有表使用短备注，不进仓库 |
| `sourceCategory` | 是 | 项目团队同事/非项目同事/朋友和家属/球迷群熟人/小游戏玩家朋友/内容创作者朋友 |
| `userType` | 是 | 泛用户/轻球迷/深球迷/社交型用户/内部观察者 |
| `inviteOwnerCode` | 是 | 只写代号 owner，例如 `A` 或 `ZZQ`，不写真名 |
| `consentStatus` | 否 | 是否同意试玩、访谈和证据保存，留在飞书私有表 |
| `availableSlot` | 否 | 可试玩时间可能暴露身份，不进仓库 |
| `deviceType` | 是 | 只写 iOS/Android/开发者工具/未知 |
| `dryRunStatus` | 是 | 待邀请/已邀请/已进入/已首预测/已闭环/已反馈/已归档 |
| `feedbackRecordId` | 是 | 只写匿名反馈编号，不写原始聊天或完整昵称 |
| `evidenceIds` | 是 | 只写 Evidence ID、覆盖点和结论，原始截图/录屏留飞书证据目录 |
| `privacyReviewedBy` | 是 | 只写复核人代号 |

P0 前置关闭证据口径：

| 证据 ID | 保存位置 | 关闭要求 | 仍需复核点 |
| --- | --- | --- | --- |
| `FEISHU-M17-MAP-001` | 飞书私有联系方式表 | U001-U020 共 20 行均有真实联系人映射，且仓库无真实姓名/联系方式/完整昵称/群名/头像 | 主线程复核 20/20 行完整性和权限范围 |
| `FEISHU-M17-OPS-001` | 飞书私有记录链路 | 至少一条匿名 smoke 记录能串联私有表、反馈记录、证据目录和公开 Evidence ID | 主线程确认 `A` 可新增、查询、回填并脱敏 |
| `FEISHU-M17-EVIDENCE-001` | 飞书证据目录 | 证据目录可按 Evidence ID 存截图/录屏，仓库只写索引和结论 | 主线程确认目录权限、打码要求和删除/撤回流程 |

复核结论写回前必须先通过：

```bash
node tools/release/m17-mapping-review-intake.mjs --validate ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json --output ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json
```

该 intake 只接受脱敏摘要和 Evidence ID；真实联系人、私密聊天标识、原始飞书链接、原始截图/录屏、本地 evidence 路径不得写入仓库。

## 4. Dry Run 指标

| 指标 | 验收线 | 当前公开记录 | 结论 |
| --- | ---: | ---: | --- |
| 进入人数 | 10-20 | 0 | 未执行 |
| 首预测完成数 | >= 8 | 0 | 未执行 |
| 结算/领奖/升级闭环 | >= 5 | 0 | 未执行 |
| 分享入口操作 | 记录操作或降级结论 | 0 | 未执行 |
| PK 入口操作 | 记录操作或降级结论 | 0 | 未执行 |
| 广告入口操作 | 记录操作或降级结论 | 0 | 未执行 |
| 未解决产品 P0 | 0 | 0 | 当前公开台账满足，但未经过 Dry Run 验证 |
| 执行前置 P0 | 0 | 1 个待飞书主线程复核；仓库 intake 门禁已补齐 | `M17-DRYRUN-BLOCK-001` 可按第 3 节证据口径关闭 |
| P1 代号 owner 和截止时间 | 100% | 4/4 | 已补齐代号 owner，仍待实际执行或降级结论 |

## 5. Dry Run 漏斗表

真实执行后只填匿名汇总；明细留在私有表。

| 批次 | 邀请数 | 进入人数 | 创建球员 | 首预测完成 | 结算查看 | 领奖完成 | 属性升级 | 分享操作 | PK 操作 | 广告操作 | 反馈数 | P0 新增 | P1 新增 | P2 新增 | 结论 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Dry Run | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | Mapping prepared；待主线程复核飞书映射后邀请 |

## 6. 入口操作与降级结论

| 入口 | 当前状态 | 降级结论 |
| --- | --- | --- |
| 分享 | 未执行 | 未形成；需至少记录海报预览/保存、群入口回流或 mock group 降级 |
| PK | 未执行 | 未形成；M10 支持 AI 固定 seed，可作为 Dry Run 降级路径 |
| 广告 | 未执行 | 未形成；若广告位 ID 未配置，可记录 mock 完整观看与失败兜底，不计入真实商业化验证 |

## 7. P0/P1/P2 台账

| 编号 | 等级 | 模块 | 现象 | 当前负责人 | 截止时间 | 状态 | 处理结论 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| M17-DRYRUN-BLOCK-001 | P0 | 运营执行 | U001-U020 匿名映射字段口径已准备；真实联系人映射需主线程在飞书私有表复核 | `ZZQ` / `A` | 2026-05-14 12:00 | Needs Review / Intake Gate Done | 关闭条件见 `FEISHU-M17-MAP-001`、`FEISHU-M17-OPS-001`、`FEISHU-M17-EVIDENCE-001`；脱敏 review report 先通过 `tools/release/m17-mapping-review-intake.mjs --validate ... --output ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json`；关闭前不发真实邀请 |
| M17-GATE-001 | P1 | CloudBase live | dev/staging live smoke 未在仓库记录通过 | `C` | 2026-05-15 18:00 | Open | 未通过前只能 mock/staging 降级 |
| M17-GATE-002 | P1 | 数据源 | 真实 API key/live 样例未记录通过 | `D` | 2026-05-15 18:00 | Open | 未通过前使用人工假结果，不计入真实数据源验证 |
| M17-GATE-003 | P1 | 运营记录 | 真实 Dry Run 记录链路需按飞书 smoke 复核 | `A` | 2026-05-14 12:00 | Needs Review | 复核通过后可发 U001-U020 邀请；失败则不执行真实 Dry Run |
| M17-GATE-004 | P1 | 功能开关 | `client:gray` 远程配置和入口显隐需在目标环境确认；当前暂用 mock | `E` | 2026-05-15 18:00 | Open | 无法确认时关闭广告、群分享、榜单，仅测核心闭环 |
| M15-P2-003 | P2 | 微信开发者工具 | 控制台出现 `webapi_getwxaasyncsecinfo:fail` SDK 内部错误 | `E` | 2026-05-24 18:00 | Observe | 真机灰度若复现且影响用户，升级 P1 |

说明：`M17-DRYRUN-BLOCK-001` 是执行前置阻塞，不代表产品内主循环 P0；它关闭后才可执行真实邀请。

## 8. 匿名反馈

| 主题 | 正向信号 | 负向信号 | 匿名原话 | 处理建议 |
| --- | --- | --- | --- | --- |
| 新手理解 | 未执行 | 未执行 | 无 | 等待真实 Dry Run |
| 首预测 | 未执行 | 未执行 | 无 | 等待真实 Dry Run |
| 结算/领奖/升级 | 未执行 | 未执行 | 无 | 等待真实 Dry Run |
| 分享/PK/广告 | 未执行 | 未执行 | 无 | 等待真实 Dry Run |
| 合规误解 | 未执行 | 未执行 | 无 | 等待真实 Dry Run |

## 9. Go/No-Go

结论：No-Go to 100+；Conditional Go to 10-20 人 Dry Run after mapping review。

原因：

- 10-20 人 Dry Run 未执行，进入人数、首预测和闭环指标均为 0。
- U001-U020 的公开匿名映射状态和私有字段口径已明确，但真实联系人映射完整性仍需主线程在飞书复核。
- P1 已补齐代号 owner 和截止时间，但尚未产出 live/API/gray 执行结果。
- 分享、PK、广告入口没有真实操作记录，也没有 Dry Run 级别降级结论。

恢复路径：

1. 主线程按 `FEISHU-M17-MAP-001` 复核飞书私有表 U001-U020 20/20 行真实联系人映射。
2. `A` 按 `FEISHU-M17-OPS-001` 完成一条匿名运营记录链路 smoke，确认私有表、反馈记录、证据目录和公开 Evidence ID 可串联。
3. 将非模板、无未替换 `<redacted ...>` 占位符的脱敏 review report 先跑 `node tools/release/m17-mapping-review-intake.mjs --validate ops/playtest/m17-gray-rollout/m17-mapping-review-intake-report.json --output ops/playtest/m17-gray-rollout/m17-mapping-review-intake-result.json`；通过后重新生成 OPS-02 guard，确认 result 版本、reviewVersion、ready flows 和脱敏 refs 全部通过；只允许把 Evidence ID、20/20 行数摘要、owner 结论、intake result 和 Dry Run 条件结论写回公开报告。
4. `C`、`D`、`E` 分别补 CloudBase live smoke、真实 API live sample、`client:gray` 目标环境确认，或给出明确降级。
5. 邀请 U001-U020 中 10-20 人执行 Dry Run。
6. 回填本报告第 4-8 节，再重新判断是否放量到 100+。
