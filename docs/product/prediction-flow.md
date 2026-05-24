# 预测流程

更新日期：2026-05-17
范围：M02 Match Center + L1/L2/L3/SUPER Prediction UI、W1-02 Prediction State Upgrade
阶段：MVP 功能完成；W1 产品化推进中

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

W1-02 后，详情页统一从 `predictionLevelStates` 展示每个层级状态，不再在 UI 组件中临时拼状态文案。

每个层级状态只允许以下 5 种：

| 状态 | 展示文案 | 按钮 |
| --- | --- | --- |
| `available` | 可提交 | 展示 |
| `submitted` | 已提交：预测摘要 | 隐藏 |
| `locked` | 已锁盘 | 隐藏 |
| `settling` | 结算中 | 隐藏 |
| `settled` | 已结算：预测摘要 | 隐藏 |

`finished` 比赛显示 `结算中`，`settled` 比赛或已 settled 的 prediction 显示 `已结算`。若 `myPredictions` 中已存在对应层级记录，详情展示对应层级的提交/结算摘要，并隐藏该层级入口。

## 3. L1/L2/L3/SUPER 提交

L1 胜平负控制器提交固定请求：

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

L2 使用最小预设比分入口，不做复杂输入框。当前 fallback UI 提供：

- `L2 1-0`
- `L2 1-1`
- `L2 0-1`

控制器也支持任意比分参数，但会在客户端先校验 `homeScore`、`awayScore` 必须是 0-20 的整数，并根据比分自动推导 `outcome`：

```ts
api.prediction.submit({
  matchId,
  playerId,
  level: "L2",
  pick: {
    level: "L2",
    outcome: "home_win" | "draw" | "away_win",
    homeScore: number,
    awayScore: number
  }
})
```

L3 在 L2 比分基础上增加一个稳定事件。客户端只展示 `getAvailableSpecialEventOptions()` 返回的稳定事件，不硬开 MVP/POTM、点球、逆转等未进入 v1.0 自动结算口径的事件。

当前只开放：

| 事件 | UI 预设 | 提交值 |
| --- | --- | --- |
| 零封 | `L3 1-0零封` | `clean_sheet` |
| 红牌 | `L3 1-1红牌` | `red_card` |
| 80 分钟后进球 | `L3 2-1 80+` | `late_goal` |

SUPER 复用 L3 的比分 + 事件提交合同，并显示“高风险高奖励”文案。当前 fallback UI 提供 `SUPER 1-0零封`、`SUPER 1-1红牌`、`SUPER 2-1 80+`，提交时带 `confidenceTag: "high_risk_high_reward"`。

提交成功后，客户端把返回的 prediction 合并进当前详情的 `myPredictions`，立即展示对应层级“已提交”。同一层级已提交后只隐藏该层级按钮，不影响其他层级继续提交。

## 4. 错误文案

客户端必须优先使用错误码映射，不依赖后端临时 message：

| 错误码 | 展示文案 |
| --- | --- |
| `PREDICTION_DUPLICATE` | 该层预测已提交 |
| `MATCH_LOCKED` | 比赛已锁盘 |
| `PREDICTION_INVALID` | 预测内容不符合规则 |
| `MATCH_NOT_FOUND` | 比赛不存在或已下线 |

其他错误沿用后端 message；没有 message 时展示“预测提交失败”。

## 5. 手动验证步骤

若无法打开 Cocos Preview，至少用以下路径人工检查：

1. 启动 Main.scene，使用 mock API。
2. 新用户完成选角后进入今日赛程。
3. 今日赛程应展示队名、开赛时间、锁盘时间、状态。
4. 点击第 1 场进入比赛详情，应看到 `serverTime`、`lockAt`、`canSubmitPrediction`、`myPredictions`。
5. 点击“主胜/平局/客胜”任一按钮，详情应变为“L1 胜平负 已提交”，并显示对应结果。
6. 点击 `L2 1-0`、`L2 1-1` 或 `L2 0-1`，详情应变为“L2 比分 已提交”，并显示比分和胜平负。
7. 点击 `L3 1-0零封`、`L3 1-1红牌` 或 `L3 2-1 80+`，详情应变为“L3 事件 已提交”，并显示比分、胜平负和事件。
8. 点击 `SUPER 1-0零封`、`SUPER 1-1红牌` 或 `SUPER 2-1 80+`，详情应变为“SUPER 神预测 已提交”，详情未提交态应出现“高风险高奖励”文案。
9. 同一层级提交成功后，该层级按钮应隐藏；其他未提交层级仍可继续提交。
10. 再次点击提交入口或通过重复提交场景触发 `PREDICTION_DUPLICATE`，应展示“该层预测已提交”。
11. 进入已锁盘比赛或使用服务端 mock 时间触发 `MATCH_LOCKED`，应展示“比赛已锁盘”，并隐藏所有预测提交按钮。
12. 使用非法比分或非法事件触发 `PREDICTION_INVALID`，应展示“预测内容不符合规则”；客户端本地比分范围校验失败时展示“比分需为 0-20 的整数”。
13. 使用不存在的 `matchId` 调用详情或提交，应展示“比赛不存在或已下线”。
14. 使用 finished/settled 假比赛进入详情，确认 L1/L2/L3/SUPER 分别展示“结算中”或“已结算”，不再展示可提交按钮。
