import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const repoRoot = process.cwd();
const clientAssetsRoot = path.join(repoRoot, "client", "assets");
const disallowedScriptFiles = [];
const disallowedNodeImports = [];

async function walk(directory) {
  const entries = await readdir(directory, {
    withFileTypes: true,
  });

  for (const entry of entries) {
    const absolutePath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      await walk(absolutePath);
      continue;
    }

    const relativePath = path.relative(repoRoot, absolutePath);

    if (/\.test\.mjs$/.test(entry.name)) {
      disallowedScriptFiles.push(relativePath);
    }

    if (!/\.(ts|js|mjs|cjs)$/.test(entry.name)) {
      continue;
    }

    const source = await readFile(absolutePath, "utf8");

    if (/\bfrom\s+["']node:|\bimport\s*\([^)]*["']node:|\brequire\s*\(\s*["']node:/.test(source)) {
      disallowedNodeImports.push(relativePath);
    }
  }
}

await walk(clientAssetsRoot);

assert.deepEqual(disallowedScriptFiles, []);
assert.deepEqual(disallowedNodeImports, []);
