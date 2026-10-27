// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { NewsStory } from "./News";

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;
const container = document.createElement("div");
document.body.append(container);
let root: ReturnType<typeof createRoot> | undefined;
afterEach(async () => {
  if (root) await act(() => root!.unmount());
  root = undefined;
});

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
            licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
          },
        },
      }),
    ),
  );
  expect(container.querySelector("figure")).not.toBeNull();
  const story = container.querySelector("article")!;
  expect(story.children[0].tagName).toBe("FIGURE");
  expect(story.children[1].className).toBe("news-story-copy");
  expect(story.children[1].textContent).toContain("Geometry Workflow");
  expect(story.children[1].textContent).toContain("Blender Developer Blog");
  expect(container.querySelector("img")!.getAttribute("src")).toBe(
    "https://code.blender.org/reviewed.png",
  );
  await act(() =>
    container.querySelector("img")!.dispatchEvent(new Event("error")),
  );
  expect(container.querySelector("figure")).toBeNull();
  expect(container.querySelector("article")!.className).toContain(
    "news-story-text-only",
  );
  expect(container.textContent).toContain("Geometry Workflow");
  expect(container.textContent).toContain("Blender Developer Blog");
  expect(container.textContent).toContain("A permitted short description.");
  expect(container.querySelector(".news-story-copy")).not.toBeNull();
});
