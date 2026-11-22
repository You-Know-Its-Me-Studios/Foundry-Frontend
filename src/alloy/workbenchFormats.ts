import type { Artifact, SpriteSheet } from "./api";

/** What each kind of Workbench contribution accepts. Every upload is limited to 10 MB. */
export type UploadedKind = Exclude<Artifact["kind"], "text" | "code">;
export const contributionTypes: { kind: Artifact["kind"]; label: string }[] = [
  { kind: "image", label: "Image or Spritesheet" },
  { kind: "text", label: "Writing" },
  { kind: "code", label: "Code" },
  { kind: "audio", label: "Audio" },
  { kind: "video", label: "Video" },
  { kind: "model", label: "3D Model" },
  { kind: "build", label: "Playable Build" },
  { kind: "file", label: "Plain Text File" }
];
export const contributionTypeLabel = (kind: Artifact["kind"]) =>
  contributionTypes.find(item => item.kind === kind)?.label || "File";

export const uploadRules: Record<UploadedKind, { accept: string; mimes: string[]; hint: string }> =
  {
    image: {
      accept: "image/png,image/jpeg,image/webp,image/gif",
      mimes: ["image/png", "image/jpeg", "image/webp", "image/gif"],
      hint: "PNG, JPEG, WebP, or GIF, up to 10 MB."
    },
    audio: {
      accept: "audio/*,.mp3,.wav,.ogg,.oga,.opus,.m4a",
      mimes: ["audio/mpeg", "audio/wav", "audio/ogg", "audio/mp4", "audio/webm"],
      hint: "MP3, WAV, OGG, or M4A, up to 10 MB."
    },
    video: {
      accept: "video/mp4,video/webm,.mp4,.webm",
      mimes: ["video/mp4", "video/webm"],
      hint: "MP4 or WebM, up to 10 MB."
    },
    model: {
      accept: ".glb,.gltf,model/gltf-binary,model/gltf+json",
      mimes: ["model/gltf-binary", "model/gltf+json"],
      hint: "A .glb file, or a .gltf with everything embedded, up to 10 MB."
    },
    build: {
      accept: ".zip,application/zip,application/x-zip-compressed",
      mimes: ["application/zip"],
      hint: "A ZIP of the web build, up to 10 MB, with index.html at its top."
    },
    file: {
      accept: "text/plain,text/markdown,.txt,.md",
      mimes: ["text/plain", "text/markdown"],
      hint: "UTF-8 plain text or Markdown, up to 10 MB."
    }
  };
export const isUploadedKind = (kind: Artifact["kind"]): kind is UploadedKind =>
  kind !== "text" && kind !== "code";
/** Iterations of these can be compared against each other. */
export const comparableKinds: Artifact["kind"][] = ["image", "text", "code", "audio"];

/** Spritesheet details as typed into a form: blank columns means the image is not a spritesheet. */
export type SpriteDraft = { columns: string; rows: string; fps: string };
export const emptySpriteDraft: SpriteDraft = { columns: "", rows: "", fps: "12" };
export function spriteFromDraft(draft: SpriteDraft): SpriteSheet | undefined {
  if (!draft.columns.trim() && !draft.rows.trim()) return undefined;
  const columns = Number(draft.columns || 1),
    rows = Number(draft.rows || 1),
    fps = Number(draft.fps || 12);
  if (![columns, rows].every(value => Number.isInteger(value) && value >= 1 && value <= 64))
    throw new Error("Use whole numbers from 1 to 64 for spritesheet columns and rows.");
  if (!(fps >= 1 && fps <= 60)) throw new Error("Use 1 to 60 frames per second.");
  return { columns, rows, fps };
}
