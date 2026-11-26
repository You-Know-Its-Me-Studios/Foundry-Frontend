// Runs first in `npm run build` and `npm run typecheck`. Fails when src/alloy/link-rules.ts no
// longer matches what scripts/sync-link-rules.ts (in Foundry-Backend) wrote: its body was edited by
// hand, or package.json's tlds version moved without a re-sync. Foundry-Backend and
// Foundry-Frontend hold the same copy of this file; the sync script writes both.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const SYNC =
  "Run `node node_modules/tsx/dist/cli.mjs scripts/sync-link-rules.ts` in Foundry-Backend " +
  "(add --tlds <version> to change the tlds version); it rewrites the file in both repos.";
function fail(problem) {
  console.error(`src/alloy/link-rules.ts ${problem} ${SYNC}`);
  process.exit(1);
}

let file;
try {
  file = readFileSync(new URL("../src/alloy/link-rules.ts", import.meta.url), "utf8");
} catch {
  fail("is missing.");
}
// Line endings depend on the checkout, so the hash is taken over LF text.
file = file.replace(/\r\n/g, "\n");
const header = /^\/\*\n(?: \*.*\n)*? \* tlds: (\d+\.\d+\.\d+)\n \* sha256: ([0-9a-f]{64})\n \*\/\n/.exec(file);
if (!header) fail("has no sync header (tlds version and sha256).");
const [, version, recorded] = header;
if (createHash("sha256").update(file.slice(header[0].length)).digest("hex") !== recorded)
  fail("was edited by hand: its rules no longer match the sha256 in its header.");
const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const pinned = manifest.devDependencies?.tlds ?? manifest.dependencies?.tlds;
if (pinned !== version)
  fail(`was built against tlds ${version}, but package.json pins tlds ${pinned ?? "nowhere"}.`);
