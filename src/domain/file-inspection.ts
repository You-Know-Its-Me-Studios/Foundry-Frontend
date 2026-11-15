import { supportContactEmail } from "../content/legal-contact";

export type InspectionState =
  "pending" | "inspecting" | "passed" | "threat_detected" | "review_required" | "failed";

export type InspectedFile = {
  state?: string;
  mime?: string;
  scanState?: string;
  inspectionState?: InspectionState;
  validationError?: string;
};

const simpleMedia = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "text/plain",
  "text/markdown"
]);
const terminalStates = new Set([
  "deleted",
  "rejected",
  "threat_detected",
  "review_required",
  "inspection_failed",
  "failed"
]);

/** New inspection decisions take precedence over all historical scan fields. */
export function fileReady(file: InspectedFile): boolean {
  if (terminalStates.has(file.state || "") || file.scanState === "rejected") return false;
  if (file.inspectionState)
    return (
      file.inspectionState === "passed" &&
      ["stored", "inspection_passed"].includes(file.state || "")
    );
  if (file.state === "clean") return true;
  return (
    file.state === "stored" &&
    (file.scanState === "clean" || (!file.scanState && simpleMedia.has(file.mime || "")))
  );
}

export function inspectionPending(file: InspectedFile): boolean {
  if (file.scanState === "rejected") return false;
  if (file.inspectionState) return ["pending", "inspecting"].includes(file.inspectionState);
  if (terminalStates.has(file.state || "") || ["failed", "rejected"].includes(file.scanState || ""))
    return false;
  return (
    ["quarantined", "scanning", "inspecting", "preparing"].includes(file.state || "") ||
    file.scanState === "quarantined" ||
    (file.state === "stored" && !fileReady(file))
  );
}

export function inspectionFailed(file: InspectedFile): boolean {
  return file.inspectionState
    ? file.inspectionState === "failed"
    : ["inspection_failed", "failed"].includes(file.state || "") || file.scanState === "failed";
}

export function inspectionNeedsReview(file: InspectedFile): boolean {
  return file.inspectionState === "review_required" || file.state === "review_required";
}

export function inspectionThreat(file: InspectedFile): boolean {
  return file.inspectionState === "threat_detected" || file.state === "threat_detected";
}

export function inspectionBlocked(file: InspectedFile): boolean {
  return (
    inspectionFailed(file) ||
    inspectionNeedsReview(file) ||
    inspectionThreat(file) ||
    ["rejected", "deleted"].includes(file.state || "") ||
    file.scanState === "rejected"
  );
}

export function fileInspectionLabel(file: InspectedFile): string {
  if (file.state === "deleted") return "Removed";
  const state = file.inspectionState;
  if (state === "passed" && fileReady(file)) return "Inspection Passed";
  if (inspectionThreat(file)) return "Threat Detected";
  if (inspectionNeedsReview(file)) return "Review Required";
  if (inspectionFailed(file)) return "Inspection Failed";
  if (state === "inspecting" || file.state === "inspecting") return "Inspecting File";
  if (inspectionPending(file)) return "Awaiting Inspection";
  if (file.state === "rejected" || file.scanState === "rejected") return "File Rejected";
  if (fileReady(file)) return "Ready";
  if (file.state === "uploading") return "Uploading";
  return "Not Ready";
}

export function fileInspectionMessage(file: InspectedFile): string {
  if (file.validationError) return file.validationError;
  if (inspectionThreat(file))
    return "A known threat was detected. This file cannot be used or downloaded.";
  if (inspectionNeedsReview(file))
    return `This file needs review before it can be used or downloaded. Contact ${supportContactEmail} with the file name.`;
  if (inspectionFailed(file))
    return "Inspection could not complete. Your upload is saved; retry inspection.";
  if (file.state === "rejected" || file.scanState === "rejected")
    return "This file did not pass validation. Choose a corrected file.";
  if (inspectionPending(file))
    return "Your upload is saved and private while inspection completes.";
  if (fileReady(file))
    return file.inspectionState === "passed"
      ? "The defined file checks passed. This is not a guarantee that the file is safe."
      : "This file is ready to use.";
  return "This file is not ready for preview or download.";
}
