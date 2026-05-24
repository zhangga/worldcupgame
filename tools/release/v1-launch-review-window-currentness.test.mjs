import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

import {
  buildV1LaunchReviewWindowCurrentness,
  writeV1LaunchReviewWindowCurrentness,
} from "./v1-launch-review-window-currentness.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const outputPath = path.join(
  repoRoot,
  "ops/release/v1-launch-review-window-currentness.json",
);
const scriptPath = path.join(__dirname, "v1-launch-review-window-currentness.mjs");
const execFileAsync = promisify(execFile);

async function writeJson(root, relativePath, value) {
  const absolutePath = path.join(root, relativePath);
  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, `${JSON.stringify(value, null, 2)}\n`);
}

async function writeFixtureRepo({ recommendedNextReviewAt }) {
  const root = await mkdtemp(path.join(os.tmpdir(), "v1-review-window-"));

  await writeJson(root, "ops/release/w4-02-review-snapshot.json", {
    version: "w4-02-review-snapshot-20260520",
    project: "夏日足球杯",
    releaseDate: "2026-06-11",
    reviewAt: "2026-05-20T09:00:00+08:00",
    reviewWindow: {
      lastScheduledReviewAt: "2026-05-19T18:00:00+08:00",
      nextReviewAt: "2026-05-20T18:00:00+08:00",
      status: "overdue",
    },
    rollover: {
      status: "overdue_no_go_review",
      nextReviewAt: "2026-05-20T18:00:00+08:00",
    },
    reviewWindowStaleness: {
      checkedAt: "2026-05-20T21:00:00+08:00",
      nextReviewAt: "2026-05-20T18:00:00+08:00",
      status: "elapsed_no_go_review_window",
      nextReviewElapsed: true,
      recommendedNextReviewAt,
      action: "schedule_next_owner_review_slot",
      keepsNoGo: true,
    },
  });
  await writeJson(root, "ops/release/v1-launch-completion-audit.json", {
    version: "v1-launch-completion-audit-20260520",
    status: "not_complete",
    canEnterProductionRc: false,
    canExpandFullGray: false,
    canMarkGoalComplete: false,
    blockingRequirementIds: ["release_decision_guard"],
  });

  return root;
}

async function main() {
  const currentness = await writeV1LaunchReviewWindowCurrentness({ repoRoot });
  const persisted = JSON.parse(await readFile(outputPath, "utf8"));

  assert.deepEqual(persisted, currentness);
  assert.equal(currentness.version, "v1-launch-review-window-currentness-20260524");
  assert.equal(currentness.project, "夏日足球杯");
  assert.equal(currentness.releaseDate, "2026-06-11");
  assert.equal(currentness.generatedAt, "2026-05-24T09:00:00.000+08:00");
  assert.equal(currentness.status, "review_window_recheck_required");
  assert.equal(currentness.owner, "release owner");
  assert.equal(currentness.summary.checkedAt, "2026-05-24T09:00:00+08:00");
  assert.equal(currentness.policy.redactedScheduleOnly, true);
  assert.equal(currentness.policy.doesNotCloseRequirements, true);
  assert.equal(currentness.policy.generatedReportsAreNotEvidence, true);
  assert.equal(currentness.summary.priorRecommendationElapsed, true);
  assert.equal(
    currentness.summary.priorRecommendedNextReviewAt,
    "2026-05-21T18:00:00+08:00",
  );
  assert.equal(
    currentness.summary.recommendedNextReviewAt,
    "2026-05-24T18:00:00+08:00",
  );
  assert.equal(currentness.summary.canEnterProductionRc, false);
  assert.equal(currentness.summary.canMarkGoalComplete, false);
  assert.equal(currentness.summary.stillNoGo, true);
  assert.equal(currentness.blockedRequirementIds.length, 9);
  assert.equal(
    currentness.blockedRequirementIds.includes("release_decision_guard"),
    true,
  );
  assert.equal(
    currentness.nextCommands[0],
    "manual: schedule release owner no-go review at 2026-05-24T18:00:00+08:00 before go/no-go or downgrade decision",
  );
  assert.equal(
    JSON.stringify(currentness).includes("ops/playtest/"),
    false,
    "currentness report should not mention raw evidence paths",
  );

  const activeRoot = await writeFixtureRepo({
    recommendedNextReviewAt: "2026-05-22T18:00:00+08:00",
  });
  try {
    const active = await buildV1LaunchReviewWindowCurrentness({
      repoRoot: activeRoot,
      checkedAt: "2026-05-22T09:00:00+08:00",
    });
    assert.equal(active.status, "review_window_active_no_go");
    assert.equal(active.summary.priorRecommendationElapsed, false);
    assert.equal(
      active.summary.recommendedNextReviewAt,
      "2026-05-22T18:00:00+08:00",
    );
  } finally {
    await rm(activeRoot, { recursive: true, force: true });
  }

  const afterHoursRoot = await writeFixtureRepo({
    recommendedNextReviewAt: "2026-05-22T18:00:00+08:00",
  });
  try {
    const afterHours = await buildV1LaunchReviewWindowCurrentness({
      repoRoot: afterHoursRoot,
      checkedAt: "2026-05-22T21:00:00+08:00",
    });
    assert.equal(afterHours.status, "review_window_recheck_required");
    assert.equal(afterHours.summary.priorRecommendationElapsed, true);
    assert.equal(
      afterHours.summary.recommendedNextReviewAt,
      "2026-05-23T18:00:00+08:00",
    );
  } finally {
    await rm(afterHoursRoot, { recursive: true, force: true });
  }

  const { stdout } = await execFileAsync(process.execPath, [
    scriptPath,
    "--print",
  ]);
  const printed = JSON.parse(stdout);
  assert.equal(printed.status, currentness.status);
  assert.equal(
    printed.summary.recommendedNextReviewAt,
    currentness.summary.recommendedNextReviewAt,
  );

  console.log("V1 launch review window currentness passed");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
