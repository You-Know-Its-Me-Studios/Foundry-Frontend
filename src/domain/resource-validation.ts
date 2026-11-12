export const RESOURCE_FILE_REQUIRED =
  "Attach a file to this file version or remove the empty file-version entry.";

export type ResourceValidationInput = {
  title?: string;
  summary?: string;
  contents?: string[];
  thumbnailMediaId?: string | null;
  imageMediaIds?: string[];
  files?: { mediaId?: string; version?: string; notes?: string }[];
  sources?: string[];
};

export function resourceFormErrors(input: ResourceValidationInput, publish: boolean) {
  const fields: Record<string, string> = {};
  if (
    (input.title || "").length > 180 ||
    (publish && (!input.title?.trim() || input.title.length < 4))
  )
    fields.title = publish
      ? "Enter a title between 4 and 180 characters."
      : "Enter a title up to 180 characters.";
  if ((input.summary || "").length > 2000 || (publish && (input.summary || "").length < 30))
    fields.summary = publish
      ? "Describe the resource in at least 30 characters (up to 2,000)."
      : "Keep the summary within 2,000 characters.";
  if (publish && !input.contents?.some((item: string) => item.trim()))
    fields.contents = "List what downloaders receive in What’s Included.";
  if (publish && !input.thumbnailMediaId)
    fields.thumbnailMediaId = "Add a thumbnail before publishing this resource.";
  if (
    (input.imageMediaIds || []).length > 10 ||
    new Set(input.imageMediaIds || []).size !== (input.imageMediaIds || []).length
  )
    fields.imageMediaIds = "Choose up to 10 distinct listing images.";
  for (const [index, file] of (input.files || []).entries()) {
    if (!file.mediaId) fields[`files.${index}.mediaId`] = RESOURCE_FILE_REQUIRED;
    if ((file.version || "").length > 200)
      fields[`files.${index}.version`] = "Keep the version name within 200 characters.";
    if ((file.notes || "").length > 16000)
      fields[`files.${index}.notes`] = "Keep release notes within 16,000 characters.";
  }
  for (const [index, source] of (input.sources || []).entries()) {
    try {
      if (
        source &&
        (!["https:", "http:"].includes(new URL(source).protocol) || source.length > 2048)
      )
        throw new Error();
    } catch {
      fields[`sources.${index}`] = "Enter a full HTTP or HTTPS address, one per line.";
    }
  }
  return fields;
}

export function resourceServerErrors(fields: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(fields).map(([path, message]) => {
      const key = path.replace(/^(?:input|data)\./, "");
      return [
        key,
        /^files\.\d+\.mediaId$/.test(key) && /undefined|expected string|non-empty/.test(message)
          ? RESOURCE_FILE_REQUIRED
          : /^(Invalid input|Invalid option|Too (?:big|small))/.test(message)
            ? "Check the value in this field."
            : message
      ];
    })
  );
}
