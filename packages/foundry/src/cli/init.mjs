import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PKG_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

export const TEMPLATES = {
  "vanilla-ts": { kind: "template", dir: "templates/vanilla-ts" },
  phaser: { kind: "template", dir: "templates/phaser" },
  threejs: { kind: "template", dir: "templates/threejs" },
  kaplay: { kind: "template", dir: "templates/kaplay" },
  "multiplayer-ts": { kind: "template", dir: "templates/multiplayer-ts" },
  godot: { kind: "adapter", dir: "adapters/godot" },
  unity: { kind: "adapter", dir: "adapters/unity" },
};

export function resolveLocalGlintManifestPath(baseDir, pkgJsonExists) {
  const publicManifest = join(baseDir, "public", "glint.json");
  const rootManifest = join(baseDir, "glint.json");
  if (existsSync(publicManifest)) return publicManifest;
  if (existsSync(rootManifest)) return rootManifest;
  if (pkgJsonExists && existsSync(join(baseDir, "public"))) return publicManifest;
  return rootManifest;
}

export function createStarterGlintManifest(baseDir) {
  let name = "";
  const indexPath = join(baseDir, "index.html");
  if (existsSync(indexPath)) {
    try {
      const html = readFileSync(indexPath, "utf8");
      const match = html.match(/<title[^>]*>([^<]{1,80})<\/title>/i);
      if (match?.[1]?.trim()) name = match[1].trim();
    } catch {
      // fall through
    }
  }
  let engine = "vanilla";
  let version = "1.0.0";
  const pkgPath = join(baseDir, "package.json");
  if (existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
      if (!name && typeof pkg.name === "string" && pkg.name.trim()) {
        name = pkg.name.replace(/^@[^/]+\//, "").replace(/[-_]+/g, " ").trim();
      }
      if (typeof pkg.version === "string" && /^\d+\.\d+\.\d+/.test(pkg.version)) {
        version = pkg.version;
      }
      const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      if (deps.phaser) engine = "phaser";
      else if (deps.three) engine = "threejs";
      else if (deps.kaplay || deps.kaboom) engine = "kaplay";
      else if (deps["pixi.js"]) engine = "pixijs";
      else if (deps["@babylonjs/core"] || deps.babylonjs) engine = "babylon";
    } catch {
      // fall through
    }
  }
  if (!name) {
    const folder = basename(baseDir).replace(/[-_]+/g, " ").trim();
    name = folder || "My Glint Game";
  }
  return {
    $schema: "https://joinfoundry.xyz/schemas/glint-manifest-v1.json",
    schemaVersion: 1,
    name: name.slice(0, 80),
    version,
    entry: "index.html",
    engine,
    display: {
      orientation: "landscape",
      aspectRatio: "16:9",
      backgroundColor: "#141818",
      fullscreen: true,
    },
    inputs: {
      supported: ["keyboard", "mouse", "gamepad", "touch"],
      primary: "keyboard",
      touchPlayable: true,
    },
    capabilities: {
      threads: false,
      pointerLock: false,
      webgl2: false,
      webgpu: false,
    },
    sdk: {
      features: [],
    },
  };
}

function findBrowserSdkBundle() {
  return [resolve(PKG_ROOT, "dist/glint.js"), resolve(PKG_ROOT, "../../public/sdk/glint.js")].find(p =>
    existsSync(p),
  );
}

/**
 * Initialize Glint inside an existing game folder without overwriting index.html or game files.
 * Creates glint.json (if missing) and copies standalone glint.js for plain HTML5 folders.
 */
