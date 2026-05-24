# O02 赛事数据源验证

更新时间：2026-05-02  
适用项目：夏日足球杯微信小游戏  
写入范围：`ops/data-source/`  
关联任务：T06A L2/L3/神预测接口与规则扩展、T08 Admin Result Input、T09 Settlement + Reward Engine

> 说明：本清单基于 2026-05-02 可访问的官方页面和文档整理。尚未拿到 API key 做真实请求烟测，字段可用性需在账号开通后用目标赛事真实 fixture 做 10-20 次请求验证。外部产品命名仍按 O01 合规结论处理，不使用官方赛事/IP 做宣传表达。

## 0. 执行结论

1. **主源推荐 API-Football/API-SPORTS**：官方 2026 赛事指南明确目标赛事可用 `league=1&season=2026`，赛程已上线；coverage 显示 fixtures events、lineups、fixture statistics、player statistics、standings、players、predictions、odds 等能力可用，但仍需逐场确认。
2. **备源推荐 football-data.org**：适合作为赛程、比分、状态和基础事件的备份校验源；免费档有延迟，深层数据和实时比分需要付费档或附加包。
3. **阶段 1/2 自动结算只应依赖稳定字段**：L1 胜平负、L2 比分、clean_sheet、red_card、late_goal 可进入自动结算候选；penalty_awarded、comeback 需 feature flag 或人工复核；MVP/本场最佳不应进入阶段 1 自动结算。
4. **阶段枚举已补齐 round of 32**：2026 目标赛事包含 round of 32；`packages/shared/src/constants/matches.ts` 和客户端 `MatchStage` 已新增 `round_of_32`。数据同步层仍需保留原始 `roundName`，避免把未知轮次强行映射成错误阶段。
5. **淘汰赛比分口径已定**：L1/L2 以“常规时间 + 加时赛，不含点球大战”的足球比分结算；点球大战胜者如要预测，应作为独立玩法，不混入 `home_win/draw/away_win`。
6. **免费额度不够生产实时结算**：API-Football 免费 100 请求/日适合开发烟测，不适合 104 场赛事期间轮询；按 30-60 秒 live polling + 赛后事件抓取估算，API-Football Pro 7,500 请求/日已足够 MVP。

## 1. 数据源候选与定位

| 优先级 | 数据源 | 定位 | 当前判断 |
| --- | --- | --- | --- |
| 主源 | API-Football / API-SPORTS | 赛程、实时比分、事件、统计、球员评分、coverage 判断 | 推荐作为 v1.0 主同步源；需采购 Pro 起步并做真实请求烟测 |
| 备源 A | football-data.org | 赛程、比分、状态、goals/bookings/subs 备份 | 推荐做比分交叉校验；若需要深层事件，至少评估 Free + Deep Data 或更高付费档 |
| 人工备源 | FIFA.com 官方赛程/比分页 | 争议结果、延迟、源冲突时人工确认 | 不建议未授权抓取；用于 admin 手工录入/复核 |
| 不建议作为 P0 | 社媒、新闻、非授权爬虫 | 快速提醒或运营内容 | 不进入自动结算链路 |

## 2. 价格与调用限制

### 2.1 API-Football/API-SPORTS

| 计划 | 价格 | 日请求量 | 适用判断 |
| --- | --- | --- | --- |
| Free | $0 | 100 requests/day | 开发烟测、字段探索；不适合赛中生产 |
| Pro | $19/month | 7,500 requests/day | 推荐 MVP 起步档；足够单赛事 live polling 和赛后结算 |
| Ultra | $29/month | 75,000 requests/day | 公测或多赛事扩展 |
| Mega | $39/month | 150,000 requests/day | 高并发、多赛事、多页面实时数据 |
| Custom | 需联系 | 官方 FAQ 提到最高可到 1,500,000 requests/day | 大规模媒体化产品再评估 |

补充判断：

- 官方教程写明免费档可访问所有 endpoint，计划差异主要是请求量和历史范围。
- 每次响应 header 会返回日额度和分钟额度剩余量，应在同步任务中记录并触发 backoff。
- 官方 pricing FAQ 表示超额后停止处理请求并返回错误，不会自动超额计费。
- pricing 页部分价格由动态页面展示，采购前必须以 dashboard 当前价格为准。

### 2.2 football-data.org

