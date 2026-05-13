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
