import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  loadPosterTemplates,
  renderPreviewHtml,
  validatePosterTemplates,
} from "./poster-preview.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const configPath = path.join(__dirname, "poster-templates.json");
const outputPath = path.join(__dirname, "poster-preview.html");
const forbiddenPattern =
  /FIFA|World Cup|世界杯|官方|球星|梅西|C罗|投注|下注|博彩|彩票/i;
const forbiddenVisiblePlaceholderPattern = /占位|placeholder/i;
const requiredIds = [
  "poster_promotion_static",
  "poster_magic_hit_static",
  "poster_pk_report_static",
];

const config = loadPosterTemplates(configPath);
const validation = validatePosterTemplates(config);

assert.deepEqual(validation.errors, []);
assert.deepEqual(
  config.templates.map((template) => template.id),
  requiredIds,
);

for (const template of config.templates) {
  assert.equal(template.size.width, 1080);
  assert.equal(template.size.height, 1440);
  assert.equal(template.package, "art-social");
  assert.equal(template.copy.projectName, "夏日足球杯");
  assert.equal(template.fields.includes("projectName"), true);
  assert.equal(template.fields.includes("playerName"), true);
  assert.equal(template.fields.includes("rankLabel"), true);
  assert.equal(template.fields.includes("miniProgramCodePlaceholder"), true);
  assert.equal(
    template.fields.some((field) =>
      ["scoreText", "hitResultText"].includes(field),
    ),
    true,
  );
  assert.equal(
    forbiddenPattern.test(JSON.stringify(template)),
    false,
    `${template.id} contains forbidden copy`,
  );
  assert.equal(
    forbiddenVisiblePlaceholderPattern.test(
      [
        ...Object.values(template.copy),
        ...Object.values(template.sampleData),
      ].join("\n"),
    ),
    false,
    `${template.id} should not expose placeholder copy in poster preview text`,
  );
}

const html = renderPreviewHtml(config);

assert.equal(html.includes("poster_promotion_static"), true);
assert.equal(html.includes("poster_magic_hit_static"), true);
assert.equal(html.includes("poster_pk_report_static"), true);
assert.equal(forbiddenPattern.test(html), false);
assert.equal(forbiddenVisiblePlaceholderPattern.test(html), false);

fs.writeFileSync(outputPath, html);

console.log(`M08 poster preview passed: ${outputPath}`);
