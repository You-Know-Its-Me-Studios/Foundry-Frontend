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
  const bundlePath = [resolve(PKG_ROOT, "dist/glint.js"), resolve(PKG_ROOT, "../../public/sdk/glint.js")].find(p =>
    existsSync(p),
  );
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
