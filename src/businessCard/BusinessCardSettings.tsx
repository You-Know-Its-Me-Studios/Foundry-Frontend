import { useEffect, useMemo, useRef, useState } from "react";
import { useBeforeUnload, useBlocker } from "react-router-dom";
import { Check, CloudArrowUp, DownloadSimple, FileText, Plus, ShareNetwork, Trash } from "@/components/icons";
import { PresenceHubBar } from "../components/PresenceHubBar";
import { AccountPage } from "../app/AccountLayout";
import { useExpansion } from "../app/expansion";
import { usePerson, useTask } from "../app/state";
import { useMediaSource } from "../components/ResponsiveMedia";
import { DataState } from "../components/ExpansionUI";
import { ErrorBox, Field, Modal } from "../components/ui";
import {
  businessCardLink,
  businessCards,
  CARD_FIELDS,
  MAX_CARD_LINKS,
  type BusinessCardSettings as CardSettings,
  type CardCanvasLayout,
  type CardField,
  type OwnBusinessCard,
  type RecipientBusinessCard
} from "../services/businessCard";
import { BusinessCardView } from "./BusinessCardView";
import { CanvasCardStudio, type CanvasStudioHandle } from "./CanvasCardStudio";
import { normalizeCardTemplate, type StarterCardTemplate } from "./CardArt";
import { cardPdfFileName, triggerBlobDownload } from "./exportCardPdf";
import { cardPngFileName } from "./exportCardPng";
import { SharePanel } from "./SharePanel";
import "../pages/foundry-workspace.css";
import "../pages/foundry-settings.css";
import styles from "./BusinessCardSettings.module.css";

const FIELD_COPY: Record<CardField, { label: string; type: string; autoComplete: string; placeholder?: string }> = {
  title: { label: "Job Title", type: "text", autoComplete: "organization-title" },
  company: { label: "Company", type: "text", autoComplete: "organization" },
  email: { label: "Business Email", type: "email", autoComplete: "email" },
  phone: { label: "Phone Number", type: "tel", autoComplete: "tel" },
  website: { label: "Website", type: "url", autoComplete: "url", placeholder: "https://" }
};

// Shared localStorage key with Authentication.tsx and GuestCardTryout.tsx.
const GUEST_CARD_DRAFT_KEY = "foundry:guest-business-card-draft:v1";

type StoredGuestCardDraft = {
  version: 1;
  savedAt: number;
  card: Partial<Pick<CardSettings, "template" | "name" | "fields" | "links" | "canvasLayout">>;
};

let recentConsumedGuestDraft: { at: number; draft: StoredGuestCardDraft } | null = null;
let pendingGuestAutoSave: { savedAt: number; promise: Promise<OwnBusinessCard> } | null = null;

function readGuestCardDraft(): StoredGuestCardDraft | null {
  try {
    const raw =
      window.localStorage.getItem(GUEST_CARD_DRAFT_KEY) ||
      window.sessionStorage.getItem(GUEST_CARD_DRAFT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredGuestCardDraft>;
      if (parsed?.version === 1 && parsed.card && typeof parsed.card === "object") {
        const draft = parsed as StoredGuestCardDraft;
        recentConsumedGuestDraft = { at: Date.now(), draft };
        return draft;
      }
    }
  } catch {
    return null;
  }
  if (recentConsumedGuestDraft && Date.now() - recentConsumedGuestDraft.at < 2000) {
    return recentConsumedGuestDraft.draft;
  }
  return null;
}

function clearGuestCardDraft() {
  try {
    window.localStorage.removeItem(GUEST_CARD_DRAFT_KEY);
    window.sessionStorage.removeItem(GUEST_CARD_DRAFT_KEY);
  } catch {
    // Ignore storage errors.
  }
}

const DEMO_GUEST_EMAILS = new Set(["alex@northstar.studio"]);
const DEMO_GUEST_URLS = new Set(["https://northstar.studio", "http://northstar.studio", "northstar.studio"]);

const isDemoGuestEmail = (value: string) => DEMO_GUEST_EMAILS.has(value.trim().toLowerCase());
const isDemoGuestUrl = (value: string) =>
  DEMO_GUEST_URLS.has(value.trim().toLowerCase().replace(/\/+$/, ""));

