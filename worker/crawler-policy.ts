// The owner intentionally permits AI retrieval and training on public content.
export const PUBLIC_CRAWLER_GROUP = [
  ...["*", "Googlebot", "Bingbot", "OAI-SearchBot", "GPTBot", "ChatGPT-User", "Claude-SearchBot", "ClaudeBot", "Claude-User", "Google-Extended", "PerplexityBot", "Perplexity-User", "Applebot", "Applebot-Extended", "CCBot"].map(bot => `User-agent: ${bot}`),
];

/** Legacy Alloy application descendants live on the private application host.
 * Query URLs remain fetchable so crawlers can observe their canonical/noindex
 * response rather than retaining an uninspectable URL in the index. */
export const PRIVATE_CRAWL_PATHS = [
  "/alloy/", "/workspace", "/manage",
  "/api/", "/sign-in", "/register", "/identity/",
  "/forgot-password", "/reset-password", "/verify-email",
  "/marketplace/cart", "/marketplace/sell$", "/projects/new",
  "/projects/*/edit", "/learning/courses/*/tests/", "/card/"
];

/** Search and AI crawlers that receive pre-rendered public pages on the Alloy and Glint hosts
 * (dynamic rendering: the same canonical URL and the same content as people see, as plain HTML).
 * Everyone else gets the application shell. Shared by both hosts; keep one list. */
export const PRERENDER_CRAWLERS = [
  "Googlebot", "Google-InspectionTool", "Bingbot", "DuckDuckBot", "Applebot", "YandexBot",
  "OAI-SearchBot", "GPTBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User",
  "PerplexityBot", "Perplexity-User", "CCBot",
] as const;
// A product token: the name, not inside a longer name, then a version, separator or the end.
const prerenderCrawler = new RegExp(String.raw`(?:^|[^A-Za-z0-9-])(?:${PRERENDER_CRAWLERS.join("|")})(?:[/;)\s]|$)`, "i");
/** Whether a request's User-Agent names one of PRERENDER_CRAWLERS. */
export const isPrerenderCrawler = (request: Request) => {
  const agent = request.headers.get("User-Agent");
  return !!agent && agent.length <= 1024 && prerenderCrawler.test(agent);
};
