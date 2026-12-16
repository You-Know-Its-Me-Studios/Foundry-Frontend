import {
  REJECTION_REASON_LABELS,
  formatTargetBadge,
  type ManageSubmissionsResponse,
  type TestRejectionReason
} from "../../services/testing";

export const REJECTION_OPTIONS = Object.keys(REJECTION_REASON_LABELS) as TestRejectionReason[];

export function escapeCsvCell(value: string): string {
  const safe = value.replace(/\r?\n/g, " ");
  if (/[",]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

export function triggerClientDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildSubmissionsCsv(data: ManageSubmissionsResponse): {
  filename: string;
  content: string;
} {
  const { request: req, items: subs } = data;
  const headers = [
    "Tester",
    "Tier",
    "Status",
    "DurationSec",
    "Device",
    "Browser",
    "TaskIndex",
    "TaskTitle",
    "Outcome",
    "Note"
  ];
  const rows: string[] = [headers.join(",")];
  for (const item of subs) {
    for (let i = 0; i < req.scenarios.length; i++) {
      const sc = req.scenarios[i];
      const res = item.scenarioResults.find(r => r.scenarioId === sc.id);
      const outcome = res?.locked
        ? "LOCKED_UNPAID"
        : res?.skipped
          ? "SKIPPED"
          : res?.verdict
            ? res.verdict.toUpperCase()
            : typeof res?.rating === "number"
              ? `${res.rating}/5`
              : typeof res?.yesNo === "boolean"
                ? res.yesNo
                  ? "YES"
                  : "NO"
                : "";
      const note = res?.locked ? "[Locked until paid]" : res?.note || "";
      rows.push(
        [
          `@${item.tester.handle}`,
          item.testerReputation.tier,
          item.claim.status,
          String(item.previewStats?.elapsedSeconds ?? item.elapsedSeconds ?? 0),
          item.environment?.device || "",
          item.environment?.browser || "",
          String(i + 1),
          sc.title,
          outcome,
          note
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }
  }
  const slug = req.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 48) || "test-report";
  return {
    filename: `${slug}-v${req.versionLabel}.csv`,
    content: rows.join("\n")
  };
}

export function exportSubmissionsCsv(data: ManageSubmissionsResponse) {
  const { filename, content } = buildSubmissionsCsv(data);
  triggerClientDownload(filename, content, "text/csv;charset=utf-8");
}

export function buildSubmissionsMarkdown(data: ManageSubmissionsResponse): {
  filename: string;
  content: string;
} {
  const { request: req, items: subs } = data;
  const lines: string[] = [
    `# ${req.title} (v${req.versionLabel})`,
    "",
    `- Submissions: ${subs.length}`,
    `- Target: ${formatTargetBadge(req)}`,
    ""
  ];
  req.scenarios.forEach((sc, idx) => {
    lines.push(`## Task ${idx + 1}: ${sc.title}`);
    lines.push("");
    for (const item of subs) {
      const res = item.scenarioResults.find(r => r.scenarioId === sc.id);
      if (!res) continue;
      if (res.locked) {
        lines.push(`- **@${item.tester.handle}**: [Locked until paid]`);
        continue;
      }
      const badge = res.skipped
        ? "SKIPPED"
        : res.verdict
          ? res.verdict.toUpperCase()
          : typeof res.rating === "number"
            ? `${res.rating}/5`
            : typeof res.yesNo === "boolean"
              ? res.yesNo
                ? "YES"
                : "NO"
              : "";
      lines.push(`- **@${item.tester.handle}** (${badge}): ${res.note.replace(/\r?\n/g, " ")}`);
    }
    lines.push("");
  });
  const allUnlockedBugs = subs.flatMap(item =>
    item.bugs
      .filter(b => !b.locked)
      .map(b => ({ tester: item.tester.handle, bug: b }))
  );
  if (allUnlockedBugs.length > 0) {
    lines.push("## Reported Bugs & Friction");
    lines.push("");
    for (const entry of allUnlockedBugs) {
      lines.push(
        `- **[${entry.bug.severity.toUpperCase()} / ${entry.bug.category}] ${entry.bug.summary}** (@${entry.tester}): ${entry.bug.reproSteps.replace(/\r?\n/g, " ")}`
      );
    }
  }
  const slug = req.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 48) || "test-report";
  return {
    filename: `${slug}-v${req.versionLabel}.md`,
    content: lines.join("\n")
  };
}

export function exportSubmissionsMarkdown(data: ManageSubmissionsResponse) {
  const { filename, content } = buildSubmissionsMarkdown(data);
  triggerClientDownload(filename, content, "text/markdown;charset=utf-8");
}
