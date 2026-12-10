import { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowsClockwise, Cube, Plus, Sparkle, Trash } from "@/components/icons";
import { useNavigate } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { Field, PageHead } from "../components/ui";
import {
  CARD_FIELDS,
  MAX_CARD_LINKS,
  type BusinessCardSettings as CardSettings,
  type CardCanvasLayout,
  type CardField,
  type RecipientBusinessCard
} from "../services/businessCard";
import { BusinessCardView } from "./BusinessCardView";
import { CanvasCardStudio, type CanvasStudioHandle } from "./CanvasCardStudio";
import { Card3DPreviewModal } from "./Card3DPreviewModal";
import { normalizeCardTemplate, type StarterCardTemplate } from "./CardArt";
import {
  buildBackTemplateJson,
  buildFrontTemplateJson,
  getPreset,
  type CardOrientation
} from "./cardTemplates";
import "../pages/foundry-workspace.css";
import "../pages/foundry-settings.css";
import "../styles/toolkit-primitives.css";
import styles from "./BusinessCardSettings.module.css";

// Shared localStorage key with Authentication.tsx and BusinessCardSettings.tsx.
const GUEST_CARD_DRAFT_KEY = "foundry:guest-business-card-draft:v1";

type GuestDraftCard = Pick<CardSettings, "template" | "name" | "fields" | "links" | "canvasLayout">;

type StoredGuestCardDraft = {
  version: 1;
  savedAt: number;
  card: GuestDraftCard;
};

const FIELD_COPY: Record<CardField, { label: string; type: string; autoComplete: string; placeholder?: string }> = {
  title: { label: "Job Title", type: "text", autoComplete: "organization-title", placeholder: "Indie Game Designer" },
  company: { label: "Company or Studio", type: "text", autoComplete: "organization", placeholder: "Northstar Interactive" },
  email: { label: "Business Email", type: "email", autoComplete: "email", placeholder: "you@studio.com" },
  phone: { label: "Phone Number", type: "tel", autoComplete: "tel", placeholder: "+1 (555) 010-2040" },
  website: { label: "Website", type: "url", autoComplete: "url", placeholder: "https://yourstudio.com" }
};

const EMPTY_GUEST_CARD: GuestDraftCard = {
  template: "obsidian-press",
  name: "",
  fields: {
    title: { value: "", include: false },
    company: { value: "", include: false },
    email: { value: "", include: false },
    phone: { value: "", include: false },
    website: { value: "", include: false }
  },
  links: []
};

// Visual sample shown on the canvas before a visitor enters their own details.
// Never written to storage or persisted onto a signed-up user's card.
const DEMO_PREVIEW_CARD: Omit<RecipientBusinessCard, "template"> = {
  name: "Alex Rivera",
  title: "Indie Game Designer",
  company: "Northstar Interactive",
  website: "https://northstar.studio",
  photo: false,
  links: []
};

const DEMO_EMAILS = new Set(["alex@northstar.studio"]);
const DEMO_URLS = new Set(["https://northstar.studio", "http://northstar.studio", "northstar.studio"]);

const isDemoEmail = (value: string) => DEMO_EMAILS.has(value.trim().toLowerCase());
const isDemoUrl = (value: string) => DEMO_URLS.has(value.trim().toLowerCase().replace(/\/+$/, ""));

function hasUserDetails(card: GuestDraftCard): boolean {
  if (card.name.trim()) return true;
  if (CARD_FIELDS.some(field => card.fields[field].value.trim().length > 0)) return true;
  if (card.links.some(link => link.label.trim().length > 0 || link.url.trim().length > 0)) return true;
  return false;
}

