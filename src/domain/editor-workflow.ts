export type StepIssues = Record<string, string>[];
export function availableStep(issues: StepIssues): number {
  const first = issues.findIndex(fields => Object.keys(fields).length > 0);
  return first < 0 ? issues.length - 1 : first;
}
export function prerequisiteIssues(issues: StepIssues, target: number) {
  return Object.assign({}, ...issues.slice(0, target)) as Record<string, string>;
}
export function portfolioWorkflowIssues(
  value: {
    title: string;
    summary: string;
    selectedWorkIds: string[];
    contactUrl: string;
    theme: string;
  },
  workIds: readonly string[]
): StepIssues {
  const issues: StepIssues = [{}, {}, {}, {}];
  if (!value.selectedWorkIds.length || value.selectedWorkIds.some(id => !workIds.includes(id)))
    issues[0].selectedWorkIds = "Select at least one available work sample from your profile.";
  if (new Set(value.selectedWorkIds).size !== value.selectedWorkIds.length)
    issues[0].selectedWorkIds = "Select each work sample once.";
  if (value.title.trim().length < 4)
    issues[1].title = "Use a portfolio title of at least 4 characters.";
  if (value.summary.trim().length < 30)
    issues[1].summary = "Add an introduction of at least 30 characters.";
  if (!["editorial", "compact", "gallery"].includes(value.theme))
    issues[1].theme = "Choose a presentation.";
  if (value.contactUrl) {
    try {
      if (!["https:", "http:"].includes(new URL(value.contactUrl).protocol))
        throw new Error("protocol");
    } catch {
      issues[1].contactUrl = "Use an HTTP or HTTPS contact link.";
    }
  }
  return issues;
}
