#!/usr/bin/env node
/**
 * Zero-cost external synthetic health check for Foundry, Play, and API.
 * Usage: node scripts/synthetic-check.mjs
 */

const checks = [
  {
    name: "API liveness (/health)",
    url: process.env.SYNTH_API_HEALTH || "https://api.joinfoundry.xyz/health",
    validate: async (res) => res.status === 200,
  },
  {
    name: "API DB readiness (/ready)",
    url: process.env.SYNTH_API_READY || "https://api.joinfoundry.xyz/ready",
    validate: async (res) => res.status === 200 && (await res.text()).includes('"ready"'),
  },
  {
    name: "Foundry homepage (joinfoundry.xyz)",
    url: process.env.SYNTH_FOUNDRY_URL || "https://joinfoundry.xyz/",
    validate: async (res) => res.status === 200 && (res.headers.get("content-type") || "").includes("text/html"),
  },
  {
    name: "Foundry Play homepage (glint.joinfoundry.xyz)",
    url: process.env.SYNTH_PLAY_URL || "https://glint.joinfoundry.xyz/",
    validate: async (res) => res.status === 200 && (await res.text()).includes("data-play"),
  },
  {
    name: "Play sitemap (/sitemap.xml)",
    url: process.env.SYNTH_PLAY_SITEMAP || "https://glint.joinfoundry.xyz/sitemap.xml",
    validate: async (res) => res.status === 200 && (res.headers.get("content-type") || "").includes("xml"),
  },
  {
    name: "Play room invite privacy headers (?room=ABCD)",
    url: process.env.SYNTH_PLAY_ROOM || "https://glint.joinfoundry.xyz/games/test-check?room=ABCD",
    validate: async (res) => {
      const robots = (res.headers.get("x-robots-tag") || "").toLowerCase();
      const cc = (res.headers.get("cache-control") || "").toLowerCase();
      return res.status === 200 && robots.includes("noindex") && robots.includes("nofollow") && cc.includes("no-store");
    },
  },
];

let failed = 0;
for (const check of checks) {
  const started = Date.now();
  try {
    const res = await fetch(check.url, { redirect: "manual", signal: AbortSignal.timeout(10000) });
    const ok = await check.validate(res);
    const ms = Date.now() - started;
    if (!ok) failed++;
    console.log(`${ok ? "PASS" : "FAIL"} [${res.status}] ${ms}ms | ${check.name} -> ${check.url}`);
  } catch (error) {
    failed++;
    console.log(`FAIL [ERR] ${Date.now() - started}ms | ${check.name} -> ${error instanceof Error ? error.message : String(error)}`);
  }
}

if (failed > 0) {
  console.error(`\nSynthetic check failed: ${failed} of ${checks.length} checks failed.`);
  process.exit(1);
}
console.log(`\nAll ${checks.length} synthetic checks passed.`);
