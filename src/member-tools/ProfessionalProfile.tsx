import { useState } from "react";
import type { Profile } from "../domain/models";
import { useTask } from "../app/state";
import { expansionServices } from "../app/expansion";
import { recordPath } from "../components/ExpansionUI";
import { ErrorBox, Modal, Pending } from "../components/ui";
import type { ProfileSection } from "./profile-pdf";
import "./member-tools.css";
export function ProfessionalProfile({ profile }: { profile: Profile }) {
  const [open, setOpen] = useState(false), [sections, setSections] = useState<ProfileSection[]>([]), [selected, setSelected] = useState<string[]>([]), task = useTask();
  const prepare = async () => {
    const items: ProfileSection[] = [
      { id: "summary", title: "Profile", text: [profile.headline, profile.bio].filter(Boolean).join("\n\n") },
      { id: "details", title: "Professional Details · Self-described", text: [profile.disciplines?.length && `Disciplines: ${profile.disciplines.join(" · ")}`, profile.availability && `Availability: ${profile.availability}`, profile.showTimezone && profile.timezone && `Time Zone: ${profile.timezone}`, profile.compensationPreferences?.length && `Compensation preferences: ${profile.compensationPreferences.join(" · ")}`].filter(Boolean).join("\n") },
      { id: "skills", title: "Skills and Tools · Self-described", text: [...(profile.skills || []), ...(profile.tools || [])].join(" · ") },
      ...(profile.professionalExperience || []).map(row => ({ id: `experience:${row.id}`, title: `${row.role} · ${row.organization}`, text: `${row.startDate} – ${row.current ? "Present" : row.endDate || ""}\n${row.responsibilities}\n${row.accomplishments}`, url: row.url })),
      ...(profile.education || []).map(row => ({ id: `education:${row.id}`, title: `${row.kind === "certification" ? "Listed Certification" : "Education / Learning"} · Self-described`, text: `${row.title} · ${row.provider}\n${row.startDate}${row.endDate ? ` – ${row.endDate}` : ""}`, url: row.url })),
      ...(profile.portfolio || []).map(row => ({ id: `sample:${row.id}`, title: `Work Sample · ${row.title}`, text: [row.description, row.humanContribution && `Human contribution: ${row.humanContribution}`, row.aiContribution && `AI contribution: ${row.aiContribution}`, row.review && `Creator-described checks: ${row.review}`].filter(Boolean).join("\n"), url: row.url || (row.mediaId ? `${window.location.origin}/people/${profile.id}#portfolio` : undefined) })),
      ...(profile.shippedWork || []).map(row => ({ id: `work:${row.id}`, title: `Released Work · ${row.title}`, text: `${row.role} · ${row.collaboration}\n${row.contribution}\n${row.platforms} · ${row.releasedAt}`, url: row.url })),
    ].filter(row => row.text.trim());
    // Use only references already exposed by the normal authorized community reader.
    let page = 1;
    do { const result = await expansionServices.community.list("references", { subjectId: profile.id, page, pageSize: 30 });
      for (const row of result.items) if (row.state === "published" && !row.reported) items.push({ id: `reference:${row.id}`, title: `Owner Reference · ${row.title}`, text: [`Supplied by: ${result.related?.profiles?.find(person => person.id === row.ownerId)?.name || "Project owner (see linked reference)"}`, row.scope && `Scope: ${row.scope}`, row.communication, row.clarity, row.feedback, row.response && `Member response: ${row.response}`, "This is a scoped member reference, not independent verification of every skill."].filter(Boolean).join("\n"), url: `${window.location.origin}${recordPath("references", row.id)}` });
      if (page * 30 >= result.total) break; page++;
      if (page > 10) throw new Error("Choose a profile with fewer than 300 references for one export, or download selected references from their pages.");
    } while (true);
    setSections(items); setSelected(items.map(row => row.id)); setOpen(true);
  };
  const downloadSelected = async () => {
    if (typeof window === "undefined") throw new Error("Profile PDF downloads are available in the browser.");
    // Vite resolves this browser-only module. The shared profile view also
    // renders in Wrangler, which must not bundle the PDF library or font URLs.
    const load = import.meta.glob<typeof import("./profile-pdf")>("./profile-pdf.ts")["./profile-pdf.ts"];
    if (!load) throw new Error("The profile PDF module is unavailable. Reload the page and retry.");
    const { downloadProfile } = await load();
    await downloadProfile(profile.name, sections.filter(section => selected.includes(section.id)), `${window.location.origin}/people/${profile.id}`);
  };
  return <><button className="button subtle" type="button" disabled={task.pending} onClick={() => void task.run(prepare)}>Download Professional Profile</button><ErrorBox error={task.error} />{open && <Modal title="Download Professional Profile" onClose={() => setOpen(false)}><p>Select the details to include. Your name and profile source link are included. Review private or restricted work before sharing the file. No recruitment messages or private recruiting notes are included. The PDF is generated on this device and is not uploaded.</p><div className="professional-profile-fields">{sections.map(section => <label key={section.id}><input type="checkbox" checked={selected.includes(section.id)} onChange={event => setSelected(current => event.target.checked ? [...current, section.id] : current.filter(id => id !== section.id))} /><span>{section.title}</span></label>)}</div><p>Self-described skills, creator checks and scoped references retain their distinctions. This export does not certify professional qualifications.</p><button className="button" disabled={task.pending || !selected.length} type="button" onClick={() => void task.run(downloadSelected, "Professional profile downloaded.")}>{task.pending ? <Pending /> : "Download PDF"}</button><ErrorBox error={task.error} /></Modal>}</>;
}
