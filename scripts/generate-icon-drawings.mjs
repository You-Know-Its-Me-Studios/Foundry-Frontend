// Collects every UI icon in src/assets/icons/ui into src/assets/icons/ui.json, keyed by file name.
// The app and the Worker both import that JSON: the Worker is bundled by wrangler, which has no
// equivalent of Vite's import.meta.glob. Run `npm run icons` after adding or changing a drawing.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const folder = join(root, "src", "assets", "icons", "ui");
const drawings = Object.fromEntries(
  readdirSync(folder)
    .filter(file => file.endsWith(".svg"))
    .sort()
    .map(file => [
      file.slice(0, -".svg".length),
      // Line endings vary by checkout; the output stays the same on every machine.
      readFileSync(join(folder, file), "utf8").replace(/\r\n?/g, "\n").trim()
    ])
);
writeFileSync(join(root, "src", "assets", "icons", "ui.json"), `${JSON.stringify(drawings, null, 2)}\n`);
console.log(`Wrote ${Object.keys(drawings).length} icon drawings to src/assets/icons/ui.json`);
