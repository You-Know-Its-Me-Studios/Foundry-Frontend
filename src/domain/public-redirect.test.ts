import { expect, it } from "vitest";
import { publicRedirect } from "./public-redirect";

it("resolves internal portfolio destinations on the canonical Foundry host and preserves published external context", () => {
  expect(
    publicRedirect("/people/author", "https://old-portfolio.example/"),
  ).toBe("https://joinfoundry.xyz/people/author");
  expect(
    publicRedirect("https://portfolio.example/work?section=audio#examples"),
  ).toBe("https://portfolio.example/work?section=audio#examples");
});
it.each([
  "//evil.example",
  "javascript:alert(1)",
  "https://name:password@example.test/",
  "/\\evil.example",
  "https://example.test/\r\nLocation:x",
  "not-a-url",
])("rejects unsafe portfolio redirect %s", (value) =>
  expect(publicRedirect(value)).toBeUndefined(),
);
it("rejects a self redirect including a hash-only variation", () => {
  expect(
    publicRedirect(
      "/portfolio/author#work",
      "https://joinfoundry.xyz/portfolio/author",
    ),
  ).toBeUndefined();
});
