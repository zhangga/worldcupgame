# 最小埋点与错误日志

更新日期：2026-05-08
任务：T12 最小埋点与错误日志
阶段：阶段 1 主循环 MVP

## 1. 目标

T12 只服务 5/13 前内部试玩排障和主漏斗复盘，不建设复杂分析后台。阶段 1 的埋点目标是回答：

- 新用户是否进入选角并完成球员创建。
- 用户是否能看到比赛、提交预测，以及失败原因是什么。
- 管理员是否录入结果并触发结算。
- 用户是否领取奖励并完成属性升级。

当前实现包含：

- 客户端 `client/assets/scripts/services/telemetry/TelemetryService.ts`：提供 `telemetry.track(eventName, payload)` 占位服务。默认 mock transport 会打印到 console 并把事件存在内存缓冲。
- 云函数 `cloudbase/functions/telemetry/index.js`：提供 `telemetry.log` POC，接收事件、过滤敏感字段、写入函数内存缓冲并返回 `requestId`。

阶段 1 暂不做数据看板、跨天留存分析、用户画像和正式落库索引。

## 2. 事件清单

| 事件名 | 触发点 | 字段 | 说明 |
| --- | --- | --- | --- |
| `onboarding_start` | 新用户进入选角流程时 | `userId`、`route`、`source`、`sessionId` | 判断新手漏斗起点；`userId` 只用内部 ID |
| `player_created` | `player.create` 成功后 | `userId`、`playerId`、`templateId`、`nickname` | 判断创建球员完成率；`nickname` 可选，阶段 1 可不传 |
| `match_viewed` | 用户打开比赛详情时 | `userId`、`playerId`、`matchId`、`matchStatus`、`canSubmitPrediction` | 判断赛程到详情是否打通 |
| `prediction_submitted` | 预测提交成功后 | `userId`、`playerId`、`matchId`、`predictionId`、`level`、`outcome`、`requestId` | 阶段 1 重点看 L1，字段兼容 L2/L3/SUPER |
| `prediction_error` | 预测提交失败后 | `userId`、`playerId`、`matchId`、`level`、`outcome`、`errorCode`、`message`、`requestId` | 用于定位锁盘、重复提交、比赛不存在等错误 |
| `admin_result_set` | `admin.setMatchResult` 成功后 | `userId`、`matchId`、`outcome`、`finalScoreHome`、`finalScoreAway`、`resultSource`、`idempotent`、`requestId` | `userId` 是后台操作者内部 ID，不记录 openid |
| `settlement_triggered` | `settlement.settleMatch/enqueue` 返回后 | `userId`、`matchId`、`settledCount`、`skippedCount`、`failedCount`、`rewardCount`、`idempotent`、`requestId` | 判断结算是否触发、是否重复结算 |
| `reward_claimed` | 奖励领取成功后 | `userId`、`playerId`、`rewardId`、`settlementId`、`trainingPoint`、`coin`、`requestId` | 判断奖励是否转化为资源 |
| `attribute_upgraded` | `player.upgrade` 成功后 | `userId`、`playerId`、`attribute`、`levels`、`spentTrainingPoints`、`oldRank`、`newRank`、`promoted`、`requestId` | 判断训练点是否转化为属性和段位变化 |

## 3. 客户端使用方式

客户端调用统一走：

```ts
import { telemetry } from "../services/telemetry";

await telemetry.track("prediction_error", {
  userId: "user_openid_mock",
  playerId: "player_mock_001",
  matchId: "match_mock_001",
  level: "L1",
  outcome: "home_win",
  errorCode: "MATCH_LOCKED",
  requestId: "req_prediction_submit",
});
```

mock 模式下事件会：

- 过滤不在事件字段白名单内的 payload 字段。
- 过滤手机号、openid、unionid、邮箱、真实姓名、位置等敏感字段。
- 输出到 console。
- 存入 `MockTelemetryTransport` 内存缓冲，供本地 POC 测试读取。

阶段 1 现有页面如需接入，可在控制器成功或失败回调里调用 `telemetry.track`。当前 T12 不改动 T05A/T07A/T08 既有控制器，避免越过任务写入范围。

## 4. 云函数合同

云函数名：`telemetry`

action：`log`

请求示例：

```json
{
  "action": "log",
  "eventName": "prediction_error",
  "payload": {
    "matchId": "match_mock_001",
    "playerId": "player_mock_001",
    "level": "L1",
    "errorCode": "MATCH_LOCKED",
    "requestId": "req_prediction_submit"
  }
}
```

成功响应：

```json
{
  "ok": true,
  "data": {
    "accepted": true,
    "event": {
      "id": "telemetry_prediction_error_20260508093000000_1",
      "eventName": "prediction_error",
      "userId": "user_openid_t12_user",
      "payload": {
        "matchId": "match_mock_001",
        "playerId": "player_mock_001",
        "level": "L1",
        "errorCode": "MATCH_LOCKED",
        "requestId": "req_prediction_submit"
      },
      "recordedAt": "2026-05-08T09:30:00.000Z"
    }
  },
  "requestId": "req_t12_telemetry"
}
```

非法事件或 payload 非对象时返回：

```json
{
  "ok": false,
  "errorCode": "REQUEST_INVALID",
  "message": "eventName is required and must be supported",
  "requestId": "req_t12_telemetry"
}
```

## 5. 隐私边界

阶段 1 最小埋点遵守以下边界：

- 不采集手机号、邮箱、真实姓名、身份证、地址、经纬度、设备通讯录等敏感个人信息。
- 不把 `openid`、`unionid`、`wxOpenid` 写入事件 payload 或响应事件体。
- `userId` 只接受 `user_` 前缀内部 ID；云函数如从 `openid` 上下文识别用户，只转换为内部 `userId`。
- `nickname` 仅在 `player_created` 中作为可选字段，内部试玩可不传；不用于用户画像。
- payload 采用事件级白名单字段，额外字段默认丢弃。
- 当前 POC 只做函数内存缓冲，不做正式数据库落库；后续若落库，需要补集合权限、TTL/保留周期和导出权限说明。

## 6. T12A 接入建议

T12 当前只完成 telemetry 服务、云函数 POC、事件白名单和隐私边界，不自动改动既有页面控制器。为支持 T11 真实试玩漏斗复盘，建议在 T11 前单独派发 T12A，把埋点接到实际触发点：

- `onboarding_start`：新用户进入选角流程时。
- `player_created`：`player.create` 成功后。
- `match_viewed`：用户打开比赛详情时。
- `prediction_submitted` / `prediction_error`：预测提交成功或失败后。
- `attribute_upgraded`：`player.upgrade` 成功后。

T12A 仍应遵守本文件的字段白名单和敏感字段过滤规则。若 T11 前不做 T12A，内部试玩可以继续执行，但漏斗数据需要观察员手工记录，无法依赖自动上报。

## 7. 验收

- 客户端 TypeScript 检查：`npm exec --yes --package typescript@5.4.5 -- tsc -p client/tsconfig.json --noEmit`
- 客户端 mock POC：`npm exec --yes --package tsx -- tsx client/assets/scripts/services/telemetry/TelemetryService.test.mjs`
- 云函数 POC：`node cloudbase/functions/telemetry/telemetry-log.test.mjs`
- 空白字符检查：`git diff --check`
