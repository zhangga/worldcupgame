# M16 Settlement Load Test

本目录用于 M16 `Settlement Load Test + Disaster Drill`。默认脚本走本地 memory store，不依赖真实 CloudBase 凭据或真实赛事 API key，目的是可重复验证当前 `settlement.settleMatch` 入口在大批量预测、重复触发、失败重试和幂等发奖下的行为。

## 运行命令

从仓库根目录运行：

```bash
npm exec --yes --package=tsx -- tsx tools/loadtest/m16-settlement-loadtest.mjs
```

默认参数：

- `--predictions=10000`：生成 10k 条假预测。
- `--failures=37`：首轮放入 37 条可恢复坏数据，模拟部分结算失败。
- `--claim-sample=64`：抽样领取 64 份奖励，并重复领取一次验证不重复入账。

可显式覆盖：

```bash
npm exec --yes --package=tsx -- tsx tools/loadtest/m16-settlement-loadtest.mjs --predictions=20000 --failures=100 --claim-sample=100
```

## W3-04 100k 热门比赛 profile

W3-04 新增 `hot-match-100k` profile，用于为首发热门比赛赛后峰值做本地和 live 演练准备。快速门禁可先跑 dry-run：

```bash
node tools/loadtest/w3-04-loadtest-profile.test.mjs
npm exec --yes --package=tsx -- tsx tools/loadtest/m16-settlement-loadtest.mjs --profile=hot-match-100k --dry-run
node tools/release/w3-04-staging-load-evidence-index.test.mjs
node tools/release/w3-04-staging-load-review-intake.test.mjs
```

dry-run 不写入 memory store，只输出机器可读计划：

- `predictions=100000`
- `failures=370`
- `claimSample=256`
- `acceptanceTarget=hot_match_100k_predictions`
- `liveRequired=true`

正式本地预演命令：

```bash
npm exec --yes --package=tsx -- tsx tools/loadtest/m16-settlement-loadtest.mjs --profile=hot-match-100k
```

进入 CloudBase staging live 压测前，必须先确认：

- `settlements.idempotencyKey` 唯一索引。
- `settlements.predictionId` 唯一索引。
- `rewards.sourceType/sourceId/userId` 唯一索引。
- CloudBase transaction 和 retry 行为。
- 重复触发 settlement 不创建额外 reward。

RC 证据索引：

- `ops/release/w3-04-staging-load-evidence-index.json` 只记录脱敏摘要、证据 ID、requestId 口径和 owner 结论。
- `ops/release/w3-04-staging-load-review-intake-contract.json` 校验真实压测 review 写回前必须具备 evidence key、owner conclusion、redactionVerified、metricSummaryAccepted、rollbackVerified，且不包含原始压测指标或数据导出。
- 每个未通过 staging/live requirement 都带 `collectionPlaybook`，覆盖操作者步骤、只记录字段、禁止记录项、输出索引和 fallback decision。
- 当前索引状态为 `blocked_staging_live`；dry-run 已通过，但真实 staging 100k 运行、SLO/error budget、回滚清理仍需环境与 owner 到位后补证据。

## 场景覆盖

| 场景 | 覆盖点 | 通过标准 |
| --- | --- | --- |
| `data_source_delay` | 比赛尚无最终比分时触发结算 | 返回 `SETTLEMENT_NOT_READY`，无 settlement/reward；补结果后可结算 |
| `result_conflict` | 主源和备源写入不同比分 | 返回 `MATCH_RESULT_CONFLICT`，不触发结算，进入人工复核 |
| `bulk_partial_failure_retry` | 10k 预测批量结算和部分坏数据 | 首轮记录失败数；修复坏数据后重试只补剩余预测 |
| `duplicate_trigger` | 同一比赛重复触发结算 | 全量跳过，`rewardCount=0`，重复发奖数为 0 |
| `claim_idempotency_sample` | 抽样重复领奖 | 第二次返回 `REWARD_ALREADY_CLAIMED`，库存余额不增加 |

## 指标口径

- `durationMs`：对应场景本地运行耗时。
- `failedCount`：`settlement.settleMatch` 返回的失败预测数；领奖场景中为重复领奖拒绝数。
- `retrySettled`：重试后实际新增 settled 数。
- `duplicateRewardCount`：按 `sourceType + sourceId + userId` 计算的重复 reward 文档数。
- `duplicateSettlementCount`：脚本 JSON 摘要中按 `settlements.idempotencyKey` 计算的重复 settlement 文档数。

该脚本不替代 CloudBase dev/staging live smoke。正式 live 压测前仍需确认 `settlements.idempotencyKey`、`settlements.predictionId`、`rewards.sourceType/sourceId/userId` 等唯一索引已经部署。
