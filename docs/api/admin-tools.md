# Admin Tools API

更新日期：2026-05-08
适用阶段：阶段 1 主循环 MVP
范围：T08 本地 POC，供内部测试录入假比赛结果和触发 settlement stub

## 1. 权限占位

Admin 接口不暴露给普通客户端。当前本地 POC 使用以下任一条件作为管理员或系统权限占位：

- `event.__mockAdmin === true`
- `event.__mockSystem === true`
- `context.ADMIN === true`
- `context.SYSTEM === true`
- `context.role === "admin"` 或 `context.role === "system"`

未带管理员或系统权限的调用返回：

```ts
{
  ok: false,
  errorCode: "AUTH_REQUIRED",
  message: "需要管理员权限" // 或 settlement 的“需要管理员或系统权限”
}
```

正式 CloudBase 实现需要替换为独立后台权限、白名单或云函数调用来源校验。

## 2. admin.setMatchResult

用途：为内部假比赛录入最终结果。写入 `matches.score`、`matches.result`，并把比赛状态推进为 `finished`。

请求：

```ts
type AdminSetMatchResultRequest = {
  action: "setMatchResult"
  matchId: string
  finalScore: {
    home: number
    away: number
  }
  outcome: "home_win" | "draw" | "away_win"
  firstGoalSide: "home" | "away" | "none"
  specialEvents: Array<
    | "clean_sheet"
    | "red_card"
    | "late_goal"
    | "penalty_awarded"
    | {
        type: "clean_sheet" | "red_card" | "late_goal" | "penalty_awarded"
        side?: "home" | "away"
        minute?: number
        outcome?: string
        evidence?: string
      }
  >
  reviewEvidence: Array<string | Record<string, unknown>> | string
  resultSource: "manual_admin" | "api_football" | "backup" | "mock" | string
}
```

响应：

```ts
type AdminSetMatchResultResponse = {
  match: Match & {
    score: {
      home: number
      away: number
      outcome: "home_win" | "draw" | "away_win"
    }
    result: {
      finalScore: {
        home: number
        away: number
        outcome: "home_win" | "draw" | "away_win"
      }
      firstGoalSide: "home" | "away" | "none"
      specialEvents: unknown[]
      reviewEvidence: unknown[]
      resultSource: string
      recordedAt: string
      recordedBy: string
      status: "confirmed"
    }
  }
  result: unknown
  idempotent: boolean
}
```

校验：

- `finalScore.home`、`finalScore.away` 必须是 0-20 的整数。
- `outcome` 必须与 `finalScore` 一致。
- `firstGoalSide` 只能是 `home`、`away`、`none`。
- `specialEvents` 当前只允许 `clean_sheet`、`red_card`、`late_goal`、`penalty_awarded`。
- MVP/POTM 不录入；如果请求包含 `mvp`、`potm`、`mvpPlayer`、`potmPlayer` 或事件类型 `mvp`，返回 `REQUEST_INVALID`。
- `reviewEvidence` 可放人工备注、截图路径占位、来源 URL 或复核说明，但不要写密钥、账号或私有联系人。

幂等与冲突：

- 重复录入完全相同的结果返回 `ok: true` 且 `idempotent: true`。
- 已有结果后录入不同结果返回 `MATCH_RESULT_CONFLICT`，不覆盖原结果。后续如需覆盖，需要单独设计人工确认或 rollback/override action。

错误：

- `AUTH_REQUIRED`
- `MATCH_NOT_FOUND`
- `REQUEST_INVALID`
- `MATCH_RESULT_CONFLICT`

## 3. settlement.settleMatch / settlement.enqueue

用途：T08 的结算触发 stub。它只按 `matchId` 找出当前 `submitted` 预测并生成内存 `settlementJob`，不做预测命中判定、不创建 reward、不修改 prediction 状态。

请求：

```ts
type SettlementSettleMatchRequest = {
  action: "settleMatch" | "enqueue"
  matchId: string
}
```

响应：

```ts
type SettlementSettleMatchResponse = {
  matchId: string
  job: {
    id: string
    matchId: string
    status: "queued"
    predictionIds: string[]
    createdAt: string
    updatedAt: string
  }
  pendingCount: number
  pendingPredictions: Array<{
    id: string
    userId: string
    playerId: string
    matchId: string
    level: "L1" | "L2" | "L3" | "SUPER"
    status: "submitted"
    submittedAt: string
  }>
  settledCount: 0
  skippedCount: 0
  failedCount: 0
  rewardCount: 0
  idempotent: boolean
}
```

校验：

- 只能由 admin 或 system 权限占位调用。
- `matchId` 必须存在。
- 比赛必须已有 `score`，且状态为 `finished` 或 `settled`。

幂等：

- 首次触发创建 `settlement_job_${matchId}`。
- 重复触发返回同一 job，`idempotent: true`。
- T09 已在 settlement POC 中补充 `settlements`、`rewards` 和 prediction 状态更新；T08 文档仍保留 admin 触发入口说明。

错误：

- `AUTH_REQUIRED`
- `MATCH_NOT_FOUND`
- `SETTLEMENT_NOT_READY`
- `REQUEST_INVALID`

## 4. 本地验收

从仓库根目录运行：

```bash
node tools/seed/t08-admin-settlement.test.mjs
```

预期输出：

```text
T08 admin settlement stub passed
```

该脚本覆盖：

- 用户提交一条预测。
- 普通客户端调用 `admin.setMatchResult` 被拒绝。
- Admin 录入比分、胜平负、首球方、红牌、late goal、点球事件和人工复核证据。
- 重复录入同一结果保持幂等。
- 不同结果返回 `MATCH_RESULT_CONFLICT`。
- MVP/POTM 类事件被拒绝。
- `settlement.settleMatch` 找到待结算预测并输出 pending 列表。
- 重复触发 settlement stub 返回同一 job。
