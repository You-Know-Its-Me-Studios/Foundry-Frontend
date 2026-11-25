// @vitest-environment jsdom
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppContext } from "../app/state";
import { makeSeed } from "../../tests/fixtures/domain-data";
import { PersonCard, ProjectCard, ProjectMedia } from "../components/ui";
import { ProfessionalSections } from "../components/ProfileFeatures";
import type { Profile, Project } from "../domain/models";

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
  it("renders supplied bulk role titles and actual remainder without per-card fetches", async () => {
    await render(
      <ProjectCard
        project={project({
          openRoleCount: 5,
          openRoleTitles: ["Interface designer", "Accessibility tester", "Build engineer"]
        })}
      />
    );
    expect(host.querySelector(".browse-card-contributions")?.textContent).toBe(
      "Seeking: Interface designer · Accessibility tester · +3 more"
    );
    expect(host.textContent).toContain("5 Recruiting Roles");
    expect(host.textContent).not.toContain("Build engineer");
  });
  it.each([
    ["interest", "Interest only · applications not open"],
    ["reviewing", "Reviewing existing applications"],
    ["paused", "Recruitment paused"],
    ["closed", "Not Recruiting"],
    ["filled", "Recruitment filled"]
  ] as const)("does not advertise seeking roles while %s", async (recruitment, label) => {
    await render(
      <ProjectCard
        project={project({ recruitment, openRoleCount: 3, openRoleTitles: ["Stale role title"] })}
      />
    );
    expect(host.textContent).toContain(label);
    expect(host.querySelector(".browse-card-contributions")).toBeNull();
  });
  it("distinguishes no open roles from invitation-only recruitment", async () => {
    await render(<ProjectCard project={project({ openRoleCount: 0 })} />);
    expect(host.textContent).toContain("No roles accepting applications");
    await render(
      <ProjectCard project={project({ applicationAccess: "invite-only", openRoleCount: 0 })} />
    );
    expect(host.textContent).toContain("Invite only");
    expect(host.textContent).not.toContain("No roles accepting applications");
  });
  it("uses capacity-aware local roles without inventing evidence for sparse summaries", async () => {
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
    expect(host.querySelector(".browse-card-contributions")?.textContent).toBe(
      "Seeking: Actual role 0"
    );
    await render(<ProjectCard project={project({ id: "sparse", openRoleCount: 2 })} />);
    expect(host.querySelector(".browse-card-contributions")).toBeNull();
    expect(host.textContent).not.toContain("Actual role");
  });
  it("uses fresh authorized summary evidence rather than stale cached full-profile work", async () => {
    const fresh = person({
      workSummary: [
        { id: "work 1", title: "Actual prototype" },
        { id: "work-2", title: "Actual study" },
        { id: "work-3", title: "Not displayed" }
      ]
    });
    data.profiles.push({
      ...fresh,
      name: "Stale name",
      portfolio: [{ ...data.profiles[0].portfolio[0], id: "private", title: "Stale private work" }]
    });
    await render(<PersonCard person={fresh} />);
    expect(host.textContent).toContain("Interface design, Accessibility");
    expect(host.textContent).toContain("Actual prototype");
    expect(host.textContent).not.toMatch(/Not displayed|Stale/);
    expect(host.querySelector('a[href="/people/summary-person#work-work%201"]')).not.toBeNull();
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
  });
});