export async function initExistingProject(targetDir = ".") {
  const destDir = resolve(targetDir);
  mkdirSync(destDir, { recursive: true });
  const pkgJsonExists = existsSync(join(destDir, "package.json"));
  const manifestPath = resolveLocalGlintManifestPath(destDir, pkgJsonExists);

  let createdManifest = false;
  let manifestName = "";
  if (existsSync(manifestPath)) {
    try {
      manifestName = JSON.parse(readFileSync(manifestPath, "utf8"))?.name || "";
    } catch {
      // ignore
    }
  } else {
    const manifest = createStarterGlintManifest(destDir);
    manifestName = manifest.name;
    mkdirSync(dirname(manifestPath), { recursive: true });
    writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    createdManifest = true;
  }

  let copiedSdk = false;
  const bundlePath = findBrowserSdkBundle();
  if (!pkgJsonExists && bundlePath) {
    copyFileSync(bundlePath, join(destDir, "glint.js"));
    copiedSdk = true;
  }

  console.log(`Initialized Glint in existing project: ${destDir}`);
  console.log(
    createdManifest
      ? `  - Created ${manifestPath}${manifestName ? ` ("${manifestName}")` : ""}`
      : `  - Kept existing ${manifestPath}`,
  );
  if (copiedSdk) {
    console.log(`  - Added standalone Glint SDK runtime: ${join(destDir, "glint.js")}`);
  }
  console.log(`  - Left existing index.html and game files untouched.`);
  console.log(`Next steps:`);
  console.log(`  1. Preview in the Local Emulator: glint preview ${targetDir}`);
  console.log(`  2. Certify your build:            glint validate ${targetDir}`);
  console.log(`  MCP docs for coding agents: https://api.joinfoundry.xyz/mcp/public`);

  return { destDir, manifestPath, createdManifest, copiedSdk };
}

export async function initProject(templateName = "vanilla-ts", targetDir = ".") {
  const entry = TEMPLATES[templateName];
  if (!entry) {
    throw new Error(`Unknown template "${templateName}". Available: ${Object.keys(TEMPLATES).join(", ")}`);
  }
  const srcDir = resolve(PKG_ROOT, entry.dir);
  if (!existsSync(srcDir)) {
    throw new Error(`Template source missing: ${srcDir}`);
  }
  const destDir = resolve(targetDir);
  mkdirSync(destDir, { recursive: true });
  cpSync(srcDir, destDir, { recursive: true });

  // Copy standalone browser SDK bundle into web starters and engine adapters so offline builds work immediately.
  const bundlePath = findBrowserSdkBundle();
  if (bundlePath) {
    if (templateName === "unity") {
      const tplDir = join(destDir, "WebGLTemplate");
      mkdirSync(tplDir, { recursive: true });
      copyFileSync(bundlePath, join(tplDir, "glint.js"));
    } else {
      copyFileSync(bundlePath, join(destDir, "glint.js"));
    }
  }

  console.log(`Initialized Glint "${templateName}" starter in ${destDir}`);
  console.log(`Next steps:`);
  if (entry.kind === "template") {
    console.log(`  1. Preview in the Local Emulator: npx @foundry-ykims/foundry glint preview ${targetDir}${templateName === "multiplayer-ts" ? " --players 2" : ""}`);
    console.log(`  2. Certify your build:            npx @foundry-ykims/foundry glint validate ${targetDir}`);
  } else if (templateName === "godot") {
    console.log(`  1. Add Glint.gd as an AutoLoad singleton named "Glint" in Godot 4.3+.`);
    console.log(`  2. Use export_presets.cfg (single-threaded WebGL2 default) and foundry-shell.html.`);
    console.log(`  3. Run "npx @foundry-ykims/foundry glint preview <export-dir>" and "npx @foundry-ykims/foundry glint validate <export-dir>".`);
  } else if (templateName === "unity") {
    console.log(`  1. Copy Glint.jslib and Glint.cs into Assets/Plugins/WebGL/Glint/.`);
    console.log(`  2. Copy WebGLTemplate/ into Assets/WebGLTemplates/Glint/ and export uncompressed.`);
    console.log(`  3. Run "npx @foundry-ykims/foundry glint preview <build-dir>" and "npx @foundry-ykims/foundry glint validate <build-dir>".`);
  }
  console.log(`  MCP docs for coding agents: https://api.joinfoundry.xyz/mcp/public`);
}
