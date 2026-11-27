// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { NewsStory } from "./News";

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true;
const container = document.createElement("div");
document.body.append(container);
let root: ReturnType<typeof createRoot> | undefined;
afterEach(async () => {
  if (root) await act(() => root!.unmount());
  root = undefined;
});

it.each([
  ["chrome-developers", "Chrome for Developers", "Google", "CC BY 4.0", "by/4.0"],
  ["web-dev", "web.dev", "Google", "CC BY 4.0", "by/4.0"],
  [
    "android-developers",
    "Android Developers Blog",
    "Android Open Source Project",
    "CC BY 2.5",
    "by/2.5"
  ],
  ["mozilla-hacks", "Mozilla Hacks", "Mozilla and Contributors", "CC BY-SA 3.0", "by-sa/3.0"],
  ["libre-arts", "Libre Arts", "Libre Arts", "CC BY-SA 3.0", "by-sa/3.0"],
  ["tinqs", "Tinqs Studio", "Tinqs Studio", "CC BY 4.0", "by/4.0"]
])(
  "renders permitted attribution and text-only news from %s through the existing component",
  async (sourceId, publisher, attribution, label, licensePath) => {
    root = createRoot(container);
    const url = "https://publisher.example/original-article";
    await act(() =>
      root!.render(
        createElement(NewsStory, {
          featured: true,
          article: {
            id: `fixture-${sourceId}`,
            sourceId,
            publisher,
            title: "AI-Assisted Game Creation",
            url,
            publishedAt: "2026-10-27T12:00:00Z",
            topics: ["game-development"],
            author: "Article Author",
            excerpt: "A short permitted excerpt.",
            license: {
              attribution,
              attributionUrl: "https://publisher.example/license",
              label,
              url: `https://creativecommons.org/licenses/${licensePath}/`,
              modified: true,
              notice: "Required publisher attribution."
            }
          }
        })
      )
    );
    expect(container.querySelector("img,figure")).toBeNull();
    expect(container.textContent).toContain(publisher);
    expect(container.textContent).toContain("Article Author");
    expect(container.textContent).toContain("Required publisher attribution.");
    expect(container.textContent).toContain("excerpt adapted");
    expect(container.querySelector("time")?.getAttribute("datetime")).toBe("2026-10-27T12:00:00Z");
    expect(container.querySelector("h3 a")?.getAttribute("href")).toBe(url);
    for (const anchor of container.querySelectorAll("a")) {
      expect(anchor.target).toBe("_blank");
      expect(anchor.rel).toBe("noopener noreferrer");
    }
  }
);

it("falls back to the same attributed text story when a reviewed image fails", async () => {
  root = createRoot(container);
  await act(() =>
    root!.render(
      createElement(NewsStory, {
        featured: true,
        article: {
          id: "reviewed",
          sourceId: "blender",
          publisher: "Blender Developer Blog",
          title: "Geometry Workflow",
          url: "https://code.blender.org/example/",
          publishedAt: "2026-10-20T12:00:00Z",
          topics: ["game-development"],
          excerpt: "A permitted short description.",
          image: {
            url: "https://code.blender.org/reviewed.png",
            alt: "Reviewed illustration",
            credit: "The Creator",
            licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/"
          }
        }
      })
    )
  );
  expect(container.querySelector("figure")).not.toBeNull();
  const story = container.querySelector("article")!;
  expect(story.children[0].tagName).toBe("FIGURE");
  expect(story.children[1].className).toBe("news-story-copy");
  expect(story.children[1].textContent).toContain("Geometry Workflow");
  expect(story.children[1].textContent).toContain("Blender Developer Blog");
  expect(container.querySelector("img")!.getAttribute("src")).toBe(
    "https://code.blender.org/reviewed.png"
  );
  await act(() => container.querySelector("img")!.dispatchEvent(new Event("error")));
  expect(container.querySelector("figure")).toBeNull();
  expect(container.querySelector("article")!.className).toContain("news-story-text-only");
  expect(container.textContent).toContain("Geometry Workflow");
  expect(container.textContent).toContain("Blender Developer Blog");
  expect(container.textContent).toContain("A permitted short description.");
  expect(container.querySelector(".news-story-copy")).not.toBeNull();
});

it.each([{ width: 1600, height: 900 }, {}, { width: 1600 }, { width: 0, height: 900 }])(
  "reserves only the supplied valid paired image dimensions $width × $height",
  async dimensions => {
    root = createRoot(container);
    await act(() =>
      root!.render(
        createElement(NewsStory, {
          featured: true,
          article: {
            id: "dimensioned-fixture",
            sourceId: "blender",
            publisher: "Blender Developer Blog",
            title: "Reviewed Image",
            url: "https://code.blender.org/example/",
            publishedAt: "2026-10-20T12:00:00Z",
            topics: ["game-development"],
            image: {
              url: "https://code.blender.org/reviewed.png",
              alt: "Reviewed illustration",
              credit: "The Creator",
              licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
              ...dimensions
            }
          }
        })
      )
    );
    const image = container.querySelector("img")!;
    const known = dimensions.width === 1600 && dimensions.height === 900;
    expect(image.getAttribute("width")).toBe(known ? "1600" : null);
    expect(image.getAttribute("height")).toBe(known ? "900" : null);
    expect(image.style.aspectRatio).toBe("");
  }
);