| 计划 | 价格 | 能力 | 调用限制 | 适用判断 |
| --- | --- | --- | --- | --- |
| Free | €0/month | 12 competitions、fixtures、延迟比分、延迟赛程、积分榜 | 10 calls/minute | 可做低频备份；不适合实时结算 |
| Free w/ Livescores | €12/month | Free 能力 + live scores | 20 calls/minute | 可作为比分备源低成本方案 |
| Free + Deep Data | €29/month | 12 competitions、live scores、fixtures、line-ups/subs、goal scorers、bookings/cards、squads | 30 calls/minute | 若要备份红牌/进球事件，建议评估 |
| Standard | €49/month | 30 competitions | pricing 页显示更高调用量，API policy 页也列通用 throttling | 目标赛事不一定需要 |
| Advanced/Pro | €99/€199 month | 50/100 competitions，Pro 含 120 calls/minute | 以后台为准 | 多赛事扩展再评估 |
| Statistic Add-On | €15/month | corners、offsides、fouls、shots、cards 等 | 需先有 regular plan | 现阶段不必采购 |
| Stats Pro Add-On | €30/month | xG/xA/传球等 33 项 | 需先有 regular plan | 阶段 1/2 不需要 |

补充判断：

- 官方 API policy 写明未认证 100 requests/24h，只能访问 area/competition list；注册免费档 10 requests/minute。
- pricing 页和 policy 页对部分付费档 throttling 描述存在差异，采购前要用账号后台确认。
- football-data.org 的免费页明确写有 “Scores delayed”，因此不能作为阶段 1 自动结算主源。

## 3. 预计调用预算

| 场景 | 推荐 API-Football endpoint | 建议频率 | 单日粗估 |
| --- | --- | --- | --- |
| 赛事基础信息 | `/leagues?id=1&season=2026`、`/teams?league=1&season=2026`、`/fixtures/rounds` | 每日或每周缓存 | 3-10 calls/day |
| 全赛程同步 | `/fixtures?league=1&season=2026` 或按 date 拉取 | 每日 1-4 次 | 1-4 calls/day |
| 比赛日前刷新 | `/fixtures?league=1&season=2026&date=YYYY-MM-DD` | 比赛日前后每小时 | 24 calls/day 以内 |
| Live 状态 | `/fixtures?live=all` 或 `/fixtures?league=1&season=2026&status=...` | 30-60 秒；只在比赛窗口 | 240-960 calls/day |
| 赛后事件 | `/fixtures/events?fixture=...` 或详情批量 ids | 进球/红牌后、FT 后抓取 | 5-10 calls/match |
| 球队统计 | `/fixtures/statistics?fixture=...` | FT 后 1-2 次 | 1-2 calls/match |
| 球员评分 | `/fixtures/players?fixture=...` | FT 后 1-2 次，若启用 MVP | 1-2 calls/match |

结论：若只服务目标赛事，Pro 7,500 calls/day 有充足余量；免费 100/day 只够 smoke test。上线前要实现请求队列和 rate-limit backoff，避免 tight retry 导致封禁。

## 4. 字段映射

### 4.0 M07 工程落地口径

M07 已在 `cloudbase/functions/match/` 增加 `match.syncFixtures` 和本地 fixture adapter：

- 主源 `api_football`：映射 fixture id、UTC kickoff、round、主客队、状态、比分、events。
- 备源 `football_data_org`：映射 match id、UTC kickoff、stage、主客队、状态、比分、goals、bookings。
- 本地无 API key 时使用 `tools/seed/m07-source-fixtures.json` 回放，命令为：

```bash
node tools/seed/m07-fixture-replay.test.mjs
```

当前自动写入的 `specialEvents` 仅包含：

- `clean_sheet`：最终比分任一方为 0。
- `red_card`：API-Football card event detail 含 red/second yellow，或 football-data.org booking card 含 red。
- `late_goal`：进球事件分钟数 >= 80。

MVP/POTM、球员评分、真实球员姓名不进入自动结算字段。完赛但比分、事件或阶段字段缺失时，match 写为 `status = "needs_review"`、`needsManualReview = true`，等待 admin 人工复核，不触发自动发奖。

### 4.0.1 W0-02 live sample 工具

W0-02 新增真实数据源 smoke 工具：

```bash
API_FOOTBALL_KEY=<redacted> FOOTBALL_DATA_TOKEN=<redacted> node tools/seed/w0-02-live-sample.mjs
```

需要留存证据时，使用 `--output` 或 `W0_02_OUTPUT_PATH` 写入脱敏报告：

