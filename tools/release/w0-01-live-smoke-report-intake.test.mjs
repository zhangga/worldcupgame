import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  ACCEPTED_REPORT_VERSION,
  buildLiveSmokeReportIntakeContract,
  validateLiveSmokeReport
} from './w0-01-live-smoke-report-intake.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(__dirname, '../..')
const contractPath = path.join(repoRoot, 'ops/release/w0-01-live-smoke-report-intake-contract.json')

function makePassedReport() {
  return {
    version: ACCEPTED_REPORT_VERSION,
    generatedAt: '2026-05-19T10:30:00.000Z',
    requestedAt: '2026-05-19T10:25:00.000Z',
    ok: true,
    status: 'passed',
    redactedEnv: {
      TCB_ENV: 'summer-cup-staging'
    },
    missingEnv: [],
    indexManifest: {
      status: 'ready'
    },
    commandPlan: [
      { id: 'W0-01:index-manifest', category: 'index_manifest' },
      { id: 'W0-01:m05-live-smoke', category: 'live_smoke' },
      { id: 'W0-01:m06-live-idempotency', category: 'live_idempotency' }
    ],
    commandResults: [
      {
        id: 'W0-01:index-manifest',
        category: 'index_manifest',
        exitCode: 0,
        stdoutTail: 'index manifest verified for env alias summer-cup-staging',
        stderrTail: ''
      },
      {
        id: 'W0-01:m05-live-smoke',
        category: 'live_smoke',
        exitCode: 0,
        stdoutTail: 'live smoke ok requestId=req-m05-live-smoke',
        stderrTail: ''
      },
      {
        id: 'W0-01:m06-live-idempotency',
        category: 'live_idempotency',
        exitCode: 0,
        stdoutTail: 'idempotency ok requestId=req-m06-live-idempotency',
        stderrTail: ''
      }
    ],
    failedCommands: [],
    verification: {
      requiredEnvironments: ['TCB_ENV'],
      commandIds: ['W0-01:index-manifest', 'W0-01:m05-live-smoke', 'W0-01:m06-live-idempotency'],
      liveCommandIds: ['W0-01:m05-live-smoke', 'W0-01:m06-live-idempotency'],
      failedCommandIds: [],
      liveSmokeComplete: true
    }
  }
}

