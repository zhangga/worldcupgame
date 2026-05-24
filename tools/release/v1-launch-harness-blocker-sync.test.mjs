import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(__filename), "../..");

const audit = JSON.parse(
  readFileSync(
    path.join(repoRoot, "ops/release/v1-launch-completion-audit.json"),
    "utf8",
  ),
);
const taskState = JSON.parse(
  readFileSync(path.join(repoRoot, "task_list.json"), "utf8"),
);

const expectedRequirementTaskIds = {
  cloudbase_live_smoke: "LR-106",
  data_source_live_sample: "LR-107",
  wave1_gui_evidence: "LR-002",
  ux_game_feel_review: "LR-002",
  required_platform_flows: "LR-109",
  telemetry_live: "LR-110",
  staging_load_test: "LR-111",
  ops_m17_mapping_review: "LR-108",
  release_decision_guard: "LR-003",
};

const explicitBlockedTaskIds = [
  "LR-002",
  "LR-106",
  "LR-107",
  "LR-108",
  "LR-109",
  "LR-110",
  "LR-111",
];

const tasksById = new Map(taskState.tasks.map((task) => [task.id, task]));
const auditBlockingRequirementIds = audit.blockingRequirementIds || [];

assert.deepEqual(
  [...auditBlockingRequirementIds].sort(),
  Object.keys(expectedRequirementTaskIds).sort(),
  "Harness blocker sync gate must be updated when completion audit blocking requirements change",
);

for (const [requirementId, taskId] of Object.entries(expectedRequirementTaskIds)) {
  const task = tasksById.get(taskId);
  const taskText = [
    task?.title,
    task?.summary,
    ...(task?.acceptance_criteria || []),
  ]
    .join("\n")
    .toLowerCase();
  const spacedRequirementId = requirementId.replaceAll("_", " ");

  assert.ok(task, `Missing harness task ${taskId} for ${requirementId}`);
  assert.equal(
    taskText.includes(requirementId.toLowerCase()) ||
      taskText.includes(spacedRequirementId.toLowerCase()),
    true,
    `${taskId} should describe its mapped audit requirement ${requirementId}`,
  );

  if (taskId === "LR-003") {
    assert.equal(task.status, "todo");
  } else {
    assert.equal(task.status, "blocked");
    assert.ok(task.blocked_reason, `${taskId} must explain why it is blocked`);
  }
}

for (const taskId of explicitBlockedTaskIds) {
  const task = tasksById.get(taskId);

  assert.equal(task?.status, "blocked", `${taskId} should remain blocked`);
  assert.equal(
    taskState.blockers.includes(task.blocked_reason),
    true,
    `${taskId} blocked_reason should be reflected in top-level blockers`,
  );
}

const finalAggregationTask = tasksById.get("LR-003");
assert.ok(finalAggregationTask, "LR-003 final RC aggregation task is required");
assert.deepEqual(
  [...finalAggregationTask.depends_on].sort(),
  explicitBlockedTaskIds.sort(),
  "LR-003 must wait on every explicit blocker task before final RC aggregation",
);
assert.equal(
  finalAggregationTask.acceptance_criteria.some((criterion) =>
    criterion.includes("blocking requirement ids"),
  ),
  true,
  "LR-003 should keep completion-audit blocker closure in its acceptance criteria",
);

assert.equal(audit.status, "not_complete");
assert.equal(audit.canMarkGoalComplete, false);
assert.equal(audit.canEnterProductionRc, false);

console.log("V1 launch harness blocker sync passed");