```bash
API_FOOTBALL_KEY=<redacted> FOOTBALL_DATA_TOKEN=<redacted> node tools/seed/w0-02-live-sample.mjs --output ops/data-source/w0-02-live-sample-report.json
```

默认请求：

- API-Football：`https://v3.football.api-sports.io/fixtures?league=1&season=2026`
- football-data.org：`https://api.football-data.org/v4/competitions/WC/matches?season=2026`

工具输出为脱敏摘要，只包含 endpoint、状态码、样例数量、映射结果、`needs_review` 原因、special event 类型、字段覆盖矩阵和 redacted headers，不保存 API key、token 或原始 payload。`--output` 报告版本为 `w0-02-live-sample-report-20260518`，落盘前会二次过滤白名单字段并替换 env 中的 key/token/secret 值。无 key 时输出和报告状态均为 `blocked_missing_credentials`，只列出缺少的 `API_FOOTBALL_KEY`、`FOOTBALL_DATA_TOKEN`，不能视为 live sample 通过。只有一个 provider 凭据到位时，工具会请求可用 provider 并输出 `status="partial_sampled"`、`ok=false` 和 `verification.missingProviders`；这类报告可用于提前关闭单个 provider 样例缺口，但不能解锁生产或视为 W0-02 完成。本地工具门禁命令为：

```bash
node tools/seed/w0-02-live-sample.test.mjs
```

W0-02 release evidence index 为 `ops/release/w0-02-data-source-live-evidence-index.json`。真实 provider 样例补跑后，只把脱敏报告 ID、字段覆盖、缺失字段、`needs_review`/人工复核降级、配额/限频 owner 结论写回索引；不要把原始响应或凭据写入仓库。每个未通过 flow 已补 `collectionPlaybook`，覆盖凭据就绪、主源样例、备源样例、跨源字段覆盖、人工复核降级、配额限频和脱敏报告存储；采证时只记录 sanitized report id、provider status、字段覆盖摘要和 owner 结论。索引门禁命令为：

```bash
node tools/release/w0-02-data-source-live-evidence-index.test.mjs
```

live sample 的 `requiredFieldCoverage` 必须重点看：

- `kickoffAt`
- `lockAt`
- `status`
- `stage`
- `score`
- `clean_sheet`
- `red_card`
- `late_goal`
- `needs_review`

如果 `missingFields` 非空，不代表工具失败，但代表真实样例还不足以证明字段稳定性；需要补请求 3-5 条更合适的 finished / needs_review 样例，或在 W0-02 报告中写明该字段暂走人工复核。

### 4.1 API-Football -> shared Match

| shared 字段 | API-Football 字段 | 说明/风险 |
| --- | --- | --- |
| `source.provider` | 固定 `api_football` | 主源标识 |
| `source.sourceMatchId` | `fixture.id` | 作为外部 fixture 主键 |
| `source.lastSyncedAt` | 同步任务服务端时间 | 本地写入 |
| `stage` | `league.round` 归一化 | 已支持 `round_of_32`；无法识别时写 `roundName`，不要强行映射到错误阶段 |
| `roundName` | `league.round` | 保留原始轮次，如 `Group Stage - 1`、`Round of 32` |
| `homeTeam.id` | `teams.home.id` | 外部 team id 字符串化 |
| `homeTeam.name` | `teams.home.name` | 不建议直接展示 provider logo/crest，避免素材授权/IP 风险 |
| `homeTeam.shortName` | `teams.home.code` 或名称缩写 | code 不一定稳定，烟测确认 |
| `awayTeam.*` | `teams.away.*` | 同 homeTeam |
| `kickoffAt` | `fixture.date` / `fixture.timestamp` | 使用 UTC 存储；客户端本地化展示 |
| `lockAt` | `kickoffAt - 15min` | 本项目服务端计算，不信任外部源 |
| `status` | `fixture.status.short` | `NS/TBD -> scheduled`；`1H/HT/2H/ET/P/BT/LIVE -> live`；`FT/AET/PEN -> finished`；`PST -> postponed`；`CANC/ABD/SUSP -> cancelled/postponed/needs_review` |
| `score.home` | `goals.home` 或 `score.fulltime.home + score.extratime.home` | 淘汰赛含加时，不含点球大战 |
| `score.away` | 同上 | 同上 |
| `score.outcome` | 派生 | `home > away -> home_win`，相等 -> `draw`，`away > home -> away_win` |

