import { Children, isValidElement, type ReactNode } from "react";
import { Link } from "../components/ApplicationNavigation";
import { ArrowRight } from "@phosphor-icons/react";
import { useExpansion } from "../app/expansion";
import type { Page, Project } from "../domain/models";
import { BrowseMedia, BrowseCardTitle } from "../components/browse/BrowseCard";
import { enumLabel } from "../domain/labels";
import { useApp, usePerson } from "../app/state";
import { pages } from "../content/information-copy";
import { authenticationPath } from "../domain/application";
import { projectCoverMediaId } from "../domain/project-media";
import { PageFrame } from "../components/PageFrame";
import "./how-it-works.css";

// Retain the old section and journey hashes after grouping the same guidance.
const sectionAnchors: Record<string, string[]> = {
  prepare: ["creators", "contributors", "profile"],
  find: ["apply"],
  agreement: ["define", "collaboration"]
};

const stepSummaries: Record<string, string> = {
  prepare:
    "Add work samples that show what you can do, describe the contribution you’re offering, and disclose any use of AI in the work.",
  find: "Browse projects and people, review their work and goals, and find collaborators who bring the skills, perspective and availability you need.",
  agreement:
    "Align on scope, availability, ownership and compensation so everyone has a clear understanding of the work and the outcome.",
  progress:
    "Use your workspace to organize the work, keep everyone aligned and maintain a clear record of contributions and results."
};

export function HowItWorks() {
  const { mfaChallenge, services } = useApp();
  const projects = useExpansion<Page<Project>>("catalog:false:pageSize=2", () =>
    services.catalog.projects({ page: 1, pageSize: 2 })
  );
  const person = usePerson();
  const copy = pages["how-it-works"];
  const start =
    person && !mfaChallenge
      ? "/projects/new"
      : authenticationPath(mfaChallenge ? "/sign-in/mfa" : "/register", "foundry", "/projects/new");
  return (
    <PageFrame className="how-it-works-page">
      <article className="how-it-works-layout" aria-labelledby="how-it-works-title">
        <header className="how-it-works-introduction" id="choose">
          <div className="how-it-works-intro-card ink">
            <h1 id="how-it-works-title">{copy.title}</h1>
            <p className="how-it-works-intro">{copy.intro}</p>
            <Link className="button how-it-works-start" to={start}>
              {mfaChallenge ? "Complete Sign-In" : "Get Started"}
            </Link>
            <p className="how-it-works-account-note">
              One account to collaborate, recruit, learn, buy or sell.
            </p>
            <div className="how-it-works-options">
              <Link className="text-link" to="/learning">
                Explore Learning <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link className="text-link" to="/marketplace">
                Visit Marketplace <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
          <div className="how-it-works-projects">
            {projects.data?.items.slice(0, 2).map(project => (
              <article key={project.id} className="browse-card">
                <BrowseMedia
                  to={`/projects/${project.id}`}
                  src={project.cover}
                  mediaId={projectCoverMediaId(project)}
                  badge={project.demo ? "Demo" : undefined}
                />
                <BrowseCardTitle to={`/projects/${project.id}`} title={project.name} />
                <p>{project.tagline}</p>
                <small>
                  {enumLabel(project.stage)} · {enumLabel(project.recruitment)}
                </small>
              </article>
            ))}
          </div>
        </header>
        <ol className="how-it-works-steps" aria-label="How Foundry works">
          {copy.sections
            .filter(section => section.id !== "choose")
            .map((section, index) => {
              const parts = isValidElement<{ children: ReactNode }>(section.body)
                ? Children.toArray(section.body.props.children)
                : [section.body];
              const withClass = (node: ReactNode, name: string) =>
                isValidElement<{ className?: string }>(node) && node.props.className === name;
              const lead = parts.find(node => withClass(node, "how-it-works-step-lead"));
              const links = parts.find(node => withClass(node, "how-it-works-links"));
              const details = parts.filter(
                node =>
                  !withClass(node, "how-it-works-step-lead") &&
                  !withClass(node, "how-it-works-links")
              );
              return (
                <li id={section.id} key={section.id}>
                  <span className="how-it-works-number ink-sm" aria-hidden="true">
                    {index + 1}
                  </span>
                  <div className="how-it-works-step-copy">
                    {sectionAnchors[section.id]?.map(id => (
                      <span className="how-it-works-anchor" id={id} key={id} aria-hidden="true" />
                    ))}
                    <h2>{section.title}</h2>
                    {lead}
                    <p>{stepSummaries[section.id]}</p>
                    {links}
                    <details className="how-it-works-details">
                      <summary className="ink-sm">Details</summary>
                      <div>{details}</div>
                    </details>
                  </div>
                </li>
              );
            })}
        </ol>
      </article>
    </PageFrame>
  );
}
