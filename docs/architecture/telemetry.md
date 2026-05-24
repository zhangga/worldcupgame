# 最小埋点与错误日志

更新日期：2026-05-17
任务：T12 最小埋点与错误日志、W3-02 Telemetry Completion
阶段：MVP 已完成；W3 上线级观测补齐中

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
| `app_started` | 客户端启动后 | `userId`、`route`、`clientVersion`、`environment`、`channel` | 判断启动量、构建配置和首屏问题 |
| `onboarding_start` | 新用户进入选角流程时 | `userId`、`route`、`source`、`sessionId` | 判断新手漏斗起点；`userId` 只用内部 ID |
| `player_created` | `player.create` 成功后 | `userId`、`playerId`、`templateId`、`nickname` | 判断创建球员完成率；`nickname` 可选，阶段 1 可不传 |
| `schedule_viewed` | 今日赛程展示后 | `userId`、`playerId`、`matchCount`、`dateKey`、`source` | 判断赛程是否可见、是否无比赛 |
| `match_viewed` | 用户打开比赛详情时 | `userId`、`playerId`、`matchId`、`matchStatus`、`canSubmitPrediction` | 判断赛程到详情是否打通 |
| `prediction_submitted` | 预测提交成功后 | `userId`、`playerId`、`matchId`、`predictionId`、`level`、`outcome`、`requestId` | 阶段 1 重点看 L1，字段兼容 L2/L3/SUPER |
| `prediction_error` | 预测提交失败后 | `userId`、`playerId`、`matchId`、`level`、`outcome`、`errorCode`、`message`、`requestId` | 用于定位锁盘、重复提交、比赛不存在等错误 |
| `admin_result_set` | `admin.setMatchResult` 成功后 | `userId`、`matchId`、`outcome`、`finalScoreHome`、`finalScoreAway`、`resultSource`、`idempotent`、`requestId` | `userId` 是后台操作者内部 ID，不记录 openid |
| `settlement_triggered` | `settlement.settleMatch/enqueue` 返回后 | `userId`、`matchId`、`settledCount`、`skippedCount`、`failedCount`、`rewardCount`、`idempotent`、`requestId` | 判断结算是否触发、是否重复结算 |
| `reward_claimed` | 奖励领取成功后 | `userId`、`playerId`、`rewardId`、`settlementId`、`trainingPoint`、`coin`、`requestId` | 判断奖励是否转化为资源 |
| `attribute_upgraded` | `player.upgrade` 成功后 | `userId`、`playerId`、`attribute`、`levels`、`spentTrainingPoints`、`oldRank`、`newRank`、`promoted`、`requestId` | 判断训练点是否转化为属性和段位变化 |
| `poster_generated` | 海报生成成功或失败后 | `userId`、`playerId`、`templateId`、`posterId`、`status`、`requestId` | 判断晋升卡、神预测卡、PK 战报生成质量 |
| `group_share_opened` | 群预测卡回流打开后 | `userId`、`playerId`、`matchId`、`sourceGroupKey`、`source`、`requestId` | 判断群回流链路；不记录群名 |
| `pk_report_viewed` | PK 战报展示后 | `userId`、`playerId`、`opponentPlayerId`、`opponentSource`、`result`、`requestId` | 判断好友/榜单/AI 对手入口效果 |
| `leaderboard_viewed` | 榜单打开后 | `userId`、`playerId`、`scope`、`scoreType`、`dateKey`、`requestId` | 判断全服榜/预测分榜是否可用 |
| `rewarded_video_completed` | 激励视频完整观看后 | `userId`、`rewardId`、`adScene`、`watchStatus`、`requestId` | 判断广告完整观看和双倍奖励入口 |
| `critical_error` | 关键路径异常降级后 | `userId`、`playerId`、`surface`、`errorCode`、`severity`、`recoverable`、`requestId` | 捕捉启动、结算、海报、广告、榜单等 P0/P1 风险 |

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
- 群回流只记录 `sourceGroupKey`，不记录完整群名、群成员列表或 shareTicket 原文。
- 海报和榜单事件不记录原始头像 URL、外部图片 URL 或完整用户展示名。
- `critical_error` 不记录 stack、原始异常 message、设备通讯录、网络 token 或密钥，只记录归一化 `surface`、`errorCode`、`severity` 和是否可恢复。
- payload 采用事件级白名单字段，额外字段默认丢弃。
- 当前 POC 只做函数内存缓冲，不做正式数据库落库；后续若落库，需要补集合权限、TTL/保留周期和导出权限说明。

## 6. W3-02 覆盖门禁

W3-02 已新增自动检查：