function mergeGuestCardDraft(base: CardSettings, guest: StoredGuestCardDraft["card"]): CardSettings {
  const fields = { ...base.fields };
  const isUntouchedDemoIdentity =
    !guest.name || guest.name.trim().toLowerCase() === "alex rivera";
  for (const field of CARD_FIELDS) {
    const incoming = guest.fields?.[field];
    if (!incoming || typeof incoming.value !== "string") continue;
    const trimmed = incoming.value.trim();
    if (!trimmed) continue;
    if (field === "email" && isDemoGuestEmail(trimmed)) continue;
    if (field === "website" && isDemoGuestUrl(trimmed)) continue;
    if (
      isUntouchedDemoIdentity &&
      ((field === "title" && trimmed.toLowerCase() === "indie game designer") ||
        (field === "company" && trimmed.toLowerCase() === "northstar interactive"))
    ) {
      continue;
    }
    fields[field] = {
      value: incoming.value,
      include: Boolean(incoming.include && trimmed)
    };
  }
  const incomingLinks = Array.isArray(guest.links)
    ? guest.links
        .slice(0, MAX_CARD_LINKS)
        .filter(
          (item): item is CardSettings["links"][number] =>
            Boolean(
              item &&
                typeof item.label === "string" &&
                typeof item.url === "string" &&
                item.url.trim() &&
                !isDemoGuestUrl(item.url)
            )
        )
        .map((item) => ({
          label: item.label,
          url: item.url,
          include: Boolean(item.include)
        }))
    : [];
  const links = incomingLinks.length > 0 ? incomingLinks : base.links;
  const guestName =
    typeof guest.name === "string" && guest.name.trim() && guest.name.trim().toLowerCase() !== "alex rivera"
      ? guest.name
      : base.name;
  return {
    ...base,
    template: normalizeCardTemplate(guest.template || base.template),
    name: guestName,
    fields,
    links,
    ...(guest.canvasLayout?.version === 1 ? { canvasLayout: guest.canvasLayout } : {})
  };
}

/** "studio.example" becomes "https://studio.example" so a typed address is a full link. */
const withScheme = (value: string) => {
  const trimmed = value.trim();
  return trimmed && !/^[a-z][a-z\d+.-]*:/i.test(trimmed) ? `https://${trimmed}` : trimmed;
};

/** Exactly what a recipient would get for these settings. */
function recipientCard(card: CardSettings, available: OwnBusinessCard["available"], profileUrl: string): RecipientBusinessCard {
  const template = normalizeCardTemplate(card.template);
  const shown: RecipientBusinessCard = {
    template,
    name: card.name.trim() || "Your Name",
    photo: card.includePhoto && available.photo,
    logo: template === "custom" && card.custom?.markMode === "logo" && !!card.custom?.logoMediaId,
    custom: template === "custom" ? card.custom : undefined,
    links: []
  };
  for (const field of CARD_FIELDS) {
    const detail = card.fields[field];
    if (detail.include && detail.value.trim()) shown[field] = field === "website" ? withScheme(detail.value) : detail.value.trim();
  }
  shown.links = card.links
    .filter((link) => link.include && link.label.trim() && link.url.trim())
    .map((link) => ({ label: link.label.trim(), url: withScheme(link.url) }));
  if (card.includeProfile && available.profile) shown.profileUrl = profileUrl;
  if (card.includePortfolio && available.portfolio) shown.portfolioUrl = profileUrl;
  return shown;
}

function starterTemplateOf(template: CardSettings["template"]): StarterCardTemplate {
  return template === "custom" ? "obsidian-press" : template;
}

export function BusinessCardSettings() {
  const state = useExpansion("business-card:mine", () => businessCards.mine());
  return (
    <DataState loading={state.loading} error={state.error} hasData={!!state.data} retry={() => void state.refresh()} variant="page">
      {state.data && <BusinessCardEditor initial={state.data} onSaved={state.update} />}
    </DataState>
  );
}

