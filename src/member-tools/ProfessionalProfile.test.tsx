// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AppContext } from "../app/state";
import { PageResourceCache } from "../app/resources";
import { emptyPublicView } from "../app/publicSnapshot";
import type { Profile } from "../domain/models";
import { portfolioDestination } from "../services/portfolioDestination";
import { receiptsApi } from "../services/receipts";
import { ProfessionalProfile } from "./ProfessionalProfile";
import { resumeProfile } from "./resume/test-profile";

let root: Root, host: HTMLDivElement, router: ReturnType<typeof createMemoryRouter> | undefined;
const buttons = () => Array.from(host.querySelectorAll("button"));
const button = (text: string) => buttons().find(item => item.textContent === text);
const checkbox = (label: string) =>
  Array.from(host.querySelectorAll<HTMLLabelElement>("label.check-row"))
    .find(item => item.textContent?.startsWith(label))!
    .querySelector("input")!;
const preview = () => host.querySelector(".resume-sheet")!;
const other = () => resumeProfile({ id: "other-2", name: "Bea Other", headline: "Producer" });

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
    close(this: HTMLDialogElement) {
      this.removeAttribute("open");
    }
  });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  vi.spyOn(portfolioDestination, "resolve").mockResolvedValue({
    mode: "external",
    profileId: "owner-1",
    url: "https://ada.example",
    selectionRequired: false
  });
  vi.spyOn(receiptsApi, "confirmed").mockResolvedValue({ receipts: [] });
});
afterEach(async () => {
  await act(async () => root.unmount());
  router?.dispose();
  router = undefined;
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Renders the converter on `viewed`'s profile page for the signed-in `session` profile (null when signed out). */
async function render(viewed: Profile, session: Profile | null) {
  const data = emptyPublicView();
  data.session.profileId = session?.id ?? null;
  data.profiles = [...(session ? [session] : []), ...(session?.id === viewed.id ? [] : [viewed])];
  const app = {
    data,
    resources: new PageResourceCache(),
    application: "foundry",
    appLoading: false,
    account: session
      ? {
          email: "ada@example.com",
          emailVerified: true,
          hasPassword: true,
          providers: [],
          emailNotifications: true
        }
      : null,
    act: async (task: () => Promise<unknown>) => task(),
    refresh: async () => {}
  };
  router = createMemoryRouter(
    [
      {
        path: "/people/:personId",
        element: createElement(ProfessionalProfile, { profile: viewed })
      },
      { path: "/workspace/settings", element: createElement("p", null, "Profile editor") }
    ],
    { initialEntries: [`/people/${viewed.id}`] }
  );
  await act(async () =>
    root.render(
      createElement(
        AppContext.Provider,
        { value: app as never },
        createElement(RouterProvider, { router: router! })
      )
    )
  );
}
const open = () => act(async () => button("Convert Profile to Resume")!.click());
const click = (input: HTMLInputElement) => act(async () => input.click());

it("offers the converter to the profile owner with the exact button label", async () => {
  await render(resumeProfile(), resumeProfile());
  expect(buttons().map(item => item.textContent)).toEqual(["Convert Profile to Resume"]);
  expect(host.textContent).not.toContain("Download Professional Profile");
});

it("does not render the converter on another member's profile", async () => {
  await render(other(), resumeProfile());
  expect(host.innerHTML).toBe("");
  expect(portfolioDestination.resolve).not.toHaveBeenCalled();
});

it("does not render the converter for signed-out visitors", async () => {
  await render(resumeProfile(), null);
  expect(host.innerHTML).toBe("");
});

it("builds the preview from the owner's own record and choices, with the email excluded until selected", async () => {
  // The viewed object is not trusted; the signed-in member's own record is the source.
  await render({ ...resumeProfile(), headline: "Viewed copy headline" }, resumeProfile());
  await open();
  expect(host.querySelector("dialog")?.hasAttribute("open")).toBe(true);
  expect(preview().textContent).toContain("Ada Quinn");
  expect(preview().textContent).toContain("Gameplay engineer and technical designer");
  expect(preview().textContent).not.toContain("Viewed copy headline");
  expect(Array.from(preview().querySelectorAll("h4")).map(heading => heading.textContent)).toEqual([
    "Summary",
    "Professional Experience",
    "Shipped Projects",
    "Portfolio",
    "Skills",
    "Education & Training"
  ]);
  expect(checkbox("Email: ada@example.com").checked).toBe(false);
  expect(preview().textContent).not.toContain("ada@example.com");
  await vi.waitFor(() => expect(preview().textContent).toContain("ada.example"));
  await click(checkbox("Email: ada@example.com"));
  expect(preview().textContent).toContain("ada@example.com");

  await click(checkbox("Professional Experience"));
  expect(preview().textContent).not.toContain("Lantern Works");
  expect(checkbox("Gameplay Engineer · Lantern Works").disabled).toBe(true);
  await click(checkbox("Professional Experience"));
  await click(checkbox("Junior Programmer · Pebble Studio"));
  expect(preview().textContent).toContain("Lantern Works");
  expect(preview().textContent).not.toContain("Pebble Studio");
});

it("names missing information with links to the profile editor without blocking generation", async () => {
  const limited = resumeProfile({
    professionalExperience: [],
    education: [],
    portfolio: [],
    shippedWork: []
  });
  await render(limited, limited);
  await open();
  const missing = host.querySelector(".resume-missing")!;
  expect(Array.from(missing.querySelectorAll("li")).map(item => item.textContent)).toEqual([
    "No experience entries yet. Add Experience in Your Profile",
    "No shipped work yet. Add Shipped Work in Your Profile",
    "No work samples or case studies yet. Add Work Samples in Your Profile",
    "No education or training yet. Add Education in Your Profile"
  ]);
  expect(Array.from(missing.querySelectorAll("a")).map(link => link.getAttribute("href"))).toEqual([
    "/workspace/settings?tab=experience",
    "/workspace/settings?tab=portfolio",
    "/workspace/settings?tab=portfolio",
    "/workspace/settings?tab=experience"
  ]);
  expect(button("Download PDF")?.disabled).toBe(false);
  expect(button("Download Word Document")?.disabled).toBe(false);
  await act(async () =>
    missing
      .querySelector("a")!
      .dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 }))
  );
  expect(router!.state.location.search).toBe("?tab=experience");
});

