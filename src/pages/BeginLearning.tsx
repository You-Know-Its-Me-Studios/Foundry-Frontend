import { PageFrame } from "../components/PageFrame";
import { useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "@/components/icons";
import { Link } from "../components/ApplicationNavigation";
import { PageHead, Unavailable } from "../components/ui";
import { paths } from "../content/learning-start";
import "../courses/foundry-learning.css";
export function LearningStart() {
  const { path } = useParams(),
    guide = paths[path as keyof typeof paths];
  if (!guide) return <Unavailable label="Guide" />;
  return (
    <PageFrame className="learning-guide-page learning-start-page">
      <Link className="back-link" to="/learning">
        <ArrowLeft size={16} aria-hidden="true" />
        Learning
      </Link>
      <PageHead eyebrow="Getting Started · Foundry" title={guide.title} body={guide.intro} />
      <article className="learning-guide">
        {guide.steps.map(([heading, body]) => (
          <section key={heading}>
            <h2>{heading}</h2>
            <p>{body}</p>
          </section>
        ))}
      </article>
      <Link className="button" to={guide.to}>
        {guide.action}
        <ArrowRight size={18} aria-hidden="true" />
      </Link>
    </PageFrame>
  );
}
export function BeginnerPaths() {
  return (
    <section className="learning-start">
      <h2>Start Here</h2>
      <div className="journey-actions">
        {Object.entries(paths).map(([id, g]) => (
          <Link className="panel journey-action" to={`/learning/start/${id}`} key={id}>
            <h3>{g.title}</h3>
          </Link>
        ))}
      </div>
    </section>
  );
}
