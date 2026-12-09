// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../app/state", () => ({
  useApp: () => ({
    application: "foundry",
    data: { session: { profileId: null }, blockedPeople: [], projects: [], roles: [], profiles: [] },
    account: null
  }),
  usePerson: () => null,
  useTask: () => ({ pending: false, error: undefined, clearError: vi.fn(), run: async (fn: () => Promise<unknown>) => fn() })
}));

import { COMPARE_SLUGS, ComparePage } from "./ComparePage";
import { GuestGithubImport } from "./GuestGithubImport";
import { GuestPackageXRay } from "./GuestPackageXRay";
import { GuestResumeBuilder } from "./GuestResumeBuilder";
import { McpQuickstart } from "./McpQuickstart";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  window.localStorage.clear();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

async function renderRoute(initialPath: string, routePath: string, element: React.ReactElement) {
  await act(() =>
    root.render(
      createElement(
        MemoryRouter,
        { initialEntries: [initialPath] },
        createElement(Routes, {}, createElement(Route, { path: routePath, element }))
      )
    )
  );
}

describe("Public zero-login wedges & Compare pages", () => {
  it("renders all 5 comparison pages truthfully without em dashes or affiliate claims", async () => {
    for (const slug of COMPARE_SLUGS) {
      await renderRoute(`/compare/${slug}`, "/compare/:slug", createElement(ComparePage));
      const text = container.textContent || "";
      expect(text).not.toContain("—");
      expect(text.toLowerCase()).not.toContain("affiliate");
      expect(container.querySelector("table")).not.toBeNull();
      expect(container.querySelector("h1")?.textContent).toBeTruthy();
      expect(container.querySelector("footer")).toBeNull();
    }
  });

  it("renders MCP Quickstart with /mcp/public and OAuth /mcp endpoints", async () => {
    await renderRoute("/mcp", "/mcp", createElement(McpQuickstart));
    const text = container.textContent || "";
    expect(text).toContain("https://api.joinfoundry.xyz/mcp/public");
    expect(text).toContain("claude mcp add --transport http foundry-public https://api.joinfoundry.xyz/mcp/public");
    expect(text).toContain("13 Public Tools");
    expect(text).toContain("50+ Member Tools");
    expect(text).not.toContain("—");
    expect(container.querySelector("footer")).toBeNull();
  });

  it("renders GuestPackageXRay scanner and displays scan verdict from API response", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          filename: "sample-clean-skill.zip",
          size: 512,
          sha256: "a".repeat(64),
          fileCount: 2,
          fileTree: [
            { path: "skill/SKILL.md", size: 120, kind: "source" },
            { path: "skill/index.js", size: 180, kind: "source" }
          ],
          fileTreeTruncated: false,
          summary: {
            version: "1.0.0",
            totalFiles: 2,
            readableSourceFiles: 2,
            binaryFiles: 0,
            otherFiles: 0,
            extensions: { md: 1, js: 1 },
            sourceReadability: "all_readable",
            obfuscationSuspected: false,
            obfuscationSignals: 0,
            outboundHosts: [],
            outboundHostCount: 0,
            outboundHostsTruncated: false,
            textTruncated: false,
            touchpoints: {
              shellExec: false,
              filesystemWrite: false,
              registryOrSystemConfig: false,
              credentialOrEnvPaths: false
            },
            analyzedAt: "2026-12-07T00:00:00.000Z"
          },
          outboundHosts: [],
          touchpoints: {
            shellExec: false,
            filesystemWrite: false,
            registryOrSystemConfig: false,
            credentialOrEnvPaths: false
          },
          obfuscated: false,
          clean: true,
          findings: []
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    await renderRoute("/try/package-xray", "/try/package-xray", createElement(GuestPackageXRay));
    const sampleBtn = Array.from(container.querySelectorAll("button")).find(btn =>
      btn.textContent?.includes("Scan Clean Sample Skill")
    )!;
    await act(async () => {
      sampleBtn.click();
    });
    expect(container.textContent).toContain("Clean Static Scan");
    expect(container.textContent).toContain("skill/SKILL.md");
    expect(container.textContent).toContain("a".repeat(64));
    expect(container.querySelector("footer")).toBeNull();
  });

  it("previews a GitHub repo, strips callout tags, omits literal badge IDs, and saves draft to localStorage on Claim & Publish", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          name: "neon-drift",
          tagline: "WebGL synthwave arcade racer",
          overview: "> [!IMPORTANT]\nPlay fast in the browser.\n\n[!NOTE] Local high scores included.\n\nSource: https://github.com/indie/neon-drift.",
          repoUrl: "https://github.com/indie/neon-drift",
          topics: ["TypeScript", "webgl"],
          suggestedRoles: ["Gameplay Programmer", "Sound Designer & Composer"],
          links: [],
          language: "TypeScript",
          stars: 88,
          license: "MIT",
          truncated: false
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    await act(() =>
      root.render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/try/github-import"] },
          createElement(
            Routes,
            {},
            createElement(Route, { path: "/try/github-import", element: createElement(GuestGithubImport) }),
            createElement(Route, { path: "/register", element: createElement("div", { "data-register": "1" }, "Register") })
          )
        )
      )
    );

    const exampleBtn = Array.from(container.querySelectorAll("button")).find(btn =>
      btn.textContent?.includes("godotengine/godot")
    )!;
    await act(async () => {
      exampleBtn.click();
    });

    const renderedText = container.textContent || "";
    expect(renderedText).toContain("neon-drift");
    expect(renderedText).toContain("FOUNDRY · PROJECT PROGRESS");
    expect(renderedText).not.toContain("[!IMPORTANT]");
    expect(renderedText).not.toContain("[!NOTE]");
    expect(renderedText).not.toContain("<your-project-id>.svg");
    expect(container.querySelector("footer")).toBeNull();
    // Primary language TypeScript is rendered once as a badge, not duplicated in the topics row.
    const badgesAndTopics = [...container.querySelectorAll("article span")].map(el => el.textContent?.trim());
    expect(badgesAndTopics.filter(text => text === "TypeScript")).toHaveLength(1);
    expect(badgesAndTopics).toContain("webgl");

    const claimBtn = Array.from(container.querySelectorAll("button")).find(btn =>
      btn.textContent?.includes("Claim & Publish")
    )!;
    await act(() => {
      claimBtn.click();
    });

    const saved = JSON.parse(window.localStorage.getItem("foundry:guest-github-import-draft:v1") || "null");
    expect(saved).toMatchObject({
      version: 1,
      name: "neon-drift",
      repoUrl: "https://github.com/indie/neon-drift"
    });
    expect(container.querySelector('[data-register="1"]')).not.toBeNull();
  });

  it("renders GuestResumeBuilder with live local preview and zero watermarks", async () => {
    await renderRoute("/try/resume", "/try/resume", createElement(GuestResumeBuilder));
    expect(container.querySelector(".resume-sheet-name")?.textContent).toBe("Alex Rivera");
    expect(container.textContent).toContain("Download PDF");
    expect(container.textContent).toContain("Download Word (.docx)");
    expect(container.textContent).not.toContain("—");
    expect(container.querySelector("footer")).toBeNull();
  });
});
