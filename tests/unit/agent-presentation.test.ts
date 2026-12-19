import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { agentPresentation } from "../../worker/agent-presentation";
import { prefersMarkdown } from "../../worker/discovery";
import { resetRangeLists } from "../../worker/agent-identity";
import { emptyPublicView } from "../../src/app/publicSnapshot";

const API = "https://api.example.test/api";
const SEARCHBOT = "Mozilla/5.0; compatible; OAI-SearchBot/1.4; +https://openai.com/searchbot";
const OPENAI_ADDRESS = "104.210.140.130";
const env = { API_BASE_URL: API };
const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { "Content-Type": "application/json" } });
const request = (path: string, { userAgent = SEARCHBOT, ip = OPENAI_ADDRESS, method = "GET" } = {}) =>
  new Request(`https://joinfoundry.xyz${path}`, { method, headers: { "User-Agent": userAgent, "CF-Connecting-IP": ip } });

const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
  const url = new URL(String(input instanceof Request ? input.url : input));
  if (url.href === "https://openai.com/searchbot.json") return json({ creationTime: "2026-11-01", prefixes: [{ ipv4Prefix: "104.210.140.128/28" }] });
  if (url.pathname === "/api/discovery/representation") {
    const path = url.searchParams.get("path")!;
    if (path === "/people/missing") return json({}, 404);
    if (path === "/portfolio/external")
      return json({ page: { path, title: "Avery", description: "Portfolio", redirect: "https://portfolio.example/work", sections: [] } });
    const query = url.searchParams.get("query") || "";
    return json({ page: { path, title: "Projects", description: "Explore projects.", sections: [] }, snapshot: { version: 1, location: path + (query ? `?${query}` : ""), data: emptyPublicView(), resources: [] } });
  }
  return json({}, 404);
});
let logs: string[];
beforeEach(() => {
  resetRangeLists();
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
  logs = [];
  vi.spyOn(console, "log").mockImplementation((line: string) => void logs.push(line));
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const events = () => logs.map(line => JSON.parse(line));

it("gives a verified agent the agent presentation of the same page, status and canonical URL", async () => {
  const response = (await agentPresentation(request("/about"), env))!;
  expect(response.status).toBe(200);
  expect(response.headers.get("X-Foundry-Representation")).toBe("agent");
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(response.headers.get("Vary")).toBe("User-Agent, Accept");
  expect(response.headers.get("Link")).toBe(
    '<https://joinfoundry.xyz/about>; rel="canonical", <https://joinfoundry.xyz/about.md>; rel="alternate"; type="text/markdown", <https://joinfoundry.xyz/llms.txt>; rel="describedby"'
  );
  const html = await response.text();
  expect(html).toContain("<title>About Foundry | Foundry</title>");
  expect(html).toContain("<h1>About Foundry</h1>");
  expect(html).toContain('<link rel="alternate" type="text/markdown" href="/about.md">');
  // No application bundle, styles or hydration data.
  expect(html).not.toMatch(/foundry-public-snapshot|<script(?! type="application\/ld\+json")|stylesheet|<style/);
  expect(events()).toEqual([expect.objectContaining({ event: "agent-request", agent: "OAI-SearchBot", operator: "OpenAI", verified: true, representation: "agent", path: "/about", status: 200, bytes: new TextEncoder().encode(html).byteLength })]);
});

it("answers HEAD with the same status and headers and no body", async () => {
  const response = (await agentPresentation(request("/about", { method: "HEAD" }), env))!;
  expect(response.status).toBe(200);
  expect(response.headers.get("Content-Type")).toBe("text/html; charset=utf-8");
  expect(await response.text()).toBe("");
});

it("keeps the same status codes and redirects people receive", async () => {
  const missing = (await agentPresentation(request("/people/missing"), env))!;
  expect(missing.status).toBe(404);
  expect(missing.headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
  expect(await missing.text()).toContain("Page Not Found");
  const external = (await agentPresentation(request("/portfolio/external"), env))!;
  expect(external.status).toBe(302);
  expect(external.headers.get("Location")).toBe("https://portfolio.example/work");
});

it("serves the standard site to people, unverified agents and non-canonical URLs", async () => {
  expect(await agentPresentation(request("/about", { userAgent: "Mozilla/5.0 Chrome/131" }), env)).toBeUndefined();
  expect(fetchMock).not.toHaveBeenCalled();
  expect(await agentPresentation(request("/about", { ip: "203.0.114.9" }), env)).toBeUndefined();
  expect(events()).toEqual([expect.objectContaining({ agent: "OAI-SearchBot", verified: false, reason: "address-not-listed", representation: "standard" })]);
  expect(await agentPresentation(request("/projects?page=2"), env)).toBeUndefined();
  expect(await agentPresentation(request("/workspace/settings"), env)).toBeUndefined();
  expect(await agentPresentation(new Request("https://joinfoundry.xyz/about", { method: "POST", headers: { "User-Agent": SEARCHBOT, "CF-Connecting-IP": OPENAI_ADDRESS } }), env)).toBeUndefined();
});

it("negotiates markdown via Accept header only when text/markdown is preferred", () => {
  expect(prefersMarkdown("text/markdown")).toBe(true);
  expect(prefersMarkdown("text/markdown, text/html;q=0.9")).toBe(true);
  expect(prefersMarkdown("text/html, text/markdown;q=0.5")).toBe(false);
  expect(prefersMarkdown("text/html,application/xhtml+xml,*/*;q=0.8")).toBe(false);
  expect(prefersMarkdown("text/markdown;q=0")).toBe(false);
  expect(prefersMarkdown(null)).toBe(false);
});
