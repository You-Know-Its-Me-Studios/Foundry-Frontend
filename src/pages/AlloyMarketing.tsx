import { PageFrame } from "../components/PageFrame";
import { PageHead } from "../components/ui";
import { Link } from "../components/ApplicationNavigation";
import { alloyMarketing } from "../content/alloy-marketing";
import { ALLOY_ORIGIN } from "../domain/origins";
import { hasAlloyWorkspace, useAlloyAccess } from "../alloy/access";

/** Public product information; private application access stays server-authoritative. */
export function AlloyMarketing() {
  const access = useAlloyAccess();
  return (
    <PageFrame className="information-page">
      <PageHead eyebrow="Foundry + Alloy" title={alloyMarketing.title} body={alloyMarketing.introduction} />
      <div className="actions">
        <Link className="button" to="/projects">Explore Foundry</Link>
        <Link className="button subtle" to="/pricing">View Memberships</Link>
        {hasAlloyWorkspace(access.data) && <a className="button subtle" href={ALLOY_ORIGIN}>Open Alloy</a>}
      </div>
      <article className="information-content content-stack">
        {alloyMarketing.sections.map(section => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            {section.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
          </section>
        ))}
        <p>Start with <Link to="/how-it-works">how collaboration on Foundry works</Link>, explore <Link to="/people">public collaborator profiles</Link>, or read the <Link to="/learning">learning guides and resources</Link>.</p>
      </article>
    </PageFrame>
  );
}
