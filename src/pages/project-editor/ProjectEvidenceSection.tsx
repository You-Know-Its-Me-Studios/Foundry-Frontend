import { Plus, Trash } from "@/components/icons";
import { ListingImageManager } from "../../components/ListingImages";
import { Field, MediaLink } from "../../components/ui";
import { UploadField } from "../../components/ui/upload-field";
import type { Evidence, ProjectInput } from "../../domain/models";
import { projectListingImageIds } from "../../domain/project-media";
import { evidenceLimit, LINK_TYPES } from "./helpers";

interface ProjectEvidenceSectionProps {
  input: ProjectInput;
  savedId?: string;
  galleryUploadKey: string;
  clips: Evidence[];
  links: Evidence[];
  technicalNotes: Evidence[];
  onChange: (patch: Partial<ProjectInput>) => void;
  onAddEvidence: (mediaId?: string, title?: string) => void;
  onSetEvidence: (id: string, patch: Partial<Evidence>) => void;
}

export function ProjectEvidenceSection({
  input,
  savedId,
  galleryUploadKey,
  clips,
  links,
  technicalNotes,
  onChange,
  onAddEvidence,
  onSetEvidence
}: ProjectEvidenceSectionProps) {
  return (
    <div className="project-media-row">
      <div className="project-media-panel">
        <h3>Cover & Demo Media</h3>
        <p className="small muted">
          The first image is the card cover (16:10). Add a short MP4 or WebM clip to show it
          working.
        </p>
        {/* The private draft is created with the first media, which needs a name. */}
        {!savedId && input.name.trim().length < 3 && (
          <p className="info-box" role="status">
            Enter a project name (3+ characters) before uploading media.
          </p>
        )}
        <ListingImageManager
          ids={projectListingImageIds(input)}
          destinationKey={galleryUploadKey}
          onChange={imageMediaIds => onChange({ imageMediaIds })}
        />
        <UploadField
          label="Demo Clip"
          actionLabel="Upload Clip"
          existingLabel="From My Files"
          videoOnly
          single
          destinationKey={`${galleryUploadKey}:video`}
          onStored={onAddEvidence}
        />
        {clips.map(clip => (
          <div className="project-clip" key={clip.id}>
            <MediaLink mediaId={clip.mediaId!} label={clip.title || "Demo Clip"} />
            <button
              type="button"
              className="text-link"
              onClick={() =>
                onChange({ evidence: input.evidence.filter(item => item.id !== clip.id) })
              }
            >
              Remove
            </button>
          </div>
        ))}
      </div>
      <div className="project-links-panel">
        <h3>Project Links</h3>
        {links.map(link => (
          <div className="project-link-row" key={link.id}>
            <select
              aria-label="Link Type"
              value={link.title}
              onChange={e =>
                onSetEvidence(link.id, {
                  title: e.target.value,
                  kind:
                    LINK_TYPES.find(([label]) => label === e.target.value)?.[1] || link.kind
                })
              }
            >
              {!LINK_TYPES.some(([label]) => label === link.title) && (
                <option value={link.title}>{link.title || "Link"}</option>
              )}
              {LINK_TYPES.map(([label]) => (
                <option key={label} value={label}>
                  {label}
                </option>
              ))}
            </select>
            <input
              aria-label={`${link.title || "Link"} URL`}
              value={link.url || ""}
              placeholder="https://…"
              onChange={e => onSetEvidence(link.id, { url: e.target.value })}
            />
            <button
              type="button"
              className="icon-button"
              aria-label={`Remove ${link.title || "Link"}`}
              onClick={() =>
                onChange({ evidence: input.evidence.filter(item => item.id !== link.id) })
              }
            >
              <Trash size={16} />
            </button>
          </div>
        ))}
        <div className="actions">
          <button
            type="button"
            className="button subtle small"
            disabled={input.evidence.length >= evidenceLimit}
            onClick={() => onAddEvidence(undefined, "GitHub Repo")}
          >
            <Plus size={15} /> Add Link
          </button>
          <button
            type="button"
            className="button subtle small"
            disabled={input.evidence.length >= evidenceLimit}
            onClick={() =>
              onChange({
                evidence: [
                  ...input.evidence,
                  {
                    id: `evidence-${crypto.randomUUID()}`,
                    title: "Technical Note",
                    description: "",
                    kind: "technical / design work",
                    visibility: "public"
                  }
                ]
              })
            }
          >
            <Plus size={15} /> Write a Technical Note
          </button>
        </div>
        {technicalNotes.map(note => (
          <div className="project-technical-note" key={note.id}>
            <Field
              label="Technical Note (Public)"
              hint="At least 40 characters describing architecture, current progress, or what an applicant can inspect."
            >
              <textarea
                rows={4}
                value={note.description}
                placeholder="Describe what already works, key technical decisions, and how a collaborator will test their contribution…"
                onChange={e => onSetEvidence(note.id, { description: e.target.value })}
              />
            </Field>
            <button
              type="button"
              className="text-link small"
              onClick={() =>
                onChange({ evidence: input.evidence.filter(item => item.id !== note.id) })
              }
            >
              Remove note
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
