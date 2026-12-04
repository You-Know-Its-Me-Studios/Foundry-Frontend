import { lazy, Suspense, useEffect } from "react";
import { Avatar } from "../components/ui/avatar";
import { ErrorBox } from "../components/ui/errors";
import { ProfilePhotoField } from "../components/ProfilePhotoField";
import { usePerson } from "../app/state";
import { useExpansion } from "../app/expansion";
import { marketplaceServices } from "../services/marketplace";
import { SectionLoader } from "../components/loading/Loaders";
import type { SetupDraft } from "./state";

const StorefrontForm = lazy(() =>
  import("../pages/SellerSetup").then(module => ({ default: module.StorefrontForm }))
);
export function SetupProfile({
  value,
  onChange,
  errors,
  disabled,
  onUploading
}: {
  value: SetupDraft;
  onChange: (patch: Partial<SetupDraft>) => void;
  errors: Record<string, string>;
  disabled: boolean;
  onUploading: (value: boolean) => void;
}) {
  const person = usePerson()!,
    preview = {
      ...person,
      ...value,
      timezone: value.timezone ?? person.timezone,
      showTimezone: value.showTimezone ?? person.showTimezone,
      avatarMediaId: value.avatarMediaId || undefined
    };
  return (
    <div className="setup-profile-layout">
      <div className="setup-profile-fields">
        <p className="muted">
          Your display name and profile are shared across Foundry and Alloy. Your private legal name
          is collected separately only if you choose to sell.
        </p>
        <ProfilePhotoField
          profile={preview}
          onChange={avatarMediaId => onChange({ avatarMediaId })}
          disabled={disabled}
          onUploading={onUploading}
          error={errors.avatarMediaId}
        />
        <label data-field="name">
          Display Name
          <input
            value={value.name}
            maxLength={80}
            disabled={disabled}
            onChange={event => onChange({ name: event.target.value })}
            aria-invalid={!!errors.name}
          />
          {errors.name && <small className="field-error">{errors.name}</small>}
        </label>
        <label data-field="handle">
          Username
          <input
            value={value.handle}
            maxLength={30}
            autoCapitalize="none"
            spellCheck={false}
            disabled={disabled}
            onChange={event => onChange({ handle: event.target.value })}
            aria-invalid={!!errors.handle}
          />
          <small>3–30 lowercase letters, numbers, or underscores.</small>
          {errors.handle && <small className="field-error">{errors.handle}</small>}
        </label>

        <label data-field="headline">
          Headline <span className="muted">(Optional)</span>
          <input
            value={value.headline}
            maxLength={200}
            disabled={disabled}
            onChange={event => onChange({ headline: event.target.value })}
            aria-invalid={!!errors.headline}
          />
          {errors.headline && <small className="field-error">{errors.headline}</small>}
        </label>
        <label data-field="bio">
          About You <span className="muted">(Optional)</span>
          <textarea
            value={value.bio}
            maxLength={12000}
            rows={4}
            disabled={disabled}
            onChange={event => onChange({ bio: event.target.value })}
            aria-invalid={!!errors.bio}
          />
          {errors.bio && <small className="field-error">{errors.bio}</small>}
        </label>
        <label>
          Who Can See Your Profile?
          <select
            value={value.visibility}
            disabled={disabled}
            onChange={event =>
              onChange({
                visibility: event.target.value as SetupDraft["visibility"]
              })
            }
          >
            <option value="private">Private (only you)</option>
            <option value="members">Signed-In Users (Foundry accounts only)</option>
            <option value="public">Public (anyone)</option>
          </select>
        </label>
        <p className="muted small">You can add work samples and more profile details later.</p>
      </div>
      {
        <aside className="setup-profile-preview" aria-label="Profile Preview">
          <Avatar person={preview} />
          <h3>{value.name || "Your Display Name"}</h3>
          <p className="muted">@{value.handle || "username"}</p>
          {value.headline && <p>{value.headline}</p>}
          {value.bio && <p>{value.bio}</p>}
          <small>
            {value.visibility === "private"
              ? "Private Profile"
              : value.visibility === "members"
                ? "Signed-In Users Only"
                : "Public Profile"}
          </small>
        </aside>
      }
    </div>
  );
}
/** The storefront step: a storefront for free products. Paid selling is set up later, on demand. */
export function SellerSetup({
  draft,
  onDraft,
  beforeSave,
  refresh,
  onContinue,
  onPendingChange,
  errors,
  error
}: {
  draft?: { name: string; handle: string };
  onDraft: (value: { name: string; handle: string }) => void;
  beforeSave: () => Promise<void>;
  refresh: () => Promise<unknown>;
  onContinue?: () => void | Promise<void>;
  onPendingChange?: (pending: boolean) => void;
  errors?: Record<string, string>;
  error?: Error;
}) {
  const person = usePerson()!,
    state = useExpansion(`onboarding-seller:${person.id}:storefront`, () =>
      marketplaceServices.account()
    );
  const pendingSetup = !state.data && !state.error;
  useEffect(() => {
    onPendingChange?.(pendingSetup);
    return () => onPendingChange?.(false);
  }, [pendingSetup, onPendingChange]);
  if (!state.data)
    return (
      <>
        <ErrorBox
          variant="inline"
          error={state.error ? "Couldn’t load seller setup." : undefined}
        />
        {state.error ? (
          <button className="button subtle" onClick={() => void state.refresh()}>
            Retry
          </button>
        ) : (
          <SectionLoader label="Loading Seller Setup…" />
        )}
      </>
    );
  return (
    <Suspense fallback={<SectionLoader label="Loading Seller Setup…" />}>
      <StorefrontForm
        onboarding
        store={state.data.stores.find(store => store.permission === "owner")}
        canCreate={!state.data.stores.some(store => store.permission === "owner")}
        initialDraft={draft}
        onDraftChange={onDraft}
        beforeSave={beforeSave}
        fieldErrors={errors}
        setupError={error}
        onPendingChange={onPendingChange}
        onSaved={async () => {
          await state.refresh();
          await refresh();
          await onContinue?.();
        }}
      />
    </Suspense>
  );
}
