import { Link } from "react-router-dom";
import { useApp, usePerson } from "../app/state";
import { pages } from "../content/information-copy";
import { authenticationPath } from "../domain/application";
import { PageFrame } from "../components/PageFrame";
import "./how-it-works.css";

// Retain the old section and journey hashes after grouping the same guidance.
const sectionAnchors: Record<string, string[]> = {
  prepare: ["creators", "contributors", "profile"],
  find: ["apply"],
  agreement: ["define", "collaboration"],
};

export function HowItWorks() {
  const { mfaChallenge } = useApp();
  const person = usePerson();
  const copy = pages["how-it-works"];
  const start =
    person && !mfaChallenge
      ? "/projects/new"
      : authenticationPath(
          mfaChallenge ? "/sign-in/mfa" : "/register",
          "foundry",
          "/projects/new",
        );
  return (
    <PageFrame>
      <article
        className="how-it-works-layout"
        aria-labelledby="how-it-works-title"
      >
        <header className="how-it-works-introduction" id="choose">
          <h1 id="how-it-works-title">{copy.title}</h1>
          <p className="how-it-works-intro">{copy.intro}</p>
          <Link className="how-it-works-start" to={start}>
            {mfaChallenge ? "Complete Sign-In" : "Get Started"}
          </Link>
          <div className="how-it-works-options">
            {copy.sections.find((section) => section.id === "choose")?.body}
          </div>
        </header>
        <ol className="how-it-works-steps" aria-label="How Foundry works">
          {copy.sections
            .filter((section) => section.id !== "choose")
            .map((section, index) => (
              <li id={section.id} key={section.id}>
                <span className="how-it-works-number" aria-hidden="true">
                  {index + 1}
                </span>
                <div className="how-it-works-step-copy">
                  {sectionAnchors[section.id]?.map((id) => (
                    <span
                      className="how-it-works-anchor"
                      id={id}
                      key={id}
                      aria-hidden="true"
                    />
                  ))}
                  <h2>{section.title}</h2>
                  {section.body}
                </div>
              </li>
            ))}
        </ol>
      </article>
    </PageFrame>
  );
}
