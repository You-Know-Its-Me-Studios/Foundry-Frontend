import { alloyPath } from "../domain/origins";
import { useState } from "react";
import {
  useUploadDestination,
  useUploadPicker,
  selectUploadFiles,
  uploadFiles
} from "../uploads/hooks";
import { UploadDropZone } from "../components/ui/upload-drop-zone";
import { MY_FILES_DESTINATION } from "../domain/uploads";
import type { MediaAttachment } from "../domain/models";
import { ArrowLeft, Anchor as AnchorIcon, CaretDown, Check } from "@phosphor-icons/react";
import { ActionPopover } from "./ActionPopover";
import { useApp } from "../app/state";
import { alloyApi, type Anchor, type Artifact, type ArtifactVersion } from "./api";
import { humanDate, useAction, useTaskScope } from "./state";
import { ErrorNotice, Field, Select } from "./ui";
import {
  contributionTypeLabel,
  emptySpriteDraft,
  isUploadedKind,
  spriteFromDraft,
  uploadRules,
  type SpriteDraft
} from "./workbenchFormats";

import "./workbench.css";
import styles from "./WorkbenchMedia.module.css";

export function IterationPicker({
  version,
  versions,
  choose,
  context
}: {
  version: ArtifactVersion;
  versions: ArtifactVersion[];
  choose: (id: string) => void;
  context: string;
}) {
  return (
    <header className="alloy-comparison-heading">
      <Select
        aria-label={`${context} to Compare`}
        value={version.id}
        onChange={event => choose(event.target.value)}
      >
        {versions.map(item => (
          <option key={item.id} value={item.id}>
            Iteration {item.version}
          </option>
        ))}
      </Select>
      <time dateTime={version.createdAt}>{humanDate(version.createdAt)}</time>
      <p>{context}</p>
    </header>
  );
}
export function TextPreview({
  version,
  kind,
  label,
  selected,
  select,
  versions,
  choose,
  context,
  carried = []
}: {
  version: ArtifactVersion;
  kind: "text" | "code";
  label?: string;
  selected?: Anchor;
  select?: (anchor: Anchor) => void;
  versions?: ArtifactVersion[];
  choose?: (id: string) => void;
  context?: string;
  /** Line ranges that observations on earlier iterations still apply to. */
  carried?: { startLine: number; endLine: number }[];
}) {
  return (
    <div className={`alloy-text-preview ${kind}`}>
      {label && (
        <header className="alloy-comparison-heading">
          {versions && choose ? (
            <Select
              aria-label={context ? `${context} to Compare` : "Iteration to Compare"}
              value={version.id}
              onChange={event => choose(event.target.value)}
            >
              {versions.map(item => (
                <option key={item.id} value={item.id}>
                  Iteration {item.version}
                </option>
              ))}
            </Select>
          ) : (
            <h3>{label}</h3>
          )}
          <time dateTime={version.createdAt}>{humanDate(version.createdAt)}</time>
          {context && <p>{context}</p>}
        </header>
      )}
      <pre>
        {(version.text || "").split("\n").map((line, index) => {
          const earlier = carried.filter(
            range => index + 1 >= range.startLine && index + 1 <= range.endLine
          ).length;
          return (
            <div
              className={
                selected &&
                (selected.kind === "code" || selected.kind === "text") &&
                selected.startLine === index + 1
                  ? "selected"
                  : ""
              }
              key={index}
            >
              <button
                type="button"
                disabled={!select}
                aria-label={`Add an observation on line ${index + 1}`}
                aria-pressed={
                  !!(
                    selected &&
                    (selected.kind === "code" || selected.kind === "text") &&
                    selected.startLine === index + 1
                  )
                }
                onClick={() => select?.({ kind, startLine: index + 1, endLine: index + 1 })}
              >
                {index + 1}
              </button>
              <code>{line || " "}</code>
              {earlier > 0 && (
                <span
                  className={styles.diffCarried}
                  title="An earlier observation still applies to this line"
                >
                  {earlier}
                </span>
              )}
            </div>
          );
        })}
      </pre>
    </div>
  );
}
export function anchorLabel(anchor: Anchor, index?: number) {
  if (anchor.kind === "image" || anchor.kind === "build")
    return index ? `Spot ${index}` : "Selected spot";
  if (anchor.kind === "model") return anchor.label || "Saved view";
  if (anchor.kind === "audio" || anchor.kind === "video")
    return `${Math.floor(anchor.seconds / 60)}:${Math.floor(anchor.seconds % 60)
      .toString()
      .padStart(2, "0")}`;
  if (anchor.kind === "code" || anchor.kind === "text")
    return `Line ${anchor.startLine}${anchor.endLine !== anchor.startLine ? `–${anchor.endLine}` : ""}`;
  return anchor.kind === "file"
    ? anchor.label === "General feedback"
      ? "General observation"
      : anchor.label
    : "Observation";
}

