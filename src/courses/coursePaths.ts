export function coursePath(id: string, options: { lessonId?: string; testId?: string; version?: number; preview?: boolean; fromStage?: string | null } = {}) {
  const base = options.preview ? `/workspace/courses/${encodeURIComponent(id)}/preview` : `/learning/courses/${encodeURIComponent(id)}`;
  const suffix = options.lessonId ? `/lessons/${encodeURIComponent(options.lessonId)}` : options.testId ? `/tests/${encodeURIComponent(options.testId)}` : "";
  const query = new URLSearchParams();
  if (options.version && !options.preview) query.set("version", String(options.version));
  if (options.preview && options.fromStage && /^[0-4]$/.test(options.fromStage)) query.set("fromStage", options.fromStage);
  return `${base}${suffix}${query.size ? `?${query}` : ""}`;
}
export const courseVersion = (params: URLSearchParams) => {
  const value = params.get("version");
  if (!value) return undefined;
  const version = Number(value);
  return Number.isSafeInteger(version) && version > 0 ? version : undefined;
};
