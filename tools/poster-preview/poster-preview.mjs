import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_CONFIG_PATH = path.join(__dirname, "poster-templates.json");
const DEFAULT_OUTPUT_PATH = path.join(__dirname, "poster-preview.html");
const FORBIDDEN_COPY_PATTERN =
  /FIFA|World Cup|世界杯|官方|球星|梅西|C罗|投注|下注|博彩|彩票/i;
const REQUIRED_TEMPLATE_IDS = new Set([
  "poster_promotion_static",
  "poster_magic_hit_static",
  "poster_pk_report_static",
]);

export function loadPosterTemplates(configPath = DEFAULT_CONFIG_PATH) {
  return JSON.parse(fs.readFileSync(configPath, "utf8"));
}

export function validatePosterTemplates(config) {
  const errors = [];
  const templates = Array.isArray(config?.templates) ? config.templates : [];

  if (templates.length !== REQUIRED_TEMPLATE_IDS.size) {
    errors.push("Expected exactly 3 poster templates");
  }

  for (const id of REQUIRED_TEMPLATE_IDS) {
    if (!templates.some((template) => template.id === id)) {
      errors.push(`Missing template: ${id}`);
    }
  }

  for (const template of templates) {
    validateTemplate(template, errors);
  }

  return {
    ok: errors.length === 0,
    errors,
  };
}

