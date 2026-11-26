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
const lf = text => text.replace(/\r\n/g, "\n");
const HEADER = /^\/\*\n(?: \*.*\n)*? \* tlds: (\d+\.\d+\.\d+)\n \* sha256: ([0-9a-f]{64})\n \*\/\n/;
file = lf(file);
const header = HEADER.exec(file);
if (!header) fail("has no sync header (tlds version and sha256).");
const [, version, recorded] = header;
if (createHash("sha256").update(file.slice(header[0].length)).digest("hex") !== recorded)
  fail("was edited by hand: its rules no longer match the sha256 in its header.");
const manifest = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const pinned = manifest.devDependencies?.tlds ?? manifest.dependencies?.tlds;
if (pinned !== version)
  fail(`was built against tlds ${version}, but package.json pins tlds ${pinned ?? "nowhere"}.`);

// Where the other repo sits beside this one in the Foundry folder (a developer's machine), its copy
// must be the same, which catches a re-sync committed in one repo only. A build server holds one
// repo, so it skips this.
const SIBLING = {
  "foundry-backend": { folder: "Frontend", name: "foundry-frontend", label: "Foundry-Frontend" },
  "foundry-frontend": { folder: "Backend", name: "foundry-backend", label: "Foundry-Backend" }
}[manifest.name];
const read = url => {
  try {
    return readFileSync(url, "utf8");
  } catch {
    return undefined;
  }
};
const beside = SIBLING && new URL(`../../${SIBLING.folder}/`, import.meta.url);
const besideManifest = beside && read(new URL("package.json", beside));
if (besideManifest && JSON.parse(besideManifest).name === SIBLING.name) {
  const theirs = read(new URL("src/alloy/link-rules.ts", beside));
  const their = theirs && HEADER.exec(lf(theirs));
  if (!their || their[1] !== version || their[2] !== recorded)
    fail(
      `differs from ${SIBLING.label}'s copy beside it (here tlds ${version}, sha256 ${recorded.slice(0, 12)}; ` +
        `there ${their ? `tlds ${their[1]}, sha256 ${their[2].slice(0, 12)}` : "no synced copy"}): ` +
        "one repo was synced or checked out without the other."
    );
}
