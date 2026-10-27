import { createElement } from "react";
import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { newsQuery } from "./news";
import { NewsStory } from "../components/News";
it("restores multi-topic URLs and validates pagination", () => {
  expect(
    newsQuery(
      new URLSearchParams(
        "topic=tools-models&topic=game-development&topic=tools-models&page=2",
      ),
    ),
  ).toEqual({ topics: ["game-development", "tools-models"], page: 2 });
  expect(newsQuery(new URLSearchParams("topic=invalid&page=-5"))).toEqual({
    topics: [],
    page: 1,
  });
});
it("renders untrusted headlines as text with secure original links and no missing-image box", () => {
  const html = renderToStaticMarkup(
    createElement(NewsStory, {
      featured: true,
      article: {
        id: "test",
        sourceId: "infoq",
        publisher: "InfoQ",
        title: "<script>alert(1)</script>",
        url: "https://www.infoq.com/news/test",
        publishedAt: "2026-10-20T12:00:00Z",
        topics: ["ai-news"],
      },
    }),
  );
  expect(html).not.toContain("<script>");
  expect(html).toContain("&lt;script&gt;");
  expect(html).toContain('target="_blank"');
  expect(html).toContain('rel="noopener noreferrer"');
  expect(html).toContain("Oct 20, 2026");
  expect(html).not.toContain("<img");
});
