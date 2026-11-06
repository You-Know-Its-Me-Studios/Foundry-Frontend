import { useState } from "react";
import type { WorkDetail, WorkVersion } from "./models";

export function versionNotes(data: WorkDetail, version: WorkVersion) {
  const author = (id: string) => data.people.find(person => person.id === id)?.name || "Member";
  const lines = [
    `# ${data.work.name}`, `Version ${version.number}: ${version.title}`,
    `By ${author(data.work.ownerId)} · Saved ${version.createdAt}`,
    `Work: ${data.work.id} · Version: ${version.id}`,
    `Visibility: ${data.work.visibility === "public" && version.visibility === "public" ? "Public" : "Private"}`,
    "This export contains the selected version and feedback currently loaded for it. It is a snapshot, not a certification. Later access changes cannot recall a downloaded file.",
    "## Overview", data.work.overview,
    "## Artifact", version.url || "", version.text || "",
    "## Changes", version.changes || "No change note supplied.",
    "## How AI helped", version.aiUse,
    "## Creator-described checks", version.checks,
    "## Limitations", version.limitations,
    "## Credits", version.credits || "Not supplied.",
    "## Reuse permissions", version.license || "Not supplied.",
    "## Loaded feedback for this version",
  ];
  const feedback = data.feedback.filter(item => item.versionId === version.id);
  if (!feedback.length) lines.push("No feedback loaded for this version.");
  for (const item of feedback) {
    lines.push(`### ${author(item.authorId)} · ${item.kind} · ${item.createdAt}`, `Relationship: ${item.relationship}`, `Examined: ${item.examined || "Not specified"}`, item.body, `Impact: ${item.impact || "Not specified"}`, `Suggestion: ${item.suggestion || "Not specified"}`, `Not checked: ${item.notChecked || "Not specified"}`);
    if (item.response) lines.push(`Creator response (${item.response.state}): ${item.response.explanation}`, item.response.versionId ? `Addressing version: ${item.response.versionId}. Reviewer recheck is separate.` : "");
    for (const check of item.rechecks) lines.push(`Reviewer recheck: ${check.result} · version ${check.versionId} · ${check.at}`, check.note);
  }
  return lines.filter(Boolean).join("\n\n") + "\n";
}

export function ExportVersion({ data, version }: { data: WorkDetail; version: WorkVersion }) {
  const [notice, setNotice] = useState("");
  function download() {
    const url = URL.createObjectURL(new Blob([versionNotes(data, version)], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url; link.download = `foundry-${data.work.id}-v${version.number}.md`;
    link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("Exported this version and its loaded feedback. Other versions and workspace conversations are not included.");
  }
  return <div><button type="button" onClick={download}>Export version notes</button>{notice && <p role="status">{notice}</p>}</div>;
}