/** The grid that turns an image into animation frames. Left empty, the image is not a spritesheet. */
export function SpriteFields({
  value,
  change,
  expanded = false
}: {
  value: SpriteDraft;
  change: (value: SpriteDraft) => void;
  expanded?: boolean;
}) {
  const fields = (
    <>
      <p className="alloy-muted">
        If this image is a spritesheet, enter its grid so reviewers can step through the frames.
      </p>
      <div className={styles.spriteGrid}>
        <Field label="Columns">
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={64}
            value={value.columns}
            onChange={event => change({ ...value, columns: event.target.value })}
          />
        </Field>
        <Field label="Rows">
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={64}
            value={value.rows}
            onChange={event => change({ ...value, rows: event.target.value })}
          />
        </Field>
        <Field label="Frames per Second">
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={60}
            value={value.fps}
            onChange={event => change({ ...value, fps: event.target.value })}
          />
        </Field>
      </div>
    </>
  );
  return expanded ? (
    <fieldset className={`alloy-stack ${styles.spriteFields}`}>
      <legend>Spritesheet</legend>
      {fields}
    </fieldset>
  ) : (
    <details className="alloy-contribution-context">
      <summary>
        <CaretDown size={18} />
        Spritesheet (Optional)
      </summary>
      {fields}
    </details>
  );
}

/** Where a playable build starts, when that is not index.html at the top of the ZIP. */
export function BuildStartField({
  value,
  change
}: {
  value: string;
  change: (value: string) => void;
}) {
  return (
    <Field
      label="Start Page (Optional)"
      hint="Leave empty when index.html is at the top of the ZIP. Otherwise enter its path, such as web/index.html."
    >
      <input value={value} maxLength={300} onChange={event => change(event.target.value)} />
    </Field>
  );
}

