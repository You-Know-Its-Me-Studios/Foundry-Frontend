import { copyFileSync, cpSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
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
  const bundlePath = [resolve(PKG_ROOT, "dist/foundry-play.js"), resolve(PKG_ROOT, "../../public/sdk/foundry-play.js")].find(p =>
    existsSync(p),
  );
  if (bundlePath) {
    if (templateName === "unity") {
      const tplDir = join(destDir, "WebGLTemplate");
      mkdirSync(tplDir, { recursive: true });
      copyFileSync(bundlePath, join(tplDir, "foundry-play.js"));
    } else {
      copyFileSync(bundlePath, join(destDir, "foundry-play.js"));
    }
  }

  console.log(`Initialized Foundry Play "${templateName}" starter in ${destDir}`);
  console.log(`Next steps:`);
  if (entry.kind === "template") {
    console.log(`  1. Preview in the Local Emulator: npx foundry-play preview ${targetDir}${templateName === "multiplayer-ts" ? " --players 2" : ""}`);
    console.log(`  2. Certify your build:            npx foundry-play validate ${targetDir}`);
  } else if (templateName === "godot") {
    console.log(`  1. Add FoundryPlay.gd as an AutoLoad singleton named "FoundryPlay" in Godot 4.3+.`);
    console.log(`  2. Use export_presets.cfg (single-threaded WebGL2 default) and foundry-shell.html.`);
    console.log(`  3. Run "npx foundry-play preview <export-dir>" and "npx foundry-play validate <export-dir>".`);
  } else if (templateName === "unity") {
    console.log(`  1. Copy FoundryPlay.jslib and FoundryPlay.cs into Assets/Plugins/WebGL/FoundryPlay/.`);
    console.log(`  2. Copy WebGLTemplate/ into Assets/WebGLTemplates/FoundryPlay/ and export uncompressed.`);
    console.log(`  3. Run "npx foundry-play preview <build-dir>" and "npx foundry-play validate <build-dir>".`);
  }
  console.log(`  MCP docs for coding agents: https://api.joinfoundry.xyz/mcp/public`);
}
