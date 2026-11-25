import { useState, type ReactNode } from "react";
import { FoundryDocument } from "../components/FoundryRichText";
import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { LightboxImage } from "../components/ImageLightbox";
import { ErrorBox } from "../components/ui";
import { useExpansion } from "../app/expansion";
import { courseServices } from "../services/courses";
import { mediaCrossOrigin } from "../services/mediaPresentation";
import type { CourseDocument, CourseFile } from "../domain/courses";
import { useCourseFileSource } from "./CourseMedia";
import { LearningCodeBlock } from "./LearningInstruction";
import { readCourseMedia, type CourseMediaAttributes } from "./course-content";
import { InlineLoader } from "../components/loading/Loaders";

export type CourseMediaDelivery = {
  scope: string;
  source: (id: string) => string;
  file: (id: string) => Promise<Pick<CourseFile, "id" | "name" | "mime" | "size">>;
};
type MediaContext = {
  courseId: string;
  version?: number;
  preview?: boolean;
  files?: CourseFile[];
  downloadNames?: Record<string, string>;
  downloadsAvailable?: boolean;
  mediaDelivery?: CourseMediaDelivery;
};

export function CourseMediaContent({
  attrs,
  courseId,
  version,
  preview = false,
  files,
  downloadNames,
  downloadsAvailable = true,
  mediaDelivery
}: MediaContext & { attrs: CourseMediaAttributes }) {
  const fileSource = useCourseFileSource(),
    source = mediaDelivery
      ? mediaDelivery.source(attrs.mediaId)
      : fileSource(courseId, attrs.mediaId, version, preview);
  const [failed, setFailed] = useState(false),
    [attempt, setAttempt] = useState(0);
  const known = files?.find(file => file.id === attrs.mediaId);
  const metadata = useExpansion(
    `course-inline-file:${courseId}:${attrs.mediaId}:${version}:${preview}:${mediaDelivery?.scope || "learner"}`,
    () =>
      mediaDelivery
        ? mediaDelivery.file(attrs.mediaId)
        : courseServices.file(courseId, attrs.mediaId, version, preview),
    { enabled: attrs.kind === "download" && downloadsAvailable && !known }
  );
  const file = known || metadata.data;
  const label = downloadNames?.[attrs.mediaId] || file?.name || "Download File";
  const fileType = file?.name.match(/\.([a-z\d]{1,10})$/i)?.[1].toUpperCase() || file?.mime;
  return (
    <figure
      className={`course-content-media course-content-media-${attrs.kind}`}
      data-align={attrs.alignment}
      style={{ width: `${attrs.width}%` }}
    >
      {attrs.kind === "image" ? (
        <LightboxImage items={[{ src: source, alt: attrs.alt || "Lesson image" }]} label={attrs.alt ? `View ${attrs.alt} larger` : "View lesson image larger"}>
          {failed => <ResponsiveMedia src={source} alt={attrs.decorative ? "" : attrs.alt} loading="lazy" onError={failed} />}
        </LightboxImage>
      ) : attrs.kind === "download" && !downloadsAvailable ? (
        <p className="course-inline-download">Enroll to access this download.</p>
      ) : attrs.kind === "download" ? (
        <>
          {file && (
            <a href={source} className="course-inline-download" download>
              {label}
              <small>
                {fileType && `${fileType} · `}
                {new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(
                  file.size / 1024
                )}{" "}
                KB
              </small>
            </a>
          )}
          {!file && !metadata.error && <InlineLoader status label="Loading File…" />}
          {!known && (
            <>
              <ErrorBox error={metadata.error} />
              {metadata.error && (
                <button type="button" className="text-link" onClick={() => void metadata.refresh()}>
                  Retry File
                </button>
              )}
            </>
          )}
        </>
      ) : (
        <>
          {attrs.kind === "video" ? (
            <video
              key={`${source}:${attempt}`}
              src={source}
              controls
              preload="metadata"
              crossOrigin={mediaCrossOrigin(source)}
              aria-label={attrs.caption || "Lesson Video"}
              onError={() => setFailed(true)}
              onLoadedData={() => setFailed(false)}
            />
          ) : (
            <audio
              key={`${source}:${attempt}`}
              src={source}
              controls
              preload="metadata"
              crossOrigin={mediaCrossOrigin(source)}
              aria-label={attrs.caption || "Lesson Audio"}
              onError={() => setFailed(true)}
              onLoadedData={() => setFailed(false)}
            />
          )}
          {failed && (
            <p role="alert">
              The {attrs.kind} could not load.{" "}
              <button
                type="button"
                className="text-link"
                onClick={() => {
                  setFailed(false);
                  setAttempt(value => value + 1);
                }}
              >
                Retry
              </button>
            </p>
          )}
        </>
      )}
      {attrs.caption && <figcaption>{attrs.caption}</figcaption>}
    </figure>
  );
}

/** Editor previews and learners share React rendering; no authored HTML is injected. */
export function CourseContent({
  document,
  renderExercise,
  renderAssessment,
  ...context
}: MediaContext & {
  document: CourseDocument;
  renderExercise?: (id: string) => ReactNode;
  renderAssessment?: (id: string) => ReactNode;
}) {
  const pending = [document as import("@tiptap/core").JSONContent];
  let hasContent = false;
  while (pending.length && !hasContent) {
    const node = pending.pop();
    if (!node) break;
    hasContent =
      !!node.text?.trim() ||
      ["courseMedia", "courseExercise", "courseAssessment"].includes(node.type || "");
    pending.push(...(node.content || []));
  }
  if (context.preview && !hasContent)
    return (
      <p className="muted" role="status">
        No lesson content added yet.
      </p>
    );
  return (
    <FoundryDocument
      document={document}
      className="course-content"
      renderCode={(code, language) => <LearningCodeBlock code={code} language={language} />}
      renderBlock={node => {
        if (node.type === "courseMedia") {
          const attrs = readCourseMedia(node.attrs);
          return attrs ? (
            <CourseMediaContent
              key={`${context.courseId}:${attrs.mediaId}`}
              attrs={attrs}
              {...context}
            />
          ) : (
            <p role="status">This file is unavailable.</p>
          );
        }
        if (node.type === "courseExercise")
          return typeof node.attrs?.exerciseId === "string" && renderExercise ? (
            renderExercise(node.attrs.exerciseId)
          ) : (
            <p role="status">This exercise is unavailable.</p>
          );
        if (node.type === "courseAssessment")
          return typeof node.attrs?.assessmentId === "string" && renderAssessment ? (
            renderAssessment(node.attrs.assessmentId)
          ) : (
            <p role="status">This assessment is unavailable.</p>
          );
        return undefined;
      }}
    />
  );
}
