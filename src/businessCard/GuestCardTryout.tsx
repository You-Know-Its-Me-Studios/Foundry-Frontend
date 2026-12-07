import { useEffect, useRef, useState } from "react";
import { ArrowRight, Cube, Plus, Sparkle, Trash } from "@/components/icons";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { PageFrame } from "../components/PageFrame";
import { Field, PageHead } from "../components/ui";
import { usePerson } from "../app/state";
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
import type { CardOrientation } from "./cardTemplates";
import "../pages/foundry-workspace.css";
import "../pages/foundry-settings.css";
import styles from "./BusinessCardSettings.module.css";

// Shared key with Authentication.tsx and BusinessCardSettings.tsx.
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

const DEFAULT_GUEST_CARD: GuestDraftCard = {
  template: "obsidian-press",
  name: "Alex Rivera",
  fields: {
    title: { value: "Indie Game Designer", include: true },
    company: { value: "Northstar Interactive", include: true },
    email: { value: "alex@northstar.studio", include: true },
    phone: { value: "", include: false },
    website: { value: "https://northstar.studio", include: true }
  },
  links: [{ label: "Portfolio", url: "https://northstar.studio", include: true }]
};

const withScheme = (value: string) => {
  const trimmed = value.trim();
  return trimmed && !/^[a-z][a-z\d+.-]*:/i.test(trimmed) ? `https://${trimmed}` : trimmed;
};

function readInitialGuestCard(): GuestDraftCard {
  try {
    const raw = window.sessionStorage.getItem(GUEST_CARD_DRAFT_KEY);
    if (!raw) return DEFAULT_GUEST_CARD;
    const parsed = JSON.parse(raw) as Partial<StoredGuestCardDraft>;
    if (parsed?.version !== 1 || !parsed.card || typeof parsed.card !== "object") {
      return DEFAULT_GUEST_CARD;
    }
    const card = parsed.card;
    const fields = { ...DEFAULT_GUEST_CARD.fields };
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
      : DEFAULT_GUEST_CARD.links;
    return {
      template: normalizeCardTemplate(card.template || DEFAULT_GUEST_CARD.template),
      name: typeof card.name === "string" ? card.name : DEFAULT_GUEST_CARD.name,
      fields,
      links,
      ...(card.canvasLayout?.version === 1 ? { canvasLayout: card.canvasLayout } : {})
    };
  } catch {
    return DEFAULT_GUEST_CARD;
  }
}

