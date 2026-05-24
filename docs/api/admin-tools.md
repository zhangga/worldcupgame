# Admin Tools API

更新日期：2026-05-17
适用阶段：首发产品版 v1.0 / W0-04 Admin Settlement Ops
范围：内部 admin 赛果录入、人工复核、结算重试、补发/回滚审计；普通客户端不得调用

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
  reason?: string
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
  auditLog: AdminAuditLog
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
- 已有结果后录入不同结果返回 `MATCH_RESULT_CONFLICT`，不覆盖原结果。
- 冲突会写入 `adminAuditLogs`，操作为 `manual_review`，并把 `matches.needsManualReview=true`、`matches.reviewStatus=needs_review`、`matches.manualReview` 写入当前 match。
- `settlement.settleMatch` 遇到 `needsManualReview` / `needs_review` 时返回 `MATCH_NEEDS_REVIEW`，冲突解除前不结算。
- 每次首次录入、重复录入和冲突复核都会记录 `requestId`、`operator`、`reason`、`matchId`、`affectedPredictionIds`。

错误：

- `AUTH_REQUIRED`
- `MATCH_NOT_FOUND`
- `REQUEST_INVALID`
- `MATCH_RESULT_CONFLICT`

## 3. admin.retrySettlement

用途：人工修复坏数据或确认赛果后，对同一 `matchId` 补跑结算。该接口只编排并审计；真正结算仍委托 `settlement.settleMatch`，不直接写 reward 或 inventory。

请求：

```ts
type AdminRetrySettlementRequest = {
  action: "retrySettlement"
  matchId: string
  reason: string
  evidenceIds?: string[]
  affectedPredictionIds?: string[]
}
```

响应：

```ts
type AdminRetrySettlementResponse = {
  settlement: SettlementSettleMatchResponse
  auditLog: AdminAuditLog & {
    operation: "retry_settlement"
    status: "completed" | "failed"
    scope: {
      settledPredictionIds: string[]
      pendingPredictionIds: string[]
      skippedCount: number
      failedCount: number
      rewardIds: string[]
      userIds: string[]
    }
  }
}
```

规则：

- 必须有 admin 权限。
- 必须提供 `reason`。
- 只补 `submitted` 且未有 `settlement:${matchId}:${predictionId}` 的 prediction。
- 已结算 prediction 只计入 `skippedCount`，不重复创建 settlement/reward。
- 失败时仍写审计，`status=failed`，但不吞掉 settlement 错误。

## 4. admin.recordCompensationAction

用途：记录人工复核、重试说明、补发审计或回滚审计。`reward_reissue` 和 `rollback_settlement` 只写 `adminAuditLogs` 与 `adminCompensationRecords`，不直接修改 `rewards`、`inventories` 或 `settlements`。

请求：

```ts
type AdminRecordCompensationActionRequest = {
  action: "recordCompensationAction"
  operation:
    | "manual_review"
    | "retry_settlement"
    | "rollback_settlement"
    | "reward_reissue"
  matchId: string
  targetId?: string
  reason: string
  evidenceIds?: string[]
  affectedPredictionIds?: string[]
  affectedRewardIds?: string[]
  affectedUserIds?: string[]
  scope?: Record<string, unknown>
}
```

响应：

```ts
type AdminRecordCompensationActionResponse = {
  auditLog: AdminAuditLog
  compensationRecord?: AdminCompensationRecord
}
```

`AdminAuditLog` 核心字段：

```ts
type AdminAuditLog = {
  id: string
  operation: string
  matchId: string
  targetId?: string
  reason: string
  evidenceIds: string[]
  operator: string
  requestId: string
  affectedPredictionIds: string[]
  affectedRewardIds: string[]
  affectedUserIds: string[]
  scope: Record<string, unknown>
  status: string
  createdAt: string
  updatedAt: string
}
```

规则：

- `manual_review` / `retry_settlement` 默认只写 audit。
- `reward_reissue` / `rollback_settlement` 写 audit 和 compensation record。
- 如果未传 `affectedPredictionIds`，服务端会按 `matchId` 尝试列出当前 match 下的 prediction 作为影响范围。
- 补发和回滚的实际资源处理必须后续走 settlement/reward/inventory 的幂等链路，不能在 admin 接口直接改库存。

## 5. settlement.settleMatch / settlement.enqueue

用途：按 `matchId` 找出当前 `submitted` 预测，复用 shared 结算规则生成 `settlements` 和 `rewards`，并把成功处理的 prediction 标记为 `settled`。重复触发依赖 settlement/reward 幂等键跳过已处理 prediction。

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
  degraded?: true
  degradedReason?: "settlement_partial_failure"
  retryAction?: "admin.retrySettlement"
  userMessage?: string
  operatorMessage?: string
}
```

校验：

- 只能由 admin 或 system 权限占位调用。
- `matchId` 必须存在。
- 比赛必须已有 `score`，且状态为 `finished` 或 `settled`。

幂等：

- 首次触发创建 `settlement_job_${matchId}`。
- 重复触发返回同一 job，`idempotent: true`。
- W0-04 的 admin retry 也委托该入口执行，不另写 reward 或 inventory。
- 如果部分 prediction 结算失败，已成功用户的 settlement/reward 保持有效；响应返回 `degraded=true`、`retryAction="admin.retrySettlement"`、用户文案和 operator 补偿提示，失败 prediction 保持 `submitted` 并出现在 `pendingPredictions`。

错误：

- `AUTH_REQUIRED`
- `MATCH_NOT_FOUND`
- `MATCH_NEEDS_REVIEW`
- `SETTLEMENT_NOT_READY`：无最终比分或比赛状态未到 `finished/settled`，文案为“结算中，赛果确认后发放奖励”，不创建 settlement/reward。
- `REQUEST_INVALID`

## 6. 本地验收

从仓库根目录运行：

```bash
npm exec --yes --package=tsx -- tsx cloudbase/functions/admin/w0-04-admin-settlement-ops.test.mjs
node tools/seed/t08-admin-settlement.test.mjs
```

预期输出：

```text
T08 admin settlement stub passed
W0-04 admin settlement ops passed
```

这些脚本覆盖：

- 用户提交一条预测。
- 普通客户端调用 `admin.setMatchResult` 被拒绝。
- Admin 录入比分、胜平负、首球方、红牌、late goal、点球事件和人工复核证据。
- 重复录入同一结果保持幂等。
- 不同结果返回 `MATCH_RESULT_CONFLICT`，并进入 `needs_review`，阻止 settlement。
- MVP/POTM 类事件被拒绝。
- `settlement.settleMatch` 找到待结算预测并输出 pending 列表。
- 重复触发 settlement stub 返回同一 job。
- `admin.retrySettlement` 只补未结算 prediction，已结算 prediction 计入 skipped。
- `reward_reissue` / `rollback_settlement` 只写审计和补偿记录，不改 reward/inventory。