```bash
npm exec --yes --package=tsx -- tsx tools/client-tests/services/telemetry/TelemetryCoverage.test.mjs
npm exec --yes --package=tsx -- tsx tools/client-tests/features/telemetry/W3RuntimeTelemetryHooks.test.mjs
npm exec --yes --package=tsx -- tsx cloudbase/functions/settlement/w3-02-settlement-telemetry.test.mjs
```

该测试确保：

- W3 要求的启动、赛程、海报、群回流、PK、榜单、广告完整观看和关键错误事件均在 `TELEMETRY_EVENT_NAMES` 中。
- `poster_generated` 会丢弃 `openid`、`avatarUrl`。
- `group_share_opened` 会丢弃完整群名。
- `critical_error` 会丢弃非内部 `userId`、stack、手机号。
- `rewarded_video_completed` 会丢弃 `wxOpenid`。
- 运行时 hook 已接入启动、赛程、海报、群回流、PK、榜单、广告完整观看、领奖和关键错误入口。
- `settlement.settleMatch` 会记录 `settlement_triggered`，重复触发会带上 `idempotent` 和跳过计数。
- 云函数 `telemetry.log` 已同步支持 W3 新事件，避免从 mock transport 切到云函数时拒绝 `poster_generated`、`group_share_opened` 等事件。

## 7. 运行时接入状态

已接入：

- `onboarding_start`：新用户进入选角流程时。
- `player_created`：`player.create` 成功后。
- `app_started`：启动完成、用户和赛程读取成功后。
- `schedule_viewed`：今日赛程读取成功后。
- `match_viewed`：用户打开比赛详情时。
- `prediction_submitted` / `prediction_error`：预测提交成功或失败后。
- `settlement_triggered`：服务端 `settlement.settleMatch` 结算触发后。
- `reward_claimed`：客户端领奖成功后。
- `attribute_upgraded`：`player.upgrade` 成功后。
- `poster_generated`：游戏内海报模板生成/切换后。
- `group_share_opened`：群预测分享回流被解析并打开时。
- `pk_report_viewed`：PK 战报进入可展示状态后。
- `leaderboard_viewed`：排行榜读取成功后。
- `rewarded_video_completed`：激励视频完整观看后。
- `critical_error`：启动、配置、登录、赛程等关键路径失败时。

仍需后续 live 验证：

- 真实 CloudBase telemetry 落库、TTL、导出权限和数据保留周期。
- Cocos/WDT 手点时确认 mock buffer 或云函数调用链可见。
- live 隐私样例：接受事件、拒绝事件、关键错误降级路径都只保留白名单字段。

这些 live 缺口现在由 `ops/release/w3-02-telemetry-live-evidence-index.json` 统一跟踪。2026-05-18 起，每个未通过 live requirement 都必须包含 `collectionPlaybook`，说明操作者步骤、允许记录的脱敏 evidence id / requestId 摘要 / owner 结论、禁止记录原始 telemetry payload，以及无法采证时的发布降级决策。2026-05-19 起，人工材料写回索引前必须先通过 `ops/release/w3-02-telemetry-live-review-intake-contract.json`，校验缺失证据 key、owner conclusion、redactionVerified、WDT 720x1280 viewport、原始 payload 不入库和私密字段脱敏。2026-05-20 起，`templateOnly=true`、`status=draft_template_not_evidence` 或未替换 `<redacted ...>` 占位符会被判定为 `blocked_unsafe_review_record`，不能作为 live telemetry 证据写回候选。索引只提交脱敏证据 ID、requestId 口径和结论，不提交原始 payload、截图或录屏。

## 8. 验收

- 客户端 TypeScript 检查：`npm exec --yes --package typescript@5.4.5 -- tsc -p client/tsconfig.json --noEmit`
- 客户端 mock POC：`npm exec --yes --package tsx -- tsx tools/client-tests/services/telemetry/TelemetryService.test.mjs`
- W3 覆盖门禁：`npm exec --yes --package tsx -- tsx tools/client-tests/services/telemetry/TelemetryCoverage.test.mjs`
- W3 运行时 hook 门禁：`npm exec --yes --package tsx -- tsx tools/client-tests/features/telemetry/W3RuntimeTelemetryHooks.test.mjs`
- W3 结算 hook 门禁：`npm exec --yes --package tsx -- tsx cloudbase/functions/settlement/w3-02-settlement-telemetry.test.mjs`
- W3 live evidence 索引门禁：`node tools/release/w3-02-telemetry-live-evidence-index.test.mjs`
- W3 live evidence review intake：`node tools/release/w3-02-telemetry-live-review-intake.test.mjs`
- 云函数 POC：`node cloudbase/functions/telemetry/telemetry-log.test.mjs`
- 空白字符检查：`git diff --check`
