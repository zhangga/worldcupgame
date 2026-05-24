import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../../../..");

const scannedRoots = [
  {
    path: "client/assets/scripts/app",
    extensions: [".ts"],
  },
  {
    path: "client/assets/scripts/features",
    extensions: [".ts"],
  },
  {
    path: "client/assets/scripts/ui",
    extensions: [".ts"],
  },
  {
    path: "client/assets/scenes",
    extensions: [".scene", ".prefab"],
  },
];

const bannedGroups = [
  {
    id: "official_ip",
    pattern:
      /FIFA|World Cup|世界杯|官方赛事|官方预测|官方授权|官方合作|官方徽章|官方吉祥物|球星|梅西|C罗/i,
  },
  {
    id: "betting_or_cash_reward",
    pattern:
      /博彩|彩票|下注|投注|赔率|盘口|庄家|赢钱|返现|提现|现金奖励|现金红包/i,
  },
  {
    id: "paid_or_shop_entry",
    pattern: /充值|商店|购买|通行证|支付/i,
  },
];

const sourceFiles = scannedRoots.flatMap((root) =>
  listSourceFiles(path.join(repoRoot, root.path), root.extensions),
);

assert.ok(
  sourceFiles.length > 0,
  "Compliance copy boundary should scan client app, feature, and UI sources.",
);
assert.equal(
  sourceFiles.some((filePath) =>
    path.relative(repoRoot, filePath) === "client/assets/scenes/Main.scene",
  ),
  true,
  "Compliance copy boundary should scan Cocos scene assets, not only TypeScript sources.",
);

const violations = [];

for (const filePath of sourceFiles) {
  const source = fs.readFileSync(filePath, "utf8");

  for (const group of bannedGroups) {
    const match = source.match(group.pattern);

    if (match) {
      violations.push({
        file: path.relative(repoRoot, filePath),
        group: group.id,
        term: match[0],
      });
    }
  }
}

assert.deepEqual(
  violations,
  [],
  "Client player-facing source should not contain official IP, betting/cash reward, or paid/shop entry copy.",
);

console.log("W4-02 client compliance copy boundary passed");

function listSourceFiles(root, extensions) {
  if (!fs.existsSync(root)) {
    return [];
  }

  return fs.readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(root, entry.name);

    if (entry.isDirectory()) {
      return listSourceFiles(entryPath, extensions);
    }

    if (!entry.isFile() || !extensions.some((ext) => entry.name.endsWith(ext))) {
      return [];
    }

    return [entryPath];
  });
}