function sanitizeGuestDraft(card: GuestDraftCard): GuestDraftCard {
  const fields = { ...EMPTY_GUEST_CARD.fields };
  for (const field of CARD_FIELDS) {
    const incoming = card.fields[field];
    const value = incoming?.value ?? "";
    const stripped =
      (field === "email" && isDemoEmail(value)) || (field === "website" && isDemoUrl(value))
        ? ""
        : value;
    fields[field] = {
      value: stripped,
      include: Boolean(incoming?.include && stripped.trim())
    };
  }
  const links = card.links
    .slice(0, MAX_CARD_LINKS)
    .filter(link => !isDemoUrl(link.url));
  return {
    ...card,
    fields,
    links
  };
}

const withScheme = (value: string) => {
  const trimmed = value.trim();
  return trimmed && !/^[a-z][a-z\d+.-]*:/i.test(trimmed) ? `https://${trimmed}` : trimmed;
};

function readInitialGuestCard(): { card: GuestDraftCard; restoredFromStorage: boolean } {
  try {
    const raw =
      window.localStorage.getItem(GUEST_CARD_DRAFT_KEY) ||
      window.sessionStorage.getItem(GUEST_CARD_DRAFT_KEY);
    if (!raw) return { card: EMPTY_GUEST_CARD, restoredFromStorage: false };
    const parsed = JSON.parse(raw) as Partial<StoredGuestCardDraft>;
    if (parsed?.version !== 1 || !parsed.card || typeof parsed.card !== "object") {
      return { card: EMPTY_GUEST_CARD, restoredFromStorage: false };
    }
    const card = parsed.card;
    const fields = { ...EMPTY_GUEST_CARD.fields };
    for (const field of CARD_FIELDS) {
      const incoming = card.fields?.[field];
      if (incoming && typeof incoming.value === "string") {
        fields[field] = {
          value: incoming.value,
          include: Boolean(incoming.include && incoming.value.trim())
        };
      }
    }
    const links = Array.isArray(card.links)
      ? card.links
          .slice(0, MAX_CARD_LINKS)
          .filter(
            (item): item is CardSettings["links"][number] =>
              Boolean(item && typeof item.label === "string" && typeof item.url === "string")
          )
      : [];
    const cleaned = sanitizeGuestDraft({
      template: normalizeCardTemplate(card.template || EMPTY_GUEST_CARD.template),
      name: typeof card.name === "string" ? card.name : "",
      fields,
      links,
      ...(card.canvasLayout?.version === 1 ? { canvasLayout: card.canvasLayout } : {})
    });
    return {
      card: cleaned,
      restoredFromStorage: true
    };
  } catch {
    return { card: EMPTY_GUEST_CARD, restoredFromStorage: false };
  }
}

function saveGuestCardDraft(card: GuestDraftCard) {
  const cleanCard = sanitizeGuestDraft(card);
  const payload: StoredGuestCardDraft = {
    version: 1,
    savedAt: Date.now(),
    card: cleanCard
  };
  try {
    window.localStorage.setItem(GUEST_CARD_DRAFT_KEY, JSON.stringify(payload));
  } catch {
    // If a large embedded image overflows storage quota, keep template, details, and links.
    try {
      const { canvasLayout: _omitted, ...compactCard } = cleanCard;
      window.localStorage.setItem(
        GUEST_CARD_DRAFT_KEY,
        JSON.stringify({ version: 1, savedAt: Date.now(), card: compactCard })
      );
    } catch {
      // Storage unavailable.
    }
  }
}

function recipientPreview(card: GuestDraftCard): RecipientBusinessCard {
  const template = normalizeCardTemplate(card.template);
  if (!hasUserDetails(card)) {
    return { template, ...DEMO_PREVIEW_CARD };
  }
  const shown: RecipientBusinessCard = {
    template,
    name: card.name.trim() || "Your Name",
    photo: false,
    links: []
  };
  for (const field of CARD_FIELDS) {
    const detail = card.fields[field];
    if (detail.include && detail.value.trim()) {
      shown[field] = field === "website" ? withScheme(detail.value) : detail.value.trim();
    }
  }
  shown.links = card.links
    .filter(link => link.include && link.label.trim() && link.url.trim())
    .map(link => ({ label: link.label.trim(), url: withScheme(link.url) }));
  return shown;
}

