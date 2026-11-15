import { useLocation } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { PageHead, Unavailable } from "../components/ui";
import { editorialGuide } from "../content/editorial-guides";
import "./foundry-information.css";

/** Public authored guidance uses the same escaped React tree on the edge and client. */
export function EditorialGuide({ path }: { path?: string }) {
  const location = useLocation();
  const guide = editorialGuide(path || location.pathname);
  if (!guide) return <Unavailable label="Guide" />;
  return (
    <PageFrame className="prose-page learning-guide-page">
      <article>
        <Link className="back-link" to="/learning">Learning</Link>
        <PageHead eyebrow="Foundry Guide" title={guide.title} body={guide.description} />
        <nav className="information-contents" aria-label="On This Page">
          {guide.sections.map((section, index) => <a key={section.heading} href={"#guide-section-" + (index + 1)}>{section.heading}</a>)}
        </nav>
        <div className="learning-guide">
          {guide.sections.map((section, index) => (
            <section id={"guide-section-" + (index + 1)} key={section.heading}>
              <h2>{section.heading}</h2>
              {section.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
              {section.example && <blockquote><p>{section.example}</p></blockquote>}
            </section>
          ))}
        </div>
        {guide.sources?.length ? (
          <section aria-labelledby="guide-sources">
            <h2 id="guide-sources">Further Reading</h2>
            <ul>{guide.sources.map(source => <li key={source.href}><a href={source.href} rel="noreferrer">{source.label}</a></li>)}</ul>
          </section>
        ) : null}
        <nav aria-label="Continue Learning" className="content-stack">
          <h2>Continue Learning</h2>
          {guide.links.map(link => <Link key={link.href} to={link.href}>{link.label}</Link>)}
        </nav>
      </article>
    </PageFrame>
  );
}
