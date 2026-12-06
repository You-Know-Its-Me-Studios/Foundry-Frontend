import { useState } from "react";
import { Cube, GridFour, Trash, Waveform } from "@/components/icons";
import type {
  InteractivePreviewKind,
  MarketInteractivePreview
} from "../domain/marketplace";
import { Link } from "./ApplicationNavigation";
import { altFromFilename } from "./MarketplacePreviewEditor";
import { Field } from "./ui";
import { UploadField } from "./ui/upload-field";
import "./InteractiveAssetPreview.css";

const KIND_CONFIG: Record<
  InteractivePreviewKind,
  {
    label: string;
    mimes: readonly string[];
    extensions: readonly string[];
    formatsLabel: string;
    help: string;
  }
> = {
  model: {
    label: "3D Model Turntable",
    mimes: ["model/gltf-binary", "model/gltf+json"],
    extensions: [".glb", ".gltf"],
    formatsLabel: "GLB or self-contained glTF 3D model",
    help: "Buyers can orbit, zoom, inspect wireframe topology, and play embedded animation clips."
  },
  audio: {
    label: "Audio & Loop Player",
    mimes: ["audio/mpeg", "audio/wav", "audio/ogg", "audio/mp4", "audio/webm"],
    extensions: [".mp3", ".wav", ".ogg", ".oga", ".opus", ".m4a", ".webm"],
    formatsLabel: "MP3, WAV, OGG, M4A, or WebM audio",
    help: "Buyers can scrub the waveform, test seamless looping, and audition pitch/speed variations."
  },
  texture: {
    label: "Texture & Sprite Inspector",
    mimes: ["image/png", "image/jpeg", "image/webp", "image/gif"],
    extensions: [".png", ".jpg", ".jpeg", ".webp", ".gif"],
    formatsLabel: "PNG, JPEG, WebP, or GIF image",
    help: "Buyers can test 1×1 to 4×4 seamless tiling, pan seam boundaries, or animate sprite sheets."
  }
};

function kindIcon(kind: InteractivePreviewKind) {
  if (kind === "model") return <Cube size={15} aria-hidden="true" />;
  if (kind === "audio") return <Waveform size={15} aria-hidden="true" />;
  return <GridFour size={15} aria-hidden="true" />;
}

