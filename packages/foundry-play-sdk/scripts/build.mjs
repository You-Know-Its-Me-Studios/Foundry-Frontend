import { copyFileSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { brotliCompressSync, constants as zlibConstants, gzipSync } from "node:zlib";
import { execFileSync } from "node:child_process";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const frontendRoot = resolve(root, "../..");
const distDir = resolve(root, "dist");
mkdirSync(distDir, { recursive: true });

// Resolve esbuild from local node_modules or parent Foundry Frontend node_modules.
async function loadEsbuild() {
  for (const candidate of [
    resolve(root, "node_modules/esbuild/lib/main.js"),
    resolve(frontendRoot, "node_modules/esbuild/lib/main.js"),
  ]) {
    try {
      return await import(pathToFileURL(candidate).href);
    } catch {
      // try next
    }
  }
  return await import("esbuild");
}

const esbuild = await loadEsbuild();
const entry = resolve(root, "src/sdk/index.ts");

// 1. ESM build
await esbuild.build({
  entryPoints: [entry],
  outfile: resolve(distDir, "index.mjs"),
  bundle: true,
  format: "esm",
  target: "es2022",
  minify: true,
  sourcemap: false,
});

// 2. CJS build
await esbuild.build({
  entryPoints: [entry],
  outfile: resolve(distDir, "index.cjs"),
  bundle: true,
  format: "cjs",
  target: "es2022",
  minify: true,
  sourcemap: false,
});

// 3. Standalone browser IIFE bundle (exposes window.FoundryPlay with .init())
await esbuild.build({
  entryPoints: [entry],
  outfile: resolve(distDir, "foundry-play.js"),
  bundle: true,
  format: "iife",
  globalName: "__FoundryPlayBundle",
  target: "es2022",
  minify: true,
  sourcemap: false,
  footer: {
    js: ";if(typeof globalThis!=='undefined'){globalThis.FoundryPlay=__FoundryPlayBundle.FoundryPlay||__FoundryPlayBundle;}",
  },
});

// 4. TypeScript declaration emit
const tscBin = resolve(frontendRoot, "node_modules/typescript/bin/tsc");
execFileSync(process.execPath, [tscBin, "-p", resolve(root, "tsconfig.json")], { stdio: "inherit" });

// 5. Verify < 5 KB Brotli-11 budget
const browserFile = resolve(distDir, "foundry-play.js");
const raw = readFileSync(browserFile);
const gz = gzipSync(raw, { level: 9 });
const br = brotliCompressSync(raw, {
  params: {
    [zlibConstants.BROTLI_PARAM_QUALITY]: 11,
    [zlibConstants.BROTLI_PARAM_MODE]: zlibConstants.BROTLI_MODE_TEXT,
  },
});

const rawKb = (raw.length / 1024).toFixed(2);
const gzKb = (gz.length / 1024).toFixed(2);
const brKb = (br.length / 1024).toFixed(2);
console.log(`Built @foundry-play/sdk browser bundle: raw ${rawKb} KB | gzip ${gzKb} KB | brotli-11 ${brKb} KB`);
if (br.length > 5 * 1024) {
  throw new Error(`SDK browser bundle exceeded 5 KB Brotli budget (${br.length} bytes).`);
}

// 6. Sync browser bundle into Foundry Frontend public/sdk/foundry-play.js if present
const publicSdkDir = resolve(frontendRoot, "public/sdk");
try {
  if (statSync(resolve(frontendRoot, "public")).isDirectory()) {
    mkdirSync(publicSdkDir, { recursive: true });
    copyFileSync(browserFile, resolve(publicSdkDir, "foundry-play.js"));
    console.log(`Synced browser bundle -> ${resolve(publicSdkDir, "foundry-play.js")}`);
  }
} catch {
  // Standalone package build outside monorepo.
}
