/** IndexNow (https://www.indexnow.org/documentation) tells participating search engines which public
 * URLs changed. One key serves all three hosts: each one answers /<key>.txt with it. The backend
 * submits joinfoundry.xyz changes as it publishes sitemaps (Backend/src/discovery/indexnow.ts, the
 * same key); this module is the worker's hourly job for Glint and Alloy and the one-off
 * scripts/indexnow-submit.mjs for all three hosts.
 * It has no imports, so Node can load it directly. */
export const INDEXNOW_KEY = "fee4b80b6a7d4fbfac0459f20ff95ea3";
export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";
/** The protocol accepts up to 10,000 URLs in one submission. */
const BATCH = 10_000;
/** The hourly job submits URLs whose lastmod falls in the last 65 minutes, so consecutive runs
 * overlap by five minutes and nothing needs to be stored between them. */
export const INDEXNOW_CRON = "0 * * * *";
export const INDEXNOW_WINDOW_MS = 65 * 60_000;

export interface IndexNowSite {
  origin: string;
  sitemap?: string;
  /** Public pages a sitemap doesn't list. */
  pages?: string[];
  /** The worker's hourly job submits this host's changes. The backend submits joinfoundry.xyz. */
  hourly: boolean;
}
export const INDEXNOW_SITES: IndexNowSite[] = [
  { origin: "https://joinfoundry.xyz", sitemap: "https://joinfoundry.xyz/sitemap.xml", hourly: false },
  { origin: "https://glint.joinfoundry.xyz", sitemap: "https://glint.joinfoundry.xyz/sitemap.xml", hourly: true },
  // Alloy has no sitemap: no public API lists every public Pulse post or profile. The hourly job
  // reads its recent posts from the public feed instead (worker/alloy-public.ts).
  { origin: "https://alloy.joinfoundry.xyz", pages: ["https://alloy.joinfoundry.xyz/pulse"], hourly: true },
];
const HOSTS = new Set(INDEXNOW_SITES.map(site => new URL(site.origin).hostname));

/** The key file, on the three hosts only. */
export function indexNowKeyFile(request: Request): Response | undefined {
  const url = new URL(request.url);
  if (url.pathname !== `/${INDEXNOW_KEY}.txt` || !HOSTS.has(url.hostname) || !["GET", "HEAD"].includes(request.method)) return undefined;
  return new Response(request.method === "HEAD" ? null : INDEXNOW_KEY, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff" },
  });
}

export interface SitemapEntry {
  loc: string;
  lastmod?: string;
}
type Read = (url: string) => Promise<Response>;
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const text = (block: string, tag: string) => {
  const match = new RegExp(`<${tag}>\\s*([^<]*?)\\s*</${tag}>`).exec(block);
  return match ? match[1].replace(/&(amp|lt|gt|quot|apos);/g, (_, name: string) => ENTITIES[name]) : undefined;
};
const onHost = (value: string, origin: string) => {
  try {
    return new URL(value).origin === origin;
  } catch {
    return false;
  }
};

/** Every URL in a site's sitemap, following a sitemap index to its files. URLs and sitemap files
 * on other hosts are ignored, since IndexNow accepts only the submitting host's URLs. */
export async function readSitemap(read: Read, site: IndexNowSite): Promise<SitemapEntry[]> {
  if (!site.sitemap) return [];
  const queue = [site.sitemap], seen = new Set<string>(), entries: SitemapEntry[] = [];
  while (queue.length && seen.size < 1000) {
    const location = queue.shift()!;
    if (seen.has(location)) continue;
    seen.add(location);
    const response = await read(location);
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`${location} answered ${response.status}`);
    }
    const xml = await response.text();
    if (/<sitemapindex[\s>]/.test(xml)) {
      for (const block of xml.match(/<sitemap>[\s\S]*?<\/sitemap>/g) || []) {
        const loc = text(block, "loc");
        if (loc && onHost(loc, site.origin)) queue.push(loc);
      }
      continue;
    }
    for (const block of xml.match(/<url>[\s\S]*?<\/url>/g) || []) {
      const loc = text(block, "loc"), lastmod = text(block, "lastmod");
      if (loc && onHost(loc, site.origin)) entries.push({ loc, ...(lastmod ? { lastmod } : {}) });
    }
  }
  return entries;
}

export interface SubmissionResult {
  host: string;
  urls: number;
  accepted: number;
  failures: { status: number | string; urls: number }[];
}

/** Submits a host's URLs in batches. 200 and 202 are accepted; anything else is reported. */
export async function submitIndexNow(origin: string, urls: string[], send: typeof fetch = fetch): Promise<SubmissionResult> {
  const host = new URL(origin).host, list = [...new Set(urls)].filter(url => onHost(url, origin));
  const result: SubmissionResult = { host, urls: list.length, accepted: 0, failures: [] };
  for (let offset = 0; offset < list.length; offset += BATCH) {
    const urlList = list.slice(offset, offset + BATCH);
    try {
      const response = await send(INDEXNOW_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({ host, key: INDEXNOW_KEY, keyLocation: `${origin}/${INDEXNOW_KEY}.txt`, urlList }),
        signal: AbortSignal.timeout(30_000),
      });
      await response.body?.cancel();
      if (response.status === 200 || response.status === 202) result.accepted += urlList.length;
      else result.failures.push({ status: response.status, urls: urlList.length });
    } catch (error) {
      result.failures.push({ status: error instanceof Error ? error.name : "network", urls: urlList.length });
    }
  }
  return result;
}

/** The hourly job, for the hosts marked hourly: the URLs whose lastmod is inside the window that
 * ends at the scheduled time, from the host's sitemap or, without one, from `recent`. A host that
 * fails is logged and the others still run; the job never throws. */
export async function submitRecentChanges(scheduledTime: number, read: Read, send: typeof fetch = fetch, recent?: (site: IndexNowSite) => Promise<SitemapEntry[]>) {
  const since = scheduledTime - INDEXNOW_WINDOW_MS;
  for (const site of INDEXNOW_SITES) {
    if (!site.hourly || !site.sitemap && !recent) continue;
    try {
      const list = () => (site.sitemap ? readSitemap(read, site) : recent!(site));
      // One retry: a missed run is not made up by the next one, whose window starts five minutes earlier.
      const entries = await list().catch(list);
      const changed = entries.filter(entry => {
        const at = entry.lastmod ? Date.parse(entry.lastmod) : NaN;
        return at > since && at <= scheduledTime;
      });
      if (!changed.length) {
        console.log(JSON.stringify({ event: "indexnow.nothing-changed", host: new URL(site.origin).host }));
        continue;
      }
      const result = await submitIndexNow(site.origin, changed.map(entry => entry.loc), send);
      console[result.failures.length ? "error" : "log"](JSON.stringify({ event: "indexnow.submitted", ...result }));
    } catch (error) {
      console.error(JSON.stringify({ event: "indexnow.read-failed", host: new URL(site.origin).host, message: error instanceof Error ? error.message : "Unknown failure" }));
    }
  }
}
