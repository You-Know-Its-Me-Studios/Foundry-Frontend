import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { AiDisclosureEditor, DEFAULT_AI_DISCLOSURE } from "../../components/AiDisclosure";
import { RatingQuestions } from "../../components/RatingQuestions";
import { SellerNetPreview, useSellerFeeTerms } from "../../components/SellerNetPreview";
import { MediaImage } from "../../components/ui/media";
import { useApp } from "../../app/state";
import type { MediaAttachment } from "../../domain/models";
import { glintPath } from "../../domain/origins";
import { services } from "../../services";
import { glintApi, studioApi, type GlintGame, type StudioGame, type StudioGameInput } from "../api";
import { useGlintResource } from "../GlintPages";
import { GLINT_PASS_CREATOR_NOTE } from "../public-view";
import { CONTROLS, ORIENTATIONS, SCREENS, Section } from "./shared";
import { ImagePicker } from "./UploadPipeline";
import { SellerDetails, StudioSale } from "./StudioCommerce";

function initialDraft(studio: StudioGame) {
  const game = studio.game;
  const validRefundPolicyId = studio.refundPolicies.some(policy => policy.id === game.refundPolicyId)
    ? game.refundPolicyId
    : studio.refundPolicies[0]?.id || "";
  return {
    title: game.title,
    description: game.description,
    buildNotes: game.buildNotes || "",
    genres: game.genres,
    controls: game.controls,
    orientation: game.orientation,
    advanced: game.advanced,
    mobileOptimized: Boolean(game.mobileOptimized),
    mobileOnly: Boolean(game.mobileOnly),
    paid: game.price > 0,
    price: game.price ? (game.price / 100).toFixed(2) : "4.99",
    slug: game.slug,
    rightsConfirmed: game.rightsConfirmed,
    refundPolicyId: validRefundPolicyId,
    aiDisclosure: game.aiDisclosure || DEFAULT_AI_DISCLOSURE,
  };
}

export type StudioGameDraftState = ReturnType<typeof useStudioGameDraft>;

