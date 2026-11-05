import { resourceFormErrors } from "./resource-validation";

export function challengeFormErrors(input: Record<string, any>, publish: boolean) {
  const { contents: _contents, thumbnailMediaId: _thumbnail, ...fields } = resourceFormErrors(input, publish);
  if (fields.summary) fields.summary = fields.summary.replace("resource", "challenge");
  if (!["free", "paid"].includes(input.access)) fields.access = "Choose free access or a one-time purchase.";
  if (input.access === "paid" && publish) {
    if (!Number.isInteger(input.price?.amount) || input.price.amount < 0) fields.price = "Enter a nonnegative one-time purchase price.";
    if (!input.files?.some((file: { mediaId?: string }) => file.mediaId)) fields.files = "Attach the learning materials before publishing a paid challenge.";
  }
  return fields;
}
