import { useState } from "react";
import { useTask } from "../../app/state";
import { marketFileSize, marketLabel } from "../../components/MarketplaceUI";
import { PackagePreviewToggle } from "../../components/MarketTrust";
import { isZipPackage } from "../../components/PackageExplorer";
import { ErrorBox, Field } from "../../components/ui";
import { UploadDropZone } from "../../components/ui/upload-drop-zone";
import { fileInspectionLabel, fileReady } from "../../domain/file-inspection";
import {
  CODING_AGENTS,
  CODING_ASSISTANT_CATEGORY,
  WINDOWS_VERSIONS,
  type CodingAgent,
  type MarketProductInput,
  type WindowsVersion
} from "../../domain/marketplace";
import { marketplaceServices as market } from "../../services/marketplace";
import { selectUploadFiles, uploadFiles, useUploadPicker } from "../../uploads/hooks";
import { RELEASE_FILE_TYPES } from "../MarketplaceReleaseManager";
import type { MarketProductDetail } from "./helpers";

/** The first deliverable, uploaded from the product form. It saves the draft first when
 * needed, then attaches the file to a v1.0.0 draft release that publishes with the product.
 * Later versions are managed in Releases. */
export function FirstPackage({
  detail,
  category,
  platform,
  productState,
  ensureSaved,
  onChanged,
  openReleases
}: {
  detail?: MarketProductDetail;
  category: MarketProductInput["category"];
  platform: string;
  productState: "finished" | "early-access";
  ensureSaved: () => Promise<string>;
  onChanged: () => Promise<unknown>;
  openReleases: () => void;
}) {
  const openPicker = useUploadPicker(),
    task = useTask();
  const [agent, setAgent] = useState<CodingAgent | "">(""),
    [windows, setWindows] = useState<WindowsVersion[]>([]);
  const releases = detail?.releases || [];
  const live = releases.find(release => release.state === "published");
  const draft = releases.find(release => release.state === "draft");
  const files = (detail?.files || []).filter(
    file => file.releaseId === draft?.id && file.purpose === "full"
  );
  const coding = category === CODING_ASSISTANT_CATEGORY;
  const uploadDisabled =
    task.pending || detail?.uploadAvailable === false || (coding && !agent);
  const pickerConfig = () => ({
    destination: "Deliverable Package · v1.0.0",
    accept: RELEASE_FILE_TYPES,
    hint: "Attached to version 1.0.0, which publishes with the product.",
    choose: (selectedFiles: File[]) =>
      selectUploadFiles(task.run, async () => {
        const productId = await ensureSaved();
        const release =
          draft ||
          (await market.saveRelease(productId, {
            version: "1.0.0",
            revision: 0,
            productState,
            majorVersion: "1",
            changelog: "Initial release.",
            availableAt: null,
            files: [],
            demoFiles: []
          }));
        await uploadFiles(selectedFiles, file =>
          market.upload(
            productId,
            release.id,
            file,
            platform,
            "full",
            undefined,
            coding ? { ...(agent ? { agent } : {}), windows } : undefined
          )
        );
        await onChanged();
      })
  });
  return (
    <div className="market-first-package">
      <h3>Deliverable Package {live ? `(v${live.version})` : "(v1.0.0)"}</h3>
      {live ? (
        <p className="small muted">
          v{live.version} is live.{" "}
          <button className="text-link" type="button" onClick={openReleases}>
            Upload a new version in Releases
          </button>
        </p>
      ) : (
        <>
          <p className="small muted">
            {coding
              ? "Choose the coding agent for each file, then drag and drop or upload your package. Up to 5 GB per release."
              : "The ZIP or download buyers receive. Up to 5 GB per release."}
          </p>
          {coding && (
            <>
              <Field label="Coding Agent" required>
                <select
                  value={agent}
                  onChange={e => setAgent(e.target.value as CodingAgent | "")}
                >
                  <option value="">Choose an Agent</option>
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
            disabled={uploadDisabled}
            label="Upload Package"
            dropLabel="Drag & drop package files here, or"
            onBrowse={() => openPicker(pickerConfig())}
            onDropFiles={droppedFiles =>
              openPicker({ ...pickerConfig(), initialFiles: droppedFiles })
            }
          />
          {coding && !agent && (
            <p className="small muted">Choose a coding agent above before uploading a package.</p>
          )}
          {detail?.uploadAvailable === false && (
            <p className="small muted">Uploads are unavailable right now. Try again shortly.</p>
          )}
          {files.map(file => (
            <div className="market-first-package-file" key={file.id}>
              <div className="market-first-package-file-row">
                <span>
                  {file.name} · {marketFileSize(file.size)} ·{" "}
                  {file.agent && <>{marketLabel(file.agent)} · </>}
                  {file.windows?.map(version => (
                    <span key={version}>{marketLabel(version)} · </span>
                  ))}
                  {fileInspectionLabel(file)}
                </span>
                {draft && detail?.product && (
                  <button
                    type="button"
                    className="text-link"
                    disabled={task.pending}
                    onClick={() =>
                      void task.run(async () => {
                        await market.saveRelease(
                          detail.product.id,
                          {
                            version: draft.version,
                            revision: draft.revision ?? 0,
                            majorVersion: draft.majorVersion,
                            changelog: draft.changelog,
                            availableAt: draft.availableAt,
                            files: draft.files.filter(fileId => fileId !== file.id),
                            demoFiles: draft.demoFiles.filter(fileId => fileId !== file.id)
                          },
                          draft.id
                        );
                        await market.removeFile(file.id);
                        await onChanged();
                      })
                    }
                  >
                    Remove
                  </button>
                )}
              </div>
              {fileReady(file) && isZipPackage(file) && (
                <PackagePreviewToggle
                  fileId={file.id}
                  enabled={file.packagePreview === true}
                  label="Show files & README in Package X-Ray before download"
                  onChanged={() => void onChanged()}
                />
              )}
            </div>
          ))}
          <ErrorBox error={task.error} />
        </>
      )}
    </div>
  );
}
