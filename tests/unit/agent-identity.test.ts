import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  claimedAgent,
  identifyAgent,
  inRange,
  isPublicAddress,
  parseAddress,
  parseRange,
  readRangeList,
  resetRangeLists
} from "../../worker/agent-identity";

const OPENAI_SEARCH = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36; compatible; OAI-SearchBot/1.4; +https://openai.com/searchbot";
const request = (userAgent: string, ip?: string) =>
  new Request("https://joinfoundry.xyz/about", { headers: { "User-Agent": userAgent, ...(ip ? { "CF-Connecting-IP": ip } : {}) } });
const list = (...prefixes: string[]) =>
  new Response(JSON.stringify({ creationTime: "2026-11-01T00:00:00", prefixes: prefixes.map(cidr => (cidr.includes(":") ? { ipv6Prefix: cidr } : { ipv4Prefix: cidr })) }), {
    headers: { "Content-Type": "application/json" }
  });

describe("agent claims", () => {
  it("recognizes each supported agent by its User-Agent token", () => {
    expect(claimedAgent(OPENAI_SEARCH)?.name).toBe("OAI-SearchBot");
    expect(claimedAgent("Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot")?.name).toBe("ChatGPT-User");
    expect(claimedAgent("Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.4; +https://openai.com/gptbot")?.name).toBe("GPTBot");
    expect(claimedAgent("Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)")?.name).toBe("PerplexityBot");
    expect(claimedAgent("Mozilla/5.0 (compatible; Perplexity-User/1.0; +https://perplexity.ai/perplexity-user)")?.name).toBe("Perplexity-User");
    expect(claimedAgent("Mozilla/5.0 (compatible; Claude-SearchBot/1.0; +Claude-SearchBot@anthropic.com)")?.name).toBe("Claude-SearchBot");
    expect(claimedAgent("Mozilla/5.0 (compatible; Claude-User/1.0)")?.name).toBe("Claude-User");
    expect(claimedAgent("Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)")?.name).toBe("ClaudeBot");
  });

  it("leaves people, search engines and ad review on the standard site", () => {
    expect(claimedAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")).toBeUndefined();
    expect(claimedAgent("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).toBeUndefined();
    expect(claimedAgent("Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)")).toBeUndefined();
    expect(claimedAgent("Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-AdsBot/1.0; +https://openai.com/adsbot")).toBeUndefined();
    expect(claimedAgent("NotGPTBot/1.0")).toBeUndefined();
    expect(claimedAgent(null)).toBeUndefined();
  });
});

describe("addresses and ranges", () => {
  it("matches IPv4 and IPv6 addresses against CIDR ranges", () => {
    const v4 = parseRange("104.210.140.128/28")!;
    expect(inRange(parseAddress("104.210.140.130")!, v4)).toBe(true);
    expect(inRange(parseAddress("104.210.140.144")!, v4)).toBe(false);
    expect(inRange(parseAddress("::ffff:104.210.140.130")!, v4)).toBe(true);
    const v6 = parseRange("2600:1f18:4000::/36")!;
    expect(inRange(parseAddress("2600:1f18:4abc::1")!, v6)).toBe(true);
    expect(inRange(parseAddress("2600:1f18:5000::1")!, v6)).toBe(false);
    expect(inRange(parseAddress("2600:1f18:4abc::1")!, v4)).toBe(false);
  });

  it("rejects malformed input", () => {
    for (const value of ["", "256.1.1.1", "1.2.3", "1.2.3.4.5", "abc", "1::2::3", "1:2:3:4:5:6:7:8:9"]) expect(parseAddress(value)).toBeUndefined();
    for (const value of ["1.2.3.4", "1.2.3.4/33", "1.2.3.4/x", "::/129", "1.2.3.4/8/1"]) expect(parseRange(value)).toBeUndefined();
  });

  it("never treats private or loopback addresses as a published crawler", () => {
    for (const value of ["127.0.0.1", "10.1.2.3", "192.168.1.1", "172.20.0.1", "::1", "fd00::1", "fe80::1"]) expect(isPublicAddress(parseAddress(value)!)).toBe(false);
    expect(isPublicAddress(parseAddress("104.210.140.130")!)).toBe(true);
  });

  it("reads the operators' published list format and ignores malformed entries", () => {
    expect(readRangeList({ prefixes: [{ ipv4Prefix: "1.2.3.0/24" }, { ipv6Prefix: "2001:4860::/32" }, { ipv4Prefix: "bad" }, null] })).toHaveLength(2);
    expect(readRangeList({ prefixes: [] })).toBeUndefined();
    expect(readRangeList({})).toBeUndefined();
    expect(readRangeList(null)).toBeUndefined();
  });
});

describe("verification", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    resetRangeLists();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("verifies an agent whose address is in its operator's published list", async () => {
    fetchMock.mockResolvedValue(list("104.210.140.128/28"));
    const identity = await identifyAgent(request(OPENAI_SEARCH, "104.210.140.130"));
    expect(identity).toMatchObject({ verified: true, agent: { name: "OAI-SearchBot", operator: "OpenAI" } });
    expect(fetchMock).toHaveBeenCalledWith("https://openai.com/searchbot.json", expect.anything());
  });

  it("does not verify a claimed agent from an unlisted, private or missing address", async () => {
    fetchMock.mockResolvedValue(list("104.210.140.128/28"));
    expect(await identifyAgent(request(OPENAI_SEARCH, "203.0.114.9"))).toMatchObject({ verified: false, reason: "address-not-listed" });
    expect(await identifyAgent(request(OPENAI_SEARCH, "127.0.0.1"))).toMatchObject({ verified: false, reason: "address-unavailable" });
    expect(await identifyAgent(request(OPENAI_SEARCH))).toMatchObject({ verified: false, reason: "address-unavailable" });
    expect(await identifyAgent(request("Mozilla/5.0 Chrome/131", "104.210.140.130"))).toBeUndefined();
  });

  it("checks each agent against its own list, and downloads a list once while fresh", async () => {
    fetchMock.mockImplementation(async (url: string) => (url.includes("chatgpt-user") ? list("20.0.0.0/24") : list("104.210.140.128/28")));
    const chatgpt = "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot";
    expect(await identifyAgent(request(chatgpt, "104.210.140.130"))).toMatchObject({ verified: false, reason: "address-not-listed" });
    expect(await identifyAgent(request(chatgpt, "20.0.0.7"))).toMatchObject({ verified: true });
    expect(await identifyAgent(request(chatgpt, "20.0.0.8"))).toMatchObject({ verified: true });
    expect(fetchMock.mock.calls.filter(([url]) => String(url).includes("chatgpt-user"))).toHaveLength(1);
  });

  it("serves the standard site when the list cannot be read", async () => {
    fetchMock.mockResolvedValue(new Response("unavailable", { status: 503 }));
    expect(await identifyAgent(request(OPENAI_SEARCH, "104.210.140.130"))).toMatchObject({ verified: false, reason: "list-unavailable" });
    fetchMock.mockRejectedValue(new Error("network down"));
    expect(await identifyAgent(request(OPENAI_SEARCH, "104.210.140.130"))).toMatchObject({ verified: false, reason: "list-unavailable" });
    fetchMock.mockResolvedValue(new Response("not json"));
    expect(await identifyAgent(request(OPENAI_SEARCH, "104.210.140.130"))).toMatchObject({ verified: false, reason: "list-unavailable" });
  });

  it("keeps using a recently verified list when a later refresh fails", async () => {
    vi.useFakeTimers();
    try {
      fetchMock.mockResolvedValueOnce(list("104.210.140.128/28"));
      expect(await identifyAgent(request(OPENAI_SEARCH, "104.210.140.130"))).toMatchObject({ verified: true });
      vi.advanceTimersByTime(7 * 3600_000);
      fetchMock.mockRejectedValue(new Error("network down"));
      expect(await identifyAgent(request(OPENAI_SEARCH, "104.210.140.130"))).toMatchObject({ verified: true });
      vi.advanceTimersByTime(4 * 86400_000);
      expect(await identifyAgent(request(OPENAI_SEARCH, "104.210.140.130"))).toMatchObject({ verified: false, reason: "list-unavailable" });
    } finally {
      vi.useRealTimers();
    }
  });
});
