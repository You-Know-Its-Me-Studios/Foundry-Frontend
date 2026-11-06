import { workStage } from "./labels";
import { PROJECT_CATEGORIES } from "../domain/labels";
import { useState } from "react";
import { ErrorBox } from "../components/ui";
import type { WorkDetail, WorkVersion } from "./models";
import { workApi } from "./api";
export function Publication({ work, version, refresh }: { work: WorkDetail["work"]; version: WorkVersion; refresh: () => Promise<void> }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<Error>();
  const isPublic = work.visibility === "public" && work.status === "published";
  async function save() {
    if (busy) return; setBusy(true); setError(undefined);
    try { await workApi.publication(work.id, isPublic ? "private" : "public", version.id); await refresh(); setOpen(false); }
    catch (error) { setError(error as Error); } finally { setBusy(false); }
  }
  return <section className="work-section"><h2>Publication</h2><p>{isPublic ? "Your work page is public. Making it private removes public access to its versions and reviews." : "Only authorized people can open this work. Preview the exact version before publishing."}</p><button aria-expanded={open} onClick={() => setOpen(!open)}>{isPublic ? "Make work private" : "Preview public work page"}</button>
    {open && <div className="work-form">{isPublic ? <p>Revoke public access to this work, including direct links and discovery. Your work and feedback history remain saved.</p> : <><p className="work-eyebrow">Publication preview · Version {version.number}</p><h3>{work.name}</h3><p>{work.overview}</p><p>{workStage(work.stage)} · {work.categories.map(value => PROJECT_CATEGORIES.find(([key]) => key === value)?.[1] || value).join(", ")}</p><p>Creator: your public profile</p><h4>{version.title}</h4>{version.url && <a href={version.url} rel="noopener noreferrer">{version.url}</a>}{version.text && <pre className="work-text-artifact">{version.text}</pre>}<dl><dt>How AI helped</dt><dd>{version.aiUse}</dd><dt>Creator-described checks</dt><dd>{version.checks}</dd><dt>Limitations</dt><dd>{version.limitations}</dd>{version.credits && <><dt>Credits</dt><dd>{version.credits}</dd></>}{version.license && <><dt>Reuse permissions</dt><dd>{version.license}</dd></>}</dl><p>Your creator profile, work title, description, category, stage and these selected version fields become public. Other versions stay private. Private learning notes and feedback stay private.</p></>}<ErrorBox error={error} /><div className="work-actions"><button disabled={busy} onClick={() => void save()}>{isPublic ? "Confirm make work private" : "Publish this selected version"}</button><button disabled={busy} onClick={() => setOpen(false)}>Cancel</button></div></div>}
  </section>;
}
