import type { JSONContent } from "@tiptap/core";

export type CourseMediaKind = "image" | "video" | "audio" | "download";
export type CourseMediaAttributes = {
  mediaId: string;
  kind: CourseMediaKind;
  alt: string;
  decorative: boolean;
  caption: string;
  alignment: "left" | "center" | "right";
  width: 25 | 50 | 75 | 100;
};
export const courseMediaAttributes = (
  mediaId: string,
  kind: CourseMediaKind
): CourseMediaAttributes => ({
  mediaId,
  kind,
  alt: "",
  decorative: false,
  caption: "",
  alignment: "center",
  width: 100
});

/** Only these attributes may affect rendering; document attrs never become DOM props. */
export function readCourseMedia(attrs: JSONContent["attrs"]): CourseMediaAttributes | undefined {
  if (
    !attrs ||
    typeof attrs.mediaId !== "string" ||
    !attrs.mediaId ||
    !["image", "video", "audio", "download"].includes(attrs.kind)
  )
    return undefined;
  return {
    mediaId: attrs.mediaId,
    kind: attrs.kind as CourseMediaKind,
    alt: typeof attrs.alt === "string" ? attrs.alt : "",
    decorative: attrs.decorative === true,
    caption: typeof attrs.caption === "string" ? attrs.caption : "",
    alignment:
      attrs.alignment === "left" || attrs.alignment === "right" ? attrs.alignment : "center",
    width: [25, 50, 75].includes(attrs.width) ? (attrs.width as 25 | 50 | 75) : 100
  };
}
