import type { ResumeDocument } from "./model";

/** Renders the same section model the PDF and DOCX are generated from. */
export function ResumePreview({
  document: resume,
  labelledBy
}: {
  document: ResumeDocument;
  labelledBy: string;
}) {
  return (
    <article className="resume-sheet" aria-labelledby={labelledBy} tabIndex={0}>
      <header className="resume-sheet-header">
        <p className="resume-sheet-name">{resume.name}</p>
        {resume.headline && <p className="resume-sheet-headline">{resume.headline}</p>}
        {resume.contact.length > 0 && (
          <ul className="resume-sheet-contact" aria-label="Contact Details">
            {resume.contact.map(item => (
              <li key={item.href}>
                <a
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${item.label}: ${item.text}`}
                >
                  {item.text}
                </a>
              </li>
            ))}
          </ul>
        )}
      </header>
      {resume.sections.map(section => (
        <section className="resume-sheet-section" key={section.id}>
          <h4>{section.title}</h4>
          {section.paragraphs.map((text, index) => (
            <p key={index}>{text}</p>
          ))}
          {section.groups.length > 0 && (
            <dl className="resume-sheet-groups">
              {section.groups.map(group => (
                <div key={group.label}>
                  <dt>{group.label}:</dt> <dd>{group.items.join(", ")}</dd>
                </div>
              ))}
            </dl>
          )}
          {section.entries.map(entry => (
            <div className="resume-sheet-entry" key={entry.id}>
              <div className="resume-sheet-entry-head">
                <h5>{entry.title}</h5>
                {entry.dates && <span>{entry.dates}</span>}
              </div>
              {entry.subtitle && <p className="resume-sheet-subtitle">{entry.subtitle}</p>}
              {entry.meta && <p className="resume-sheet-meta">{entry.meta}</p>}
              {entry.paragraphs.map((text, index) => (
                <p key={index}>{text}</p>
              ))}
              {entry.bullets.length > 0 && (
                <ul>
                  {entry.bullets.map((text, index) => (
                    <li key={index}>{text}</li>
                  ))}
                </ul>
              )}
              {entry.details.map(detail => (
                <p key={detail.label} className="resume-sheet-detail">
                  <strong>{detail.label}:</strong> {detail.text}
                </p>
              ))}
              {entry.link && (
                <p className="resume-sheet-link">
                  <a
                    href={entry.link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${entry.link.label}: ${entry.link.text}`}
                  >
                    {entry.link.text}
                  </a>
                </p>
              )}
            </div>
          ))}
        </section>
      ))}
    </article>
  );
}