export function VersionCreator({
  artifact,
  latest,
  close,
  done
}: {
  artifact: Artifact;
  latest: ArtifactVersion;
  close: () => void;
  done: () => Promise<void>;
}) {
  const isCurrentTask = useTaskScope(artifact.id);
  const written = !isUploadedKind(artifact.kind),
    rules = isUploadedKind(artifact.kind) ? uploadRules[artifact.kind] : undefined,
    savedSprite = latest.metadata?.sprite;
  const { services } = useApp(),
    [baselineVersion] = useState(artifact.latestVersion),
    [text, setText] = useState(latest.text || ""),
    [notes, setNotes] = useState(""),
    [mediaId, setMediaId] = useState(""),
    [name, setName] = useState(""),
    [sprite, setSprite] = useState<SpriteDraft>(
      savedSprite
        ? {
            columns: String(savedSprite.columns),
            rows: String(savedSprite.rows),
            fps: String(savedSprite.fps)
          }
        : emptySpriteDraft
    ),
    [entryPoint, setEntryPoint] = useState(latest.metadata?.entryPoint || ""),
    action = useAction(),
    upload = useAction();
  const openPicker = useUploadPicker();
  const uploadDestination = `artifact:iteration:${artifact.id}`;
  useUploadDestination<MediaAttachment>(uploadDestination, media => {
    setMediaId(media.id);
    setName(media.name);
  });
  return (
    <section className="alloy-contribution-editor" aria-labelledby="new-iteration-heading">
      <button type="button" className="alloy-back-link" onClick={close}>
        <ArrowLeft size={18} />
        Back to Contribution
      </button>
      <header>
        <h1 id="new-iteration-heading">Add an Iteration</h1>
        <p className="alloy-iteration-contribution-name">{artifact.title}</p>
        <p>Your Contribution · Latest: Iteration {latest.version}</p>
      </header>
      <form
        className="alloy-stack"
        onSubmit={e => {
          e.preventDefault();
          void action.run(async () => {
            if (!written && !mediaId) throw new Error("Upload or choose a file first.");
            const spriteSheet = artifact.kind === "image" ? spriteFromDraft(sprite) : undefined;
            const metadata = {
              ...(spriteSheet ? { sprite: spriteSheet } : {}),
              ...(artifact.kind === "build" && entryPoint.trim()
                ? { entryPoint: entryPoint.trim() }
                : {})
            };
            await alloyApi.version(artifact.id, {
              text: written ? text : undefined,
              mediaId: mediaId || undefined,
              notes,
              expectedVersion: baselineVersion,
              ...(Object.keys(metadata).length ? { metadata } : {})
            });
            if (!isCurrentTask()) return;
            await done();
            if (isCurrentTask()) close();
          });
        }}
      >
        <fieldset className="alloy-stack" disabled={action.pending || upload.pending}>
          <ErrorNotice error={action.error || upload.error} />
          {!action.pending && artifact.latestVersion !== baselineVersion && (
            <p role="status" className="alloy-iteration-conflict">
              A newer iteration is available. Your edits are still here. Return to the contribution
              to review it before publishing.
            </p>
          )}
          {written ? (
            <Field label="Updated Content">
              <textarea
                required
                rows={6}
                className="alloy-iteration-content"
                value={text}
                maxLength={200000}
                onChange={e => setText(e.target.value)}
                spellCheck={artifact.kind !== "code"}
              />
            </Field>
          ) : (
            <Field
              label="Updated File"
              hint={`The first file attaches to this iteration; additional files are saved in My Files. ${rules?.hint || ""}`}
            >
              <UploadDropZone
                buttonClassName="alloy-secondary"
                disabled={upload.pending}
                label="Upload File(s)"
                dropLabel="Drag & drop files here, or"
                onBrowse={() =>
                  openPicker({
                    destination: "Workbench Iteration",
                    accept: rules?.accept,
                    hint: `The first file attaches to this iteration; additional files are saved in My Files. ${rules?.hint || ""}`,
                    choose: files =>
                      selectUploadFiles(upload.run, () =>
                        uploadFiles(files, (file, index) =>
                          services.media.upload(file, {
                            destination:
                              index === 0
                                ? {
                                    key: uploadDestination,
                                    label: "Workbench Iteration",
                                    href: alloyPath(
                                      `/alloy/messages/${artifact.conversationId}?artifact=${encodeURIComponent(artifact.id)}&version=new`
                                    ),
                                    replace: true
                                  }
                                : MY_FILES_DESTINATION
                          })
                        )
                      )
                  })
                }
                onDropFiles={droppedFiles =>
                  openPicker({
                    destination: "Workbench Iteration",
                    accept: rules?.accept,
                    hint: `The first file attaches to this iteration; additional files are saved in My Files. ${rules?.hint || ""}`,
                    initialFiles: droppedFiles,
                    choose: files =>
                      selectUploadFiles(upload.run, () =>
                        uploadFiles(files, (file, index) =>
                          services.media.upload(file, {
                            destination:
                              index === 0
                                ? {
                                    key: uploadDestination,
                                    label: "Workbench Iteration",
                                    href: alloyPath(
                                      `/alloy/messages/${artifact.conversationId}?artifact=${encodeURIComponent(artifact.id)}&version=new`
                                    ),
                                    replace: true
                                  }
                                : MY_FILES_DESTINATION
                          })
                        )
                      )
                  })
                }
              />
            </Field>
          )}
          {name && <p>{name} uploaded</p>}
          {artifact.kind === "image" && (
            <SpriteFields value={sprite} change={setSprite} expanded={!!savedSprite} />
          )}
          {artifact.kind === "build" && (
            <BuildStartField value={entryPoint} change={setEntryPoint} />
          )}
          <Field label="What Changed?">
            <textarea
              value={notes}
              rows={3}
              maxLength={4000}
              onChange={e => setNotes(e.target.value)}
            />
          </Field>
          <p className="alloy-muted">
            Earlier iterations and their observations remain available.
            {!written && ` This contribution holds ${contributionTypeLabel(artifact.kind)} files.`}
          </p>
          <div className="alloy-popover-actions">
            <button type="button" className="alloy-secondary" onClick={close}>
              Cancel
            </button>
            <button className="alloy-primary" disabled={action.pending || upload.pending}>
              Add an Iteration
            </button>
          </div>
        </fieldset>
      </form>
    </section>
  );
}

/** Saves this contribution to the conversation's Anchors under the chosen category. */
export function AnchorContribution({
  conversationId,
  artifactId,
  title
}: {
  conversationId: string;
  artifactId: string;
  title: string;
}) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null),
    [saved, setSaved] = useState("");
  const action = useAction();
  const choose = (kind: "reference" | "decision" | "handoff", label: string) => {
    setAnchor(null);
    setSaved("");
    void action.run(async () => {
      await alloyApi.pin(conversationId, {
        kind,
        title: title.trim().slice(0, 100) || "Contribution",
        body: "",
        artifactId
      });
      setSaved(`Anchored as ${label}.`);
    });
  };
  return (
    <>
      <button
        type="button"
        className="alloy-secondary"
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        disabled={action.pending}
        onClick={event => {
          const trigger = event.currentTarget;
          setAnchor(current => (current ? null : trigger));
        }}
      >
        <AnchorIcon size={18} />
        {action.pending ? "Anchoring…" : "Anchor"}
      </button>
      <ActionPopover
        title="Anchor Contribution"
        anchor={anchor}
        close={() => setAnchor(null)}
        menu
        align="end"
      >
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          onClick={() => choose("reference", "Reference")}
        >
          Anchor as Reference
        </button>
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          onClick={() => choose("decision", "Decision")}
        >
          Anchor as Decision
        </button>
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          onClick={() => choose("handoff", "Handoff")}
        >
          Anchor as Handoff
        </button>
      </ActionPopover>
      {saved && (
        <span className="alloy-form-feedback alloy-anchor-saved" role="status">
          <Check size={16} aria-hidden="true" />
          {saved}
        </span>
      )}
      <ErrorNotice error={action.error} />
    </>
  );
}
