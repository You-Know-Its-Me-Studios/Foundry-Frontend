import { ProfilePortfolioLinks, WorkSampleLink, WorkSampleMedia } from "./ProfileWorkSamples";
import type { ReactNode } from "react";
import { Link } from "./ApplicationNavigation";
import { ArrowUpRight, FileText, Plus } from "@/components/icons";
import type { ProfileOpenness, Opportunity, Profile } from "../domain/models";
import { enumLabel, OPENNESS_OPTIONS, PROJECT_CATEGORIES } from "../domain/labels";
import { Badge, Field, Tags, calendarLabel } from "./ui";
export const categoryOptions = [...PROJECT_CATEGORIES]
  .map(([value, label]) => ({
    value,
    label
  }))
  .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base", numeric: true }));
export function OpennessEditor({
  value,
  onChange
}: {
  value: ProfileOpenness[];
  onChange: (value: ProfileOpenness[]) => void;
}) {
  return (
    <section className="openness-editor">
      <h2>What I’m Open To</h2>
      {["Compensation", "Professional Opportunities"].map(group => (
        <fieldset key={group}>
          <legend>{group}</legend>
          <div className="option-grid">
            {OPENNESS_OPTIONS.filter(o => o[2] === group)
              .slice()
              .sort((a, b) => a[1].localeCompare(b[1], undefined, { sensitivity: "base", numeric: true }))
              .map(([kind, label]) => (
              <label
                className={`choice-chip ${value.some(p => p.kind === kind) ? "selected" : ""}`}
                key={kind}
              >
                <input
                  type="checkbox"
                  checked={value.some(p => p.kind === kind)}
                  onChange={e =>
                    onChange(
                      e.target.checked ? [...value, { kind }] : value.filter(p => p.kind !== kind)
                    )
                  }
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </section>
  );
}
export function PreferenceSummary({ profile, full = false }: { profile: Profile; full?: boolean }) {
  if (!profile.openness.length) return null;
  const visible = full ? profile.openness : profile.openness.slice(0, 2);
  return (
    <div className={full ? "openness-public" : "preference-summary"}>
      {full && (
        <>
          <h2>What I’m Open To</h2>
        </>
      )}
      {visible.map(p => (
        <div className="openness-item" key={p.kind}>
          <div>
            <span>{enumLabel(p.kind)}</span>
          </div>
        </div>
      ))}
      {!full && profile.openness.length > visible.length && (
        <span className="small muted">+{profile.openness.length - visible.length} Preferences</span>
      )}
    </div>
  );
}
export function OpportunityEditor({
  value,
  onChange
}: {
  value: Opportunity[];
  onChange: (value: Opportunity[]) => void;
}) {
  return (
    <section className="opportunity-editor">
      <h3>Additional Opportunities</h3>
      {value.map(item => (
        <div
          className="opportunity-row"
          key={item.id}
          role="group"
          aria-label={`${enumLabel(item.kind)} Opportunity`}
        >
          <div className="form-row">
            <Field label="Opportunity">
              <select
                value={item.kind}
                onChange={e =>
                  onChange(
                    value.map(x =>
                      x.id === item.id ? { ...x, kind: e.target.value as Opportunity["kind"] } : x
                    )
                  )
                }
              >
                {OPENNESS_OPTIONS.map(([id, label]) => (
                  <option key={id} value={id}>
                    {enumLabel(label)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Availability">
              <select
                value={item.timing}
                onChange={e =>
                  onChange(
                    value.map(x =>
                      x.id === item.id
                        ? {
                            ...x,
                            timing: e.target.value as Opportunity["timing"]
                          }
                        : x
                    )
                  )
                }
              >
                <option value="current">Currently Provided</option>
                <option value="potential">Potential / Conditional</option>
              </select>
            </Field>
          </div>
          <Field label="Opportunity Conditions" required={item.timing === "potential"}>
            <textarea
              rows={2}
              maxLength={500}
              value={item.conditions}
              onChange={e =>
                onChange(
                  value.map(x => (x.id === item.id ? { ...x, conditions: e.target.value } : x))
                )
              }
            />
          </Field>
          <button
            className="text-link small"
            type="button"
            onClick={() => onChange(value.filter(x => x.id !== item.id))}
          >
            Remove Opportunity
          </button>
        </div>
      ))}
      <button
        type="button"
        className="button subtle small"
        onClick={() =>
          onChange([
            ...value,
            {
              id: `opportunity-${crypto.randomUUID()}`,
              kind: "release-credit",
              timing: "current",
              conditions: ""
            }
          ])
        }
      >
        <Plus size={15} />
        Add Opportunity
      </button>
    </section>
  );
}
export function OpportunitySummary({ items = [] }: { items?: Opportunity[] }) {
  if (!items.length) return null;
  return (
    <div className="opportunities-summary">
      {(["current", "potential"] as const)
        .filter(t => items.some(x => x.timing === t))
        .map(t => (
          <section key={t}>
            <h4>{t === "current" ? "Currently Provided" : "Potential Opportunities"}</h4>
            {items
              .filter(x => x.timing === t)
              .map(x => (
                <div key={x.id}>
                  <strong>
                    {x.kind === "full-time" && t === "current"
                      ? "Full-Time Position"
                      : enumLabel(x.kind)}
                  </strong>
                  {x.conditions && <p>{x.conditions}</p>}
                </div>
              ))}
          </section>
        ))}
    </div>
  );
}
export function ProfessionalSections({
  profile: p,
  afterWork
}: {
  profile: Profile;
  afterWork?: ReactNode;
}) {
  return (
    <>
      <ProfilePortfolioLinks profile={p} />
      {p.portfolio.length > 0 && (
        <div id="portfolio">
          <section className="detail-section">
            <h2>Selected Work</h2>
            <div className="profile-work-gallery">
              {p.portfolio.map(item => (
                <article
                  className="professional-entry profile-work-card"
                  key={item.id}
                  id={`work-${item.id}`}
                >
                  <div className="work-sample-preview">
                    {item.mediaId ? (
                      <WorkSampleMedia item={item} viewer />
                    ) : (
                      <FileText size={40} aria-label="Work Sample" />
                    )}
                  </div>
                  <div className="profile-work-copy">
                    <div className="profile-work-metadata">
                      <Badge>{item.presentation === "sample" ? "Work Sample" : "Case Study"}</Badge>{" "}
                      <Badge>{enumLabel(item.kind || "other")}</Badge>
                    </div>
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                    <div className="actions">
                      {item.url && (
                        <a className="text-link" href={item.url} target="_blank" rel="noreferrer">
                          View Work <ArrowUpRight size={15} />
                        </a>
                      )}
                      {item.mediaId && <WorkSampleLink item={item} />}
                    </div>
                    {(item.aiContribution || item.humanContribution || item.review) && (
                      <div className="profile-work-ai">
                        <h4>AI Contribution &amp; Human Review</h4>
                        <dl>
                          {item.aiContribution && (
                            <>
                              <dt>AI Contribution</dt>
                              <dd>{item.aiContribution}</dd>
                            </>
                          )}
                          {item.humanContribution && (
                            <>
                              <dt>My Contribution</dt>
                              <dd>{item.humanContribution}</dd>
                            </>
                          )}
                          {item.review && (
                            <>
                              <dt>Review & Corrections</dt>
                              <dd>{item.review}</dd>
                            </>
                          )}
                        </dl>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}
      {p.shippedWork.length > 0 && (
        <section className="detail-section">
          <h2>Shipped Work</h2>
          {p.shippedWork.map(x => (
            <article className="professional-entry" key={x.id}>
              <div className="tags">
                <Badge>{x.collaboration === "team" ? "Team Release" : "Solo Release"}</Badge>
                <Badge>{x.platforms}</Badge>
              </div>
              <h3>{x.title}</h3>
              <p className="small muted">
                {calendarLabel(x.releasedAt)} · {x.role}
              </p>
              <p>{x.contribution}</p>
              <Tags items={x.tools} />
              <a className="text-link" href={x.url} target="_blank" rel="noreferrer">
                Release / Demo <ArrowUpRight size={15} />
              </a>
            </article>
          ))}
        </section>
      )}
      {afterWork}
      {p.aiWorkflow.length > 0 && (
        <section className="detail-section profile-additional-preferences">
          <h2>AI Working Preferences</h2>
          <ul>
            {p.aiWorkflow.map((preference, index) => (
              <li key={index}>{preference}</li>
            ))}
          </ul>
        </section>
      )}
      {p.professionalExperience.length > 0 && (
        <section className="detail-section profile-professional-history">
          <div className="section-heading">
            <h2>Professional Experience</h2>
            <Badge>Self-Reported</Badge>
          </div>
          {p.professionalExperience.map(x => (
            <article className="professional-entry" key={x.id}>
              <h3>{x.role}</h3>
              <strong>{x.organization}</strong>
              <p className="small muted">
                {calendarLabel(x.startDate)} – {x.current ? "Present" : calendarLabel(x.endDate || "")}
              </p>
              {x.accomplishments && <p>{x.accomplishments}</p>}
              {(x.responsibilities || x.url) && (
                <div className="profile-entry-responsibilities">
                  {x.responsibilities && <p>{x.responsibilities}</p>}
                  {x.url && (
                    <a className="text-link" href={x.url} target="_blank" rel="noreferrer">
                      Supporting Work <ArrowUpRight size={15} />
                    </a>
                  )}
                </div>
              )}
            </article>
          ))}
        </section>
      )}
      {p.technologyExperience.length > 0 && (
        <section className="detail-section">
          <div className="section-heading">
            <h2>AI Tools & Technology</h2>
            <Badge>Self-Assessed</Badge>
          </div>
          {p.technologyExperience.map(x => (
            <article className="technology-entry" key={x.id}>
              <div className="section-heading">
                <h3>{x.name}</h3>
                <div className="tags">
                  <Badge>{enumLabel(x.proficiency)}</Badge>
                  <Badge>{enumLabel(x.usage)}</Badge>
                </div>
              </div>
              <p className="small muted">
                Since {calendarLabel(x.startedAt)}
                {x.activeMonths !== undefined ? ` · ${x.activeMonths} active months` : ""}
              </p>
              <p>{x.purpose}</p>
              {x.portfolioIds.length > 0 && (
                <div className="example-links">
                  {x.portfolioIds.map(id => (
                    <Link
                      className="text-link small"
                      to={`#work-${encodeURIComponent(id)}`}
                      key={id}
                    >
                      {p.portfolio.find(x => x.id === id)?.title || "Work Example"}
                      <ArrowUpRight size={13} />
                    </Link>
                  ))}
                </div>
              )}
            </article>
          ))}
        </section>
      )}
      {p.education.length > 0 && (
        <section className="detail-section">
          <h2>Education & Training</h2>
          {p.education.map(x => (
            <article className="professional-entry" key={x.id}>
              <Badge>{enumLabel(x.kind)}</Badge>
              <h3>{x.title}</h3>
              <p>{x.provider}</p>
              <p className="small muted">
                {calendarLabel(x.startDate)}
                {x.endDate ? ` – ${calendarLabel(x.endDate)}` : ""}
              </p>
              {x.url && (
                <a className="text-link small" href={x.url} target="_blank" rel="noreferrer">
                  Supporting Link <ArrowUpRight size={14} />
                </a>
              )}
            </article>
          ))}
        </section>
      )}
      {p.openness.length > 0 && (
        <section className="detail-section">
          <PreferenceSummary profile={p} full />
        </section>
      )}
    </>
  );
}