export function InteractivePreviewEditor({
  value,
  onChange,
  destinationKey,
  enabled
}: {
  value: MarketInteractivePreview[];
  onChange: (next: MarketInteractivePreview[]) => void;
  destinationKey: string;
  enabled: boolean;
}) {
  const [kind, setKind] = useState<InteractivePreviewKind>("model");
  const [notice, setNotice] = useState("");
  const [uploadNonce, setUploadNonce] = useState(0);
  const current = KIND_CONFIG[kind];

  const updateItem = (id: string, patch: Partial<MarketInteractivePreview>) => {
    onChange(value.map(item => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeItem = (id: string) => {
    setNotice("");
    onChange(value.filter(item => item.id !== id));
  };

  const moveItem = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= value.length) return;
    const next = [...value];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onChange(next);
  };

  return (
    <section
      className="interactive-preview-editor"
      aria-labelledby="interactive-preview-editor-heading"
    >
      <div>
        <h3 id="interactive-preview-editor-heading">Try-in-Browser Asset Previews</h3>
        <p className="small muted">
          {value.length} / 6 interactive previews. Let buyers orbit 3D models, audition looping
          audio with waveforms, or inspect tileable textures and sprite sheets before purchasing.
          Every uploaded preview passes Foundry&apos;s automated file inspection.
        </p>
      </div>

      {!enabled && (
        <p className="info-box" role="status">
          Try-in-Browser asset previews are included with Creator and Studio.{" "}
          <Link className="text-link" to="/pricing?feature=interactive-previews">
            Compare plans
          </Link>
          {value.length > 0 ? " Your existing previews remain intact or can be removed below." : ""}
        </p>
      )}

      {value.length > 0 && (
        <ul className="interactive-preview-editor-list" aria-label="Attached Interactive Previews">
          {value.map((item, index) => (
            <li key={item.id} className="interactive-preview-editor-item">
              <div className="interactive-preview-editor-item-head">
                <span className="interactive-preview-editor-badge">
                  {kindIcon(item.kind)}
                  {KIND_CONFIG[item.kind].label}
                </span>
                <div className="actions">
                  {value.length > 1 && enabled && (
                    <>
                      <button
                        type="button"
                        className="button subtle small"
                        disabled={index === 0}
                        onClick={() => moveItem(index, -1)}
                      >
                        Move Up
                      </button>
                      <button
                        type="button"
                        className="button subtle small"
                        disabled={index === value.length - 1}
                        onClick={() => moveItem(index, 1)}
                      >
                        Move Down
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="button subtle small"
                    onClick={() => removeItem(item.id)}
                  >
                    <Trash size={14} />
                    Remove
                  </button>
                </div>
              </div>

              <Field label="Preview Label" required>
                <input
                  value={item.title}
                  maxLength={120}
                  required
                  disabled={!enabled}
                  onChange={e => updateItem(item.id, { title: e.target.value })}
                />
              </Field>

              {item.kind === "audio" && (
                <div className="interactive-preview-editor-options">
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      disabled={!enabled}
                      checked={Boolean(item.loop)}
                      onChange={e => updateItem(item.id, { loop: e.target.checked })}
                    />
                    Start with seamless loop enabled
                  </label>
                </div>
              )}

              {item.kind === "texture" && (
                <div className="interactive-preview-editor-options">
                  <label className="interactive-sprite-field">
                    <span>Default Mode</span>
                    <select
                      disabled={!enabled}
                      value={item.tileMode || "tile"}
                      onChange={e => {
                        const nextMode = e.target.value as "tile" | "sprite";
                        updateItem(
                          item.id,
                          nextMode === "tile"
                            ? {
                                tileMode: "tile",
                                spriteCols: undefined,
                                spriteRows: undefined,
                                spriteFps: undefined
                              }
                            : { tileMode: "sprite" }
                        );
                      }}
                    >
                      <option value="tile">Seamless Tiling</option>
                      <option value="sprite">Sprite Sheet</option>
                    </select>
                  </label>
                  <label className="checkbox-label">
                    <input
                      type="checkbox"
                      disabled={!enabled}
                      checked={Boolean(item.pixelated)}
                      onChange={e => updateItem(item.id, { pixelated: e.target.checked })}
                    />
                    Crisp pixel-art filtering
                  </label>
                  {(item.tileMode || "tile") === "sprite" && (
                    <>
                      <label className="interactive-sprite-field">
                        <span>Cols</span>
                        <input
                          type="number"
                          min={1}
                          max={64}
                          step={1}
                          disabled={!enabled}
                          value={item.spriteCols ?? 4}
                          onChange={e =>
                            updateItem(item.id, {
                              spriteCols: Math.max(
                                1,
                                Math.min(64, Math.round(Number(e.target.value) || 1))
                              )
                            })
                          }
                        />
                      </label>
                      <label className="interactive-sprite-field">
                        <span>Rows</span>
                        <input
                          type="number"
                          min={1}
                          max={64}
                          step={1}
                          disabled={!enabled}
                          value={item.spriteRows ?? 1}
                          onChange={e =>
                            updateItem(item.id, {
                              spriteRows: Math.max(
                                1,
                                Math.min(64, Math.round(Number(e.target.value) || 1))
                              )
                            })
                          }
                        />
                      </label>
                      <label className="interactive-sprite-field">
                        <span>FPS</span>
                        <input
                          type="number"
                          min={1}
                          max={60}
                          step={1}
                          disabled={!enabled}
                          value={item.spriteFps ?? 10}
                          onChange={e =>
                            updateItem(item.id, {
                              spriteFps: Math.max(
                                1,
                                Math.min(60, Math.round(Number(e.target.value) || 1))
                              )
                            })
                          }
                        />
                      </label>
                    </>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {enabled && value.length < 6 && (
        <div className="interactive-preview-editor-add">
          <div className="interactive-preview-pill-group" role="group" aria-label="New Preview Type">
            {(["model", "audio", "texture"] as const).map(option => (
              <button
                key={option}
                type="button"
                aria-pressed={kind === option}
                onClick={() => {
                  setKind(option);
                  setNotice("");
                }}
              >
                {KIND_CONFIG[option].label}
              </button>
            ))}
          </div>
          <p className="small muted">{current.help}</p>
          <UploadField
            key={`interactive-upload:${kind}:${uploadNonce}`}
            label={`Add ${current.label}`}
            single
            customMimes={current.mimes}
            customExtensions={current.extensions}
            customFormatsLabel={current.formatsLabel}
            destinationKey={`${destinationKey}:interactive:${kind}:${uploadNonce}`}
            onStored={(mediaId, name) => {
              if (value.some(item => item.mediaId === mediaId)) {
                setNotice("This file is already attached as an interactive preview.");
                return;
              }
              if (value.length >= 6) {
                setNotice("You can attach up to 6 interactive previews per product.");
                return;
              }
              const nextItem: MarketInteractivePreview = {
                id: `ip_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`,
                kind,
                mediaId,
                title: altFromFilename(name, value.length + 1).slice(0, 120),
                ...(kind === "audio" ? { loop: true } : {}),
                ...(kind === "texture" ? { tileMode: "tile" as const, pixelated: false } : {})
              };
              setNotice("");
              setUploadNonce(n => n + 1);
              onChange([...value, nextItem]);
            }}
          />
          {notice && <p role="status">{notice}</p>}
        </div>
      )}
    </section>
  );
}
