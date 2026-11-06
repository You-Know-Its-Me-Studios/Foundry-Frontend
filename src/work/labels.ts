export function workStage(stage: string) {
  return ({ prototype: "Experiment", "active development": "Work in progress", released: "Usable release" } as Record<string, string>)[stage] || stage.replaceAll("-", " ");
}
