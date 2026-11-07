// The owner intentionally permits AI retrieval and training on public content.
export const PUBLIC_CRAWLER_GROUP = [
  ...["*", "Googlebot", "Bingbot", "OAI-SearchBot", "GPTBot", "ChatGPT-User", "Claude-SearchBot", "ClaudeBot", "Claude-User", "Google-Extended", "PerplexityBot", "Perplexity-User", "Applebot", "Applebot-Extended", "CCBot"].map(bot => `User-agent: ${bot}`),
  "Content-Signal: search=yes, ai-input=yes, ai-train=yes",
];