export function renderPreviewHtml(config) {
  const posters = config.templates.map(renderPosterSvg).join("\n");

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>夏日足球杯 M08 海报预览</title>
  <style>
    :root {
      color-scheme: light;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: #f8fafc;
      color: #111827;
    }
    body {
      margin: 0;
      padding: 32px;
    }
    h1 {
      margin: 0 0 8px;
      font-size: 28px;
    }
    p {
      margin: 0 0 24px;
      color: #475569;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 24px;
      align-items: start;
    }
    figure {
      margin: 0;
    }
    svg {
      display: block;
      width: 100%;
      height: auto;
      border-radius: 8px;
      box-shadow: 0 16px 42px rgba(15, 23, 42, 0.18);
      background: #e2e8f0;
    }
    figcaption {
      margin-top: 10px;
      font-size: 14px;
      color: #475569;
    }
  </style>
</head>
<body>
  <h1>夏日足球杯 M08 海报预览</h1>
  <p>静态模板预览，使用原创抽象足球元素和占位头像/小程序码。</p>
  <main class="grid">
${posters}
  </main>
</body>
</html>
`;
}

export function writePreviewHtml({
  configPath = DEFAULT_CONFIG_PATH,
  outputPath = DEFAULT_OUTPUT_PATH,
} = {}) {
  const config = loadPosterTemplates(configPath);
  const validation = validatePosterTemplates(config);

  if (!validation.ok) {
    throw new Error(validation.errors.join("\n"));
  }

  const html = renderPreviewHtml(config);
  fs.writeFileSync(outputPath, html);
  return outputPath;
}

function validateTemplate(template, errors) {
  if (!template?.id) {
    errors.push("Template id is required");
    return;
  }

  if (FORBIDDEN_COPY_PATTERN.test(JSON.stringify(template))) {
    errors.push(`${template.id}: contains forbidden copy`);
  }

  if (template.package !== "art-social") {
    errors.push(`${template.id}: package must be art-social`);
  }

  if (template.size?.width !== 1080 || template.size?.height !== 1440) {
    errors.push(`${template.id}: size must be 1080x1440`);
  }

  for (const field of [
    "projectName",
    "playerName",
    "rankLabel",
    "miniProgramCodePlaceholder",
  ]) {
    if (!template.fields?.includes(field)) {
      errors.push(`${template.id}: missing field ${field}`);
    }
  }

  if (
    !template.fields?.some((field) =>
      ["scoreText", "hitResultText"].includes(field),
    )
  ) {
    errors.push(`${template.id}: missing scoreText or hitResultText`);
  }

  for (const [slot, rect] of Object.entries(template.layout || {})) {
    if (!isRectInsideCanvas(rect, template.size)) {
      errors.push(`${template.id}: layout ${slot} is outside canvas`);
    }
  }
}

function renderPosterSvg(template) {
  const data = template.sampleData;
  const palette = template.palette;
  const layout = template.layout;
  const titleText = escapeXml(template.copy.title);
  const subtitleText = escapeXml(template.copy.subtitle);
  const playerName = escapeXml(data.playerName);
  const opponentName = escapeXml(data.opponentName || "");
  const scoreText = escapeXml(data.scoreText || data.hitResultText);
  const resultText = escapeXml(data.hitResultText);
  const footer = escapeXml(template.copy.footer);
  const projectName = escapeXml(data.projectName);
  const rankLabel = escapeXml(data.rankLabel);

  if (template.type === "pk_report") {
    return renderFigure(
      template,
      `<svg viewBox="0 0 1080 1440" role="img" aria-label="${template.name}">
        ${renderBackground(palette, "pk")}
        ${renderLabel(layout.projectName, projectName, 34, palette.textOnDark)}
        ${renderCircleAvatar(layout.leftAvatar, palette.accent)}
        ${renderCircleAvatar(layout.rightAvatar, palette.accentSecondary)}
        ${renderLabel(layout.scoreText, scoreText, 64, palette.accent, "middle")}
        ${renderLabel(layout.title, titleText, 78, palette.textOnDark, "middle")}
        ${renderLabel({ ...layout.title, y: layout.title.y + 92, h: 42 }, subtitleText, 30, palette.textOnDark, "middle")}
        ${renderLabel(layout.playerName, playerName, 34, palette.textOnDark, "middle")}
        ${renderLabel(layout.opponentName, opponentName, 34, palette.textOnDark, "middle")}
        ${renderBadge(layout.result, resultText, palette.surface, palette.text)}
        ${renderQr(layout.miniProgramCode, template.copy.miniProgramCodePlaceholder)}
        ${renderLabel(layout.footer, footer, 28, palette.textOnDark, "middle")}
      </svg>`,
    );
  }

  return renderFigure(
    template,
    `<svg viewBox="0 0 1080 1440" role="img" aria-label="${template.name}">
      ${renderBackground(palette, template.type)}
      ${renderLabel(layout.projectName, projectName, 34, palette.textOnDark)}
      ${renderCircleAvatar(layout.avatar, palette.accent)}
      ${renderLabel(layout.title, titleText, 82, palette.textOnDark, "middle")}
      ${renderLabel({ ...layout.title, y: layout.title.y + 96, h: 42 }, subtitleText, 30, palette.textOnDark, "middle")}
      ${template.type === "magic_hit" ? renderLabel(layout.scoreText, scoreText, 78, palette.accent, "middle") : ""}
      ${renderLabel(layout.playerName, playerName, 34, palette.textOnDark, "middle")}
      ${template.type === "promotion" ? renderBadge(layout.rankLabel, rankLabel, palette.surface, palette.text) : ""}
      ${renderBadge(layout.result, resultText, palette.surface, palette.text)}
      ${renderQr(layout.miniProgramCode, template.copy.miniProgramCodePlaceholder)}
      ${renderLabel(layout.footer, footer, 28, palette.textOnDark, "middle")}
    </svg>`,
  );
}

function renderFigure(template, svg) {
  return `    <figure data-template-id="${template.id}">
      ${svg}
      <figcaption>${template.id} · ${template.name}</figcaption>
    </figure>`;
}

function renderBackground(palette, variant) {
  const stripe = variant === "pk" ? palette.accentSecondary : palette.accent;
  return `<rect width="1080" height="1440" fill="${palette.background}"/>
    <path d="M0 1030 C240 930 420 1100 650 994 C830 912 945 880 1080 920 L1080 1440 L0 1440 Z" fill="${stripe}" opacity="0.24"/>
    <path d="M0 0 L1080 0 L1080 210 C816 136 540 250 320 166 C184 114 92 96 0 114 Z" fill="#ffffff" opacity="0.12"/>
    <circle cx="162" cy="210" r="68" fill="#ffffff" opacity="0.12"/>
    <circle cx="918" cy="174" r="48" fill="#ffffff" opacity="0.10"/>
    <path d="M168 1118 H912" stroke="#ffffff" stroke-width="6" opacity="0.18"/>
    <path d="M250 1188 H830" stroke="#ffffff" stroke-width="4" opacity="0.16"/>`;
}

function renderCircleAvatar(rect, accent) {
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  const radius = Math.min(rect.w, rect.h) / 2;
  return `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="#f8fafc" opacity="0.96"/>
    <circle cx="${cx}" cy="${cy}" r="${radius - 18}" fill="${accent}" opacity="0.18"/>
    <circle cx="${cx}" cy="${cy - radius * 0.16}" r="${radius * 0.24}" fill="${accent}"/>
    <path d="M${cx - radius * 0.42} ${cy + radius * 0.40} C${cx - radius * 0.22} ${cy + radius * 0.08} ${cx + radius * 0.22} ${cy + radius * 0.08} ${cx + radius * 0.42} ${cy + radius * 0.40}" fill="${accent}"/>`;
}

function renderBadge(rect, text, fill, color) {
  return `<rect x="${rect.x}" y="${rect.y}" width="${rect.w}" height="${rect.h}" rx="8" fill="${fill}" opacity="0.96"/>
    ${renderLabel(rect, escapeXml(text), Math.min(52, Math.floor(rect.h * 0.42)), color, "middle")}`;
}

function renderQr(rect, label) {
  const inner = 28;
  return `<rect x="${rect.x}" y="${rect.y}" width="${rect.w}" height="${rect.h}" rx="8" fill="#ffffff"/>
    <rect x="${rect.x + inner}" y="${rect.y + inner}" width="${rect.w - inner * 2}" height="${rect.h - inner * 2}" fill="none" stroke="#111827" stroke-width="8"/>
    <path d="M${rect.x + 62} ${rect.y + 62} h42 v42 h-42 Z M${rect.x + rect.w - 104} ${rect.y + 62} h42 v42 h-42 Z M${rect.x + 62} ${rect.y + rect.h - 104} h42 v42 h-42 Z" fill="#111827"/>
    ${renderLabel({ x: rect.x, y: rect.y + rect.h + 8, w: rect.w, h: 32 }, escapeXml(label), 22, "#ffffff", "middle")}`;
}

function renderLabel(rect, text, size, color, anchor = "start") {
  const x = anchor === "middle" ? rect.x + rect.w / 2 : rect.x;
  const y = rect.y + rect.h / 2 + size * 0.36;
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-weight="800" fill="${color}">${text}</text>`;
}

function isRectInsideCanvas(rect, size) {
  return (
    rect &&
    rect.x >= 0 &&
    rect.y >= 0 &&
    rect.w > 0 &&
    rect.h > 0 &&
    rect.x + rect.w <= size.width &&
    rect.y + rect.h <= size.height
  );
}

function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const outputPath = writePreviewHtml();
  console.log(`Poster preview written: ${outputPath}`);
}
