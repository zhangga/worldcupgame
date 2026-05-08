# 预测流程

更新日期：2026-05-08
范围：T07A Match Center + L1 Prediction UI
阶段：阶段 1 主循环 MVP

## 1. 入口

用户完成创建球员后默认进入今日赛程。今日赛程由 `match.getToday` 返回：

- `matches`
- `serverTime`

客户端的今日赛程 view model 展示：

- 主队队名、客队队名。
- `kickoffAt` 的本地展示时间。
- `lockAt` 的本地展示时间。
- 比赛状态文案：可预测、已锁盘、进行中、待结算、已结算、已取消、已延期。

状态展示以服务端返回的 `serverTime` 和比赛 `lockAt` 为准。即使客户端本地时间被修改，最终是否允许提交仍由 `prediction.submit` 的服务端判断决定。

## 2. 比赛详情

用户从今日赛程进入单场比赛详情后，客户端调用 `match.getDetail({ matchId })`。

详情 view model 展示：

- `serverTime`：服务端当前时间。
- `lockAt`：本场锁盘时间。
- `canSubmitPrediction`：服务端判断当前是否仍可提交预测。
- `myPredictions`：当前用户对本场已有预测。

若 `myPredictions` 中已存在 `level === "L1"` 的记录，详情展示 L1 已提交态，并隐藏或禁用 L1 提交入口。

若 `canSubmitPrediction === false`，详情展示锁盘态，并隐藏或禁用 L1 提交入口。

## 3. L1 胜平负提交

T07A 只开放 L1，不展示 L2/L3/SUPER UI。

L1 控制器提交固定请求：

```ts
api.prediction.submit({
  matchId,
  playerId,
  level: "L1",
  pick: {
    level: "L1",
    outcome: "home_win" | "draw" | "away_win"
  }
})
```

三个按钮分别对应：

- 主胜：`home_win`
- 平局：`draw`
- 客胜：`away_win`

提交成功后，客户端把返回的 prediction 合并进当前详情的 `myPredictions`，立即展示“L1 已提交”。

## 4. 错误文案

客户端必须优先使用错误码映射，不依赖后端临时 message：

| 错误码 | 展示文案 |
| --- | --- |
| `PREDICTION_DUPLICATE` | 该层预测已提交 |
| `MATCH_LOCKED` | 比赛已锁盘 |
| `MATCH_NOT_FOUND` | 比赛不存在或已下线 |

其他错误沿用后端 message；没有 message 时展示“预测提交失败”。

## 5. 手动验证步骤

若无法打开 Cocos Preview，至少用以下路径人工检查：

1. 启动 Main.scene，使用 mock API。
2. 新用户完成选角后进入今日赛程。
3. 今日赛程应展示队名、开赛时间、锁盘时间、状态。
4. 点击第 1 场进入比赛详情，应看到 `serverTime`、`lockAt`、`canSubmitPrediction`、`myPredictions`。
5. 点击“主胜/平局/客胜”任一按钮，详情应变为“L1 已提交”，并显示对应结果。
6. 再次点击提交入口或通过重复提交场景触发 `PREDICTION_DUPLICATE`，应展示“该层预测已提交”。
7. 进入已锁盘比赛或使用服务端 mock 时间触发 `MATCH_LOCKED`，应展示“比赛已锁盘”。
8. 使用不存在的 `matchId` 调用详情或提交，应展示“比赛不存在或已下线”。