async function main() {
  const contract = await buildLiveSmokeReportIntakeContract({ repoRoot })
  const persisted = JSON.parse(await readFile(contractPath, 'utf8'))

  assert.deepEqual(persisted, contract)
  assert.equal(contract.version, 'w0-01-live-smoke-report-intake-contract-20260519')
  assert.equal(contract.status, 'awaiting_real_live_report')
  assert.equal(contract.acceptedReportVersion, ACCEPTED_REPORT_VERSION)
  assert.deepEqual(contract.requiredLiveCommandIds, ['W0-01:m05-live-smoke', 'W0-01:m06-live-idempotency'])
  assert.deepEqual(contract.expectedReportPaths, [
    'ops/release/w0-01-cloudbase-live-smoke-report.dev.json',
    'ops/release/w0-01-cloudbase-live-smoke-report.staging.json'
  ])
  assert.deepEqual(
    contract.flowMappings.map((flow) => flow.flowId),
    ['index_manifest_deployment', 'cloudbase_core_smoke', 'idempotency_transactions']
  )
  assert.equal(contract.releaseGateRefs.evidenceIndexPath, 'ops/release/w0-01-cloudbase-live-evidence-index.json')
  assert.equal(contract.releaseGateRefs.rawEvidenceCommitted, false)
  assert.equal(contract.releaseGateRefs.redactedReportOnly, true)

  const accepted = validateLiveSmokeReport({
    report: makePassedReport(),
    reportPath: 'ops/release/w0-01-cloudbase-live-smoke-report.staging.json',
    contract
  })

  assert.equal(accepted.status, 'accepted_for_owner_review')
  assert.equal(accepted.canUpdateEvidenceIndex, true)
  assert.equal(accepted.environmentAlias, 'summer-cup-staging')
  assert.deepEqual(accepted.blockingReasons, [])
  assert.deepEqual(
    accepted.flowUpdates.map((flow) => [flow.flowId, flow.status, flow.requiredCommandIds]),
    [
      ['index_manifest_deployment', 'candidate_evidence_ready', ['W0-01:index-manifest']],
      ['cloudbase_core_smoke', 'candidate_evidence_ready', ['W0-01:m05-live-smoke']],
      ['idempotency_transactions', 'candidate_evidence_ready', ['W0-01:m06-live-idempotency']]
    ]
  )
  assert.ok(accepted.ownerReviewChecklist.includes('request-id summary'))
  assert.ok(accepted.ownerReviewChecklist.includes('environment alias'))

  const templateOnly = makePassedReport()
  templateOnly.templateOnly = true
  const templateBlocked = validateLiveSmokeReport({
    report: templateOnly,
    reportPath: 'ops/release/w0-01-cloudbase-live-smoke-report.staging.json',
    contract
  })

  assert.equal(templateBlocked.status, 'blocked_missing_live_smoke_report')
  assert.equal(templateBlocked.canUpdateEvidenceIndex, false)
  assert.ok(
    templateBlocked.blockingReasons.includes(
      'report is a template skeleton, not CloudBase live evidence'
    )
  )
  assert.ok(templateBlocked.flowUpdates.every((flow) => flow.status === 'blocked'))

  const placeholderOnly = makePassedReport()
  placeholderOnly.commandResults[1].stdoutTail = '<redacted requestId summary>'
  const placeholderBlocked = validateLiveSmokeReport({
    report: placeholderOnly,
    reportPath: 'ops/release/w0-01-cloudbase-live-smoke-report.staging.json',
    contract
  })

  assert.equal(placeholderBlocked.status, 'blocked_missing_live_smoke_report')
  assert.equal(placeholderBlocked.canUpdateEvidenceIndex, false)
  assert.ok(
    placeholderBlocked.blockingReasons.includes(
      'report contains unresolved template placeholders'
    )
  )
  assert.ok(placeholderBlocked.flowUpdates.every((flow) => flow.status === 'blocked'))

  const tempDir = await mkdtemp(path.join(tmpdir(), 'w0-01-live-report-intake-'))
  const reportPath = path.join(tempDir, 'w0-01-cloudbase-live-smoke-report.staging.json')
  const resultPath = path.join(tempDir, 'w0-01-live-smoke-report-intake-result.json')
  await writeFile(reportPath, `${JSON.stringify(makePassedReport(), null, 2)}\n`)
  execFileSync('node', [
    'tools/release/w0-01-live-smoke-report-intake.mjs',
    '--validate',
    reportPath,
    '--output',
    resultPath
  ], { cwd: repoRoot, stdio: 'pipe' })
  const cliResult = JSON.parse(await readFile(resultPath, 'utf8'))

  assert.equal(cliResult.version, 'w0-01-live-smoke-report-intake-result-20260519')
  assert.equal(cliResult.status, 'accepted_for_owner_review')
  assert.equal(cliResult.canUpdateEvidenceIndex, true)
  assert.equal(cliResult.reportPath, reportPath)

  const blocked = validateLiveSmokeReport({
    report: {
      ...makePassedReport(),
      ok: false,
      status: 'blocked',
      redactedEnv: {},
      missingEnv: ['TCB_ENV'],
      commandPlan: [
        { id: 'W0-01:index-manifest', category: 'index_manifest' },
        { id: 'W0-01:m05-live-smoke', category: 'live_smoke' }
      ],
      commandResults: [
        {
          id: 'W0-01:index-manifest',
          category: 'index_manifest',
          exitCode: 0,
          stdoutTail: 'index manifest verified for env alias summer-cup-staging',
          stderrTail: ''
        },
        {
          id: 'W0-01:m05-live-smoke',
          category: 'live_smoke',
          exitCode: 1,
          stdoutTail: 'live smoke failed before report completion',
          stderrTail: 'redacted failure summary'
        }
      ],
      failedCommands: [{ id: 'W0-01:m05-live-smoke', exitCode: 1 }],
      verification: {
        requiredEnvironments: ['TCB_ENV'],
        commandIds: ['W0-01:index-manifest', 'W0-01:m05-live-smoke'],
        liveCommandIds: ['W0-01:m05-live-smoke'],
        failedCommandIds: ['W0-01:m05-live-smoke'],
        liveSmokeComplete: false
      }
    },
    reportPath: 'ops/release/w0-01-cloudbase-live-smoke-report.staging.json',
    contract
  })

  assert.equal(blocked.status, 'blocked_missing_live_smoke_report')
  assert.equal(blocked.canUpdateEvidenceIndex, false)
  assert.ok(blocked.blockingReasons.includes('missing required environment: TCB_ENV'))
  assert.ok(blocked.blockingReasons.includes('verification.liveSmokeComplete is not true'))
  assert.ok(blocked.blockingReasons.includes('missing live command: W0-01:m06-live-idempotency'))

  const sensitive = makePassedReport()
  sensitive.commandResults[1].stdoutTail = 'openid=oabc123 session_key=raw-key phone=13800138000'
  const rejected = validateLiveSmokeReport({
    report: sensitive,
    reportPath: 'ops/release/w0-01-cloudbase-live-smoke-report.staging.json',
    contract
  })

  assert.equal(rejected.canUpdateEvidenceIndex, false)
  assert.ok(rejected.blockingReasons.includes('report contains raw sensitive or banned content'))

  const serializedContract = JSON.stringify(contract)
  assert.match(serializedContract, /w0-01-cloudbase-live-smoke-report\.staging\.json/)
  assert.doesNotMatch(serializedContract, /API_KEY|SECRET|TOKEN|session_key|openid|unionid|1[3-9]\d{9}/i)
  assert.doesNotMatch(serializedContract, /ops\/playtest\/.*\/evidence\//)
  assert.doesNotMatch(serializedContract, /FIFA|World Cup|投注|下注|博彩/i)
}

await main()
