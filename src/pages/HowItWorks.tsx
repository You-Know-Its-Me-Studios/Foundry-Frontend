import { Link } from "../components/ApplicationNavigation";
import { useApp, usePerson } from "../app/state";
import { pages } from "../content/information-copy";
import { authenticationPath } from "../domain/application";
import { PageFrame } from "../components/PageFrame";
import { BrowseHeader } from "../components/browse/BrowseLayout";
import "./how-it-works.css";

// Links to the earlier sections and journeys still land on the section that now covers them.
const sectionAnchors: Record<string, string[]> = {
  build: ["find", "apply", "agreement", "define", "collaboration", "progress"],
  proofline: ["prepare", "creators", "contributors", "profile"]
};

export function HowItWorks() {
  const { mfaChallenge } = useApp();
  const person = usePerson();
  const copy = pages["how-it-works"];
  const start =
    person && !mfaChallenge
      ? "/projects/new"
      : authenticationPath(mfaChallenge ? "/sign-in/mfa" : "/register", "foundry", "/projects/new");
  return (
    <PageFrame className="how-it-works-page">
      <article className="how-it-works-layout" aria-label={copy.title}>
        <div id="choose" className="how-it-works-head">
          <BrowseHeader
            title={copy.title}
            body={copy.intro}
            actions={
              <Link className="button how-it-works-start" to={start}>
                {mfaChallenge ? "Complete Sign-In" : "Get Started"}
              </Link>
            }
          />
        </div>
        <ol className="how-it-works-sections" aria-label="What you can do on Foundry">
          {copy.sections.map((section, index) => (
            <li id={section.id} key={section.id} className="how-it-works-section">
              {sectionAnchors[section.id]?.map(id => (
                <span className="how-it-works-anchor" id={id} key={id} aria-hidden="true" />
              ))}
              <span className="how-it-works-number" aria-hidden="true">
                {index + 1}
              </span>
              <div className="how-it-works-section-copy">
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