### 4.2 API-Football -> L3/SUPER 特殊事件

| `PredictionSpecialEvent` | API-Football 字段 | 自动结算等级 | 风险 |
| --- | --- | --- | --- |
| `clean_sheet` | final score: 任一方失球为 0 | 稳定，可自动 | 当前 schema 未记录是哪一方零封；只可解释为“本场出现零封” |
| `red_card` | events 中 `type=Card` 且 detail 为 Red Card/Second Yellow | 稳定，可自动 | 需统一第二黄变红是否计入；建议计入 |
| `late_goal` | goal event `time.elapsed >= 80`，含 injury time | 稳定，可自动 | 阈值需产品确认；加时赛是否纳入需确认 |
| `penalty_awarded` | events 中 Penalty/Missed Penalty/penalty goal | 中风险，建议 feature flag | 数据源通常记录“点球被罚/命中/罚丢”，不一定记录“被判罚但取消/未执行”；建议玩法文案改成“出现点球” |
| `comeback` | goal timeline 派生：最终不败/获胜方曾落后 | 中高风险，建议人工复核或 feature flag | 依赖完整进球事件顺序；没有 events 时不能只靠半场比分 |
| `no_special_event` | 上述事件均未发生 | 中风险 | 只有在 events 完整且同步完成后才可判定 |
| MVP/POTM | `/fixtures/players?fixture=...` 的 player rating 可推内部最佳 | 不建议阶段 1/2 自动结算 | 不是官方 MVP 字段；评分可能延迟/修正；football-data.org 无等价字段 |

### 4.3 football-data.org -> shared Match

| shared 字段 | football-data.org 字段 | 说明/风险 |
| --- | --- | --- |
| `source.provider` | 固定 `backup` | 备源标识，建议保留 `sourceSource=football_data_org` 扩展字段 |
| `source.sourceMatchId` | `id` | 备源 match id |
| `stage` | `season.stages`、match `stage/group/matchday` | v4 对杯赛阶段可用，但要烟测 2026 目标赛季 |
| `homeTeam.id/name/shortName` | `homeTeam.id/name/shortName/tla` | 不使用 crest 作为首包素材 |
| `awayTeam.*` | `awayTeam.*` | 同上 |
| `kickoffAt` | `utcDate` | UTC |
| `status` | `status` | `SCHEDULED/TIMED -> scheduled`；`IN_PLAY/PAUSED -> live`；`FINISHED -> finished`；`POSTPONED/CANCELLED` 同名映射 |
| `score.home/away` | `score.fullTime.home/away`，可参考 `score.duration` | 若 `duration` 是 EXTRA_TIME/PENALTY_SHOOTOUT，需按项目口径剔除点球大战 |
| `score.outcome` | `score.winner` 或比分派生 | football-data winner 常用 HOME_TEAM/AWAY_TEAM/DRAW，需要映射 |
| 进球事件 | `goals[]`，需 unfold | Free + Deep Data 及 header 展开策略相关 |
| 红黄牌 | `bookings[]`，需 unfold | 免费/低档可能没有 |
| 换人/阵容 | `substitutions[]`、lineups，需 unfold | 阶段 1/2 非核心 |

## 5. MVP 与特殊事件风险结论

| 字段/玩法 | 能否进阶段 1 | 能否进阶段 2 | 建议 |
| --- | --- | --- | --- |
| L1 胜平负 | 是 | 是 | 自动结算；比分源冲突时暂停 |
| L2 比分 | 是 | 是 | 自动结算；淘汰赛含加时，不含点球大战 |
| L3 clean_sheet | 是 | 是 | 自动结算；定义为“本场出现任一方零封” |
| L3 red_card | 是 | 是 | 自动结算；第二黄变红计入 |
| L3 late_goal | 是，需定阈值 | 是 | 建议定义为 80 分钟及以后含补时出现进球 |
| L3 penalty_awarded | 不建议默认开 | 可开 feature flag | 文案改成“出现点球”，并以罚点球事件为准 |
| L3 comeback | 不建议默认开 | 可开 feature flag + 人工复核 | 依赖完整事件 timeline，源缺失时 void |
| 神预测 SUPER | 可做接口，不建议真实结算 | 可灰度 | 如果包含特殊事件，按对应事件最低可靠性处理 |
| MVP/POTM | 否 | 不建议自动结算 | 若产品坚持，改成“本场最高评分球员”，T+30/T+60 后用 API-Football rating + 人工复核 |

