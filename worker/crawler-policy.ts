// The owner intentionally permits AI retrieval and training on public content.
export const PUBLIC_CRAWLER_GROUP = [
  ...["*", "Googlebot", "Bingbot", "OAI-SearchBot", "GPTBot", "ChatGPT-User", "Claude-SearchBot", "ClaudeBot", "Claude-User", "Google-Extended", "PerplexityBot", "Perplexity-User", "Applebot", "Applebot-Extended", "CCBot"].map(bot => `User-agent: ${bot}`),
  "Content-Signal: search=yes, ai-input=yes, ai-train=yes",
];

/** Legacy Alloy application descendants live on the private application host.
 * Query URLs remain fetchable so crawlers can observe their canonical/noindex
 * response rather than retaining an uninspectable URL in the index. */
export const PRIVATE_CRAWL_PATHS = [
  "/alloy/", "/workspace", "/manage", "/moderation", "/administration",
  "/api/", "/sign-in", "/register", "/onboarding", "/identity/",
  "/forgot-password", "/reset-password", "/verify-email",
  "/marketplace/cart", "/marketplace/sell$", "/projects/new",
  "/projects/*/edit", "/learning/courses/*/tests/", "/card/"
];
