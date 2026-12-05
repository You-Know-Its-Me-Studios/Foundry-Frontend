// One-off IndexNow submission of every public URL on joinfoundry.xyz, glint.joinfoundry.xyz and
// alloy.joinfoundry.xyz: each host's live sitemap (the index and every file it lists) plus the public
// pages no sitemap lists. Run it after the deploy that serves the key files:
//   node scripts/indexnow-submit.mjs
// It checks each host's live key file first and submits nothing for a host whose key file is wrong.
// After this, the worker's hourly job (worker/indexnow.ts) submits changed URLs on its own.
import { INDEXNOW_KEY, INDEXNOW_SITES, readSitemap, submitIndexNow } from "../worker/indexnow.ts";

let failed = false;
for (const site of INDEXNOW_SITES) {
  const keyFile = `${site.origin}/${INDEXNOW_KEY}.txt`;
  const key = await fetch(keyFile, { redirect: "manual" }).then(response => (response.ok ? response.text() : `HTTP ${response.status}`), error => error.message);
  if (key.trim() !== INDEXNOW_KEY) {
    console.error(`${keyFile} does not serve the key (${key.slice(0, 80)}). Deploy first; nothing was submitted for ${site.origin}.`);
    failed = true;
    continue;
  }
  let urls;
  try {
    urls = [...(await readSitemap(url => fetch(url), site)).map(entry => entry.loc), ...(site.pages || [])];
  } catch (error) {
    console.error(`${site.origin}: the sitemap could not be read (${error.message}); nothing was submitted.`);
    failed = true;
    continue;
  }
  const result = await submitIndexNow(site.origin, urls);
  console.log(`${result.host}: ${result.accepted} of ${result.urls} URLs accepted${result.failures.length ? `; rejected: ${result.failures.map(failure => `${failure.urls} (${failure.status})`).join(", ")}` : ""}.`);
  if (result.failures.length) failed = true;
}
process.exitCode = failed ? 1 : 0;