/** Shared draft form state across Store Page, Pricing, and Rating & AI tabs so switching tabs never drops unsaved edits. */
export function useStudioGameDraft(studio: StudioGame, onSaved: (value: StudioGame) => void) {
  const { toast } = useApp();
  const game = studio.game;
  const [draft, setDraft] = useState(() => initialDraft(studio));
  const [cover, setCover] = useState<MediaAttachment | undefined>(game.cover);
  const [shots, setShots] = useState<MediaAttachment[]>(game.screenshots);
  const [localPreviews, setLocalPreviews] = useState<Record<string, string>>({});
  const previewsRef = useRef<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [baseline, setBaseline] = useState(() =>
    JSON.stringify({ draft: initialDraft(studio), cover: game.cover?.id || "", shots: game.screenshots.map(s => s.id) }),
  );

  const rememberPreview = (mediaId: string, url?: string) => {
    if (!url) return;
    setLocalPreviews(current => {
      const previous = current[mediaId];
      if (previous && previous !== url && typeof URL.revokeObjectURL === "function") {
        URL.revokeObjectURL(previous);
      }
      const next = { ...current, [mediaId]: url };
      previewsRef.current = next;
      return next;
    });
  };

  useEffect(
    () => () => {
      if (typeof URL.revokeObjectURL === "function") {
        for (const url of Object.values(previewsRef.current)) URL.revokeObjectURL(url);
      }
      previewsRef.current = {};
    },
    [],
  );

  // Sync baseline when switching to a different game id.
  const gameId = game.id;
  useEffect(() => {
    const next = initialDraft(studio);
    setDraft(next);
    setCover(studio.game.cover);
    setShots(studio.game.screenshots);
    if (typeof URL.revokeObjectURL === "function") {
      for (const url of Object.values(previewsRef.current)) URL.revokeObjectURL(url);
    }
    previewsRef.current = {};
    setLocalPreviews({});
    setError("");
    setBaseline(
      JSON.stringify({
        draft: next,
        cover: studio.game.cover?.id || "",
        shots: studio.game.screenshots.map(s => s.id),
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId]);

  const currentSnapshot = useMemo(
    () => JSON.stringify({ draft, cover: cover?.id || "", shots: shots.map(s => s.id) }),
    [draft, cover, shots],
  );
  const dirty = currentSnapshot !== baseline;

  const set = <K extends keyof typeof draft>(key: K, value: (typeof draft)[K]) =>
    setDraft(current => ({ ...current, [key]: value }));

  const toggle = <T extends string>(list: T[], value: T, max: number) =>
    list.includes(value) ? list.filter(item => item !== value) : list.length < max ? [...list, value] : list;

  const save = async (event?: FormEvent) => {
    event?.preventDefault();
    setBusy(true);
    setError("");
    const cents = draft.paid ? Math.round(Number(draft.price) * 100) : 0;
    const input: StudioGameInput = {
      title: draft.title,
      description: draft.description,
      buildNotes: draft.buildNotes,
      genres: draft.genres,
      controls: draft.controls,
      orientation: draft.orientation,
      advanced: draft.advanced,
      mobileOptimized: draft.mobileOptimized,
      mobileOnly: draft.mobileOnly,
      price: Number.isFinite(cents) ? cents : 0,
      coverMediaId: cover?.id || "",
      screenshotMediaIds: shots.map(shot => shot.id),
      rightsConfirmed: draft.rightsConfirmed,
      aiDisclosure: draft.aiDisclosure,
      ...(draft.paid && draft.refundPolicyId ? { refundPolicyId: draft.refundPolicyId } : {}),
      revision: studio.game.revision,
      ...(!studio.game.publishedAt && draft.slug !== studio.game.slug ? { slug: draft.slug } : {}),
    };
    try {
      const saved = await studioApi.update(studio.game.id, input);
      onSaved(saved);
      setBaseline(currentSnapshot);
      toast("Saved.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Your changes didn't save. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return {
    draft,
    setDraft,
    set,
    toggle,
    cover,
    setCover,
    shots,
    setShots,
    localPreviews,
    rememberPreview,
    busy,
    error,
    dirty,
    save,
  };
}

/** Shows a local object-URL preview immediately after upload and polls until media inspection passes
 * so freshly uploaded covers/screenshots never flash a 404 while variants or inspection finish. */
function StudioMediaPreview({
  media,
  localUrl,
  alt,
  className,
  onReady,
}: {
  media: MediaAttachment;
  localUrl?: string;
  alt: string;
  className: string;
  onReady: (fresh: MediaAttachment) => void;
}) {
  const pendingInspection =
    media.inspectionState === "pending" || media.inspectionState === "inspecting";
  const readyRef = useRef(onReady);
  readyRef.current = onReady;

  useEffect(() => {
    if (!pendingInspection) return;
    let alive = true;
    const controller = new AbortController();
    let attempts = 0;
    const poll = () => {
      if (!alive || attempts >= 20) return;
      attempts += 1;
      void services.media
        .status(media.id, controller.signal)
        .then(status => {
          if (!alive) return;
          if (status.inspectionState === "passed") {
            readyRef.current({ ...media, ...status });
            return;
          }
          if (status.inspectionState === "pending" || status.inspectionState === "inspecting") {
            timer = window.setTimeout(poll, 1200);
          }
        })
        .catch(() => {
          if (alive && attempts < 20) timer = window.setTimeout(poll, 2000);
        });
    };
    let timer = window.setTimeout(poll, 800);
    return () => {
      alive = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [media, pendingInspection]);

  if (localUrl) {
    return <img src={localUrl} alt={alt} className={className} />;
  }
  if (pendingInspection) {
    return (
      <span className="glint-cover-blank" role="status">
        Processing…
      </span>
    );
  }
  return <MediaImage mediaId={media.id} media={media} alt={alt} className={className} />;
}

export function StudioSaveBar({
  editor,
  publishControls,
}: {
  editor: StudioGameDraftState;
  publishControls?: ReactNode;
}) {
  return (
    <div className="studio-save-bar" role="region" aria-label="Save and publish">
      <div className="studio-save-bar-copy">
        <label className="glint-check">
          <input
            type="checkbox"
            checked={editor.draft.rightsConfirmed}
            onChange={event => editor.set("rightsConfirmed", event.target.checked)}
          />
          <span>I have the rights to publish this game and everything in it.</span>
        </label>
        {editor.error && (
          <p className="glint-form-error" role="alert">
            {editor.error}
          </p>
        )}
      </div>
      <div className="studio-save-bar-actions">
        {editor.dirty && <span className="glint-neutral-pill">Unsaved changes</span>}
        <button
          type="button"
          className="glint-button glint-button-accent glint-button-large"
          disabled={editor.busy}
          onClick={() => void editor.save()}
        >
          {editor.busy ? "Saving…" : "Save draft changes"}
        </button>
        {publishControls}
      </div>
    </div>
  );
}

export function StoreDetailsTab({
  studio,
  editor,
  showSaveBar = true,
}: {
  studio: StudioGame;
  editor: StudioGameDraftState;
  showSaveBar?: boolean;
}) {
  const genres = useGlintResource(() => glintApi.genres(), []);
  const { draft, set, setDraft, toggle, cover, setCover, shots, setShots, localPreviews, rememberPreview } = editor;
  const game = studio.game;
  return (
    <form className="glint-studio-form" onSubmit={editor.save} noValidate>
      <Section title="Game details" id="details">
        <label className="glint-field">
          <span>Title</span>
          <input value={draft.title} onChange={event => set("title", event.target.value)} minLength={2} maxLength={120} required />
        </label>
        <label className="glint-field">
          <span>Address</span>
          <input
            value={draft.slug}
            onChange={event => set("slug", event.target.value.toLowerCase())}
            disabled={!!game.publishedAt}
            pattern="[a-z0-9-]{3,48}"
            aria-describedby="slug-note"
          />
        </label>
        <p className="glint-muted" id="slug-note">
          {game.publishedAt ? (
            "The address can't change after publishing."
          ) : (
            <>
              Players open it at <code className="glint-mono">/games/{draft.slug}</code>.
            </>
          )}
        </p>
        <label className="glint-field">
          <span>About</span>
          <textarea value={draft.description} onChange={event => set("description", event.target.value)} rows={6} maxLength={8000} />
        </label>
        <label className="glint-field">
          <span>Latest update notes (optional)</span>
          <textarea
            value={draft.buildNotes}
            onChange={event => set("buildNotes", event.target.value)}
            rows={3}
            maxLength={1500}
            placeholder="Shown under What's new on your game page."
          />
        </label>
      </Section>

      <Section title="Cover and screenshots" id="media">
        <div className="glint-studio-images">
          <div className="glint-studio-cover">
            {cover ? (
              <StudioMediaPreview
                media={cover}
                localUrl={localPreviews[cover.id]}
                alt="Cover"
                className="glint-cover-image"
                onReady={fresh => setCover(current => (current?.id === fresh.id ? fresh : current))}
              />
            ) : (
              <span className="glint-cover-blank">16:10</span>
            )}
          </div>
          <div className="glint-actions">
            <ImagePicker
              label={cover ? "Replace cover" : "Upload cover"}
              onUploaded={(media, localUrl) => {
                rememberPreview(media.id, localUrl);
                setCover(media);
              }}
            />
            {cover && (
              <button type="button" className="glint-button" onClick={() => setCover(undefined)}>
                Remove cover
              </button>
            )}
          </div>
          <p className="glint-muted">The cover is 16:10, at least 640 by 400 pixels.</p>
        </div>
        <div className="glint-shots">
          {shots.map(shot => (
            <figure key={shot.id} className="glint-studio-shot">
              <StudioMediaPreview
                media={shot}
                localUrl={localPreviews[shot.id]}
                alt="Screenshot"
                className="glint-shot"
                onReady={fresh =>
                  setShots(current => current.map(item => (item.id === fresh.id ? fresh : item)))
                }
              />
              <button
                type="button"
                className="glint-link-button"
                onClick={() => setShots(current => current.filter(item => item.id !== shot.id))}
              >
                Remove
              </button>
            </figure>
          ))}
        </div>
        {shots.length < 8 && (
          <ImagePicker
            label="Add screenshots"
            onUploaded={(media, localUrl) => {
              rememberPreview(media.id, localUrl);
              setShots(current => (current.length < 8 ? [...current, media] : current));
            }}
          />
        )}
      </Section>

      <Section title="How it plays" id="plays">
        <fieldset className="glint-chips" aria-label="Genres">
          <legend>Genres (up to 3)</legend>
          {genres.value?.items.map(genre => (
            <label key={genre.value} className={`glint-chip${draft.genres.includes(genre.value) ? " is-active" : ""}`}>
              <input
                type="checkbox"
                className="sr-only"
                checked={draft.genres.includes(genre.value)}
                onChange={() => set("genres", toggle(draft.genres, genre.value, 3))}
              />
              {genre.label}
            </label>
          ))}
        </fieldset>
        <fieldset>
          <legend>Controls</legend>
          {CONTROLS.map(([value, label]) => (
            <label key={value} className="glint-check">
              <input
                type="checkbox"
                checked={draft.controls.includes(value)}
                onChange={() => set("controls", toggle(draft.controls, value, 3))}
              />
              <span>{label}</span>
            </label>
          ))}
        </fieldset>
        <label className="glint-select">
          <span>Orientation</span>
          <select value={draft.orientation} onChange={event => set("orientation", event.target.value as GlintGame["orientation"])}>
            {ORIENTATIONS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="glint-radio-stack">
          <legend>Where It Plays</legend>
          {SCREENS.map(([value, label, detail]) => (
            <label key={value} className="glint-check">
              <input
                type="radio"
                name={`glint-screens-${game.id}`}
                checked={(draft.mobileOnly ? "mobile" : draft.mobileOptimized ? "both" : "desktop") === value}
                onChange={() =>
                  setDraft(current => ({ ...current, mobileOptimized: value !== "desktop", mobileOnly: value === "mobile" }))
                }
              />
              <span>
                <strong>{label}</strong>: {detail}
              </span>
            </label>
          ))}
        </fieldset>
        <label className="glint-check">
          <input type="checkbox" checked={draft.advanced} onChange={event => set("advanced", event.target.checked)} />
          <span>
            Needs advanced browser features (threads or SharedArrayBuffer, as Godot 4 and some Unity builds do). The game opens in
            a full-screen player.
          </span>
        </label>
      </Section>

      {showSaveBar && <StudioSaveBar editor={editor} />}
    </form>
  );
}

export function PricingPayoutsTab({
  studio,
  editor,
  onSaved,
  onRefresh,
  showSaveBar = true,
}: {
  studio: StudioGame;
  editor: StudioGameDraftState;
  onSaved: (value: StudioGame) => void;
  onRefresh: () => void;
  showSaveBar?: boolean;
}) {
  const { draft, set } = editor;
  const game = studio.game;
  const sellerTerms = useSellerFeeTerms(studio.store.owner && draft.paid);
  const paid = game.price > 0;
  return (
    <div className="studio-entries">
      <form className="glint-studio-form" onSubmit={editor.save} noValidate>
        <Section title="Price & refund policy" id="price">
          <div className="glint-switch" role="radiogroup" aria-label="Price">
            <button
              type="button"
              role="radio"
              aria-checked={!draft.paid}
              className={!draft.paid ? "is-active" : ""}
              onClick={() => set("paid", false)}
              disabled={game.state === "published"}
            >
              Free
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={draft.paid}
              className={draft.paid ? "is-active" : ""}
              onClick={() => set("paid", true)}
              disabled={game.state === "published"}
            >
              Paid
            </button>
          </div>
          {game.state === "published" && <p className="glint-muted">Unpublish the game to switch between free and paid.</p>}
          {!draft.paid && <p className="glint-muted">{GLINT_PASS_CREATOR_NOTE}</p>}
          {draft.paid && (
            <label className="glint-field">
              <span>Price (USD)</span>
              <input type="number" min={0.5} step={0.01} value={draft.price} onChange={event => set("price", event.target.value)} />
            </label>
          )}
          {draft.paid && <SellerNetPreview price={Math.round(Number(draft.price) * 100)} terms={sellerTerms} />}
          {draft.paid && studio.refundPolicies.length > 0 && (
            <>
              <label className="glint-field">
                <span>Refund policy</span>
                <select value={draft.refundPolicyId} onChange={event => set("refundPolicyId", event.target.value)}>
                  {studio.refundPolicies.map(policy => (
                    <option key={policy.id} value={policy.id}>
                      {policy.title}
                    </option>
                  ))}
                </select>
              </label>
              <p className="glint-muted">
                {studio.refundPolicies.find(policy => policy.id === draft.refundPolicyId)?.text} Buyers see it before they pay,
                and you handle their refund requests in Orders.
              </p>
            </>
          )}
          {draft.paid && (
            <p className="glint-muted">
              Players buy it once and keep it. Foundry's platform fee for your membership applies. Paid games are separate
              purchases and aren't part of Player Pass.
            </p>
          )}
          <div className="glint-actions">
            <Link className="glint-link-button" to={glintPath("/studio/payouts")}>
              Manage Stripe payouts &amp; seller agreement
            </Link>
          </div>
        </Section>
        {showSaveBar && <StudioSaveBar editor={editor} />}
      </form>

      {paid && (
        <Section title="Seller details" id="seller">
          <SellerDetails studio={studio} onSaved={onSaved} />
        </Section>
      )}
      {paid && <StudioSale studio={studio} onChange={onRefresh} />}
    </div>
  );
}

export function RatingAiTab({
  studio,
  editor,
  onSaved,
  showSaveBar = true,
}: {
  studio: StudioGame;
  editor: StudioGameDraftState;
  onSaved: (value: StudioGame) => void;
  showSaveBar?: boolean;
}) {
  const game = studio.game;
  return (
    <div className="studio-entries">
      <Section title="Content rating" id="rating">
        <p className="glint-muted">
          Rating answers save as soon as you submit them below. They don&apos;t wait for Save draft changes.
        </p>
        <RatingQuestions
          title="Rate your game"
          value={game.contentRating}
          onApply={async input => onSaved(await studioApi.rate(game.id, input))}
        />
      </Section>

      <form className="glint-studio-form" onSubmit={editor.save} noValidate>
        <Section title="AI authorship disclosure" id="ai-disclosure">
          <AiDisclosureEditor
            variant="glint"
            value={editor.draft.aiDisclosure}
            onChange={next => editor.set("aiDisclosure", next)}
          />
        </Section>
        {showSaveBar && <StudioSaveBar editor={editor} />}
      </form>
    </div>
  );
}
