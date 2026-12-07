#!/usr/bin/env node
/**
 * Foundry Lockfile & Asset Pull CLI (Zero-dependency Node 22+ ESM)
 *
 * Usage:
 *   FOUNDRY_API_TOKEN=fdy_... node foundry-pull.mjs [--manifest foundry.json] [--project <projectId>] [--no-download]
 *
 * Expected `foundry.json`:
 * {
 *   "projectId": "optional-project-id",
 *   "outDir": "./vendor/foundry",
 *   "dependencies": {
 *     "prod_abc123": "latest",
 *     "prod_def456": "1.2.0"
 *   }
 * }
 */

import { createHash } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

const args = process.argv.slice(2);
function flagValue(name, fallback) {
  const idx = args.indexOf(name);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
}
const noDownload = args.includes("--no-download");
const pullHiveHub = flagValue("--pull-hive", "");
const pushHiveHub = flagValue("--push-hive", "");
const hiveFilePath = path.resolve(process.cwd(), flagValue("--file", "HIVE_CONTEXT.md"));
const manifestPath = path.resolve(process.cwd(), flagValue("--manifest", "foundry.json"));
const lockfilePath = path.resolve(path.dirname(manifestPath), "foundry-lock.json");
const apiBase = (process.env.FOUNDRY_API_URL || "https://api.joinfoundry.xyz").replace(/\/$/, "");
const token = (process.env.FOUNDRY_API_TOKEN || process.env.FOUNDRY_TOKEN || "").trim();

if (!token.startsWith("fdy_")) {
  console.error("Error: Set FOUNDRY_API_TOKEN=fdy_... (create one in Settings > Developers & AI).");
  process.exit(1);
}

if (pullHiveHub) {
  const res = await fetch(
    `${apiBase}/api/cli/hubs/${encodeURIComponent(pullHiveHub)}/hive-context?format=md`,
    { headers: { Authorization: `Bearer ${token}`, "User-Agent": "foundry-pull-cli/1.0" } }
  );
  if (!res.ok) {
    console.error(`Failed to pull HIVE_CONTEXT.md (HTTP ${res.status}): ${await res.text().catch(() => "")}`);
    process.exit(1);
  }
  const md = await res.text();
  await writeFile(hiveFilePath, md, "utf8");
  console.log(`Pulled HIVE_CONTEXT.md for Hub ${pullHiveHub} -> ${path.relative(process.cwd(), hiveFilePath)}`);
  process.exit(0);
}

if (pushHiveHub) {
  const markdown = await readFile(hiveFilePath, "utf8");
  const res = await fetch(
    `${apiBase}/api/cli/hubs/${encodeURIComponent(pushHiveHub)}/hive-context`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "User-Agent": "foundry-pull-cli/1.0"
      },
      body: JSON.stringify({
        markdown,
        sourcePath: path.basename(hiveFilePath),
        ...(process.env.GITHUB_REF_NAME ? { branch: process.env.GITHUB_REF_NAME } : {}),
        ...(process.env.GITHUB_SHA ? { commitSha: process.env.GITHUB_SHA } : {})
      })
    }
  );
  if (!res.ok) {
    console.error(`Failed to push HIVE_CONTEXT.md (HTTP ${res.status}): ${await res.text().catch(() => "")}`);
    process.exit(1);
  }
  const saved = await res.json();
  console.log(`Synced ${path.basename(hiveFilePath)} to Hub ${pushHiveHub} (sha256: ${String(saved.sha256 || "").slice(0, 12)}).`);
  process.exit(0);
}

const rawManifest = JSON.parse(await readFile(manifestPath, "utf8"));
const depEntries = Object.entries(rawManifest.dependencies || {});
if (!depEntries.length) {
  console.log("No dependencies declared in foundry.json.");
  process.exit(0);
}

const dependencies = depEntries.map(([productId, version]) => ({
  productId,
  ...(typeof version === "string" && version !== "latest" && version !== "*" ? { version } : {})
}));

const resolveRes = await fetch(`${apiBase}/api/cli/lockfile/resolve`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "User-Agent": "foundry-pull-cli/1.0"
  },
  body: JSON.stringify({
    dependencies,
    includeDownloadUrls: !noDownload,
    acknowledgeImmediateDelivery: !noDownload
  })
});

if (!resolveRes.ok) {
  const errText = await resolveRes.text().catch(() => "");
  console.error(`Failed to resolve dependencies (HTTP ${resolveRes.status}): ${errText}`);
  process.exit(1);
}

const resolved = await resolveRes.json();
const outDir = path.resolve(path.dirname(manifestPath), rawManifest.outDir || "./vendor/foundry");

if (!noDownload) {
  for (const pkg of resolved.packages || []) {
    const pkgDir = path.join(outDir, pkg.slug || pkg.productId, pkg.version);
    await mkdir(pkgDir, { recursive: true });
    for (const file of pkg.files || []) {
      if (!file.url) continue;
      const dl = await fetch(file.url);
      if (!dl.ok) {
        throw new Error(`Download failed for ${pkg.name} / ${file.name} (HTTP ${dl.status})`);
      }
      const buf = Buffer.from(await dl.arrayBuffer());
      const actualSha = createHash("sha256").update(buf).digest("hex");
      if (file.sha256 && actualSha.toLowerCase() !== String(file.sha256).toLowerCase()) {
        throw new Error(
          `SHA-256 mismatch for ${file.name}: expected ${file.sha256}, got ${actualSha}`
        );
      }
      file.sha256 = actualSha;
      const safeName = path.basename(file.name);
      const tmpDest = path.join(pkgDir, `.${safeName}.part`);
      const finalDest = path.join(pkgDir, safeName);
      await writeFile(tmpDest, buf);
      await rename(tmpDest, finalDest);
      console.log(`Pulled ${pkg.name}@${pkg.version} -> ${path.relative(process.cwd(), finalDest)} (sha256 verified)`);
    }
  }
}

const lockPayload = {
  schema: "foundry-lock/1",
  resolvedAt: resolved.resolvedAt,
  packages: (resolved.packages || []).map(pkg => ({
    productId: pkg.productId,
    slug: pkg.slug,
    name: pkg.name,
    version: pkg.version,
    releaseId: pkg.releaseId,
    entitlementId: pkg.entitlementId,
    licenseTitle: pkg.licenseTitle,
    files: (pkg.files || []).map(f => ({
      id: f.id,
      name: f.name,
      size: f.size,
      platform: f.platform,
      sha256: f.sha256
    }))
  }))
};

await writeFile(lockfilePath, `${JSON.stringify(lockPayload, null, 2)}\n`, "utf8");
console.log(`Wrote ${path.relative(process.cwd(), lockfilePath)} (${lockPayload.packages.length} package(s)).`);

const targetProject = flagValue("--project", rawManifest.projectId || "");
if (targetProject) {
  const syncPackages = lockPayload.packages.map(pkg => ({
    productId: pkg.productId,
    name: pkg.name,
    version: pkg.version,
    ...(pkg.files[0]?.sha256 ? { sha256: pkg.files[0].sha256 } : {}),
    spdx: pkg.licenseTitle
  }));
  const syncRes = await fetch(
    `${apiBase}/api/cli/projects/${encodeURIComponent(targetProject)}/sync-lockfile`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ packages: syncPackages })
    }
  );
  if (!syncRes.ok) {
    console.warn(`Warning: lockfile synced locally, but project sync returned HTTP ${syncRes.status}.`);
  } else {
    console.log(`Synced foundry-lock.json to Foundry project ${targetProject}.`);
  }
}
