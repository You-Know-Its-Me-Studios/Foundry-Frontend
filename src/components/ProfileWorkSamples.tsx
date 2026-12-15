import { ArrowUpRight, FileText } from "@/components/icons";
import { mergeView, useRelatedData } from "../app/data";
import { useApp } from "../app/state";
import { useExpansion } from "../app/expansion";
import { portfolioDestination } from "../services/portfolioDestination";
import type { PortfolioItem, Profile } from "../domain/models";
import { enumLabel } from "../domain/labels";
import { Link } from "./ApplicationNavigation";
import { ErrorBox, Field, MediaImage, MediaLink } from "./ui";
import { UploadField } from "./ui/upload-field";
import { LoadingIcon } from "./loading/Loaders";
import { WorkSampleImage } from "./WorkSampleViewer";
export function WorkSampleFields({
  value: x,
  onChange: set
}: {
  value: PortfolioItem;
  onChange: (change: Partial<PortfolioItem>) => void;
}) {
  return (
    <>
      <Field label={x.presentation === "sample" ? "Work Title" : "Case Study Title"} required>
        <input value={x.title} maxLength={200} onChange={e => set({ title: e.target.value })} />
      </Field>
      <Field label="Work Type">
        <select
          value={x.kind || "other"}
          onChange={e => set({ kind: e.target.value as PortfolioItem["kind"] })}
        >
          {["code", "playable", "demonstration", "art-design", "technical-breakdown", "other"].map(
            v => (
              <option key={v} value={v}>
                {enumLabel(v)}
              </option>
            )
          )}
        </select>
      </Field>
      <Field label={x.presentation === "sample" ? "Description" : "Contribution & Result"} required>
        <textarea
          rows={3}
          value={x.description}
          onChange={e => set({ description: e.target.value })}
        />
      </Field>
      <Field label="Work Link">
        <input value={x.url || ""} onChange={e => set({ url: e.target.value })} />
      </Field>
      <UploadField
        destinationKey={`profile-work:${x.id}`}
        imageOnly
        label="Add Work Image"
        onStored={mediaId => set({ mediaId })}
      />
      {x.mediaId && <WorkSampleMedia item={x} />}
      <div className="form-subsection">
        <h4>AI Contributions &amp; Review</h4>
        <Field label="What AI Handled">
          <textarea
            value={x.aiContribution || ""}
            onChange={e => set({ aiContribution: e.target.value })}
          />
        </Field>
        <Field label="What I Handled">
          <textarea
            value={x.humanContribution || ""}
            onChange={e => set({ humanContribution: e.target.value })}
          />
        </Field>
        <Field label="Review & Corrections">
          <textarea value={x.review || ""} onChange={e => set({ review: e.target.value })} />
        </Field>
      </div>
    </>
  );
}

export function ProfilePortfolioLinks({ profile: p }: { profile: Profile }) {
  const state = useExpansion(`portfolio:destination:${p.id}:public`, () =>
    portfolioDestination.resolve(p.id)
  );
  const destination = state.data;
  const hasLink =
    (destination?.mode === "external" || destination?.mode === "foundry") && !!destination.url;
  if (!hasLink && !state.error) return null;
  return (
    <section className="detail-section">
      <h2>Portfolio</h2>
      <div className="actions">
        {destination?.mode === "external" && (
          <a className="text-link" href={destination.url} target="_blank" rel="noopener noreferrer">
            Visit Portfolio <ArrowUpRight size={15} />
          </a>
        )}
        {destination?.mode === "foundry" && (
          <Link className="text-link" to={destination.url}>
            Foundry Portfolio
          </Link>
        )}
      </div>
      <ErrorBox error={state.error} variant="inline" retry={() => void state.refresh()} />
    </section>
  );
}

export function WorkSampleLink({ item }: { item: PortfolioItem }) {
  const { data } = useApp();
  if (!item.mediaId) return null;
  const image = data.media.find(media => media.id === item.mediaId)?.mime.startsWith("image/");
  return <MediaLink mediaId={item.mediaId} label={image ? "Open Image" : "Open Attachment"} />;
}

/** `viewer` lets an image sample open large in place (public profile and portfolio pages). */
export function WorkSampleMedia({ item, viewer = false }: { item: PortfolioItem; viewer?: boolean }) {
  const { data: base } = useApp();
  const related = useRelatedData(
    { mediaIds: item.mediaId },
    !!item.mediaId && !base.media.some(media => media.id === item.mediaId)
  );
  const data = mergeView(base, related.data);
  if (!item.mediaId) return null;
  const media = data.media.find(m => m.id === item.mediaId);
  if (!media)
    return related.error ? (
      <ErrorBox error={related.error} retry={() => void related.refresh()} />
    ) : related.loading || !related.data ? (
      <span className="work-sample-image work-sample-loading" role="status" aria-busy="true">
        <LoadingIcon size={64} />
        <span className="sr-only">Loading preview…</span>
      </span>
    ) : (
      <span className="work-sample-image" role="status">
        Preview unavailable
      </span>
    );
  return media.mime.startsWith("image/") ? (
    viewer ? (
      <WorkSampleImage item={{ ...item, mediaId: item.mediaId }} media={media} />
    ) : (
    <MediaImage
      mediaId={item.mediaId}
      media={data.media.find(media => media.id === item.mediaId)}
      alt={item.title}
      className="work-sample-image"
    />
    )
  ) : (
    <span className="work-sample-document">
      <FileText size={36} weight="thin" aria-hidden="true" />
      <span className="work-sample-document-type">{documentType(media.name, media.mime)}</span>
      <MediaLink mediaId={item.mediaId} label="Open Attachment" />
    </span>
  );
}

const DOCUMENT_TYPES: Record<string, string> = {
  md: "Markdown document", markdown: "Markdown document", pdf: "PDF document", txt: "Text file",
  zip: "ZIP archive", html: "HTML file", htm: "HTML file", json: "JSON file", csv: "CSV file",
};
/** A readable file type for a non-image work sample, from its name or MIME type. */
function documentType(name: string | undefined, mime: string) {
  const extension = name?.includes(".") ? name.split(".").pop()!.toLowerCase() : "";
  return DOCUMENT_TYPES[extension] || (extension ? `${extension.toUpperCase()} file` : mime === "application/pdf" ? "PDF document" : "Attached file");
}