it("shows an actionable error when PDF generation fails and keeps the owner's selections", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
  await render(resumeProfile(), resumeProfile());
  await open();
  await click(checkbox("Email: ada@example.com"));
  await click(checkbox("Portfolio"));
  await act(async () => button("Download PDF")!.click());
  await vi.waitFor(() =>
    expect(host.querySelector('dialog [role="alert"]')?.textContent).toContain(
      "The resume font could not load. Check your connection and try again."
    ),
    // The PDF builder is imported lazily; under a full parallel run that import
    // alone can exceed waitFor's 1s default.
    { timeout: 10000 }
  );
  expect(checkbox("Email: ada@example.com").checked).toBe(true);
  expect(checkbox("Portfolio").checked).toBe(false);
  expect(preview().textContent).toContain("ada@example.com");
  expect(button("Download PDF")?.disabled).toBe(false);
});

it("downloads an editable Word document built from the previewed selections", async () => {
  const created: Blob[] = [];
  Object.assign(URL, {
    createObjectURL: vi.fn((blob: Blob) => {
      created.push(blob);
      return "blob:resume";
    }),
    revokeObjectURL: vi.fn()
  });
  const clicked: HTMLAnchorElement[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement
  ) {
    clicked.push(this);
  });
  await render(resumeProfile(), resumeProfile());
  await open();
  await click(checkbox("Shipped Projects"));
  await act(async () => button("Download Word Document")!.click());
  await vi.waitFor(() => expect(clicked).toHaveLength(1), { timeout: 10000 });
  expect(clicked[0].download).toBe("Ada-Quinn-Resume.docx");
  expect(created[0].type).toBe(
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  );
  const bytes = new Uint8Array(await created[0].arrayBuffer()),
    text = new TextDecoder().decode(bytes);
  expect([bytes[0], bytes[1]]).toEqual([0x50, 0x4b]);
  expect(text).toContain("Lantern Works");
  expect(text).not.toContain("Harbor Lights");
  expect(text).not.toContain("ada@example.com");
});
