// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppContext } from "../app/state";
import { makeSeed } from "../../tests/fixtures/domain-data";
import { PersonCard, ProjectCard, ProjectMedia } from "../components/ui";
import { ProjectsDirectory } from "../components/ProjectsDirectory";
import { ProfessionalSections } from "../components/ProfileFeatures";
import { TermsSummary } from "../components/ui/TermsSummary";
import type { Profile, Project } from "../domain/models";
import { DISCIPLINE_OPTIONS } from "../domain/collaboration";
import { enumLabel } from "../domain/labels";

vi.mock("../app/expansion", () => ({
  useExpansion: () => ({ data: undefined, loading: false }),
  expansionServices: {}
}));
let host: HTMLDivElement,
  root: ReturnType<typeof createRoot>,
  data: ReturnType<typeof makeSeed> & { session: { profileId: string | null } };
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  data = { ...makeSeed(), session: { profileId: null } };
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});
async function render(children: ReactNode) {
  const context = {
    application: "foundry",
    data: { ...data, blockedPeople: [] },
    services: {},
    act: async (fn: () => Promise<unknown>) => fn()
  };
  await act(async () =>
    root.render(
      <AppContext.Provider value={context as any}>
        <MemoryRouter>{children}</MemoryRouter>
      </AppContext.Provider>
    )
  );
}
function project(change: Partial<Project> = {}): Project {
  return {
    ...data.projects[0],
    id: "summary-project",
    ownerId: "different-owner",
    status: "published",
    visibility: "public",
    recruitment: "active",
    applicationAccess: "open-applications",
    ...change
  };
}
function person(change: Partial<Profile> = {}): Profile {
  return {
    ...data.profiles[0],
    id: "summary-person",
    skills: ["Interface design", "Accessibility"],
    portfolio: [],
    ...change
  };
}
describe("bounded truthful discovery evidence", () => {
  const facts = () =>
    Object.fromEntries(
      Array.from(host.querySelectorAll(".browse-facts > div"), row => [
        row.querySelector("dt")?.textContent,
        row.querySelector("dd")?.textContent
      ])
    );
  const seeking = () => host.querySelector(".browse-card-seeking")?.textContent;
  it("names a single open role and counts several from the supplied summary", async () => {
    await render(
      <ProjectCard project={project({ openRoleCount: 1, openRoleTitles: ["Interface designer"] })} />
    );
    expect(facts()).toEqual({ Stage: "Prototype", "Open roles": "1" });
    expect(seeking()).toBe("Seeking Interface designer");
    await render(
      <ProjectCard
        project={project({
          openRoleCount: 5,
          openRoleTitles: ["Interface designer", "Accessibility tester", "Build engineer", "Audio lead"]
        })}
      />
    );
    expect(facts()).toEqual({ Stage: "Prototype", "Open roles": "5" });
    expect(seeking()).toBe("Seeking Interface designer · Accessibility tester · Build engineer");
    expect(host.textContent).not.toContain("Audio lead");
  });
  it.each(["interest", "reviewing", "paused", "closed", "filled"] as const)(
    "does not advertise roles while recruitment is %s",
    async recruitment => {
      await render(
        <ProjectCard
          project={project({ recruitment, openRoleCount: 3, openRoleTitles: ["Stale role title"] })}
        />
      );
      expect(facts()).toEqual({ Stage: "Prototype" });
      expect(seeking()).toBeUndefined();
      expect(host.textContent).not.toContain("Stale role title");
    }
  );
  it("says nothing about roles when none accept applications", async () => {
    await render(<ProjectCard project={project({ openRoleCount: 0 })} />);
    expect(facts()).toEqual({ Stage: "Prototype" });
    expect(seeking()).toBeUndefined();
    await render(
      <ProjectCard project={project({ applicationAccess: "invite-only", openRoleCount: 0 })} />
    );
    expect(facts()).toEqual({ Stage: "Prototype" });
    expect(seeking()).toBeUndefined();
  });
  it("counts capacity-aware local roles without inventing titles for sparse summaries", async () => {
    const full = project();
    data.roles = [0, 1, 2].map(index => ({
      ...data.roles[0],
      id: `role-${index}`,
      projectId: full.id,
      title: `Actual role ${index}`,
      seats: 1,
      status: index === 2 ? "closed" : "open"
    }));
    data.memberships = [
      { ...data.memberships[0], id: "filled", roleId: "role-1", projectId: full.id }
    ];
    await render(<ProjectCard project={full} />);
    expect(facts()).toEqual({ Stage: "Prototype", "Open roles": "1" });
    expect(seeking()).toBe("Seeking Actual role 0");
    await render(<ProjectCard project={project({ id: "sparse", openRoleCount: 2 })} />);
    expect(facts()).toEqual({ Stage: "Prototype", "Open roles": "2" });
    expect(seeking()).toBeUndefined();
    expect(host.textContent).not.toContain("Actual role");
  });
  it("shows the supplied profile, not a stale cached copy, with at most three disciplines", async () => {
    const disciplines = DISCIPLINE_OPTIONS.slice(0, 4).map(option => option.value);
    const fresh = person({
      headline: "Actual headline",
      disciplines,
      availability: "open",
      hours: 10,
      workSummary: [{ id: "work 1", title: "Actual prototype" }]
    });
    data.profiles.push({ ...fresh, name: "Stale name", headline: "Stale headline" });
    await render(<PersonCard person={fresh} />);
    expect(host.querySelector("h2")?.textContent).toBe(fresh.name);
    expect(host.querySelector(".browse-card-description")?.textContent).toBe("Actual headline");
    expect(Array.from(host.querySelectorAll(".browse-person-tags li"), item => item.textContent)).toEqual(
      disciplines.slice(0, 3).map(enumLabel)
    );
    expect(host.querySelector(".browse-person-availability")?.textContent).toBe(
      "Open to Projects"
    );
    expect(facts()).toEqual({ Availability: "Open to Projects", Time: "10 hrs/wk" });
    // Skills and work stay on the profile page.
    expect(host.textContent).not.toMatch(/Stale|Actual prototype|Interface design/);
  });
  it("honors an explicitly empty work summary and preserves sparse/sample/blocked states", async () => {
    data.session.profileId = data.profiles[1].id;
    data.profiles[1].blockedIds = ["summary-person"];
    await render(
      <PersonCard
        person={person({
          demo: true,
          workSummary: [],
          portfolio: data.profiles[0].portfolio,
          skills: [],
          disciplines: [],
          availability: "unset"
        })}
      />
    );
    expect(host.querySelector(".browse-person-work")).toBeNull();
    expect(host.querySelector(".browse-person-skills")).toBeNull();
    expect(host.textContent).not.toContain("Availability Not Set");
    expect(host.textContent).toContain("Sample");
    expect(host.querySelector('a[href*="/alloy/messages"]')).toBeNull();
  });
  it("shows honest project identity when a legacy cover fails and retries a changed source", async () => {
    const record = project({
      imageMediaIds: [],
      evidence: [],
      cover: "https://example.test/missing.png",
      preview: "image"
    });
    await render(<ProjectMedia project={record} />);
    await act(async () => host.querySelector("img")!.dispatchEvent(new Event("error")));
    expect(host.querySelector("img")).toBeNull();
    expect(host.textContent).toContain(record.name);
    await render(
      <ProjectMedia project={{ ...record, cover: "https://example.test/replaced.png" }} />
    );
    expect(host.querySelector("img")?.getAttribute("src")).toContain("replaced.png");
  });
  it("places skills and bio immediately after work, before long career history", async () => {
    const profile = data.profiles.find(p => p.portfolio.length && p.professionalExperience.length)!;
    await render(
      <ProfessionalSections
        profile={profile}
        afterWork={
          <>
            <h2>Skills & Disciplines</h2>
            <h2>About Contributor</h2>
          </>
        }
      />
    );
    const headings = [...host.querySelectorAll("h2")].map(node => node.textContent);
    expect(headings.indexOf("Selected Work")).toBeLessThan(
      headings.indexOf("Skills & Disciplines")
    );
    expect(headings.indexOf("About Contributor")).toBeLessThan(
      headings.indexOf("Professional Experience")
    );
    expect(headings.filter(title => title === "Selected Work")).toHaveLength(1);
    expect(host.querySelectorAll("details")).toHaveLength(0);
  });
  it("renders TermsSummary ownership, credit, and departure terms inline with zero dropdown disclosures", async () => {
    const role = data.roles[0];
    await render(<TermsSummary compensation={role.compensation} terms={role.terms} />);
    expect(host.querySelectorAll("details")).toHaveLength(0);
    expect(host.textContent).toContain("Ownership, Credit & Departure");
    expect(host.textContent).toContain(role.terms.ownership);
    expect(host.textContent).toContain(role.terms.departure);
  });
  it("switches the pinned project preview pane when selecting another project in ProjectsDirectory", async () => {
    const alpha = project({
      id: "proj-alpha",
      name: "Alpha Engine",
      tagline: "Deterministic ECS runtime",
      openRoleCount: 2,
      openRoleTitles: ["Rust Programmer", "Audio Designer"],
      stack: ["Rust", "WebGPU"]
    });
    const beta = project({
      id: "proj-beta",
      name: "Beta Studio",
      tagline: "Tilemap pipeline for browser games",
      recruitment: "closed",
      openRoleCount: 0,
      openRoleTitles: [],
      stack: ["TypeScript"]
    });

    await render(<ProjectsDirectory projects={[alpha, beta]} />);
    const pane = host.querySelector('aside[aria-label="Project preview"]')!;
    expect(pane).not.toBeNull();
    expect(pane.textContent).toContain("Alpha Engine");
    expect(pane.textContent).toContain("Rust Programmer");
    expect(pane.querySelector('a[href="/projects/proj-alpha"]')).not.toBeNull();

    expect(host.querySelector(".project-preview-trigger")).toBeNull();
    const rows = host.querySelectorAll<HTMLTableRowElement>("tr.project-table-row");
    expect(rows).toHaveLength(2);
    expect(rows[0].getAttribute("aria-selected")).toBe("true");
    await act(async () => rows[1].click());
    expect(rows[1].getAttribute("aria-selected")).toBe("true");
    expect(pane.textContent).toContain("Beta Studio");
    expect(pane.textContent).toContain("Tilemap pipeline for browser games");
    expect(pane.querySelector('a[href="/projects/proj-beta"]')).not.toBeNull();
  });
});