function saveGuestCardDraft(card: GuestDraftCard) {
  const payload: StoredGuestCardDraft = {
    version: 1,
    savedAt: Date.now(),
    card
  };
  try {
    window.sessionStorage.setItem(GUEST_CARD_DRAFT_KEY, JSON.stringify(payload));
  } catch {
    // If a large embedded image overflows sessionStorage quota, keep template, details, and links.
    try {
      const { canvasLayout: _omitted, ...compactCard } = card;
      window.sessionStorage.setItem(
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
  const person = usePerson();
  const navigate = useNavigate();
  const studioRef = useRef<CanvasStudioHandle>(null);

  const [draft, setDraft] = useState<GuestDraftCard>(() => readInitialGuestCard());
  const [preview3D, setPreview3D] = useState<{
    frontUrl: string;
    backUrl: string;
    orientation: CardOrientation;
  } | null>(null);
  const [opening3D, setOpening3D] = useState(false);

  useEffect(() => {
    document.title = "Free 3D Business Card Studio · Foundry";
  }, []);

  const update = (patch: Partial<GuestDraftCard>) => {
    setDraft(current => ({ ...current, ...patch }));
  };

  const setField = (field: CardField, patch: Partial<CardSettings["fields"][CardField]>) => {
    update({
      fields: {
        ...draft.fields,
        [field]: {
          ...draft.fields[field],
          ...patch,
          ...(patch.value !== undefined && !patch.value.trim() ? { include: false } : {})
        }
      }
    });
  };

  const setLink = (index: number, patch: Partial<CardSettings["links"][number]>) => {
    update({
      links: draft.links.map((link, at) => (at === index ? { ...link, ...patch } : link))
    });
  };

  const handleLayoutChange = (layout: CardCanvasLayout) => {
    setDraft(current => ({ ...current, canvasLayout: layout }));
  };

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

  const handleClaimCard = () => {
    const latestLayout = studioRef.current?.getLayoutSnapshot() ?? draft.canvasLayout;
    const payload: GuestDraftCard = {
      ...draft,
      fields: {
        ...draft.fields,
        website: { ...draft.fields.website, value: withScheme(draft.fields.website.value) }
      },
      links: draft.links.map(link => ({ ...link, url: withScheme(link.url) })),
      ...(latestLayout ? { canvasLayout: latestLayout } : {})
    };
    saveGuestCardDraft(payload);
    navigate(person ? "/workspace/business-card" : "/register?next=/workspace/business-card");
  };

  const preview = recipientPreview(draft);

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
        eyebrow="Free Interactive Studio · No Account Needed"
        title="Design Your Free 3D Business Card"
        body="Pick a starter template, customize your details and colors, spin the 3D print preview, and claim your live QR share link for free."
        actions={
          <div className={styles.headerActions}>
            <button
              type="button"
              className="button subtle"
              disabled={opening3D}
              onClick={() => void open3DPreview()}
            >
              <Cube size={18} aria-hidden="true" />
              {opening3D ? "Rendering 3D…" : "Spin 3D Preview"}
            </button>
            <button type="button" className="button" onClick={handleClaimCard}>
              {person ? "Open in My Card Studio" : "Save & Get Your Live QR Card Free"}
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        }
      />

      {person && (
        <div className="info-box" style={{ marginBottom: 20 }}>
          You are already signed in. Click <strong>Open in My Card Studio</strong> to transfer this
          draft straight into your account, or{" "}
          <Link to="/workspace/business-card">open your saved card</Link>.
        </div>
      )}

      <div style={{ display: "grid", gap: 24, minWidth: 0 }}>
        <CanvasCardStudio
          ref={studioRef}
          activeTemplate={starterTemplateOf(draft.template)}
          card={preview}
          shareUrl={null}
          initialLayout={draft.canvasLayout}
          onSelectTemplate={template => update({ template })}
          onLayoutChange={handleLayoutChange}
        />

        <div className={styles.layout}>
          <form
            className={`settings-form ${styles.form}`}
            noValidate
            onSubmit={event => {
              event.preventDefault();
              handleClaimCard();
            }}
          >
            <section className="operational-section">
              <h2>Your Card Details</h2>
              <p className="muted small" style={{ marginTop: 0 }}>
                Type your details below to update the live Digital Share Preview, then click{" "}
                <strong>Sync Info</strong> or choose a template in the canvas above to apply them to
                both sides.
              </p>
              <Field label="Name on Card" required>
                <input
                  type="text"
                  value={draft.name}
                  maxLength={80}
                  autoComplete="name"
                  placeholder="Your Name"
                  onChange={event => update({ name: event.target.value })}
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
                            ? event => setField(field, { value: withScheme(event.target.value) })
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

            <section className="panel" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16 }}>
              <div style={{ display: "grid", gap: 4 }}>
                <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Sparkle size={16} aria-hidden="true" />
                  Ready to claim your live QR link &amp; 300-DPI print PDF?
                </strong>
                <span className="muted small">
                  Your design transfers automatically when you create your free Foundry account.
                </span>
              </div>
              <button type="submit" className="button">
                {person ? "Open in My Card Studio" : "Save & Get Your Live QR Card Free"}
                <ArrowRight size={17} aria-hidden="true" />
              </button>
            </section>
          </form>

          <aside className={styles.preview} aria-labelledby="guest-card-preview-heading">
            <div className={styles.previewHeader}>
              <h2 id="guest-card-preview-heading">Digital Share Preview</h2>
              <span className="muted small">Opened via QR / Link</span>
            </div>
            <BusinessCardView card={preview} preview />
            <button type="button" className="button full" onClick={handleClaimCard}>
              {person ? "Open in My Card Studio" : "Save & Get Your Live QR Card Free"}
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </aside>
        </div>
      </div>
    </PageFrame>
  );
}
