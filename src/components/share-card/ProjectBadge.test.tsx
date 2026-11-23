// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("../../services/api", () => ({ request: mocks.request }));
vi.mock("../../app/expansion", async () => {
  const { useEffect, useState } = await import("react");
  return {
    useExpansion: <T,>(_key: string, load: () => Promise<T>) => {
      const [data, setData] = useState<T>();
      useEffect(() => {
        void load().then(setData);
        // The fixture loads once per mount.
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);
      return { data, error: undefined, loading: !data, refresh: vi.fn() };
    }
  };
});
vi.mock("../ui", () => ({
  ErrorBox: () => null,
  Field: ({ label, children }: { label: string; children: React.ReactNode }) => (
    <label>
      {label}
      {children}
    </label>
  ),
  Modal: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section aria-label={title}>{children}</section>
  )
}));
import { ProjectBadgeButton } from "./ProjectBadge";

let root: Root, host: HTMLDivElement;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.clearAllMocks();
});
const open = async () => {
  await act(async () => root.render(<ProjectBadgeButton projectId="p1" />));
  await act(async () => host.querySelector("button")!.click());
};

it("shows the live badge with Markdown and HTML to copy", async () => {
  mocks.request.mockResolvedValue({
    availability: "public",
    projectUrl: "https://joinfoundry.xyz/projects/p1",
    progress: { complete: 2, total: 5 },
    badge: {
      image: "https://api.example.test/api/public/project-badges/p1.svg",
      width: 440,
      height: 124,
      markdown:
        "[![badge](https://api.example.test/api/public/project-badges/p1.svg)](https://joinfoundry.xyz/projects/p1)",
      html: '<a href="https://joinfoundry.xyz/projects/p1"><img src="https://api.example.test/api/public/project-badges/p1.svg"></a>'
    }
  });
  await open();
  expect(mocks.request).toHaveBeenCalledWith("/member-tools/projects/p1/share");
  expect(host.querySelector("img")?.getAttribute("src")).toContain("/project-badges/p1.svg");
  expect([...host.querySelectorAll("textarea")].map(item => item.value)[0]).toContain("[![badge]");
});

it("explains why a project has no badge yet", async () => {
  mocks.request.mockResolvedValue({ availability: "not-recruiting" });
  await open();
  expect(host.textContent).toContain("Open a role to share it.");
});
