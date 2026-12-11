import { useEffect, useRef, useState } from "react";
import { useExpansion } from "../app/expansion";
import { useApp, useTask } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { MarketAccess, marketFileSize, marketLabel } from "../components/MarketplaceUI";
import { isZipPackage, PackageExplorer } from "../components/PackageExplorer";
import { PageNavigation } from "../components/PageNavigation";
import { SectionLoader } from "../components/loading/Loaders";
import { Badge, Confirm, ErrorBox, Field } from "../components/ui";
import { UploadDropZone } from "../components/ui/upload-drop-zone";
import {
  fileInspectionLabel,
  fileReady,
  inspectionFailed,
  inspectionNeedsReview
} from "../domain/file-inspection";
import {
  CODING_AGENTS,
  CODING_ASSISTANT_CATEGORY,
  isGameMarketCategory,
  WINDOWS_VERSIONS,
  type CodingAgent,
  type MarketProduct,
  type MarketRelease,
  type WindowsVersion
} from "../domain/marketplace";
import { fileApi } from "../files/api";
import { marketplaceServices as market } from "../services/marketplace";
import { selectUploadFiles, uploadFiles, useUploadPicker } from "../uploads/hooks";
import { localDateTime } from "./MarketplaceStoreManagement";
import { PackagePreviewToggle } from "../components/MarketTrust";
import { ShareToAlloyModal, type ShareItem } from "../components/ShareToAlloyModal";

/** File types a downloadable release accepts. */
export const RELEASE_FILE_TYPES =
  ".zip,.exe,.msi,.dmg,.pkg,.appimage,.deb,.rpm,.apk,.aab,.wasm,.json,.txt,.md,.pdf,.png,.jpg,.jpeg,.webp,.gif,.svg,.blend,.fbx,.gltf,.glb,.obj,.wav,.mp3,.ogg,.flac,.mp4,.webm,.js,.ts,.py,.unitypackage,.godot,.pck,.cs,.cpp,.h,.uplugin,.uproject,.csv,.yaml,.yml,.toml,.html,.css";

