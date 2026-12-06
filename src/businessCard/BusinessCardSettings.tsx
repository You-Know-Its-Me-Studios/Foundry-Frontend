import { useEffect, useMemo, useState } from "react";
import { useBeforeUnload, useBlocker } from "react-router-dom";
import { Briefcase, DownloadSimple, IdentificationCard, Notebook, Plus, ShareNetwork, SlidersHorizontal, Trash, UserCircle } from "@/components/icons";
import { SurfaceHubBar } from "../components/SurfaceHubBar";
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
  type CardField,
  type OwnBusinessCard,
  type RecipientBusinessCard
} from "../services/businessCard";
import { BusinessCardFace } from "./BusinessCardFace";
import { BusinessCardView } from "./BusinessCardView";
import {
  CARD_TEMPLATE_BADGES,
  CARD_TEMPLATE_LABELS,
  CARD_TEMPLATES,
  DEFAULT_CUSTOM_DESIGN,
  normalizeCardTemplate,
  STARTER_CUSTOM_PRESETS,
  type CustomCardDesign,
  type StarterCardTemplate
} from "./CardArt";
import { CustomCardStudio } from "./CustomCardStudio";
import { exportBusinessCardPng } from "./exportCardPng";
import { PrintOrderPanel } from "./PrintOrderPanel";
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
  shown.links = card.links.filter(link => link.include && link.label.trim() && link.url.trim()).map(link => ({ label: link.label.trim(), url: withScheme(link.url) }));
  if (card.includeProfile && available.profile) shown.profileUrl = profileUrl;
  if (card.includePortfolio && available.portfolio) shown.portfolioUrl = profileUrl;
  return shown;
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
  const normalizedInitial = useMemo<OwnBusinessCard>(
    () => ({ ...initial, card: { ...initial.card, template: normalizeCardTemplate(initial.card.template) } }),
    [initial]
  );
  const [saved, setSaved] = useState(normalizedInitial);
  const [draft, setDraft] = useState<CardSettings>(normalizedInitial.card);
  const [sharing, setSharing] = useState(false);
  const [exporting, setExporting] = useState(false);

  const photo = useMediaSource(person?.avatarMediaId || undefined, undefined, 256);
  const logo = useMediaSource(draft.custom?.logoMediaId || undefined, undefined, 512);

  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(saved.card), [draft, saved]);
  const errors = task.error?.fields ?? {};
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname);
  useBeforeUnload(event => {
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
    setDraft(current => ({ ...current, ...patch }));
  };
  const updateCustom = (patch: Partial<CustomCardDesign>) => {
    task.clearError();
    setDraft(current => ({
      ...current,
      template: "custom",
      custom: { ...(current.custom ?? DEFAULT_CUSTOM_DESIGN), ...patch }
    }));
  };
  const forkStarterToCustom = (starter: StarterCardTemplate) => {
    task.clearError();
    setDraft(current => ({
      ...current,
      template: "custom",
      custom: {
        ...STARTER_CUSTOM_PRESETS[starter],
        logoMediaId: current.custom?.logoMediaId,
        monogramText: current.custom?.monogramText ?? ""
      }
    }));
  };
  const setField = (field: CardField, patch: Partial<CardSettings["fields"][CardField]>) =>
    update({
      fields: {
        ...draft.fields,
        [field]: {
          ...draft.fields[field],
          ...patch,
          // A cleared detail cannot stay on the card.
          ...(patch.value !== undefined && !patch.value.trim() ? { include: false } : {})
        }
      }
    });
  const setLink = (index: number, patch: Partial<CardSettings["links"][number]>) =>
    update({ links: draft.links.map((link, at) => (at === index ? { ...link, ...patch } : link)) });

  const persist = (message?: string) =>
    task.run(async () => {
      const payload: CardSettings = {
        ...draft,
        fields: { ...draft.fields, website: { ...draft.fields.website, value: withScheme(draft.fields.website.value) } },
        links: draft.links.map(link => ({ ...link, url: withScheme(link.url) })),
        ...(draft.template === "custom" || draft.custom ? { custom: { ...DEFAULT_CUSTOM_DESIGN, ...(draft.custom ?? {}) } } : {})
      };
      const result = await businessCards.save(payload);
      setSaved(result);
      setDraft(result.card);
      onSaved(result);
      return result;
    }, message);
  const share = async () => {
    if (dirty || !saved.token) {
      const result = await persist();
      if (!result) return;
    }
    setSharing(true);
  };

  const preview = recipientCard(draft, saved.available, "#");
  const activeCustom = draft.custom ?? DEFAULT_CUSTOM_DESIGN;

  const downloadPng = async () => {
    setExporting(true);
    try {
      await exportBusinessCardPng({
        template: preview.template,
        details: preview,
        custom: preview.custom,
        logoUrl: preview.logo ? logo.src : undefined,
        logoCredentials: "include"
      });
    } finally {
      setExporting(false);
    }
  };

  const footer = (
    <div className="account-save-footer" data-dirty={dirty || undefined}>
      <span className="muted small" role="status">
        {task.pending ? null : dirty ? "Unsaved changes" : saved.saved ? "All changes saved" : "Not saved yet"}
      </span>
      <div className="actions">
        <button type="button" className="button subtle" disabled={task.pending || !dirty} onClick={() => { setDraft(saved.card); task.clearError(); }}>
          Reset
        </button>
        <button className="button" type="submit" form="business-card-form" disabled={task.pending || (!dirty && saved.saved)}>
          {"Save Changes"}
        </button>
      </div>
    </div>
  );

  return (
    <AccountPage
      title="Business Card"
      className={`business-card-settings ${styles.editorPage}`}
      actions={
        <div className={styles.headerActions}>
          <button type="button" className="button subtle" disabled={exporting} onClick={() => void downloadPng()}>
            <DownloadSimple size={18} aria-hidden="true" />
            {exporting ? "Exporting PNG…" : "Download PNG"}
          </button>
          <button type="button" className="button" disabled={task.pending} onClick={() => void share()}>
            <ShareNetwork size={20} aria-hidden="true" />
            Share Your Business Card
          </button>
        </div>
      }
      footer={footer}
    >
      <SurfaceHubBar
        label="Builder Presence"
        ariaLabel="Builder Presence views"
        items={[
          { label: "Profile & Work Samples", to: "/workspace/settings", Icon: UserCircle },
          { label: "Experience & Resume", to: "/workspace/settings?tab=experience", Icon: Briefcase },
          { label: "Published Portfolio", to: "/workspace/publishing", Icon: Notebook },
          { label: "Business Card", to: "/workspace/business-card", active: true, Icon: IdentificationCard },
          { label: "Link Hub", to: "/workspace/toolkit?tab=links" },
          { label: "Proposals", to: "/workspace/toolkit?tab=proposals" },
          { label: "NDA & Leads", to: "/workspace/toolkit?tab=portfolio" }
        ]}
      />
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
      <div className={styles.layout}>
        <form
          id="business-card-form"
          className={`settings-form ${styles.form}`}
          noValidate
          onSubmit={event => {
            event.preventDefault();
            if (!task.pending) void persist("Business card saved.");
          }}
        >
          <ErrorBox error={task.error} hideFields />
          <section className="operational-section">
            <div className={styles.designHeader}>
              <div>
                <h2>Design</h2>
                <p className="muted small">Pick one of six unbranded luxury starter templates or build your own in Custom Studio.</p>
              </div>
              {draft.template !== "custom" && (
                <button
                  type="button"
                  className="button subtle small"
                  onClick={() => forkStarterToCustom(draft.template as StarterCardTemplate)}
                >
                  <SlidersHorizontal size={16} aria-hidden="true" />
                  Customize This Starter
                </button>
              )}
            </div>
            <div className={styles.designs} role="radiogroup" aria-label="Card design">
              {CARD_TEMPLATES.map(template => {
                const isCustom = template === "custom";
                return (
                  <label key={template} className={styles.design} data-selected={draft.template === template || undefined}>
                    <input
                      type="radio"
                      name="card-template"
                      value={template}
                      checked={draft.template === template}
                      onChange={() => {
                        if (isCustom && !draft.custom) {
                          const from = draft.template !== "custom" ? (draft.template as StarterCardTemplate) : "obsidian-press";
                          forkStarterToCustom(from);
                        } else {
                          update({ template });
                        }
                      }}
                    />
                    <span className={styles.designFace} aria-hidden="true">
                      <BusinessCardFace
                        template={template}
                        custom={isCustom ? activeCustom : undefined}
                        logoUrl={isCustom && activeCustom.markMode === "logo" ? logo.src : undefined}
                        details={preview}
                      />
                    </span>
                    <span className={styles.designMeta}>
                      <span className={styles.designLabel}>{CARD_TEMPLATE_LABELS[template]}</span>
                      <span className={styles.designBadge}>{CARD_TEMPLATE_BADGES[template]}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </section>

          {draft.template === "custom" && (
            <CustomCardStudio design={activeCustom} errors={errors} onChange={updateCustom} />
          )}

          <section className="operational-section">
            <h2>Card Details</h2>
            <Field label="Name on Card" required error={errors.name}>
              <input type="text" value={draft.name} maxLength={80} autoComplete="name" data-card-field="name" onChange={event => update({ name: event.target.value })} />
            </Field>
            {CARD_FIELDS.map(field => {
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
                      onChange={event => setField(field, { value: event.target.value })}
                      onBlur={field === "website" ? event => setField(field, { value: withScheme(event.target.value) }) : undefined}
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
            <h2>Professional Links</h2>
            {errors.links && <p className="field-error">{errors.links}</p>}
            {draft.links.map((link, index) => (
              <fieldset key={index} className={styles.link}>
                <legend className="sr-only">Link {index + 1}</legend>
                <Field label="Link Name" error={errors[`links.${index}.label`]}>
                  <input type="text" value={link.label} maxLength={40} placeholder="LinkedIn" data-card-field={`links.${index}.label`} onChange={event => setLink(index, { label: event.target.value })} />
                </Field>
                <Field label="Web Address" error={errors[`links.${index}.url`]}>
                  <input
                    type="url"
                    value={link.url}
                    placeholder="https://"
                    data-card-field={`links.${index}.url`}
                    onChange={event => setLink(index, { url: event.target.value })}
                    onBlur={event => setLink(index, { url: withScheme(event.target.value) })}
                  />
                </Field>
                <div className={styles.linkControls}>
                  <label className={styles.include}>
                    <input type="checkbox" checked={link.include} onChange={event => setLink(index, { include: event.target.checked })} />
                    Include on business card
                  </label>
                  <button type="button" className="button subtle small" onClick={() => update({ links: draft.links.filter((_, at) => at !== index) })}>
                    <Trash size={18} aria-hidden="true" />
                    Remove
                  </button>
                </div>
              </fieldset>
            ))}
            {draft.links.length < MAX_CARD_LINKS && (
              <button type="button" className={`button subtle small ${styles.addLink}`} onClick={() => update({ links: [...draft.links, { label: "", url: "", include: true }] })}>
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
                    <input type="checkbox" checked={draft.includePhoto} onChange={event => update({ includePhoto: event.target.checked })} />
                    Include your profile photo
                  </label>
                )}
                {saved.available.profile && (
                  <label className={styles.include}>
                    <input type="checkbox" checked={draft.includeProfile} onChange={event => update({ includeProfile: event.target.checked })} />
                    Link to your Foundry profile
                  </label>
                )}
                {saved.available.portfolio && (
                  <label className={styles.include}>
                    <input type="checkbox" checked={draft.includePortfolio} onChange={event => update({ includePortfolio: event.target.checked })} />
                    Link to your portfolio
                  </label>
                )}
              </div>
            </section>
          )}
        </form>
        <aside className={styles.preview} aria-labelledby="business-card-preview-heading">
          <div className={styles.previewHeader}>
            <h2 id="business-card-preview-heading">Preview</h2>
            <span className="muted small">300-DPI Print Ready</span>
          </div>
          <BusinessCardView
            card={preview}
            photoUrl={preview.photo ? photo.src : undefined}
            logoUrl={preview.logo ? logo.src : undefined}
            preview
          />
          <PrintOrderPanel cardSaved={Boolean(saved.token)} />
        </aside>
      </div>
    </AccountPage>
  );
}