## 6. 结算降级建议

### 6.1 同步状态

| 状态 | 触发条件 | 用户侧表现 | 后端动作 |
| --- | --- | --- | --- |
| `scheduled` | 已有 kickoffAt，未锁盘 | 可预测 | 每日刷新赛程 |
| `locked` | `serverNow >= lockAt` | 不可提交 | 不依赖外部源 |
| `live` | 主源状态为 live | 显示比赛进行中 | 30-60 秒轮询 live status；只存必要比分 |
| `finished_pending_verify` | 主源 FT/AET/PEN | 显示“结算中” | 等待 2 次稳定轮询或 T+10 分钟 |
| `needs_review` | 主源/备源冲突，事件缺失，淘汰赛口径不明 | 显示“人工复核中” | admin 手工确认后结算 |
| `settled` | 自动或人工结算完成 | 可领奖 | 幂等发奖 |
| `void` | 比赛取消/腰斩/长期延期 | 退还/安慰奖励 | 预测标记 void，不按胜负发奖 |

### 6.2 自动结算优先级

1. **L1/L2**：主源比分 `finished` 后 T+10 分钟再次拉取；若比分未变且备源一致或备源未及时返回，则可自动结算。
2. **L3 稳定事件**：clean_sheet 只依赖最终比分；red_card/late_goal 依赖 events；events 缺失时进入 `needs_review`。
3. **中风险事件**：penalty_awarded、comeback 默认不开；开启后若主源事件不完整或备源无法确认，预测标记 `void` 或走 admin。
4. **SUPER/神预测**：只在所有依赖字段均达到可结算状态时结算；任一字段缺失，不要用猜测补齐。
5. **MVP/POTM**：不进入自动结算。若后续做“本场最高评分球员”，至少 T+60 后读取 `/fixtures/players`，并允许 admin override。

### 6.3 源异常处理

| 异常 | 降级 |
| --- | --- |
| API-Football quota exhausted | 停止 live 高频轮询；展示“数据同步延迟”；只保留 FT 后低频重试 |
| API-Football 5xx/499 | 指数退避，最多重试 1-2 次；不要 tight loop |
| 主源 FT 但 events 为空 | L1/L2 可等比分稳定后结算；L3/SUPER 进入 `needs_review` 或 `void` |
| 主源和备源比分冲突 | 暂停全部结算，admin 用官方赛程/比分页人工确认 |
| 比赛 postponed/cancelled | 预测状态 `void`；可给小额安慰奖励但不计准确率 |
| 比赛 suspended/abandoned | 保持 `needs_review`，等待官方重赛/补赛决定 |
| 点球大战 | 默认不计入 L2 比分；如产品要预测晋级方，新增独立字段 |

## 7. 接入验证清单

### 7.1 API key 到位后 24 小时内

- [ ] 在 API-Football dashboard 确认 `league=1&season=2026` 的 coverage flags。
- [ ] 请求 `/fixtures?league=1&season=2026`，保存 3 条真实 fixture 样例 JSON。
- [ ] 请求 `/teams?league=1&season=2026`，确认 team id、name、code 字段。
- [ ] 对 1 场已完赛历史样例请求 `/fixtures/events`、`/fixtures/statistics`、`/fixtures/players`，验证事件/评分结构。
- [ ] 在 football-data.org 请求 `competitions/WC/matches` 或目标赛事等价 endpoint，确认 2026 season 是否已可用。
- [ ] 记录两源同一场比赛的 id 映射方式：按 kickoffAt + home/away name normalize 匹配。

### 7.2 需要补到工程的字段/开关

| 项 | 建议 |
| --- | --- |
| `MATCH_STAGES` | 已新增 `round_of_32`；同步层继续保留原始 `roundName` |
| source provider | 当前只有 `"manual" | "api_football" | "backup" | "mock"`，可保留，但建议另加 `sourceName` 或 `providerMeta` 区分 football-data.org |
| raw source snapshot | matches 或单独集合保留最近一次原始 payload 摘要，便于申诉和复盘 |
| feature flags | `prediction.special.cleanSheet.enabled`、`redCard.enabled`、`lateGoal.enabled`、`penalty.enabled`、`comeback.enabled`、`mvp.enabled=false` |
| admin override | 支持比分、事件、void 原因、source evidence URL |
| settlement reason | 写入 `settlementResult.reason`，说明自动/人工/void/源缺失 |

