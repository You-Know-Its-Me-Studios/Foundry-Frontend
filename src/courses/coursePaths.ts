export function coursePath(
  id: string,
  options: {
    lessonId?: string;
    testId?: string;
    version?: number;
    preview?: boolean;
    returnTo?: string | null;
  } = {}
) {
  const base = options.preview
    ? `/workspace/courses/${encodeURIComponent(id)}/preview`
    : `/learning/courses/${encodeURIComponent(id)}`;
  const suffix = options.lessonId
    ? `/lessons/${encodeURIComponent(options.lessonId)}`
    : options.testId
      ? `/tests/${encodeURIComponent(options.testId)}`
      : "";
  const query = new URLSearchParams();
  if (options.version && !options.preview) query.set("version", String(options.version));
  const returnTo = options.preview ? safeCourseReturn(id, options.returnTo) : undefined;
  if (returnTo) query.set("returnTo", returnTo);
  return `${base}${suffix}${query.size ? `?${query}` : ""}`;
}
export const courseVersion = (params: URLSearchParams) => {
  const value = params.get("version");
  if (!value) return undefined;
  const version = Number(value);
  return Number.isSafeInteger(version) && version > 0 ? version : undefined;
};

export function safeCourseReturn(id: string, value?: string | null): string | undefined {
  const base = `/workspace/courses/${encodeURIComponent(id)}/edit`;
  return value && !/[\\\r\n]/.test(value) && (value === base || value.startsWith(`${base}?`))
    ? value
    : undefined;
}
