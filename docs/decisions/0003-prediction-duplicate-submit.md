# 0003 预测重复提交策略

日期：2026-04-28

## 状态

Accepted

## 背景

T02 已在 CloudBase 接口合同中定义阶段 1 v0 的重复预测提交策略：

```text
unique(userId, matchId, level)
```

T04 的 L1 预测 POC 按该策略实现：同一用户、同一比赛、同一预测层级重复提交时返回 `PREDICTION_DUPLICATE`。

产品上存在另一种可能：允许用户在锁盘前修改预测。但这会改变提交按钮语义、客户端状态展示、重复提交幂等、历史记录和后续风控口径。

## 决策

阶段 0B 和阶段 1 继续采用“重复提交直接拒绝”：

- `prediction.submit` 只负责首次提交。
- 同一 `userId + matchId + level` 已存在时返回 `PREDICTION_DUPLICATE`。
- 锁盘仍由服务端以 `match.lockAt` 和服务端当前时间判断。

如后续产品确认需要赛前修改预测，新增独立接口：

```text
prediction.update
```

不要改变 `prediction.submit` 的语义。

## 原因

- 阶段 1 优先跑通预测、结算、养成闭环，拒绝重复提交更简单、可测、可控。
- 唯一键策略清晰，便于后续 CloudBase 落库和结算幂等。
- 预测修改会影响用户教育和 UI 状态，适合在主循环稳定后单独设计。
- 保留 `prediction.update` 作为扩展点，不阻塞当前 POC。

## 影响

- 客户端收到 `PREDICTION_DUPLICATE` 时应展示“该层预测已提交”。
- T07 预测 UI 应根据 `prediction.listMine` 或 `match.getDetail.myPredictions` 展示已提交状态。
- T09 结算引擎可以假设每个用户每场比赛每个层级最多一条有效预测。

