import { createElement } from "react";
import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { newsQuery } from "./news";
import { NewsStory } from "../components/News";
it("restores multi-topic URLs and validates pagination", () => {
  expect(
    newsQuery(
      new URLSearchParams(
        "topic=software-development&topic=game-development&topic=software-development&page=2",
      ),
    ),
  ).toEqual({
    topics: ["game-development", "software-development"],
    page: 2,
    invalidTopic: false,
  });
  expect(newsQuery(new URLSearchParams("topic=invalid&page=-5"))).toEqual({
    topics: [],
    page: 1,
    invalidTopic: true,
  });
});
it.each(["ai-news", "tools-models"])(
  "rejects retired filter %s instead of treating it as All",
  (topic) => {
    expect(newsQuery(new URLSearchParams({ topic }))).toEqual({
      topics: [],
      page: 1,
      invalidTopic: true,
    });
  },
);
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
        topics: ["software-development"],
      },
    }),
  );
  expect(html).not.toContain("<script>");
  expect(html).toContain("&lt;script&gt;");
  expect(html).toContain('target="_blank"');
  expect(html).toContain('rel="noopener noreferrer"');
  expect(html).toContain("Oct 20, 2026");
  expect(html).not.toContain("<img");
  expect(html).toContain("news-story-text-only");
  expect(html).not.toContain("<figure");
});

it("shows approved image credit and license, while TechRepublic remains text-only", () => {
  const article = {
    id: "licensed",
    sourceId: "blender",
    publisher: "Blender Developer Blog",
    title: "Geometry Nodes",
    url: "https://code.blender.org/test",
    publishedAt: "2026-10-20T12:00:00Z",
    topics: [] as any[],
    excerpt: "A shortened feed description",
    author: "The Author",
    license: {
      label: "CC BY-SA 3.0",
      url: "https://creativecommons.org/licenses/by-sa/3.0/",
      attribution: "Blender Foundation",
      attributionUrl: "https://www.blender.org/",
      modified: true,
    },
    image: {
      url: "https://code.blender.org/reviewed.jpg",
      alt: "Reviewed Geometry",
      credit: "The Artist",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    },
  };
  const html = renderToStaticMarkup(
    createElement(NewsStory, { featured: true, article }),
  );
  expect(html).toContain("Blender Foundation");
  expect(html).toContain("CC BY-SA 3.0");
  expect(html).toContain("Excerpt Adapted");
  expect(html).toContain("The Artist");
  expect(html).toContain("<img");
  expect(html).toContain("news-story-with-image");
  expect(
    renderToStaticMarkup(
      createElement(NewsStory, {
        featured: true,
        article: { ...article, sourceId: "techrepublic" },
      }),
    ),
  ).not.toContain("<img");
});

it("keeps a text-only feature useful without fabricating excerpts or dates", () => {
  const article = {
    id: "text-only",
    sourceId: "github",
    publisher: "GitHub AI & ML",
    title: "A Development Update",
    url: "https://github.blog/example/",
    publishedAt: "",
    topics: [] as any[],
  };
  const html = renderToStaticMarkup(
    createElement(NewsStory, { featured: true, article }),
  );
  expect(html).toContain("GitHub AI &amp; ML");
  expect(html).toContain("A Development Update");
  expect(html).toContain("news-story-text-only");
  expect(html).not.toMatch(/<time|Invalid Date|<p>|<figure/);
  const excerpt = renderToStaticMarkup(
    createElement(NewsStory, {
      featured: true,
      article: {
        ...article,
        sourceId: "techrepublic",
        publisher: "TechRepublic",
        publishedAt: "2026-10-20T12:00:00Z",
        excerpt: "A short, permitted feed description <not HTML>.",
      },
    }),
  );
  expect(excerpt).toContain(
    "A short, permitted feed description &lt;not HTML&gt;.",
  );
  expect(excerpt).toContain("Oct 20, 2026");
  expect(excerpt).not.toContain("<img");
});
