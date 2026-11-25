import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { mediaCrossOrigin } from "../services/mediaPresentation";
import { useState } from "react";
import { BookOpen, File, DownloadSimple } from "@phosphor-icons/react";
import { useExpansion } from "../app/expansion";
import { ErrorBox } from "../components/ui";
import { courseServices, courseFileUrl } from "../services/courses";
import type { CourseData } from "../domain/courses";
import { usePublicApiBase } from "../app/publicPresentation";
import { SectionLoader } from "../components/loading/Loaders";
import "./courseLearner.css";
export function useCourseFileSource() {
  const apiBase = usePublicApiBase();
  return (courseId: string, fileId: string, version?: number, preview = false) =>
    courseFileUrl(courseId, fileId, version, preview, apiBase);
}
export const difficultyLabel = (value?: CourseData["difficulty"]) =>
  value === "beginner"
    ? "Beginner"
    : value === "intermediate"
      ? "Intermediate"
      : value === "advanced"
        ? "Advanced"
        : undefined;
export function CourseThumbnail({
  courseId,
  fileId,
  difficulty,
  version,
  preview = false,
  browse = false,
  priority = false,
  onError
}: {
  courseId: string;
  fileId?: string;
  difficulty?: CourseData["difficulty"];
  version?: number;
  preview?: boolean;
  browse?: boolean;
  /** One of the first cards on screen: loads at once, ahead of other images. */
  priority?: boolean;
  onError?: () => void;
}) {
  const fileSource = useCourseFileSource();
  const source = fileId ? fileSource(courseId, fileId, version, preview) : undefined;
  return (
    <div className={browse ? "browse-course-thumbnail" : "course-thumbnail"}>
      {source ? (
        <ResponsiveMedia
          src={source}
          alt=""
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          retryable={!browse}
          onError={onError}
        />
      ) : (
        <span
          className={`${browse ? "browse-media-fallback " : ""}course-thumbnail-empty`}
          role="img"
          aria-label="No course thumbnail"
        >
          <BookOpen size={42} weight="thin" aria-hidden="true" />
        </span>
      )}
      {!browse && difficulty && (
        <span className="course-difficulty">{difficultyLabel(difficulty)}</span>
      )}
    </div>
  );
}
export function CourseDownloads({
  courseId,
  ids,
  version,
  preview = false,
  title,
  includeVideos = false,
  names = {}
}: {
  courseId: string;
  ids: string[];
  version: number;
  preview?: boolean;
  title: string;
  includeVideos?: boolean;
  names?: Record<string, string>;
}) {
  const fileSource = useCourseFileSource();
  const state = useExpansion(
    `course-downloads:${courseId}:${version}:${preview}:${ids.join(",")}`,
    () => Promise.all(ids.map(id => courseServices.file(courseId, id, version, preview)))
  );
  if (!ids.length) return null;
  return (
    <section className="course-downloads">
      <h3>{title}</h3>
      <ErrorBox error={state.error} />
      {state.error && (
        <button className="text-link" onClick={() => void state.refresh()}>
          Retry
        </button>
      )}
      {state.loading && !state.data && <SectionLoader label="Loading Files…" />}
      <ul>
        {state.data
          ?.filter(file => includeVideos || !file.mime.startsWith("video/"))
          .map(file => (
            <li key={file.id}>
              <a href={fileSource(courseId, file.id, version, preview)}>
                <File size={18} aria-hidden="true" />
                <span>{names[file.id] || file.name}</span>
              </a>
              <span className="muted small">
                {new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(
                  file.size / (file.size >= 1_000_000 ? 1_000_000 : file.size >= 1_000 ? 1_000 : 1)
                )}{" "}
                {file.size >= 1_000_000 ? "MB" : file.size >= 1_000 ? "KB" : "B"}
              </span>
              <a
                href={fileSource(courseId, file.id, version, preview)}
                className="icon-button"
                aria-label={`Download ${names[file.id] || file.name}`}
              >
                <DownloadSimple size={17} aria-hidden="true" />
              </a>
            </li>
          ))}
      </ul>
    </section>
  );
}
export function CourseVideo({
  courseId,
  fileId,
  version,
  preview = false,
  label
}: {
  courseId: string;
  fileId: string;
  version: number;
  preview?: boolean;
  label: string;
}) {
  const fileSource = useCourseFileSource();
  const [failed, setFailed] = useState(false),
    [retry, setRetry] = useState(0);
  return (
    <div className="course-video">
      <video
        key={retry}
        src={fileSource(courseId, fileId, version, preview)}
        crossOrigin={mediaCrossOrigin(fileSource(courseId, fileId, version, preview))}
        controls
        controlsList="nodownload"
        preload="metadata"
        aria-label={label}
        onError={() => setFailed(true)}
        onLoadedData={() => setFailed(false)}
      />
      {failed && (
        <div role="alert">
          <p>The video could not load.</p>
          <button
            type="button"
            className="button subtle"
            onClick={() => {
              setFailed(false);
              setRetry(value => value + 1);
            }}
          >
            Retry Video
          </button>
        </div>
      )}
    </div>
  );
}
