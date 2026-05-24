import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(__filename), "../..");

const docPaths = [
  "docs/project-progress-board.md",
  "docs/subagent-dispatch-quickstart.md",
  "docs/plans/v1-launch-product-plan.md",
];

const requiredPatterns = [
  {
    id: "platform-flow-cloudbase-dependency",
    pattern:
      /`required_platform_flows`[^。\n]*(?:等待|依赖|waits|depends)[^。\n]*`cloudbase_live_smoke`/i,
  },
  {
    id: "release-gate-m17-dependency",
    pattern:
      /`release_decision_guard`[^。\n]*(?:携带|继承|包含|carries|inherits|includes)[^。\n]*`ops_m17_mapping_review`/i,
  },
  {
    id: "local-ready-no-go-boundary",
    pattern: /`stillNoGo=true`[^。\n]*(?:不替代|does not replace)[^。\n]*(?:飞书|Feishu|live|WDT)/i,
  },
  {
    id: "local-ready-private-input-boundary",
    pattern:
      /`ops_m17_mapping_review`[^。\n]*(?:私有输入|private input|私有 M17 映射源|private M17 mapping source)/i,
  },
  {
    id: "owner-next-actions-private-input-boundary",
    pattern:
      /`ops\/release\/v1-launch-owner-next-actions\.json`[^。\n]*(?:私有输入|private input)[^。\n]*`ops_m17_mapping_review`/i,
  },
  {
    id: "regression-baseline-128",
    pattern: /128\/128 Pass/,
  },
  {
    id: "no-writeback-chain-boundary",
    pattern:
      /`W4-02:v1-no-writeback-chain`[^。\n]*(?:submissionReadiness|closureReadiness|no-writeback|写回|evidence index|Dry Run)[^。\n]*(?:stillNoGo=true|no-go|不关闭|不替代|does not close)/i,
  },
  {
    id: "owner-template-pack-private-input-boundary",
    pattern:
      /`ops\/release\/w4-02-owner-review-template-pack\.json`[^。\n]*(?:私有输入|private input|私有 M17 映射源|private M17 mapping source)/i,
  },
  {
    id: "owner-template-pack-skeleton-validation-boundary",
    pattern:
      /`ops\/release\/w4-02-owner-review-template-pack\.json`[^。\n]*(?:skeleton|模板)[^。\n]*(?:intake|校验|验证)[^。\n]*(?:拒绝|fail|blocked)/i,
  },
  {
    id: "blocker-crosswalk-template-safety-boundary",
    pattern:
      /`ops\/release\/v1-launch-blocker-crosswalk\.json`[^。\n]*(?:templateSafety|模板 safety|模板安全|skeleton)[^。\n]*(?:blocked|拒绝|校验)/i,
  },
  {
    id: "action-queue-template-safety-boundary",
    pattern:
      /`ops\/release\/v1-launch-action-queue\.json`[^。\n]*(?:templateSafety|模板 safety|模板安全|skeleton)[^。\n]*(?:blocked|拒绝|校验)/i,
  },
  {
    id: "owner-next-actions-template-safety-boundary",
    pattern:
      /`ops\/release\/v1-launch-owner-next-actions\.json`[^。\n]*(?:templateSafety|模板 safety|模板安全|skeleton)[^。\n]*(?:blocked|拒绝|校验)/i,
  },
  {
    id: "owner-next-actions-owner-print-boundary",
    pattern:
      /`node tools\/release\/v1-launch-owner-next-actions\.mjs --print --owner [^`]+`[^。\n]*(?:summary|sourceQueue|owner 视图|owner view)[^。\n]*(?:过滤|filters|只输出|only prints)[^。\n]*(?:不替代|does not close|真实证据)/i,
  },
  {
    id: "owner-command-integrity-boundary",
    pattern:
      /`ops\/release\/v1-launch-owner-command-integrity\.json`[^。\n]*(?:owner command|命令完整性|operator command|执行命令)[^。\n]*(?:scriptMissingCount=0|unsafeCommandCount=0|outputPathViolationCount=0|validatePathViolationCount=0)[^。\n]*(?:stillNoGo=true|不替代|does not close)/i,
  },
  {
    id: "owner-command-integrity-broadened-artifacts",
    pattern:
      /`ops\/release\/v1-launch-owner-command-integrity\.json`[^。\n]*(?:review snapshot|blocker crosswalk|submission\/closure readiness|evidence index|command-bearing)[^。\n]*(?:artifactCount=41|commandCount=1518)[^。\n]*(?:unsupportedCommandCount=0|envAssignmentViolationCount=0)[^。\n]*(?:stillNoGo=true|不替代|does not close|不关闭)/i,
  },
  {
    id: "gui-tooling-readiness-boundary",
    pattern:
      /`ops\/release\/v1-launch-gui-tooling-readiness\.json`[^。\n]*(?:GUI tooling|工具链|Cocos|WDT)[^。\n]*(?:readyForManualGuiCapture|ready_for_manual_gui_capture)[^。\n]*(?:stillNoGo=true|不替代|does not close)/i,
  },
  {
    id: "gui-tooling-currentness-boundary",
    pattern:
      /`ops\/release\/v1-launch-gui-tooling-currentness\.json`[^。\n]*(?:GUI tooling|工具链|Cocos|WDT|当前性)[^。\n]*(?:2026-05-23|currentReviewDate|mustRerunToolingProbeBeforeManualCapture)[^。\n]*(?:stillNoGo=true|不替代|does not close|不关闭)/i,
  },
  {
    id: "local-ready-template-safety-boundary",
    pattern:
      /`ops\/release\/v1-launch-local-ready-slice\.json`[^。\n]*(?:templateSafety|模板 safety|模板安全|skeleton)[^。\n]*(?:blocked|拒绝|校验)/i,
  },
  {
    id: "local-ready-execution-plan-boundary",
    pattern:
      /`ops\/release\/v1-launch-local-ready-slice\.json`[^。\n]*(?:executionPlan|执行计划|minimumEvidenceOutputs|最小证据输出)[^。\n]*(?:stillNoGo=true|不替代|does not close)/i,
  },
  {
    id: "local-ready-owner-print-boundary",
    pattern:
      /`node tools\/release\/v1-launch-local-ready-slice\.mjs --print --owner [^`]+`[^。\n]*(?:summary|executionPlan|stillBlockedActions|owner 视图|owner view)[^。\n]*(?:过滤|filters|只输出|only prints)[^。\n]*(?:stillNoGo=true|不替代|does not close)/i,
  },
  {
    id: "blocking-input-request-pack-boundary",
    pattern:
      /`ops\/release\/v1-launch-blocking-input-request-pack\.json`[^。\n]*(?:blocking input|输入请求|请求包|owner dispatch)[^。\n]*(?:external|GUI|M17|dependency|依赖)[^。\n]*(?:stillNoGo=true|不是证据|不替代|does not close|不关闭)/i,
  },
  {
    id: "blocking-input-checkpoints-release-owner-downgrade-guard",
    pattern:
      /`ops\/release\/w4-02-owner-handoff\.json`[^。\n]*`ops\/release\/w4-02-review-snapshot\.json`[^。\n]*`ops\/release\/v1-launch-completion-audit\.json`[^。\n]*(?:blockingInputRequests|blocking input)[^。\n]*(?:releaseOwnerDowngradeGuard|release-owner downgrade|降级 guard)[^。\n]*(?:not_recorded|release-owner downgrade intake result is missing)[^。\n]*(?:no-go|stillNoGo=true|不关闭|不是证据|不替代)/i,
  },
  {
    id: "gui-evidence-preflight-boundary",
    pattern:
      /`ops\/release\/v1-launch-gui-evidence-preflight\.json`[^。\n]*(?:E owner|GUI|720x1280|captureQueue|采证)[^。\n]*(?:stillNoGo=true|不替代|does not close|不关闭)/i,
  },
  {
    id: "gui-evidence-preflight-report-assembly-boundary",
    pattern:
      /`ops\/release\/v1-launch-gui-evidence-preflight\.json`[^。\n]*(?:reportAssemblyPlan|report assembly|填报导航|report-ready)[^。\n]*(?:不是证据|generatedReportsAreNotEvidence|不替代|does not close)/i,
  },
  {
    id: "gui-owner-checklist-boundary",
    pattern:
      /`ops\/release\/v1-launch-gui-owner-checklist\.json`[^。\n]*(?:capture checklist|采证清单|owner checklist|GUI)[^。\n]*(?:不是证据|generatedReportsAreNotEvidence|不替代|does not close)/i,
  },
  {
    id: "gui-review-draft-pack-boundary",
    pattern:
      /`ops\/release\/v1-launch-gui-review-draft-pack\.json`[^。\n]*(?:draft pack|草稿|skeleton|W1|UX)[^。\n]*(?:templateOnly|blocked_unsafe_review_record|不是证据|不替代|does not close)/i,
  },
  {
    id: "gui-review-intake-freshness-boundary",
    pattern:
      /`ops\/release\/w1-core-flow-review-intake-contract\.json`[^。\n]*`ops\/release\/ux-game-feel-review-intake-contract\.json`[^。\n]*(?:freshReviewNotBefore|reviewedAt)[^。\n]*2026-05-22T00:00:00\+08:00[^。\n]*(?:stale|过期|旧版|拒绝|blocked_unsafe_review_record)/i,
  },
  {
    id: "gui-closure-readiness-boundary",
    pattern:
      /`ops\/release\/v1-launch-gui-closure-readiness\.json`[^。\n]*(?:closure readiness|闭环预检|写回预检|GUI)[^。\n]*(?:blocked_missing_owner_results|stillNoGo=true|不是证据|不替代|does not close)/i,
  },
  {
    id: "gui-submission-integrity-boundary",
    pattern:
      /`ops\/release\/v1-launch-gui-submission-integrity\.json`[^。\n]*(?:submission integrity|提交完整性|report\/result|resultMatchesReport|validator-derived|validator 生成)[^。\n]*(?:blocked_missing_owner_reports|stillNoGo=true|不是证据|不替代|does not close)/i,
  },
  {
    id: "m17-ops-closure-readiness-boundary",
    pattern:
      /`ops\/playtest\/m17-gray-rollout\/m17-ops-closure-readiness\.json`[^。\n]*(?:OPS|M17|closure readiness|闭环预检|Dry Run)[^。\n]*(?:blocked_missing_mapping_result|stillNoGo=true|不是证据|不替代|does not close|私有映射)/i,
  },
  {
    id: "review-snapshot-owner-routing-summaries",
    pattern:
      /`ops\/release\/w4-02-review-snapshot\.json`[^。\n]*(?:action queue|action-queue|owner next actions|local ready slice)[^。\n]*(?:owner next actions|local ready slice|owner 执行板|本地 ready)/i,
  },
  {
    id: "review-window-currentness-boundary",
    pattern:
      /`ops\/release\/v1-launch-review-window-currentness\.json`[^。\n]*(?:review window|owner review|复核窗口|重新排期)[^。\n]*(?:recommendedNextReviewAt|2026-05-24T18:00:00\+08:00)[^。\n]*(?:stillNoGo=true|keepsNoGo=true|不替代|does not close)/i,
  },
  {
    id: "completion-audit-next-local-progress-boundary",
    pattern:
      /`ops\/release\/v1-launch-completion-audit\.json`[^。\n]*(?:nextLocalProgress|本地可推进|noCredentialRequired|readyWithoutPrivateInput)[^。\n]*(?:stillNoGo=true|不替代|does not close)/i,
  },
  {
    id: "completion-audit-currentness-boundary",
    pattern:
      /`ops\/release\/v1-launch-completion-audit\.json`[^。\n]*(?:reviewWindowCurrentness|w0ExternalReadinessCurrentness|当前性)[^。\n]*(?:2026-05-24|recommendedNextReviewAt|currentReviewDate)[^。\n]*(?:stillNoGo=true|不替代|does not close|不关闭)/i,
  },
  {
    id: "completion-audit-aggregate-readiness-checkpoints",
    pattern:
      /`ops\/release\/v1-launch-completion-audit\.json`[^。\n]*(?:submissionReadiness|closureReadiness|aggregate readiness|提交 readiness|闭环预检)[^。\n]*(?:releasePreflightGuards|releaseSafetyScanGuard|blockingInputRequestFreshnessGuard|安全扫描|freshness)[^。\n]*(?:stillNoGo=true|不替代|does not close|不关闭)/i,
  },
  {
    id: "completion-audit-requirement-print-boundary",
    pattern:
      /`node tools\/release\/v1-launch-completion-audit\.mjs --print --requirement [^`]+`[^。\n]*(?:requirement_view|单 requirement|单项|scoped)[^。\n]*(?:不替代|does not close|真实证据)/i,
  },
  {
    id: "completion-audit-gui-preflight-routing",
    pattern:
      /`ops\/release\/v1-launch-completion-audit\.json`[^。\n]*(?:Wave 1 GUI|UX game-feel|E owner|GUI 单项)[^。\n]*`node tools\/release\/v1-launch-gui-evidence-preflight\.mjs --print`/i,
  },
  {
    id: "w0-external-readiness-gui-fallback-preflight",
    pattern:
      /`ops\/release\/w0-external-readiness-snapshot\.json`[^。\n]*(?:UX-GUI|W1-GUI|本地 fallback|local fallback)[^。\n]*`node tools\/release\/v1-launch-gui-evidence-preflight\.mjs --print`/i,
  },
  {
    id: "w0-external-readiness-currentness-boundary",
    pattern:
      /`ops\/release\/w0-external-readiness-currentness\.json`[^。\n]*(?:W0|CloudBase|data-source|外部探针|external probe|owner probe)[^。\n]*(?:2026-05-24|currentReviewDate|ownerProbeRequiredBeforeLiveCommands)[^。\n]*(?:stillNoGo=true|不替代|does not close|不关闭)/i,
  },
  {
    id: "w0-external-closure-readiness-boundary",
    pattern:
      /`ops\/release\/w0-external-closure-readiness\.json`[^。\n]*(?:W0-01|W0-02|CloudBase|data-source|external)[^。\n]*(?:blocked_missing_external_results|stillNoGo=true|不是证据|不替代|does not close)/i,
  },
  {
    id: "w0-external-review-draft-pack-boundary",
    pattern:
      /`ops\/release\/v1-launch-w0-external-review-draft-pack\.json`[^。\n]*(?:W0-01|W0-02|CloudBase|data-source|external)[^。\n]*(?:templateOnly|blocked_unsafe_review_record|blocked_missing_live|不是证据|不替代|does not close)/i,
  },
  {
    id: "w0-external-submission-integrity-boundary",
    pattern:
      /`ops\/release\/v1-launch-w0-external-submission-integrity\.json`[^。\n]*(?:W0-01|W0-02|CloudBase|data-source|submission integrity|提交完整性|report\/result|resultMatchesReport|validator-derived|validator 生成)[^。\n]*(?:blocked_missing_external_reports|stillNoGo=true|不是证据|不替代|does not close)/i,
  },
  {
    id: "ops-closure-readiness-boundary",
    pattern:
      /`ops\/release\/v1-launch-ops-closure-readiness\.json`[^。\n]*(?:W3-02|W3-04|W4-02|telemetry|staging|platform)[^。\n]*(?:blocked_missing_ops_results|stillNoGo=true|不是证据|不替代|does not close)/i,
  },
  {
    id: "ops-review-draft-pack-boundary",
    pattern:
      /`ops\/release\/v1-launch-ops-review-draft-pack\.json`[^。\n]*(?:W3-02|W3-04|W4-02|telemetry|staging|platform)[^。\n]*(?:templateOnly|blocked_unsafe_review_record|不是证据|不替代|does not close)/i,
  },
  {
    id: "ops-submission-integrity-boundary",
    pattern:
      /`ops\/release\/v1-launch-ops-submission-integrity\.json`[^。\n]*(?:W3-02|W3-04|W4-02|telemetry|staging|platform|submission integrity|提交完整性|report\/result|resultMatchesReport|validator-derived|validator 生成)[^。\n]*(?:blocked_missing_ops_reports|stillNoGo=true|不是证据|不替代|does not close)/i,
  },
  {
    id: "ops-decision-draft-pack-boundary",
    pattern:
      /`ops\/release\/v1-launch-ops-decision-draft-pack\.json`[^。\n]*(?:M17|release-owner|downgrade|私有映射|release decision)[^。\n]*(?:templateOnly|blocked_unsafe_review_record|blocked_unsafe_downgrade_record|不是证据|不替代|does not close)/i,
  },
  {
    id: "ops-decision-submission-integrity-boundary",
    pattern:
      /`ops\/release\/v1-launch-ops-decision-submission-integrity\.json`[^。\n]*(?:M17|release-owner|downgrade|私有映射|release decision|submission integrity|提交完整性|report\/result|resultMatchesReport|validator-derived|validator 生成)[^。\n]*(?:blocked_missing_ops_decision_reports|stillNoGo=true|不是证据|不替代|does not close)/i,
  },
  {
    id: "submission-readiness-index-boundary",
    pattern:
      /`ops\/release\/v1-launch-submission-readiness-index\.json`[^。\n]*(?:12|十二|GUI|W0|OPS|M17|submission readiness|提交 readiness|report\/result)[^。\n]*(?:blocked_missing_submission_reports|stillNoGo=true|不是证据|不替代|does not close)/i,
  },
  {
    id: "owner-handoff-closure-readiness-checkpoint",
    pattern:
      /`ops\/release\/w4-02-owner-handoff\.json`[^。\n]*(?:closureReadiness|closure readiness|闭环预检|写回预检)[^。\n]*`ops\/release\/v1-launch-closure-readiness-index\.json`[^。\n]*(?:blocked_missing_closure_results|stillNoGo=true|不关闭|不替代|does not close)/i,
  },
  {
    id: "closure-readiness-index-boundary",
    pattern:
      /`ops\/release\/v1-launch-closure-readiness-index\.json`[^。\n]*(?:8|八|GUI|W0|OPS|M17|closure readiness|闭环预检|writeback|写回)[^。\n]*(?:blocked_missing_closure_results|stillNoGo=true|不是证据|不替代|does not close)/i,
  },
  {
    id: "release-safety-scan-boundary",
    pattern:
      /`ops\/release\/v1-launch-release-safety-scan\.json`[^。\n]*(?:raw evidence|原始证据|credential|凭据|private identity|私密身份|official|博彩|安全扫描)[^。\n]*(?:violationCount=0|零违规|不关闭|不替代|does not close|stillNoGo=true)/i,
  },
  {
    id: "release-safety-scan-raw-evidence-file-sweep",
    pattern:
      /`ops\/release\/v1-launch-release-safety-scan\.json`[^。\n]*`ops\/playtest\/\*\*\/evidence\/`[^。\n]*(?:rawEvidenceFileCount|原始截图|原始录屏|raw evidence file)[^。\n]*(?:fail|阻断|不允许|no-go|violation)/i,
  },
  {
    id: "release-safety-scan-playtest-markdown-sweep",
    pattern:
      /`ops\/release\/v1-launch-release-safety-scan\.json`[^。\n]*`ops\/playtest\/\*\*\/\*\.md`[^。\n]*(?:markdownViolationCount|Markdown|脱敏|raw path|凭据|openid)[^。\n]*(?:fail|阻断|不允许|no-go|violation)/i,
  },
  {
    id: "release-safety-scan-launch-support-json-sweep",
    pattern:
      /`ops\/release\/v1-launch-release-safety-scan\.json`[^。\n]*(?:`client\/build-matrix\/\*\.json`|`cloudbase\/database\/\*\.json`|`cloudbase\/functions\/config\/\*\.json`|`tools\/poster-preview\/\*\.json`|`tools\/seed\/\*\.json`|launch-support JSON|支撑 JSON)[^。\n]*(?:scannedLaunchSupportJsonArtifactCount=6|launchSupportJsonViolationCount=0|raw path|凭据|openid|手机号|official|博彩)[^。\n]*(?:fail|阻断|不允许|no-go|violation|不误判)/i,
  },
  {
    id: "release-safety-scan-source-config-json-sweep",
    pattern:
      /`ops\/release\/v1-launch-release-safety-scan\.json`[^。\n]*(?:`client\/package\.json`|`client\/tsconfig\.json`|`client\/settings\/v2\/packages\/\*\.json`|`packages\/shared\/package\.json`|`packages\/shared\/tsconfig\.json`|source config JSON|源配置 JSON)[^。\n]*(?:scannedSourceConfigJsonArtifactCount=11|sourceConfigJsonViolationCount=0|raw path|凭据|openid|手机号|official|博彩)[^。\n]*(?:fail|阻断|不允许|no-go|violation|不误判)/i,
  },
  {
    id: "release-safety-scan-cocos-profile-json-sweep",
    pattern:
      /`ops\/release\/v1-launch-release-safety-scan\.json`[^。\n]*(?:`client\/\.creator\/\*\.json`|`client\/profiles\/v2\/\*\*\/\*\.json`|Cocos profile JSON|Cocos 配置 JSON|Cocos profile)[^。\n]*(?:scannedCocosProfileJsonArtifactCount=10|cocosProfileJsonViolationCount=0|raw path|凭据|openid|手机号|official|博彩)[^。\n]*(?:fail|阻断|不允许|no-go|violation|不误判)/i,
  },
  {
    id: "release-safety-scan-cocos-asset-json-sweep",
    pattern:
      /`ops\/release\/v1-launch-release-safety-scan\.json`[^。\n]*(?:`client\/assets\/\*\*\/\*\.meta`|`client\/assets\/\*\*\/\*\.scene`|Cocos asset JSON|Cocos 资源 JSON|scene JSON)[^。\n]*(?:scannedCocosAssetJsonArtifactCount=81|cocosAssetJsonViolationCount=0|raw path|凭据|openid|手机号|official|博彩)[^。\n]*(?:fail|阻断|不允许|no-go|violation|不误判)/i,
  },
  {
    id: "release-safety-scan-client-runtime-typescript-sweep",
    pattern:
      /`ops\/release\/v1-launch-release-safety-scan\.json`[^。\n]*(?:`client\/assets\/scripts\/\*\*\/\*\.ts`|client runtime TypeScript|客户端运行时代码|小游戏包代码)[^。\n]*(?:scannedClientRuntimeTypeScriptArtifactCount=62|clientRuntimeTypeScriptViolationCount=0|raw path|凭据|openid|手机号|official|博彩)[^。\n]*(?:fail|阻断|不允许|no-go|violation|不误判)/i,
  },
  {
    id: "release-safety-scan-cloudbase-runtime-javascript-sweep",
    pattern:
      /`ops\/release\/v1-launch-release-safety-scan\.json`[^。\n]*(?:`cloudbase\/functions\/\*\*\/\*\.js`|CloudBase runtime JavaScript|CloudBase 运行时代码|云函数运行时代码)[^。\n]*(?:scannedCloudBaseRuntimeJavaScriptArtifactCount=18|cloudBaseRuntimeJavaScriptViolationCount=0|raw path|凭据|openid|手机号|FORBIDDEN|official|博彩)[^。\n]*(?:fail|阻断|不允许|no-go|violation|不误判)/i,
  },
  {
    id: "release-safety-scan-shared-package-typescript-sweep",
    pattern:
      /`ops\/release\/v1-launch-release-safety-scan\.json`[^。\n]*(?:`packages\/shared\/src\/\*\*\/\*\.ts`|shared package TypeScript|共享包 TypeScript|shared 规则|shared schemas|共享规则)[^。\n]*(?:scannedSharedPackageTypeScriptArtifactCount=29|sharedPackageTypeScriptViolationCount=0|raw path|凭据|openid|手机号|official|博彩)[^。\n]*(?:fail|阻断|不允许|no-go|violation|不误判)/i,
  },
  {
    id: "release-safety-scan-tool-support-runtime-mjs-sweep",
    pattern:
      /`ops\/release\/v1-launch-release-safety-scan\.json`[^。\n]*(?:`tools\/seed\/\*\.mjs`|`tools\/poster-preview\/\*\.mjs`|`tools\/loadtest\/\*\.mjs`|`tools\/test\/mvp-regression\.mjs`|tool-support runtime MJS|工具运行时代码|工具脚本)[^。\n]*(?:scannedToolSupportRuntimeMjsArtifactCount=6|toolSupportRuntimeMjsViolationCount=0|raw path|凭据|openid|手机号|FORBIDDEN|official|博彩)[^。\n]*(?:fail|阻断|不允许|no-go|violation|不误判)/i,
  },
  {
    id: "release-safety-scan-poster-preview-html-sweep",
    pattern:
      /`ops\/release\/v1-launch-release-safety-scan\.json`[^。\n]*(?:`tools\/poster-preview\/\*\.html`|poster preview HTML|海报预览 HTML|静态预览 HTML)[^。\n]*(?:scannedPosterPreviewHtmlArtifactCount=1|posterPreviewHtmlViolationCount=0|raw path|凭据|openid|手机号|official|博彩|原创文案|不误判)[^。\n]*(?:fail|阻断|不允许|no-go|violation|不误判)/i,
  },
  {
    id: "release-safety-scan-release-tooling-runtime-mjs-sweep",
    pattern:
      /`ops\/release\/v1-launch-release-safety-scan\.json`[^。\n]*(?:`tools\/release\/\*\.mjs`|release tooling runtime MJS|发布工具运行时代码|发布门禁脚本)[^。\n]*(?:scannedReleaseToolingRuntimeMjsArtifactCount=48|releaseToolingRuntimeMjsViolationCount=0|raw path|凭据|openid|手机号|FORBIDDEN|CLI|安全正则|不误判)[^。\n]*(?:fail|阻断|不允许|no-go|violation|不误判)/i,
  },
  {
    id: "release-safety-scan-release-doc-markdown-sweep",
    pattern:
      /`ops\/release\/v1-launch-release-safety-scan\.json`[^。\n]*(?:`AGENTS\.md`|`README\.md`|root owner|agent Markdown|`client\/\*\*\/\*\.md`|`cloudbase\/\*\*\/\*\.md`|`packages\/\*\*\/\*\.md`|`tools\/\*\*\/\*\.md`|support Markdown|支持目录 Markdown|`docs\/\*\*\/\*\.md`|non-archive project docs|非 archive|release-doc Markdown|owner-facing Markdown|交接 Markdown)[^。\n]*(?:scannedReleaseMarkdownArtifactCount=52|docMarkdownViolationCount=0|raw path|凭据|openid|手机号)[^。\n]*(?:fail|阻断|不允许|no-go|violation|不误判)/i,
  },
  {
    id: "release-safety-scan-long-run-harness-sweep",
    pattern:
      /`ops\/release\/v1-launch-release-safety-scan\.json`[^。\n]*(?:`task_list\.json`|`progress\.md`|long-run|harness|长跑)[^。\n]*(?:harnessViolationCount|原始证据路径|raw path|凭据|openid|私密身份)[^。\n]*(?:fail|阻断|不允许|no-go|violation)/i,
  },
  {
    id: "release-safety-scan-data-source-report-sweep",
    pattern:
      /`ops\/release\/v1-launch-release-safety-scan\.json`[^。\n]*`ops\/data-source\/\*\*\/\*\.json`[^。\n]*(?:dataSourceViolationCount|data-source|W0-02|live sample|数据源)[^。\n]*(?:raw path|原始路径|凭据|credential|openid|私密身份|fail|阻断|不允许|no-go|violation)/i,
  },
  {
    id: "owner-handoff-release-safety-scan-checkpoint",
    pattern:
      /`ops\/release\/w4-02-owner-handoff\.json`[^。\n]*(?:releaseSafetyScan|安全扫描|artifact safety|发布 JSON)[^。\n]*`ops\/release\/v1-launch-release-safety-scan\.json`[^。\n]*(?:violationCount=0|stillNoGo=true|不关闭|不替代|does not close)/i,
  },
  {
    id: "review-snapshot-release-safety-scan-checkpoint",
    pattern:
      /`ops\/release\/w4-02-review-snapshot\.json`[^。\n]*(?:releaseSafetyScan|安全扫描|artifact safety|发布 JSON)[^。\n]*`ops\/release\/v1-launch-release-safety-scan\.json`[^。\n]*(?:violationCount=0|stillNoGo=true|不关闭|不替代|does not close)/i,
  },
  {
    id: "release-decision-guard-release-safety-scan-invariant",
    pattern:
      /`ops\/release\/w4-02-release-decision-guard\.json`[^。\n]*(?:releaseSafetyScanGuard|release artifact safety|安全扫描|发布 JSON)[^。\n]*`ops\/release\/v1-launch-release-safety-scan\.json`[^。\n]*(?:canChangeToGo|production RC|go)[^。\n]*(?:violationCount=0|fail|不允许|no-go|阻断)/i,
  },
  {
    id: "release-decision-guard-owner-command-integrity-invariant",
    pattern:
      /`ops\/release\/w4-02-release-decision-guard\.json`[^。\n]*(?:ownerCommandIntegrityGuard|owner command|命令完整性)[^。\n]*`ops\/release\/v1-launch-owner-command-integrity\.json`[^。\n]*(?:canChangeToGo|production RC|go)[^。\n]*(?:scriptMissingCount=0|unsafeCommandCount=0|outputPathViolationCount=0|validatePathViolationCount=0)[^。\n]*(?:no-go|阻断|不允许|stillNoGo=true)/i,
  },
  {
    id: "completion-audit-release-decision-safety-dependency",
    pattern:
      /`ops\/release\/v1-launch-completion-audit\.json`[^。\n]*`release_decision_guard`[^。\n]*(?:dependsOnRequirementIds|依赖|dependency)[^。\n]*`release_artifact_safety_scan`[^。\n]*(?:releaseSafetyScanGuard|安全扫描|发布 JSON)[^。\n]*(?:action queue|owner next actions|local ready|透传|propagate|carry)/i,
  },
  {
    id: "completion-audit-release-decision-blocking-input-freshness-dependency",
    pattern:
      /`ops\/release\/v1-launch-completion-audit\.json`[^。\n]*`release_decision_guard`[^。\n]*(?:dependsOnRequirementIds|依赖|dependency)[^。\n]*`blocking_input_request_freshness`[^。\n]*(?:blockingInputRequestFreshnessGuard|blocking input|输入请求|freshness)[^。\n]*(?:action queue|owner next actions|local ready|透传|propagate|carry|no-go)/i,
  },
  {
    id: "completion-audit-owner-command-integrity-requirement",
    pattern:
      /`ops\/release\/v1-launch-completion-audit\.json`[^。\n]*(?:owner_command_integrity|owner command|命令完整性)[^。\n]*(?:`release_decision_guard`|release decision guard)[^。\n]*(?:dependsOnRequirementIds|依赖|dependency)[^。\n]*(?:scriptMissingCount=0|unsafeCommandCount=0|outputPathViolationCount=0|validatePathViolationCount=0)[^。\n]*(?:stillNoGo=true|不替代|does not close|不关闭)/i,
  },
  {
    id: "completion-audit-release-decision-owner-command-guard-propagation",
    pattern:
      /`ops\/release\/v1-launch-completion-audit\.json`[^。\n]*`release_decision_guard`[^。\n]*(?:ownerCommandIntegrityGuard|owner command|命令完整性)[^。\n]*`ops\/release\/v1-launch-owner-command-integrity\.json`[^。\n]*(?:action queue|owner next actions|local ready|透传|propagate|carry)[^。\n]*(?:scriptMissingCount=0|unsafeCommandCount=0|outputPathViolationCount=0|validatePathViolationCount=0)[^。\n]*(?:no-go|阻断|stillNoGo=true|不关闭)/i,
  },
  {
    id: "completion-audit-release-owner-downgrade-guard-propagation",
    pattern:
      /`ops\/release\/v1-launch-completion-audit\.json`[^。\n]*`release_decision_guard`[^。\n]*(?:releaseOwnerDowngradeGuard|release-owner downgrade|降级 guard)[^。\n]*(?:action queue|owner next actions|local ready|blocking input request pack|透传|propagate|carry)[^。\n]*(?:not_recorded|release-owner downgrade intake result is missing)[^。\n]*(?:no-go|stillNoGo=true|不关闭|不是证据)/i,
  },
  {
    id: "ops-decision-draft-release-preflight-guards",
    pattern:
      /`ops\/release\/v1-launch-ops-decision-draft-pack\.json`[^。\n]*(?:releaseSafetyScanGuard|安全扫描|release artifact safety)[^。\n]*(?:blockingInputRequestFreshnessGuard|blocking input|输入请求|freshness)[^。\n]*(?:release owner|release-owner|降级|downgrade|no-go|不替代)/i,
  },
  {
    id: "ops-decision-draft-release-owner-downgrade-guard",
    pattern:
      /`ops\/release\/v1-launch-ops-decision-draft-pack\.json`[^。\n]*(?:releaseOwnerDowngradeGuard|release-owner downgrade|降级 guard)[^。\n]*(?:sourceReleaseDecisionGuard|release_owner_downgrade)[^。\n]*(?:not_recorded|release-owner downgrade intake result is missing)[^。\n]*(?:no-go|不替代|不是证据)/i,
  },
  {
    id: "ops-decision-submission-release-owner-downgrade-guard",
    pattern:
      /`ops\/release\/v1-launch-ops-decision-submission-integrity\.json`[^。\n]*(?:releaseOwnerDowngradeGuard|release-owner downgrade|降级 guard)[^。\n]*(?:sourceReleaseDecisionGuard|release_decision_guard|submission)[^。\n]*(?:not_recorded|release-owner downgrade intake result is missing)[^。\n]*(?:stillNoGo=true|不替代|不是证据)/i,
  },
  {
    id: "submission-readiness-release-preflight-guards",
    pattern:
      /`ops\/release\/v1-launch-submission-readiness-index\.json`[^。\n]*(?:releasePreflightGuards|releaseSafetyScanGuard|安全扫描)[^。\n]*(?:blockingInputRequestFreshnessGuard|blocking input|输入请求|freshness)[^。\n]*(?:owner handoff|submissionReadiness|release owner|no-go|不替代|透传)/i,
  },
  {
    id: "closure-readiness-release-preflight-guards",
    pattern:
      /`ops\/release\/v1-launch-closure-readiness-index\.json`[^。\n]*(?:releasePreflightGuards|releaseSafetyScanGuard|安全扫描)[^。\n]*(?:blockingInputRequestFreshnessGuard|blocking input|输入请求|freshness)[^。\n]*(?:owner handoff|closureReadiness|release owner|no-go|不替代|透传)/i,
  },
  {
    id: "review-snapshot-aggregate-readiness-checkpoints",
    pattern:
      /`ops\/release\/w4-02-review-snapshot\.json`[^。\n]*(?:submissionReadiness|closureReadiness|aggregate readiness|提交 readiness|闭环预检)[^。\n]*(?:releasePreflightGuards|releaseSafetyScanGuard|blockingInputRequestFreshnessGuard|安全扫描|freshness)[^。\n]*(?:stillNoGo=true|不替代|does not close|不关闭)/i,
  },
  {
    id: "client-compliance-cocos-asset-boundary",
    pattern:
      /`W4-02:client-compliance-copy`[^。\n]*(?:Cocos|scene|asset|\.scene|场景资源)[^。\n]*(?:官方 IP|博彩|支付|商店|通行证|player-facing|玩家可见)/i,
  },
];

for (const relativePath of docPaths) {
  const text = readFileSync(path.join(repoRoot, relativePath), "utf8");

  for (const requirement of requiredPatterns) {
    assert.match(
      text,
      requirement.pattern,
      `${relativePath} should document ${requirement.id}`,
    );
  }
}

console.log("V1 launch doc sync passed");