function BusinessCardEditor({ initial, onSaved }: { initial: OwnBusinessCard; onSaved: (value: OwnBusinessCard) => void }) {
  const task = useTask();
  const person = usePerson();
  const studioRef = useRef<CanvasStudioHandle>(null);

  const normalizedInitial = useMemo<OwnBusinessCard>(
    () => ({ ...initial, card: { ...initial.card, template: normalizeCardTemplate(initial.card.template) } }),
    [initial]
  );
  const [restoredGuestDraft] = useState<StoredGuestCardDraft | null>(() => readGuestCardDraft());
  const [guestSaveStatus, setGuestSaveStatus] = useState<"idle" | "saving" | "saved" | "failed">(() =>
    restoredGuestDraft ? "saving" : "idle"
  );
  const [saved, setSaved] = useState(normalizedInitial);
  const [draft, setDraft] = useState<CardSettings>(() =>
    restoredGuestDraft ? mergeGuestCardDraft(normalizedInitial.card, restoredGuestDraft.card) : normalizedInitial.card
  );
  const [canvasDirty, setCanvasDirty] = useState(() => Boolean(restoredGuestDraft?.card.canvasLayout));
  const [sharing, setSharing] = useState(false);
  const [exporting, setExporting] = useState<"png" | "pdf" | null>(null);

  useEffect(() => {
    if (!restoredGuestDraft) return;
    let active = true;
    const merged = mergeGuestCardDraft(normalizedInitial.card, restoredGuestDraft.card);
    const payload: CardSettings = {
      ...merged,
      fields: {
        ...merged.fields,
        website: { ...merged.fields.website, value: withScheme(merged.fields.website.value) }
      },
      links: merged.links.map((link) => ({ ...link, url: withScheme(link.url) }))
    };
    const requestPromise =
      pendingGuestAutoSave && pendingGuestAutoSave.savedAt === restoredGuestDraft.savedAt
        ? pendingGuestAutoSave.promise
        : (() => {
            const promise = businessCards.save(payload);
            pendingGuestAutoSave = { savedAt: restoredGuestDraft.savedAt, promise };
            return promise;
          })();
    void requestPromise
      .then((result) => {
        clearGuestCardDraft();
        if (pendingGuestAutoSave?.savedAt === restoredGuestDraft.savedAt) pendingGuestAutoSave = null;
        if (!active) return;
        setSaved(result);
        setDraft(result.card);
        setCanvasDirty(false);
        setGuestSaveStatus("saved");
        onSaved(result);
      })
      .catch(() => {
        if (pendingGuestAutoSave?.savedAt === restoredGuestDraft.savedAt) pendingGuestAutoSave = null;
        if (!active) return;
        setGuestSaveStatus("failed");
      });
    return () => {
      active = false;
    };
    // Auto-save restored guest draft once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [restoredGuestDraft]);

  const photo = useMediaSource(person?.avatarMediaId || undefined, undefined, 256);
  const logo = useMediaSource(draft.custom?.logoMediaId || undefined, undefined, 512);

  const dirty = useMemo(() => canvasDirty || JSON.stringify(draft) !== JSON.stringify(saved.card), [canvasDirty, draft, saved]);
  const errors = task.error?.fields ?? {};
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname);
  useBeforeUnload((event) => {
    if (dirty) {
      event.preventDefault();
      event.returnValue = "";
    }
  });
  useEffect(() => {
    if (!task.error?.fields) return;
    const first = Object.keys(task.error.fields)[0];
    document.querySelector<HTMLElement>(`[data-card-field="${first}"]`)?.focus();
  }, [task.error]);

  const update = (patch: Partial<CardSettings>) => {
    task.clearError();
    setDraft((current) => ({ ...current, ...patch }));
  };
  const setField = (field: CardField, patch: Partial<CardSettings["fields"][CardField]>) =>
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
  const setLink = (index: number, patch: Partial<CardSettings["links"][number]>) =>
    update({ links: draft.links.map((link, at) => (at === index ? { ...link, ...patch } : link)) });

  const handleLayoutChange = (layout: CardCanvasLayout) => {
    setDraft((current) => ({ ...current, canvasLayout: layout }));
    setCanvasDirty(true);
  };

  const persist = (message?: string) =>
    task.run(async () => {
      const latestLayout = studioRef.current?.getLayoutSnapshot() ?? draft.canvasLayout;
      const payload: CardSettings = {
        ...draft,
        fields: { ...draft.fields, website: { ...draft.fields.website, value: withScheme(draft.fields.website.value) } },
        links: draft.links.map((link) => ({ ...link, url: withScheme(link.url) })),
        ...(latestLayout ? { canvasLayout: latestLayout } : {})
      };
      const result = await businessCards.save(payload);
      setSaved(result);
      setDraft(result.card);
      setCanvasDirty(false);
      setGuestSaveStatus("idle");
      clearGuestCardDraft();
      onSaved(result);
      return result;
    }, message);

  const ensureSaved = async (): Promise<boolean> => {
    if (!dirty && saved.token) return true;
    const result = await persist();
    return Boolean(result?.token);
  };

  const share = async () => {
    if (!(await ensureSaved())) return;
    setSharing(true);
  };

  const preview = recipientCard(draft, saved.available, "#");
  const shareUrl = saved.token ? businessCardLink(saved.token) : null;

  const downloadPng = async () => {
    if (!studioRef.current) return;
    setExporting("png");
    try {
      const dataUrl = await studioRef.current.exportSidePngDataUrl("front");
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      triggerBlobDownload(blob, cardPngFileName(preview.name));
    } finally {
      setExporting(null);
    }
  };

  const downloadPdf = async () => {
    if (!studioRef.current) return;
    setExporting("pdf");
    try {
      const pdfBlob = await studioRef.current.exportPrintPdf(true, `${preview.name} Business Card`);
      triggerBlobDownload(pdfBlob, cardPdfFileName(preview.name));
    } finally {
      setExporting(null);
    }
  };

  const footer = (
    <div className="account-save-footer" data-dirty={dirty || undefined}>
      <span className="muted small" role="status">
        {task.pending ? null : dirty ? "Unsaved changes" : saved.saved ? "All changes saved" : "Not saved yet"}
      </span>
      <div className="actions">
        <button
          type="button"
          className="button subtle"
          disabled={task.pending || !dirty}
          onClick={() => {
            setDraft(saved.card);
            setCanvasDirty(false);
            task.clearError();
          }}
        >
          Reset
        </button>
        <button className="button" type="submit" form="business-card-form" disabled={task.pending || (!dirty && saved.saved)}>
          Save Changes
        </button>
      </div>
    </div>
  );

  return (
    <AccountPage
      title="Business Card Studio"
      className={`business-card-settings ${styles.editorPage}`}
      actions={
        <div className={styles.headerActions}>
          <button
            type="button"
            className={dirty || !saved.saved ? "button" : "button subtle"}
            disabled={task.pending || (!dirty && saved.saved)}
            onClick={() => {
              if (!task.pending) void persist("Business card saved.");
            }}
          >
            {dirty || !saved.saved ? (
              <CloudArrowUp size={18} aria-hidden="true" />
            ) : (
              <Check size={18} aria-hidden="true" />
            )}
            {task.pending ? "Saving…" : dirty || !saved.saved ? "Save Changes" : "Saved"}
          </button>
          <button type="button" className="button subtle" disabled={exporting !== null} onClick={() => void downloadPng()}>
            <DownloadSimple size={18} aria-hidden="true" />
            {exporting === "png" ? "Exporting PNG…" : "Download PNG"}
          </button>
          <button type="button" className="button subtle" disabled={exporting !== null} onClick={() => void downloadPdf()}>
            <FileText size={18} aria-hidden="true" />
            {exporting === "pdf" ? "Building PDF…" : "Download Print PDF"}
          </button>
          <button
            type="button"
            className={dirty || !saved.saved ? "button subtle" : "button"}
            disabled={task.pending}
            onClick={() => void share()}
          >
            <ShareNetwork size={20} aria-hidden="true" />
            Share Digital Card
          </button>
        </div>
      }
      footer={footer}
    >
      <PresenceHubBar active="card" />
      {guestSaveStatus === "saving" && (
        <div className="info-box" role="status">
          Publishing your business card draft so your live QR link is ready…
        </div>
      )}
      {guestSaveStatus === "saved" && saved.token && (
        <div
          className="info-box"
          role="status"
          style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 }}
        >
          <span>
            Your business card is saved and live! Your personal QR link is ready to share right away.
          </span>
          <button type="button" className="button small" onClick={() => setSharing(true)}>
            <ShareNetwork size={16} aria-hidden="true" />
            Open Live QR &amp; Share Link
          </button>
        </div>
      )}
      {guestSaveStatus === "failed" && (
        <div className="info-box" role="status">
          Restored your draft card. Review any details below and click Save Changes to publish your live QR link.
        </div>
      )}
      {blocker.state === "blocked" && (
        <Modal title="Leave Unsaved Business Card Changes?" onClose={() => blocker.reset()}>
          <p>Your changes have not been saved.</p>
          <button className="button" onClick={() => blocker.proceed()}>
            Leave Without Saving
          </button>
        </Modal>
      )}
      {sharing && saved.token && (
        <SharePanel
          link={businessCardLink(saved.token)}
          name={saved.card.name}
          onDownloadPng={downloadPng}
          onClose={() => setSharing(false)}
          onResetLink={async () => {
            const result = await businessCards.resetLink();
            setSaved(result);
            onSaved(result);
          }}
        />
      )}

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 22, minWidth: 0 }}>
        <CanvasCardStudio
          ref={studioRef}
          activeTemplate={starterTemplateOf(draft.template)}
          card={preview}
          shareUrl={shareUrl}
          initialLayout={draft.canvasLayout}
          onSelectTemplate={(template) => update({ template })}
          onLayoutChange={handleLayoutChange}
          saveAction={{
            dirty,
            saved: saved.saved,
            pending: task.pending,
            onSave: () => {
              if (!task.pending) void persist("Business card saved.");
            }
          }}
        />

        <div className={styles.layout}>
          <form
            id="business-card-form"
            className={`settings-form ${styles.form}`}
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              if (!task.pending) void persist("Business card saved.");
            }}
          >
            <ErrorBox error={task.error} hideFields />
            <section className="operational-section">
              <h2>Contact Details</h2>
              <p className="muted small" style={{ marginTop: 0 }}>
                Used on your digital card, vCard, and synced templates.
              </p>
              <Field label="Name on Card" required error={errors.name}>
                <input
                  type="text"
                  value={draft.name}
                  maxLength={80}
                  autoComplete="name"
                  data-card-field="name"
                  onChange={(event) => update({ name: event.target.value })}
                />
              </Field>
              {CARD_FIELDS.map((field) => {
                const copy = FIELD_COPY[field];
                const detail = draft.fields[field];
                return (
                  <div key={field} className={styles.detail}>
                    <Field label={copy.label} error={errors[`fields.${field}`]}>
                      <input
                        type={copy.type}
                        value={detail.value}
                        placeholder={copy.placeholder}
                        autoComplete={copy.autoComplete}
                        data-card-field={`fields.${field}`}
                        onChange={(event) => setField(field, { value: event.target.value })}
                        onBlur={field === "website" ? (event) => setField(field, { value: withScheme(event.target.value) }) : undefined}
                      />
                    </Field>
                    <label className={styles.include}>
                      <input
                        type="checkbox"
                        checked={detail.include}
                        disabled={!detail.value.trim()}
                        onChange={(event) => setField(field, { include: event.target.checked })}
                      />
                      Include on business card
                    </label>
                  </div>
                );
              })}
            </section>

            <section className="operational-section">
              <h2>Professional Links</h2>
              {errors.links && <p className="field-error">{errors.links}</p>}
              {draft.links.map((link, index) => (
                <fieldset key={index} className={styles.link}>
                  <legend className="sr-only">Link {index + 1}</legend>
                  <Field label="Link Name" error={errors[`links.${index}.label`]}>
                    <input
                      type="text"
                      value={link.label}
                      maxLength={40}
                      placeholder="LinkedIn"
                      data-card-field={`links.${index}.label`}
                      onChange={(event) => setLink(index, { label: event.target.value })}
                    />
                  </Field>
                  <Field label="Web Address" error={errors[`links.${index}.url`]}>
                    <input
                      type="url"
                      value={link.url}
                      placeholder="https://"
                      data-card-field={`links.${index}.url`}
                      onChange={(event) => setLink(index, { url: event.target.value })}
                      onBlur={(event) => setLink(index, { url: withScheme(event.target.value) })}
                    />
                  </Field>
                  <div className={styles.linkControls}>
                    <label className={styles.include}>
                      <input
                        type="checkbox"
                        checked={link.include}
                        onChange={(event) => setLink(index, { include: event.target.checked })}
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
                  onClick={() => update({ links: [...draft.links, { label: "", url: "", include: true }] })}
                >
                  <Plus size={18} aria-hidden="true" />
                  Add Link
                </button>
              )}
            </section>

            {(saved.available.photo || saved.available.profile || saved.available.portfolio) && (
              <section className="operational-section">
                <h2>From Your Profile</h2>
                <div className={styles.options}>
                  {saved.available.photo && (
                    <label className={styles.include}>
                      <input
                        type="checkbox"
                        checked={draft.includePhoto}
                        onChange={(event) => update({ includePhoto: event.target.checked })}
                      />
                      Include your profile photo
                    </label>
                  )}
                  {saved.available.profile && (
                    <label className={styles.include}>
                      <input
                        type="checkbox"
                        checked={draft.includeProfile}
                        onChange={(event) => update({ includeProfile: event.target.checked })}
                      />
                      Link to your Foundry profile
                    </label>
                  )}
                  {saved.available.portfolio && (
                    <label className={styles.include}>
                      <input
                        type="checkbox"
                        checked={draft.includePortfolio}
                        onChange={(event) => update({ includePortfolio: event.target.checked })}
                      />
                      Link to your portfolio
                    </label>
                  )}
                </div>
              </section>
            )}
          </form>

          <aside className={styles.preview} aria-labelledby="business-card-preview-heading">
            <div className={styles.previewHeader}>
              <h2 id="business-card-preview-heading">Digital Share Preview</h2>
              <span className="muted small">Opened via QR / Link</span>
            </div>
            <BusinessCardView
              card={preview}
              photoUrl={preview.photo ? photo.src : undefined}
              logoUrl={preview.logo ? logo.src : undefined}
              preview
            />
          </aside>
        </div>
      </div>
    </AccountPage>
  );
}
