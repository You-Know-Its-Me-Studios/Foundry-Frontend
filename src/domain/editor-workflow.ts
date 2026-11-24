import type { Project, Role } from "./models";
import { publicationChecklist } from "./validation";

export type StepIssues = Record<string, string>[];
export function availableStep(issues: StepIssues): number {
  const first = issues.findIndex(fields => Object.keys(fields).length > 0);
  return first < 0 ? issues.length - 1 : first;
}
export function prerequisiteIssues(issues: StepIssues, target: number) {
  return Object.assign({}, ...issues.slice(0, target)) as Record<string, string>;
}
export function projectIssueStep(message: string) {
  if (message.startsWith("Role ") || message.startsWith("At least one open role")) return 5;
  if (message.startsWith("A public evidence")) return 1;
  if (message.startsWith("A defined next")) return 2;
  if (message.startsWith("Tools or stack") || message.startsWith("AI tools")) return 3;
  return 0;
}
export function projectWorkflowIssues(project: Project, roles: Role[]): StepIssues {
  const issues: StepIssues = Array.from({ length: 7 }, () => ({}));
  for (const message of publicationChecklist(project, roles)) {
    const stage = projectIssueStep(message);
    const field =
      stage === 5
        ? "roles"
        : stage === 1
          ? "evidence"
          : stage === 2
            ? "nextMilestone"
            : stage === 3
              ? message.startsWith("AI tools")
                ? "aiTools"
                : "stack"
              : message.startsWith("Select at least")
                ? "categories"
                : message.startsWith("A project name")
                  ? "name"
                  : message.startsWith("A clear pitch")
                    ? "tagline"
                    : "overview";
    if (stage === 3) {
      if (message.startsWith("AI tools")) {
        if (!project.aiTools.trim())
          issues[3].aiTools = "Describe the AI tools, or state that none are used.";
        if (!project.aiResponsibilities.trim())
          issues[3].aiResponsibilities = "Describe AI and contributor responsibilities.";
        if (!project.humanReview.trim())
          issues[3].humanReview = "Describe the human review process.";
      } else {
        if (!project.stack.some(value => value.trim()))
          issues[3].stack = "Select the engine or stack.";
        if (!project.platforms.trim()) issues[3].platforms = "Add the target platforms.";
      }
    } else issues[stage][field] = message;
  }
  return issues;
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
