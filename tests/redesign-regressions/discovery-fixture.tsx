// Explicit local browser fixture, never imported by the production application.
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, RouterProvider, useLocation } from "react-router-dom";
import { AppContext } from "../../src/app/state";
import { PageResourceCache } from "../../src/app/resources";
import { makeSeed } from "../fixtures/domain-data";
import { ProjectDetail } from "../../src/pages/ProjectDetail";
import { PersonDetail } from "../../src/pages/PersonDetail";
import { PersonCard, ProjectCard } from "../../src/components/ui";
import { MarketplaceProduct } from "../../src/pages/MarketplaceProduct";
import { LearningInstruction } from "../../src/courses/LearningInstruction";
import { CourseExerciseContent } from "../../src/courses/CourseExerciseContent";
import "../../src/fonts.css";
import "../../src/styles/tokens.css";
import "../../src/styles.css";
import "../../src/foundry-theme.css";
import "../../src/foundry-layout.css";
import "../../src/components/page-frame.css";
import "../../src/components/browse/browse.css";
import "../../src/foundry-commerce.css";
import "../../src/mobile.css";
import "../../src/courses/foundry-learning.css";
function Fixture() {
  const location = useLocation(), query = new URLSearchParams(location.search);
  const [resources] = useState(() => new PageResourceCache());
  const seed = makeSeed();
  const profile = { ...seed.profiles[1], id: "fixture-person", name: "Alexandria Contributor with a long professional name", avatar: undefined, avatarMediaId: undefined,
    bio: "A substantial authored biography with professional context. ".repeat(70),
    skills: ["Interface design", "Accessibility", "Research", "TypeScript", "Testing"],
    portfolio: seed.profiles[1].portfolio.map((item, index) => ({ ...item, id: `work-${index}`, mediaId: undefined, title: `Authored work sample ${index + 1}`, description: "Evidence of actual contribution.", url: "https://example.test/work" })),
  };
  const project = { ...seed.projects[0], id: "fixture-project", ownerId: "different-owner", name: "A Long Project Title with an Authored Contribution and a Useful Outcome ".repeat(3),
    overview: "A detailed project description that must follow recruitment actions. ".repeat(85),
    openRoleCount: 5, openRoleTitles: ["Interface designer", "Accessibility tester", "Build engineer"],
    recruitment: "active" as const, applicationAccess: "open-applications" as const,
    cover: undefined, imageMediaIds: [], evidence: [],
  };
  const data = { ...seed, session: { profileId: query.get("viewer") === "self" ? profile.id : null }, profiles: [profile], projects: [project], roles: [], memberships: [], applications: [], invitations: [], offers: [], saved: [], blockedPeople: [], media: [] };
  const context: any = { application: "foundry", data, resources, services: {}, act: async (fn: any) => fn(), refresh: async () => {}, toast: () => {}, appLoading: false, providers: [], initializing: false };
  const code = "long_code_without_wrapping_".repeat(40);
  let content: React.ReactNode;
  if (location.pathname.includes("projects/")) content = <ProjectDetail />;
  else if (location.pathname.includes("people/")) content = <PersonDetail />;
  else if (location.pathname.includes("products/")) content = <MarketplaceProduct />;
  else if (location.pathname.includes("cards")) content = <div className="browse-grid"><PersonCard person={profile} /><PersonCard compact person={{ ...profile, id: "sparse", name: "Sparse profile", portfolio: [], skills: [], disciplines: [], availability: "unset" }} /><ProjectCard project={project} /></div>;
  else content = <div className="learning-reader-page"><main className="course-reader-content"><h1>A readable lesson</h1><LearningInstruction text={"A reading paragraph with meaningful authored prose. ".repeat(35) + "\n\n```js\n" + code + "\n```"} /><CourseExerciseContent exercise={{ id: "exercise", title: "Practice the contribution", instructions: "3. Inspect the actual work.\n4. Complete the contribution.", expectedResult: "A readable result", hints: "Read the instruction again.", checkingCriteria: "Verify the result.", solution: "The completed contribution." } as any} /><nav className="course-lesson-footer actions"><a href="?lesson=previous" className="button subtle">Previous Lesson</a><a href="?lesson=next" className="button">Next Lesson</a></nav></main></div>;
  return <AppContext.Provider value={context}><div className="app-content"><main className="page-frame" style={{ padding: 16 }}>{content}</main></div></AppContext.Provider>;
}
const router = createBrowserRouter([
  { path: "/inspect/projects/:projectId", element: <Fixture /> },
  { path: "/inspect/people/:personId", element: <Fixture /> },
  { path: "/inspect/products/:id", element: <Fixture /> },
  { path: "*", element: <Fixture /> },
]);
createRoot(document.getElementById("root")!).render(<RouterProvider router={router} />);