export function ReleaseManager({
  product,
  detail: initialDetail,
  onSaved,
  onPendingChange
}: {
  product: MarketProduct;
  detail: Awaited<ReturnType<typeof market.product>>;
  onSaved: () => Promise<void>;
  onPendingChange: (pending: boolean) => void;
}) {
  const openPicker = useUploadPicker();
  const { toast } = useApp();
  const formRef = useRef<HTMLFormElement>(null);
  const [releasePage, setReleasePage] = useState(1),
    [filePage, setFilePage] = useState(1),
    [list, setList] = useState<"releases" | "files">("releases"),
    [replacePrevious, setReplacePrevious] = useState(true);
  const [publicationConflict, setPublicationConflict] = useState(false);
  // A new version of a live listing, once published, is offered as a post on Alloy Home.
  const [shared, setShared] = useState<ShareItem>();
  const task = useTask(),
    [release, setRelease] = useState<MarketRelease>(),
    [version, setVersion] = useState(""),
    [major, setMajor] = useState("1"),
    [notes, setNotes] = useState(""),
    [when, setWhen] = useState(""),
    [targetState, setTargetState] = useState<"finished" | "early-access">(
      product.releaseState === "early-access" ? "early-access" : "finished"
    ),
    [platform, setPlatform] = useState(product.platforms[0] || "Windows"),
    [purpose, setPurpose] = useState<"full" | "demo">("full"),
    [agent, setAgent] = useState<CodingAgent | "">(""),
    [windows, setWindows] = useState<WindowsVersion[]>([]),
    [confirm, setConfirm] = useState<{
      id: string;
      scheduled: boolean;
      expectedRevision: number;
    }>(),
    [preview, setPreview] = useState<{
      id: string;
      name: string;
      purpose: string;
    }>(),
    [explore, setExplore] = useState<{ id: string; name: string }>();
  const coding = product.category === CODING_ASSISTANT_CATEGORY;
  useEffect(() => {
    onPendingChange(task.pending);
  }, [task.pending, onPendingChange]);
  const details = useExpansion(
    `market-release-manager:${product.id}:${release?.id || ""}:${releasePage}:${filePage}:${list}`,
    () =>
      market.product(product.id, true, {
        collection: list,
        page: list === "files" ? filePage : releasePage,
        pageSize: 20,
        targetId: release?.id
      }),
    { enabled: !!release || releasePage > 1 }
  );
  const detail = details.data || initialDetail;
  const loadedRelease =
    detail.selectedRelease || detail.releases.find(item => item.id === release?.id);
  const selected =
    release &&
    (!loadedRelease ||
      (loadedRelease.id === release.id && (release.revision ?? 0) > (loadedRelease.revision ?? 0)))
      ? release
      : loadedRelease || release;
  const files = detail.files?.filter(file => file.releaseId === selected?.id) || [];
  const hasLiveRelease = detail.releases.some(
    item => item.state === "published" && !item.replacedByReleaseId
  );
  const editableDraft = !selected || selected.state === "draft";
  // A new release of a rated game asks whether the content changed in a way that affects the rating.
  const asksRating =
    isGameMarketCategory(product.category) && !!product.contentRating?.answeredAt && hasLiveRelease;
  const [ratingChange, setRatingChange] = useState<"" | "yes" | "no">("");
  const [discardRelease, setDiscardRelease] = useState<{
    next?: MarketRelease;
  }>();
  const releaseDirty =
    version !== (release?.version || "") ||
    major !== (release?.majorVersion || "1") ||
    notes !== (release?.changelog || "") ||
    when !== (release?.availableAt ? localDateTime(release.availableAt) : "") ||
    targetState !==
      (release?.productState ||
        (product.releaseState === "early-access" ? "early-access" : "finished"));
  const saveCurrentDraft = async () => {
    if (!formRef.current?.reportValidity())
      throw new Error("Enter a Version and Changelog (at least 10 characters) first.");
    const r = await market.saveRelease(
      product.id,
      {
        version,
        revision: selected?.revision ?? 0,
        productState: targetState,
        majorVersion: major,
        changelog: notes,
        availableAt: when ? new Date(when).toISOString() : null,
        files: selected?.files || [],
        demoFiles: selected?.demoFiles || []
      },
      selected?.state === "draft" ? selected.id : undefined
    );
    setRelease(r);
    await onSaved();
    return r;
  };
  const ensureDraftRelease = async () => {
    if (selected?.state === "draft" && !releaseDirty) return selected;
    return saveCurrentDraft();
  };
  const chooseRelease = (next?: MarketRelease) => {
    setFilePage(1);
    setList("files");
    setRelease(next);
    setVersion(next?.version || "");
    setMajor(next?.majorVersion || "1");
    setNotes(next?.changelog || "");
    setWhen(next?.availableAt ? localDateTime(next.availableAt) : "");
    setTargetState(
      next?.productState || (product.releaseState === "early-access" ? "early-access" : "finished")
    );
  };
  const requestRelease = (next?: MarketRelease) =>
    releaseDirty ? setDiscardRelease({ next }) : chooseRelease(next);
  useEffect(() => {
    const guard = (event: BeforeUnloadEvent) => {
      if (releaseDirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [releaseDirty]);
  return (
    <section className="commerce-release-layout">
      <div className="commerce-release-main">
        <h2>Releases & Files</h2>
        <p className="muted">Manage the next release, upload its files, and keep a changelog.</p>
        <ErrorBox error={details.error} />
        {publicationConflict && (
          <div className="notice" role="status">
            <p>
              This release was updated elsewhere before you published. Your unsaved edits are still
              here. Reload the latest version, review the files, and try publishing or scheduling
              again.
            </p>
            <button
              className="button subtle"
              disabled={task.pending}
              onClick={() =>
                void task.run(async () => {
                  await details.refresh();
                  await onSaved();
                  setPublicationConflict(false);
                })
              }
            >
              Reload Saved Release for Review
            </button>
          </div>
        )}
        {details.error && (
          <button type="button" className="text-link" onClick={() => void details.refresh()}>
            Retry Release Details
          </button>
        )}
        <Field label="Release">
          <select
            value={release?.id || ""}
            onChange={event =>
              requestRelease(detail.releases.find(item => item.id === event.target.value))
            }
          >
            <option value="">New Draft Release</option>
            {detail.releases.map(item => (
              <option key={item.id} value={item.id}>
                {item.replacedByReleaseId ? "Replaced" : marketLabel(item.state)} v{item.version}
              </option>
            ))}
          </select>
        </Field>
        <p className="small muted">Published releases can't be edited.</p>
        {detail.pages?.releases && (
          <PageNavigation
            {...detail.pages.releases}
            pending={details.loading}
            onPage={value => {
              setList("releases");
              setReleasePage(value);
            }}
            label="Release Pages"
          />
        )}
        <form
          ref={formRef}
          id="market-release-form"
          className="form-stack"
          onSubmit={e => {
            e.preventDefault();
            if (task.pending || (selected && selected.state !== "draft")) return;
            void task.run(async () => {
              await saveCurrentDraft();
            }, "Release Saved");
          }}
        >
          {selected && selected.state !== "draft" && (
            <p className="info-box">
              This release is already published and can't be edited. Select New Draft Release to
              create a new version.
            </p>
          )}
          <fieldset
            className="commerce-release-fields"
            disabled={!!selected && selected.state !== "draft"}
          >
            <div className="form-grid">
              <Field label="Version" required>
                <input
                  value={version}
                  required
                  maxLength={40}
                  onChange={e => setVersion(e.target.value)}
                />
              </Field>
              <Field label="Major Version" required>
                <input
                  value={major}
                  required
                  maxLength={30}
                  onChange={e => setMajor(e.target.value)}
                />
              </Field>
              <Field label="Scheduled Availability">
                <input type="datetime-local" value={when} onChange={e => setWhen(e.target.value)} />
              </Field>
              <Field label="Product State After Release">
                <select
                  value={targetState}
                  onChange={e => setTargetState(e.target.value as "finished" | "early-access")}
                >
                  <option value="finished">Finished</option>
                  <option value="early-access">Early Access · Usable Build</option>
                </select>
              </Field>
            </div>
            <Field label="Changelog" required>
              <textarea
                value={notes}
                minLength={10}
                maxLength={5000}
                required
                onChange={e => setNotes(e.target.value)}
              />
            </Field>
          </fieldset>
        </form>
        {editableDraft && (
          <>
            <h3>Upload Release Files</h3>
            <p className="small muted">
              5 GB Total per Downloadable Release
            </p>
            <div className={`commerce-upload-controls${coding ? " commerce-upload-coding" : ""}`}>
              <Field label="Platform">
                <input
                  value={platform}
                  maxLength={60}
                  onChange={e => setPlatform(e.target.value)}
                />
              </Field>
              <Field label="File Purpose">
                <select
                  value={purpose}
                  onChange={e => setPurpose(e.target.value as typeof purpose)}
                >
                  <option value="full">Full Product Download</option>
                  <option value="demo">Optional Demo</option>
                </select>
              </Field>
              {coding && (
                <>
                  <Field label="Coding Agent" required={purpose === "full"}>
                    <select
                      value={agent}
                      onChange={e => setAgent(e.target.value as CodingAgent | "")}
                    >
                      <option value="">
                        {purpose === "full" ? "Choose an Agent" : "Not Agent-Specific"}
                      </option>
                      {CODING_AGENTS.map(item => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <fieldset className="commerce-windows-choice">
                    <legend>Supported Windows Versions</legend>
                    {WINDOWS_VERSIONS.map(item => (
                      <label className="checkbox-label" key={item.value}>
                        <input
                          type="checkbox"
                          checked={windows.includes(item.value)}
                          onChange={e =>
                            setWindows(current =>
                              e.target.checked
                                ? [...current, item.value]
                                : current.filter(value => value !== item.value)
                            )
                          }
                        />
                        {item.label}
                      </label>
                    ))}
                  </fieldset>
                </>
              )}
              <UploadDropZone
                label="Upload File(s)"
                dropLabel="Drag & drop release files here, or"
                disabled={
                  task.pending ||
                  !detail.uploadAvailable ||
                  (coding && purpose === "full" && !agent)
                }
                onBrowse={() =>
                  openPicker({
                    destination: `${product.title} · ${platform} · ${purpose === "demo" ? "Demo" : "Release Files"}`,
                    accept: RELEASE_FILE_TYPES,
                    hint: "Files are added to this release for the selected platform and purpose.",
                    choose: uploadedFiles =>
                      selectUploadFiles(task.run, async () => {
                        const target = await ensureDraftRelease();
                        await uploadFiles(uploadedFiles, file =>
                          market.upload(
                            product.id,
                            target.id,
                            file,
                            platform,
                            purpose,
                            undefined,
                            coding ? { ...(agent ? { agent } : {}), windows } : undefined
                          )
                        );
                        await details.refresh();
                        await onSaved();
                      })
                  })
                }
                onDropFiles={droppedFiles =>
                  openPicker({
                    destination: `${product.title} · ${platform} · ${purpose === "demo" ? "Demo" : "Release Files"}`,
                    accept: RELEASE_FILE_TYPES,
                    hint: "Files are added to this release for the selected platform and purpose.",
                    initialFiles: droppedFiles,
                    choose: uploadedFiles =>
                      selectUploadFiles(task.run, async () => {
                        const target = await ensureDraftRelease();
                        await uploadFiles(uploadedFiles, file =>
                          market.upload(
                            product.id,
                            target.id,
                            file,
                            platform,
                            purpose,
                            undefined,
                            coding ? { ...(agent ? { agent } : {}), windows } : undefined
                          )
                        );
                        await details.refresh();
                        await onSaved();
                      })
                  })
                }
              />
            </div>
            {coding && purpose === "full" && !agent && (
              <p className="small muted">Choose a coding agent above before uploading files.</p>
            )}
            {!selected && (
              <p className="small muted">
                Enter a Version and Changelog above, then drag and drop or upload your files. Your
                draft release saves automatically on upload.
              </p>
            )}
            {detail.inspectionAvailable === false && (
              <p className="info-box">
                File inspection is currently unavailable. Uploads remain private until inspection
                completes; retry failed inspections from My Files.
              </p>
            )}
            {files.map(file => (
              <article className="market-file" key={file.id}>
                <div className="market-file-info">
                  <h4>{file.name}</h4>
                  <p>
                    {marketFileSize(file.size)} · {file.platform} ·{" "}
                    {file.agent && <>{marketLabel(file.agent)} · </>}
                    {file.windows?.map(version => (
                      <span key={version}>{marketLabel(version)} · </span>
                    ))}
                    {file.purpose === "demo" ? "Demo" : "Full Product"}
                  </p>
                </div>
                <Badge>{fileInspectionLabel(file)}</Badge>
                <div className="actions">
                  {inspectionFailed(file) && (
                    <button
                      type="button"
                      className="text-link"
                      disabled={task.pending}
                      onClick={() =>
                        void task.run(async () => {
                          await fileApi.retryInspection({ source: "market", id: file.id });
                          await details.refresh();
                        })
                      }
                    >
                      Retry Inspection
                    </button>
                  )}
                  {inspectionNeedsReview(file) && (
                    <Link className="text-link" to="/help" target="_blank" rel="noopener noreferrer">
                      Help &amp; Support
                    </Link>
                  )}
                  {fileReady(file) && (
                    <button className="text-link" onClick={() => setPreview(file)}>
                      Download
                    </button>
                  )}
                  {fileReady(file) && isZipPackage(file) && (
                    <button className="text-link" onClick={() => setExplore(file)}>
                      Explore Contents
                    </button>
                  )}
                  {selected && (
                    <button
                      className="text-link"
                      disabled={task.pending}
                      onClick={() =>
                        void task.run(async () => {
                          const r = await market.saveRelease(
                            product.id,
                            {
                              version: selected.version,
                              revision: selected.revision ?? 0,
                              majorVersion: selected.majorVersion,
                              changelog: selected.changelog,
                              availableAt: selected.availableAt,
                              files: selected.files.filter(id => id !== file.id),
                              demoFiles: selected.demoFiles.filter(id => id !== file.id)
                            },
                            selected.id
                          );
                          await market.removeFile(file.id);
                          setRelease(r);
                          await onSaved();
                        })
                      }
                    >
                      Remove from Draft
                    </button>
                  )}
                </div>
                {(file.validationError || file.scan?.reason) && (
                  <p className="error-box">{file.validationError || file.scan?.reason}</p>
                )}
              </article>
            ))}
            {hasLiveRelease && (
              <fieldset className="form-stack">
                <legend>Previous Releases</legend>
                <div className="market-pricing-cards" role="radiogroup" aria-label="Previous Releases">
                  <label className="market-pricing-card" data-selected={replacePrevious}>
                    <input
                      type="radio"
                      name="replace-previous"
                      checked={replacePrevious}
                      onChange={() => setReplacePrevious(true)}
                    />
                    <strong>Replace Previous Release</strong>
                    <span>
                      Frees old release files from your storage limit. Existing buyers keep access
                      to any downloads included with their purchase.
                    </span>
                  </label>
                  <label className="market-pricing-card" data-selected={!replacePrevious}>
                    <input
                      type="radio"
                      name="replace-previous"
                      checked={!replacePrevious}
                      onChange={() => setReplacePrevious(false)}
                    />
                    <strong>Keep Both Available</strong>
                    <span>
                      Keep earlier releases downloadable on your product page alongside this version.
                      Public files count toward your storage limit.
                    </span>
                  </label>
                </div>
              </fieldset>
            )}
            {selected && (
              <div className="actions">
                <button
                  className="button subtle"
                  disabled={task.pending}
                  onClick={() =>
                    void task.run(async () => {
                      await details.refresh();
                      await onSaved();
                    })
                  }
                >
                  Refresh Validation
                </button>
                {asksRating && (
                  <fieldset className="market-rating-check">
                    <legend>Did the content change in a way that affects the rating?</legend>
                    <label className="checkbox-label">
                      <input type="radio" name="release-rating-change" checked={ratingChange === "no"} onChange={() => setRatingChange("no")} />
                      <span>No</span>
                    </label>
                    <label className="checkbox-label">
                      <input type="radio" name="release-rating-change" checked={ratingChange === "yes"} onChange={() => setRatingChange("yes")} />
                      <span>Yes</span>
                    </label>
                    {ratingChange === "yes" && (
                      <p className="small muted">
                        Answer the <a href="#rating">rating questions</a> again and apply the new rating, then publish.
                      </p>
                    )}
                  </fieldset>
                )}
                <button
                  className="button"
                  disabled={task.pending || publicationConflict || !selected.files.length || (asksRating && !ratingChange)}
                  onClick={() =>
                    setConfirm({
                      id: selected.id,
                      expectedRevision: selected.revision ?? 0,
                      scheduled:
                        !!selected.availableAt && Date.parse(selected.availableAt) > Date.now()
                    })
                  }
                >
                  {selected.availableAt && Date.parse(selected.availableAt) > Date.now()
                    ? "Schedule Release"
                    : "Publish Full Release"}
                </button>
              </div>
            )}
          </>
        )}
        {selected && selected.state !== "draft" && (
          <section className="commerce-published-files">
            <h3>Release Files</h3>
            {details.loading && <SectionLoader label="Loading release files…" />}
            {!details.loading &&
              !details.error &&
              details.data &&
              (files.length ? (
                files.map(file => (
                  <article className="market-file" key={file.id}>
                    <div className="market-file-info">
                      <h4>{file.name}</h4>
                      <p>
                        {file.platform} · {marketFileSize(file.size)}
                      </p>
                    </div>
                    <Badge>{fileInspectionLabel(file)}</Badge>
                    <div className="actions">
                      {fileReady(file) && (
                        <button className="text-link" onClick={() => setPreview(file)}>
                          Download
                        </button>
                      )}
                      {fileReady(file) && isZipPackage(file) && (
                        <button className="text-link" onClick={() => setExplore(file)}>
                          Explore Contents
                        </button>
                      )}
                      {fileReady(file) && isZipPackage(file) && file.purpose === "full" && (
                        <PackagePreviewToggle
                          fileId={file.id}
                          enabled={file.packagePreview === true}
                          onChanged={() => void details.refresh()}
                        />
                      )}
                    </div>
                  </article>
                ))
              ) : (
                <p>No files in this release.</p>
              ))}
          </section>
        )}
        {selected && detail.pages?.files && (
          <PageNavigation
            {...detail.pages.files}
            pending={details.loading}
            onPage={value => {
              setList("files");
              setFilePage(value);
            }}
            label="Release File Pages"
          />
        )}
        <ErrorBox error={task.error} />
        <footer className="commerce-editor-footer">
          <span className="small muted" role="status">
            {releaseDirty
              ? "Unsaved Changes"
              : release
                ? "Saved Release Details"
                : "New Release Not Saved"}
          </span>
          <button
            className="button subtle"
            type="button"
            disabled={!releaseDirty || task.pending}
            onClick={() => setDiscardRelease({ next: release })}
          >
            Discard Changes
          </button>
          <button
            className="button"
            form="market-release-form"
            disabled={task.pending || (!!selected && selected.state !== "draft")}
          >
            Save Draft Release
          </button>
        </footer>
        {discardRelease && (
          <Confirm
            title="Discard Release Changes?"
            body="Unsaved version details will be discarded. Uploaded files and previously saved releases remain unchanged."
            confirmLabel="Discard Changes"
            onClose={() => setDiscardRelease(undefined)}
            onConfirm={async () => {
              chooseRelease(discardRelease.next);
              setDiscardRelease(undefined);
            }}
          />
        )}
        {confirm && (
          <Confirm
            title={confirm.scheduled ? "Schedule This Release?" : "Publish This Full Release?"}
            body={
              product.releaseState === "preorder"
                ? "This release must include the full product you promised, not a demo or placeholder. Publishing it will start charging preorder buyers."
                : "Approved files will become available to buyers whose purchase includes this update."
            }
            confirmLabel={confirm.scheduled ? "Schedule Release" : "Publish Full Release"}
            onClose={() => setConfirm(undefined)}
            onConfirm={async () => {
              try {
                let releaseId = confirm.id;
                let expectedRevision = confirm.expectedRevision;
                if (releaseDirty && selected?.state === "draft") {
                  const saved = await saveCurrentDraft();
                  releaseId = saved.id;
                  expectedRevision = saved.revision ?? 0;
                }
                await market.publishRelease(
                  releaseId,
                  confirm.scheduled,
                  expectedRevision,
                  hasLiveRelease ? replacePrevious : false,
                  asksRating ? ratingChange === "yes" : undefined
                );
                toast?.(confirm.scheduled ? "Release Scheduled" : "Release Published");
                if (!confirm.scheduled && product.state === "published")
                  setShared({ kind: "product", id: product.id, title: product.title, version: version || selected?.version });
              } catch (error) {
                if ((error as { code?: string }).code === "CONFLICT") setPublicationConflict(true);
                throw error;
              }
              await onSaved();
            }}
          />
        )}
        {shared && <ShareToAlloyModal item={shared} onClose={() => setShared(undefined)} />}
        {preview && (
          <MarketAccess
            file={preview}
            paid={false}
            preview
            onClose={() => setPreview(undefined)}
          />
        )}
        {explore && (
          <PackageExplorer
            file={explore}
            paid={false}
            preview
            onClose={() => setExplore(undefined)}
          />
        )}
      </div>
    </section>
  );
}