## 8. 推荐阶段策略

### 阶段 1（5/1-5/13）

- 使用 mock + manual admin 跑通完整闭环。
- T06A 可以实现 L1/L2/L3/SUPER schema，但真实数据依赖用 feature flag 标注。
- L3 默认只开 clean_sheet、red_card、late_goal 的规则测试；penalty/comeback/MVP 不作为必达。
- T08 admin 录入结果时保留可选事件字段，便于假数据演练。

### 阶段 2（5/14-5/30）

- 接入 API-Football Pro，完成真实 schedule sync 和比分同步。
- football-data.org 作为比分备源；若预算允许，采购 Free + Deep Data 做 goals/bookings 备份。
- 小流量灰度时打开 red_card/late_goal 自动结算；penalty/comeback 先人工审核。
- MVP 仍关闭，除非产品改成“本场最高评分球员”并接受非官方口径。

### 阶段 3（5/31-6/10）

- 做真实数据源延迟演练：主源不可用、备源延迟、比分冲突、事件缺失。
- 完成每场赛后 T+10/T+30/T+60 三档结算策略。
- 建立 admin 值班 SOP：热门场次 FT 后 15 分钟内检查比分和特殊事件。

## 9. 证据与来源

| 来源 | 核验日期 | 关键结论 |
| --- | --- | --- |
| [API-Football pricing](https://www.api-football.com/pricing) | 2026-05-02 | 官方 FAQ 说明可定制到 1,500,000 requests/day；超额后停止处理请求而非自动超额计费。价格表动态展示，采购前以 dashboard 为准。 |
| [API-Football 2026 赛事使用指南](https://www.api-football.com/news/post/fifa-world-cup-2026-guide-to-using-data-with-api-sports) | 2026-05-02 | 目标赛事使用 `league=1&season=2026`；赛程已上线；coverage 示例包含 events、lineups、statistics、players、predictions、odds；fixtures/events 数据 15 秒级更新，players/statistics 可用于球员评分。 |
| [API-Football 入门指南](https://www.api-football.com/news/post/how-to-get-started-with-api-football-the-complete-beginners-guide) | 2026-05-02 | 免费 100 requests/day；Pro $19/月 7,500/day；Ultra $29/月 75,000/day；Mega $39/月 150,000/day；所有计划含所有 endpoints，响应 header 返回限额剩余。 |
| [football-data.org pricing](https://www.football-data.org/pricing) | 2026-05-02 | Free 有 12 competitions、fixtures、延迟 scores/schedules、10 calls/min；€12/月 live scores；€29/月 deep data 含 line-ups/subs、goalscorers、bookings/cards。 |
| [football-data.org API policies](https://docs.football-data.org/general/v4/policies.html) | 2026-05-02 | 未认证 100 requests/24h 且只访问 area/competition list；注册免费档 10 requests/min；支持通过 unfold headers 展开 lineups、bookings、subs、goals。 |
| [football-data.org quickstart](https://www.football-data.org/documentation/quickstart) | 2026-05-02 | `competitions/WC/teams`、`competitions/{id}/matches`、score/goals/bookings/substitutions 等字段可用于备源映射；世界杯 competition code 示例为 `WC`。 |
| [FIFA 官方赛程/比分页](https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026/scores-fixtures) | 2026-05-02 | 官方页面提供目标赛事赛程和赛果展示，可作为人工复核来源；不建议未授权自动抓取进入生产链路。 |

## 10. 主线程已接受的执行口径

决策记录：`docs/decisions/0007-data-source-and-settlement-policy.md`。

1. 接受 **L1/L2 淘汰赛按常规时间 + 加时赛、不含点球大战** 的结算口径。
2. 已补 `round_of_32` 到 shared 和客户端 `MATCH_STAGES`。
3. L3 `late_goal` 定义为 **80 分钟及以后进球**，包含补时和加时赛。
4. `penalty_awarded` 对外文案改为“出现点球”，仅按实际罚点球事件结算，默认 feature flag 关闭。
5. MVP/POTM 不进入 v1.0 自动结算；若后续保留相似玩法，改成“本场最高评分球员”，T+60 后延迟结算并支持人工覆盖。
6. 采购策略按 API-Football Pro 作为 6 月主源最低档推进；football-data.org 先做比分/状态备源，是否追加 Deep Data 取决于红牌/进球事件备份预算。
