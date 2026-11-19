/** AI retrieval agents that receive Foundry's agent presentation. An agent qualifies only when
 * its User-Agent names it AND the connecting address is in the operator's published IP list:
 * a User-Agent alone is trivially spoofed. Anything unverified gets the normal site.
 *
 * Deliberately absent: search engines (Googlebot, Bingbot, Applebot) keep the standard
 * server-rendered page, and OAI-AdsBot reviews ad landing pages exactly as people see them. */
export type AgentDefinition = {
  /** The User-Agent product token. */
  name: string;
  operator: "OpenAI" | "Anthropic" | "Perplexity";
  purpose: "search" | "user-request" | "training";
  /** The operator's published list of addresses for this agent. */
  ranges: string;
};

// Sources: developers.openai.com/api/docs/bots, support.claude.com/en/articles/8896518
// (one list for all Anthropic crawlers), docs.perplexity.ai/docs/resources/perplexity-crawlers.
export const AGENTS: readonly AgentDefinition[] = [
  { name: "OAI-SearchBot", operator: "OpenAI", purpose: "search", ranges: "https://openai.com/searchbot.json" },
  { name: "ChatGPT-User", operator: "OpenAI", purpose: "user-request", ranges: "https://openai.com/chatgpt-user.json" },
  { name: "GPTBot", operator: "OpenAI", purpose: "training", ranges: "https://openai.com/gptbot.json" },
  { name: "Claude-SearchBot", operator: "Anthropic", purpose: "search", ranges: "https://claude.com/crawling/bots.json" },
  { name: "Claude-User", operator: "Anthropic", purpose: "user-request", ranges: "https://claude.com/crawling/bots.json" },
  { name: "ClaudeBot", operator: "Anthropic", purpose: "training", ranges: "https://claude.com/crawling/bots.json" },
  { name: "PerplexityBot", operator: "Perplexity", purpose: "search", ranges: "https://www.perplexity.ai/perplexitybot.json" },
  { name: "Perplexity-User", operator: "Perplexity", purpose: "user-request", ranges: "https://www.perplexity.ai/perplexity-user.json" }
];

const escapeToken = (token: string) => token.replace(/[-]/g, "\\-");
const tokenPatterns = AGENTS.map(agent => ({ agent, pattern: new RegExp(`(?:^|[^A-Za-z0-9-])${escapeToken(agent.name)}(?:/|;|\\)|\\s|$)`, "i") }));

/** The agent a User-Agent claims to be, if any. A claim is not proof. */
export function claimedAgent(userAgent: string | null): AgentDefinition | undefined {
  if (!userAgent || userAgent.length > 1024) return undefined;
  return tokenPatterns.find(({ pattern }) => pattern.test(userAgent))?.agent;
}

/* ---------- Addresses and CIDR ranges ---------- */

type Address = { version: 4 | 6; value: bigint };
type Range = { version: 4 | 6; base: bigint; mask: bigint };

function parseIPv4(text: string): bigint | undefined {
  const parts = text.split(".");
  if (parts.length !== 4) return undefined;
  let value = 0n;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part) || Number(part) > 255) return undefined;
    value = (value << 8n) | BigInt(Number(part));
  }
  return value;
}

function parseIPv6(text: string): bigint | undefined {
  if (!/^[0-9a-fA-F:.]+$/.test(text) || text.split("::").length > 2) return undefined;
  let tail = text;
  let embedded: bigint | undefined;
  // An IPv4 suffix (::ffff:192.0.2.1) stands for the last two groups.
  const ipv4 = /(\d{1,3}(?:\.\d{1,3}){3})$/.exec(text);
  if (ipv4) {
    embedded = parseIPv4(ipv4[1]);
    if (embedded === undefined) return undefined;
    tail = text.slice(0, -ipv4[1].length) + "0:0";
  }
  const [head, rest] = tail.includes("::") ? tail.split("::") : [tail, undefined];
  const left = head ? head.split(":") : [];
  const right = rest === undefined ? [] : rest ? rest.split(":") : [];
  const missing = 8 - left.length - right.length;
  if (rest === undefined ? missing !== 0 : missing < 1) return undefined;
  const groups = [...left, ...Array(rest === undefined ? 0 : missing).fill("0"), ...right];
  let value = 0n;
  for (const group of groups) {
    if (!/^[0-9a-fA-F]{1,4}$/.test(group)) return undefined;
    value = (value << 16n) | BigInt(parseInt(group, 16));
  }
  if (embedded !== undefined) value = (value & ~0xffffffffn) | embedded;
  return value;
}

export function parseAddress(text: string | null): Address | undefined {
  if (!text || text.length > 45) return undefined;
  const v4 = parseIPv4(text);
  if (v4 !== undefined) return { version: 4, value: v4 };
  const v6 = parseIPv6(text);
  if (v6 === undefined) return undefined;
  // IPv4-mapped IPv6 addresses are matched as IPv4.
  if (v6 >> 32n === 0xffffn) return { version: 4, value: v6 & 0xffffffffn };
  return { version: 6, value: v6 };
}