function starterTemplateOf(template: CardSettings["template"]): StarterCardTemplate {
  return template === "custom" ? "obsidian-press" : template;
}

export function GuestCardTryout() {
  const navigate = useNavigate();
  const studioRef = useRef<CanvasStudioHandle>(null);

  const [initial] = useState(() => readInitialGuestCard());
  const [draft, setDraft] = useState<GuestDraftCard>(initial.card);
  const hasEditsRef = useRef(initial.restoredFromStorage);
  const [manualCanvasEdited, setManualCanvasEdited] = useState<boolean>(() => Boolean(initial.card.canvasLayout));
  const [canvasSyncVersion, setCanvasSyncVersion] = useState(0);
  const [canvasDetailsStale, setCanvasDetailsStale] = useState(false);
  const [preview3D, setPreview3D] = useState<{
    frontUrl: string;
    backUrl: string;
    orientation: CardOrientation;
  } | null>(null);
  const [opening3D, setOpening3D] = useState(false);

  const syncTimerRef = useRef<number | null>(null);
  const templatePickRef = useRef(false);

  useEffect(() => {
    document.title = "3D Business Card Studio · Foundry";
  }, []);

  // Only persist once the visitor actually edits the card (never auto-write default sample data on mount).
  useEffect(() => {
    if (!hasEditsRef.current) return;
    const timer = window.setTimeout(() => saveGuestCardDraft(draft), 200);
    return () => window.clearTimeout(timer);
  }, [draft]);

  useEffect(() => {
    return () => {
      if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
    };
  }, []);

  const scheduleCanvasLiveSync = () => {
    if (manualCanvasEdited) {
      setCanvasDetailsStale(true);
      return;
    }
    if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(() => {
      setDraft(current => {
        const { canvasLayout: _drop, ...rest } = current;
        return rest;
      });
      setCanvasSyncVersion(v => v + 1);
      setCanvasDetailsStale(false);
    }, 320);
  };

  const forceSyncToCanvas = () => {
    if (syncTimerRef.current !== null) window.clearTimeout(syncTimerRef.current);
    setManualCanvasEdited(false);
    setCanvasDetailsStale(false);
    setDraft(current => {
      const { canvasLayout: _drop, ...rest } = current;
      return rest;
    });
    setCanvasSyncVersion(v => v + 1);
  };

  const update = (patch: Partial<GuestDraftCard>, syncCanvas = false) => {
    hasEditsRef.current = true;
    setDraft(current => ({ ...current, ...patch }));
    if (syncCanvas) scheduleCanvasLiveSync();
  };

  const setField = (
    field: CardField,
    patch: Partial<CardSettings["fields"][CardField]>,
    syncCanvas = true
  ) => {
    hasEditsRef.current = true;
    setDraft(current => {
      const nextFields = {
        ...current.fields,
        [field]: {
          ...current.fields[field],
          ...patch,
          ...(patch.value !== undefined && !patch.value.trim() ? { include: false } : {})
        }
      };
      return { ...current, fields: nextFields };
    });
    if (syncCanvas) scheduleCanvasLiveSync();
  };

  const setLink = (index: number, patch: Partial<CardSettings["links"][number]>) => {
    update({
      links: draft.links.map((link, at) => (at === index ? { ...link, ...patch } : link))
    });
  };

  const handleLayoutChange = (layout: CardCanvasLayout) => {
    hasEditsRef.current = true;
    setDraft(current => ({ ...current, canvasLayout: layout }));
    if (templatePickRef.current) {
      templatePickRef.current = false;
      setCanvasDetailsStale(false);
      return;
    }
    setManualCanvasEdited(true);
  };

  const preview = recipientPreview(draft);

  const open3DPreview = async () => {
    if (!studioRef.current || opening3D) return;
    setOpening3D(true);
    try {
      const snapshot = studioRef.current.getLayoutSnapshot();
      const [frontUrl, backUrl] = await Promise.all([
        studioRef.current.exportSidePngDataUrl("front"),
        studioRef.current.exportSidePngDataUrl("back")
      ]);
      setPreview3D({
        frontUrl,
        backUrl,
        orientation: snapshot.orientation === "vertical" ? "vertical" : "horizontal"
      });
    } finally {
      setOpening3D(false);
    }
  };

  const handleClaimCard = async () => {
    const cleanDraft = sanitizeGuestDraft(draft);
    const userEnteredDetails = hasUserDetails(cleanDraft);
    let latestLayout = manualCanvasEdited
      ? (studioRef.current?.getLayoutSnapshot() ?? cleanDraft.canvasLayout)
      : undefined;
    if (!manualCanvasEdited && userEnteredDetails) {
      const currentSnapshot = studioRef.current?.getLayoutSnapshot() ?? cleanDraft.canvasLayout;
      const orientation = currentSnapshot?.orientation === "vertical" ? "vertical" : "horizontal";
      const preset = getPreset(starterTemplateOf(cleanDraft.template));
      const cleanPreview = recipientPreview(cleanDraft);
      latestLayout = {
        version: 1,
        orientation,
        front: buildFrontTemplateJson(preset, cleanPreview, orientation),
        back: await buildBackTemplateJson(preset, cleanPreview, null, orientation)
      };
    }
    const payload: GuestDraftCard = {
      ...cleanDraft,
      fields: {
        ...cleanDraft.fields,
        website: { ...cleanDraft.fields.website, value: withScheme(cleanDraft.fields.website.value) }
      },
      links: cleanDraft.links.map(link => ({ ...link, url: withScheme(link.url) })),
      ...(latestLayout ? { canvasLayout: latestLayout } : {})
    };
    hasEditsRef.current = true;
    saveGuestCardDraft(payload);
    navigate("/register?next=/business-card");
  };

  return (
    <PageFrame className={`business-card-settings ${styles.editorPage}`}>
      {preview3D && (
        <Card3DPreviewModal
          frontUrl={preview3D.frontUrl}
          backUrl={preview3D.backUrl}
          orientation={preview3D.orientation}
          onClose={() => setPreview3D(null)}
        />
      )}

      <PageHead
        eyebrow="Business Card Studio"
        title="3D Business Card Studio"
        body="Print-ready 300-DPI PDF, vCard, and live QR share link."
        actions={
          <div className={styles.headerActions}>
            <button
              type="button"
              className="button subtle"
              disabled={opening3D}
              onClick={() => void open3DPreview()}
            >
              <Cube size={18} aria-hidden="true" />
              {opening3D ? "Rendering 3D…" : "3D Preview"}
            </button>
            <button type="button" className="button" onClick={() => void handleClaimCard()}>
              Save &amp; Publish QR Card
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        }
      />

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 24, minWidth: 0 }}>
        <CanvasCardStudio
          key={canvasSyncVersion}
          ref={studioRef}
          activeTemplate={starterTemplateOf(draft.template)}
          card={preview}
          shareUrl={null}
          initialLayout={manualCanvasEdited ? draft.canvasLayout : undefined}
          onSelectTemplate={template => {
            templatePickRef.current = true;
            update({ template });
          }}
          onLayoutChange={handleLayoutChange}
        />

        <div className={styles.layout}>
          <form
            className={`settings-form ${styles.form}`}
            noValidate
            onSubmit={event => {
              event.preventDefault();
              void handleClaimCard();
            }}
          >
            <section className="operational-section">
              <div className={styles.studioHeader}>
                <div>
                  <h2>Contact Details</h2>
                  <p className="muted small">
                    Included on your share page, downloadable vCard, and card canvas.
                  </p>
                </div>
                {canvasDetailsStale && (
                  <button
                    type="button"
                    className="button subtle small"
                    onClick={forceSyncToCanvas}
                  >
                    <ArrowsClockwise size={14} aria-hidden="true" />
                    Apply Details to Custom Canvas
                  </button>
                )}
              </div>
              <Field label="Name on Card" required>
                <input
                  type="text"
                  value={draft.name}
                  maxLength={80}
                  autoComplete="name"
                  placeholder="Alex Rivera"
                  onChange={event => update({ name: event.target.value }, true)}
                />
              </Field>
              {CARD_FIELDS.map(field => {
                const copy = FIELD_COPY[field];
                const detail = draft.fields[field];
                return (
                  <div key={field} className={styles.detail}>
                    <Field label={copy.label}>
                      <input
                        type={copy.type}
                        value={detail.value}
                        placeholder={copy.placeholder}
                        autoComplete={copy.autoComplete}
                        onChange={event =>
                          setField(field, {
                            value: event.target.value,
                            ...(event.target.value.trim() && !detail.value.trim()
                              ? { include: true }
                              : {})
                          })
                        }
                        onBlur={
                          field === "website"
                            ? event => setField(field, { value: withScheme(event.target.value) }, false)
                            : undefined
                        }
                      />
                    </Field>
                    <label className={styles.include}>
                      <input
                        type="checkbox"
                        checked={detail.include}
                        disabled={!detail.value.trim()}
                        onChange={event => setField(field, { include: event.target.checked })}
                      />
                      Include on business card
                    </label>
                  </div>
                );
              })}
            </section>

            <section className="operational-section">
              <h2>Links on Your Card</h2>
              {draft.links.map((link, index) => (
                <fieldset key={index} className={styles.link}>
                  <legend className="sr-only">Link {index + 1}</legend>
                  <Field label="Link Name">
                    <input
                      type="text"
                      value={link.label}
                      maxLength={40}
                      placeholder="GitHub, Portfolio, or LinkedIn"
                      onChange={event => setLink(index, { label: event.target.value })}
                    />
                  </Field>
                  <Field label="Web Address">
                    <input
                      type="url"
                      value={link.url}
                      placeholder="https://"
                      onChange={event => setLink(index, { url: event.target.value })}
                      onBlur={event => setLink(index, { url: withScheme(event.target.value) })}
                    />
                  </Field>
                  <div className={styles.linkControls}>
                    <label className={styles.include}>
                      <input
                        type="checkbox"
                        checked={link.include}
                        onChange={event => setLink(index, { include: event.target.checked })}
                      />
                      Include on business card
                    </label>
                    <button
                      type="button"
                      className="button subtle small"
                      onClick={() => update({ links: draft.links.filter((_, at) => at !== index) })}
                    >
                      <Trash size={18} aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                </fieldset>
              ))}
              {draft.links.length < MAX_CARD_LINKS && (
                <button
                  type="button"
                  className={`button subtle small ${styles.addLink}`}
                  onClick={() =>
                    update({ links: [...draft.links, { label: "", url: "", include: true }] })
                  }
                >
                  <Plus size={18} aria-hidden="true" />
                  Add Link
                </button>
              )}
            </section>

            <section
              className="panel"
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 16
              }}
            >
              <div style={{ display: "grid", gap: 4 }}>
                <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Sparkle size={16} aria-hidden="true" />
                  Publish your live QR link &amp; 300-DPI print PDF
                </strong>
                <span className="muted small">
                  Drafts stay in this browser and carry into your Foundry account on sign-up.
                </span>
              </div>
              <button type="submit" className="button">
                Save &amp; Publish QR Card
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </section>
          </form>

          <aside className={styles.preview} aria-labelledby="guest-card-preview-heading">
            <div className={styles.previewHeader}>
              <h2 id="guest-card-preview-heading">Digital Share Preview</h2>
              <span className="muted small">Live QR / Link View</span>
            </div>
            <BusinessCardView card={preview} preview />
            <button type="button" className="button full" onClick={() => void handleClaimCard()}>
              Save &amp; Publish QR Card
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </aside>
        </div>
      </div>
    </PageFrame>
  );
}
