import { PageFrame } from "../components/PageFrame";
import { useParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { PageHead, Unavailable } from "../components/ui";
import { paths } from "../content/learning-start";
export function LearningStart() {
  const { path } = useParams(),
    guide = paths[path as keyof typeof paths];
  if (!guide) return <Unavailable label="Guide" />;
  return (
    <PageFrame className="learning-guide-page">
      <Link className="back-link" to="/learning">
        Learning
      </Link>
      <PageHead
        eyebrow="Getting Started · Foundry"
        title={guide.title}
        body={guide.intro}
      />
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
      </Link>
    </PageFrame>
  );
}
export function BeginnerPaths({
  showHeading = true,
}: {
  showHeading?: boolean;
}) {
  return (
    <section className="learning-start">
      {showHeading && <h2>Start Here</h2>}
      <div className="journey-actions">
        {Object.entries(paths).map(([id, g]) => (
          <Link
            className="panel journey-action"
            to={`/learning/start/${id}`}
            key={id}
          >
            <h3>{g.title}</h3>
          </Link>
        ))}
      </div>
    </section>
  );
}