export function parseRange(cidr: string): Range | undefined {
  const [address, bits, extra] = cidr.split("/");
  if (extra !== undefined || bits === undefined || !/^\d{1,3}$/.test(bits)) return undefined;
  const parsed = parseAddress(address);
  if (!parsed) return undefined;
  const width = parsed.version === 4 ? 32 : 128;
  const prefix = Number(bits);
  if (prefix > width) return undefined;
  const mask = prefix === 0 ? 0n : ((1n << BigInt(prefix)) - 1n) << BigInt(width - prefix);
  return { version: parsed.version, base: parsed.value & mask, mask };
}

export const inRange = (address: Address, range: Range) => address.version === range.version && (address.value & range.mask) === range.base;

/** Private, loopback, link-local and documentation addresses can never be a published crawler. */
export function isPublicAddress(address: Address) {
  const reserved =
    address.version === 4
      ? ["0.0.0.0/8", "10.0.0.0/8", "100.64.0.0/10", "127.0.0.0/8", "169.254.0.0/16", "172.16.0.0/12", "192.0.2.0/24", "192.168.0.0/16", "198.18.0.0/15", "198.51.100.0/24", "203.0.113.0/24", "224.0.0.0/3"]
      : ["::/127", "fc00::/7", "fe80::/10", "ff00::/8", "2001:db8::/32"];
  return !reserved.some(cidr => inRange(address, parseRange(cidr)!));
}

/* ---------- Published range lists ---------- */

const FRESH_MS = 6 * 3600_000;
/** If a refresh fails, a recently verified list stays usable this long. */
const STALE_MS = 3 * 86400_000;
const MAX_PREFIXES = 20_000;
type RangeList = { ranges: Range[]; fetchedAt: number };
const lists = new Map<string, RangeList>();
const pending = new Map<string, Promise<RangeList | undefined>>();

/** Reads the operator's `{ prefixes: [{ ipv4Prefix | ipv6Prefix }] }` list. */
export function readRangeList(value: unknown): Range[] | undefined {
  if (!value || typeof value !== "object" || !Array.isArray((value as { prefixes?: unknown }).prefixes)) return undefined;
  const prefixes = (value as { prefixes: unknown[] }).prefixes;
  if (prefixes.length > MAX_PREFIXES) return undefined;
  const ranges: Range[] = [];
  for (const entry of prefixes) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    const cidr = typeof record.ipv4Prefix === "string" ? record.ipv4Prefix : typeof record.ipv6Prefix === "string" ? record.ipv6Prefix : undefined;
    const range = cidr ? parseRange(cidr) : undefined;
    if (range) ranges.push(range);
  }
  return ranges.length ? ranges : undefined;
}

async function download(url: string): Promise<RangeList | undefined> {
  try {
    // Cloudflare's edge cache holds the list between isolates at no extra cost.
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(2500),
      cf: { cacheTtl: FRESH_MS / 1000, cacheEverything: true }
    } as RequestInit);
    if (!response.ok) return undefined;
    const text = await response.text();
    if (text.length > 2_000_000) return undefined;
    const ranges = readRangeList(JSON.parse(text));
    return ranges ? { ranges, fetchedAt: Date.now() } : undefined;
  } catch {
    return undefined;
  }
}

async function rangesFor(url: string): Promise<Range[] | undefined> {
  const cached = lists.get(url);
  const age = cached ? Date.now() - cached.fetchedAt : Infinity;
  if (cached && age < FRESH_MS) return cached.ranges;
  let request = pending.get(url);
  if (!request) {
    request = download(url).finally(() => pending.delete(url));
    pending.set(url, request);
  }
  const fresh = await request;
  if (fresh) {
    lists.set(url, fresh);
    return fresh.ranges;
  }
  return cached && age < STALE_MS ? cached.ranges : undefined;
}

/** Test hook: forget downloaded lists. */
export function resetRangeLists() {
  lists.clear();
  pending.clear();
}

export type AgentIdentity =
  | { verified: true; agent: AgentDefinition }
  | { verified: false; agent: AgentDefinition; reason: "address-not-listed" | "address-unavailable" | "list-unavailable" };

/** The agent behind a request, when it claims to be one. `verified` only when the connecting
 * address (set by Cloudflare, not the client) is in the operator's published list. */
export async function identifyAgent(request: Request): Promise<AgentIdentity | undefined> {
  const agent = claimedAgent(request.headers.get("User-Agent"));
  if (!agent) return undefined;
  const address = parseAddress(request.headers.get("CF-Connecting-IP"));
  if (!address || !isPublicAddress(address)) return { verified: false, agent, reason: "address-unavailable" };
  const ranges = await rangesFor(agent.ranges);
  if (!ranges) return { verified: false, agent, reason: "list-unavailable" };
  return ranges.some(range => inRange(address, range)) ? { verified: true, agent } : { verified: false, agent, reason: "address-not-listed" };
}
