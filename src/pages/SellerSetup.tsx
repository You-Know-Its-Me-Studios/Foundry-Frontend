import { openStripeWindow } from "../services/stripe-window";
import { ServiceError } from "../domain/models";
import { useEffectEvent, useEffect, useRef, useState, type SetStateAction } from "react";
import { useBeforeUnload, useBlocker } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { useApp, usePerson, useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import { marketplaceServices as market, type StoreInput } from "../services/marketplace";
import {
  storeImageProblem,
  storeInitials,
  type MarketAccount,
  type PublicMarketStore
} from "../domain/marketplace";
import { PageNavigation } from "../components/PageNavigation";
import { Badge, Confirm, DateLabel } from "../components/ui/core";
import { ErrorBox } from "../components/ui/errors";
import { Field } from "../components/ui/field";
import { MediaImage } from "../components/ui/media";
import { UploadField } from "../components/ui/upload-field";
import { InlineLoader, SectionLoader } from "../components/loading/Loaders";
import { DIRECT_PAYMENTS_NOTE } from "../content/seller-payments";
import "../foundry-commerce.css";
import "../journeys.css";
import "../marketplace.css";

const storeBlank: StoreInput = {
  handle: "",
  name: "",
  description: "",
  logoMediaId: "",
  bannerMediaId: "",
  website: "",
  supportEmail: "",
  supportText: "",
  sellerDisclosure: "",
  defaultLicenseKind: "",
  defaultRefundPolicyId: "",
  defaultUpdatePolicy: "",
  revision: 0
};
export type StoreSettingsSection = "branding" | "support" | "payouts";
/** Lets the Studio save pending settings edits before it publishes the storefront. */
export type StorefrontFormControl = { saveIfDirty: () => Promise<void> };
export const STOREFRONT_SETTINGS_FORM = "storefront-settings-form";
/** The storefront publish requirements, in the order the readiness banner shows them. */
export function storefrontReadiness(
  store: Pick<StoreInput, "description" | "supportEmail" | "supportText" | "sellerDisclosure">
) {
  return [
    {
      field: "description",
      section: "branding",
      label: "Description",
      complete: store.description.trim().length >= 30
    },
    {
      field: "supportEmail",
      section: "support",
      label: "Support Email",
      complete: !!store.supportEmail.trim()
    },
    {
      field: "supportText",
      section: "support",
      label: "Support Details",
      complete: store.supportText.trim().length >= 10
    },
    {
      field: "sellerDisclosure",
      section: "support",
      label: "Seller Disclosures",
      complete: store.sellerDisclosure.trim().length >= 10
    }
  ] as const;
}
/** Search parameters other than the settings section and focused field. */
const sectionParams = (search: string) => {
  const params = new URLSearchParams(search);
  params.delete("section");
  params.delete("focus");
  return params.toString();
};
export function StorefrontForm({
  store,
  canCreate,
  onSaved,
  onboarding = false,
  initialDraft,
  onDraftChange,
  beforeSave,
  onPendingChange,
  fieldErrors = {},
  setupError,
  section,
  focusField,
  controller
}: {
  store?: PublicMarketStore;
  canCreate: boolean;
  onSaved: (id: string) => Promise<void>;
  onboarding?: boolean;
  initialDraft?: { name: string; handle: string };
  onDraftChange?: (value: { name: string; handle: string }) => void;
  beforeSave?: () => Promise<void>;
  onPendingChange?: (pending: boolean) => void;
  fieldErrors?: Record<string, string>;
  setupError?: Error;
  /** The settings section to show for an existing storefront; "team" shows no form fields. */
  section?: StoreSettingsSection | "team";
  /** A field to focus once it is shown, such as one the readiness banner links to. */
  focusField?: string;
  controller?: { current: StorefrontFormControl | null };
}) {
  const task = useTask(),
    [form, installForm] = useState<StoreInput>(storeBlank);
  useEffect(() => {
    onPendingChange?.(task.pending);
    return () => onPendingChange?.(false);
  }, [task.pending, onPendingChange]);
  const dirty = useRef(false),
    loadedId = useRef(store?.id),
    formElement = useRef<HTMLFormElement>(null),
    logoField = useRef<HTMLDivElement>(null),
    bannerField = useRef<HTMLDivElement>(null),
    committed = useRef<PublicMarketStore | undefined>(store);
  const errors = { ...fieldErrors, ...(task.error?.fields || {}) };
  const inlineFieldError =
    !!task.error &&
    Object.keys(task.error.fields).length > 0 &&
    Object.keys(task.error.fields).every(key => ["name", "handle"].includes(key));
  useEffect(() => {
    const key = ["name", "handle"].find(key => task.error?.fields[key]);
    if (key)
      formElement.current
        ?.querySelector<HTMLElement>(`[data-field="${key}"] input, [data-field="${key}"] textarea`)
        ?.focus();
  }, [task.error]);
  useEffect(() => {
    if (!focusField) return;
    requestAnimationFrame(() =>
      formElement.current
        ?.querySelector<HTMLElement>(
          `[data-field="${focusField}"] input, [data-field="${focusField}"] textarea`
        )
        ?.focus()
    );
  }, [focusField, section]);
  const setForm = (value: SetStateAction<StoreInput>) => {
    dirty.current = true;
    task.clearError();
    installForm(previous => {
      const next = typeof value === "function" ? value(previous) : value;
      return next;
    });
  };
  const notifyDraft = useEffectEvent((name: string, handle: string) => {
    if (dirty.current) onDraftChange?.({ name, handle });
  });
  useEffect(() => {
    notifyDraft(form.name, form.handle);
  }, [form.name, form.handle]);
  // Moving between settings sections keeps unsaved edits; leaving them asks first.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !onboarding &&
      dirty.current &&
      (currentLocation.pathname !== nextLocation.pathname ||
        sectionParams(currentLocation.search) !== sectionParams(nextLocation.search))
  );
  useBeforeUnload(e => {
    if (dirty.current) {
      e.preventDefault();
      e.returnValue = "";
    }
  });
  useEffect(() => {
    if (loadedId.current === store?.id && dirty.current) return;
    committed.current = store;
    loadedId.current = store?.id;
    dirty.current = false;
    installForm(
      store
        ? {
            handle: store.handle,
            name: store.name,
            description: store.description,
            logoMediaId: store.logoMediaId || "",
            bannerMediaId: store.bannerMediaId || "",
            website: store.website,
            supportEmail: store.supportEmail,
            supportText: store.supportText,
            sellerDisclosure: store.sellerDisclosure,
            defaultLicenseKind: store.defaultLicenseKind || "",
            defaultRefundPolicyId: store.defaultRefundPolicyId || "",
            defaultUpdatePolicy: store.defaultUpdatePolicy || "",
            revision: store.revision,
            ...(onboarding ? initialDraft : {})
          }
        : { ...storeBlank, ...initialDraft }
    );
  }, [store, initialDraft, onboarding]);
  const save = async () => {
    await beforeSave?.();
    let s: PublicMarketStore;
    try {
      s = await market.saveStore(
        { ...form, revision: committed.current?.revision ?? form.revision },
        committed.current?.id || store?.id
      );
    } catch (cause) {
      if (!onboarding || store) throw cause;
      // Validation/conflict responses are definite failures, not lost
      // creation responses. Preserve their field errors immediately.
      if (cause instanceof ServiceError && !["STORAGE", "UNAVAILABLE"].includes(cause.code))
        throw cause;
      let current: MarketAccount;
      try {
        current = await market.account();
      } catch {
        throw cause;
      }
      const committed = current.stores.find(
        candidate =>
          candidate.permission === "owner" &&
          candidate.handle === form.handle.trim() &&
          candidate.name === form.name.trim()
      );
      if (!committed) throw cause;
      s = committed;
    }
    committed.current = s;
    dirty.current = false;
    await onSaved(s.id);
  };
  useEffect(() => {
    if (!controller) return;
    controller.current = {
      saveIfDirty: async () => {
        if (!dirty.current) return;
        if (!formElement.current?.reportValidity())
          throw new Error("Fix the highlighted storefront settings, then publish again.");
        const saved = await task.run(async () => {
          await save();
          return true;
        });
        if (!saved) throw new Error("Fix the storefront settings below, then publish again.");
      }
    };
    return () => {
      controller.current = null;
    };
  });
  if (!store && !canCreate) return null;
  const settings = !!store && !onboarding;
  // A store from before separate images shows its branding image in both slots.
  const logo = form.logoMediaId || store?.brandingMediaId || "";
  const banner = form.bannerMediaId || store?.brandingMediaId || "";
  const openUpload = (field: { current: HTMLDivElement | null }) =>
    field.current?.querySelector<HTMLButtonElement>(".upload-field .button")?.click();
  const shown = (name: StoreSettingsSection) => !settings || (section || "branding") === name;
  return (
    <>
      <form
        ref={formElement}
        id={
          onboarding ? "onboarding-storefront-form" : settings ? STOREFRONT_SETTINGS_FORM : undefined
        }
        className={settings ? "market-form store-settings-form" : "panel market-form"}
        onSubmit={e => {
          e.preventDefault();
          void task.run(save, "Store Settings Saved!");
        }}
      >
        {!onboarding && !store && <h2>Your Storefront Name and Address</h2>}
        <section className="store-settings-section" hidden={!shown("branding")}>
          {settings && (
            <>
              <div className="store-header-preview" aria-label="Storefront Header Preview">
                <div className="store-header-banner">
                  {banner ? (
                    <MediaImage mediaId={banner} alt="" />
                  ) : (
                    <span className="muted small">Banner · 1500 × 500 px</span>
                  )}
                  <button
                    type="button"
                    className="button small store-header-media-action store-header-banner-change"
                    onClick={() => openUpload(bannerField)}
                  >
                    Change Banner
                  </button>
                </div>
                <div className="store-header-identity">
                  <div className="store-header-logo">
                    {logo ? (
                      <MediaImage mediaId={logo} alt="" />
                    ) : (
                      <span aria-hidden="true">{storeInitials(form.name)}</span>
                    )}
                    <button
                      type="button"
                      className="button small store-header-media-action store-header-logo-change"
                      aria-label="Edit Store Logo"
                      onClick={() => openUpload(logoField)}
                    >
                      Edit
                    </button>
                  </div>
                  <div className="store-header-name">
                    <strong>{form.name || "Storefront Name"}</strong>
                    <span className="store-handle">/stores/{form.handle || "your-handle"}</span>
                  </div>
                </div>
              </div>
              <div className="store-image-specs">
                <p>
                  <strong>Store Logo</strong> 512 × 512 px square, min 256 × 256
                </p>
                <p>
                  <strong>Store Banner</strong> 1500 × 500 px 3:1, up to 4:1, min 900 × 300
                </p>
              </div>
              <div className="form-grid">
                <div ref={logoField}>
                  <UploadField
                    destinationKey={`storefront-logo:${store.id}`}
                    imageOnly
                    single
                    label="Store Logo"
                    actionLabel="Upload Logo"
                    existingLabel="Logo from My Files"
                    name="logoMediaId"
                    error={errors.logoMediaId}
                    initialMediaId={form.logoMediaId || undefined}
                    checkImage={(width, height) => storeImageProblem("logo", width, height)}
                    onStored={id => setForm(v => ({ ...v, logoMediaId: id }))}
                    onRemove={() => setForm(v => ({ ...v, logoMediaId: "" }))}
                  />
                </div>
                <div ref={bannerField}>
                  <UploadField
                    destinationKey={`storefront-banner:${store.id}`}
                    imageOnly
                    single
                    label="Store Banner"
                    actionLabel="Upload Banner"
                    existingLabel="Banner from My Files"
                    name="bannerMediaId"
                    error={errors.bannerMediaId}
                    initialMediaId={form.bannerMediaId || undefined}
                    checkImage={(width, height) => storeImageProblem("banner", width, height)}
                    onStored={id => setForm(v => ({ ...v, bannerMediaId: id }))}
                    onRemove={() => setForm(v => ({ ...v, bannerMediaId: "" }))}
                  />
                </div>
              </div>
            </>
          )}
          <div className="form-grid">
            <Field label="Storefront Name" name="name" error={errors.name} required>
              <input
                value={form.name}
                required
                minLength={2}
                maxLength={100}
                onChange={e => setForm({ ...form, name: e.target.value })}
              />
            </Field>
            <Field label="Storefront Handle" name="handle" error={errors.handle} required>
              <input
                value={form.handle}
                required
                pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                minLength={3}
                maxLength={60}
                onChange={e => setForm({ ...form, handle: e.target.value.toLowerCase() })}
              />
            </Field>
          </div>
          {!settings && (
            <p className="journey-url">
              Public URL: {window.location.origin}/stores/
              {form.handle || "your-handle"}
            </p>
          )}
          {settings && (
            <Field
              label="Description"
              name="description"
              hint="Required to publish. At least 30 characters about what you make."
            >
              <textarea
                value={form.description}
                rows={4}
                maxLength={3000}
                onChange={e => setForm({ ...form, description: e.target.value })}
              />
            </Field>
          )}
        </section>
        {settings && (
          <section className="store-settings-section" hidden={!shown("support")}>
            <div className="form-grid">
              <Field
                label="Public Support Email"
                name="supportEmail"
                required
                hint={
                  store.visibility === "private" ? "Required to publish your storefront." : undefined
                }
              >
                <input
                  type="email"
                  value={form.supportEmail}
                  required={store.visibility !== "private"}
                  placeholder="support@your-studio.com"
                  onChange={e => setForm({ ...form, supportEmail: e.target.value })}
                />
              </Field>
              <Field label="Creator Website (Optional)">
                <input
                  value={form.website}
                  type="url"
                  placeholder="https://your-site.com"
                  onChange={e => setForm({ ...form, website: e.target.value })}
                />
              </Field>
            </div>
            <Field
              label="Support Details"
              name="supportText"
              required
              hint="Tell buyers how and when they can reach you for help. Required to publish."
            >
              <input
                value={form.supportText}
                maxLength={1500}
                placeholder="e.g., Email support Mon-Fri, replies within 2 business days"
                onChange={e => setForm({ ...form, supportText: e.target.value })}
              />
            </Field>
            <Field
              label="Public Seller Disclosures"
              name="sellerDisclosure"
              required
              hint="Required to publish. Include the business or trader information required for your selling status. Identity-verification data stays private."
            >
              <textarea
                value={form.sellerDisclosure}
                rows={4}
                maxLength={2000}
                placeholder={
                  'Solo creator: "Sold by Alex Rivera, an individual creator based in Canada."\nRegistered business: "Sold by Rivera Games LLC, 100 Main St, Austin, TX, USA. Registration no. 123456."'
                }
                onChange={e => setForm({ ...form, sellerDisclosure: e.target.value })}
              />
            </Field>
          </section>
        )}
        {settings && (
          <section className="store-settings-section" hidden={!shown("payouts")}>
            <StoreProductDefaults
              storeId={store.id}
              value={form}
              error={errors.defaultRefundPolicyId}
              onChange={value => setForm(current => ({ ...current, ...value }))}
            />
          </section>
        )}
        <ErrorBox
          variant={onboarding ? "inline" : "section"}
          error={
            inlineFieldError || task.error?.message === setupError?.message ? undefined : task.error
          }
        />
        {task.error &&
          !Object.keys(task.error.fields).length &&
          task.error.message !== setupError?.message && (
            <button
              type="button"
              className="text-link"
              disabled={task.pending}
              onClick={() => {
                if (task.error?.code === "CONFLICT")
                  void task.run(async () => {
                    const value = await market.account();
                    const current = value.stores.find(row => row.permission === "owner");
                    if (!current)
                      throw new Error("Your storefront could not be loaded. Try again.");
                    committed.current = current;
                    installForm(previous => ({ ...previous, revision: current.revision }));
                  });
                else formElement.current?.requestSubmit();
              }}
            >
              {task.error.code === "CONFLICT" ? "Reload Storefront" : "Retry"}
            </button>
          )}
        {!onboarding && !store && (
          <button className="button" disabled={task.pending}>
            Create Storefront
          </button>
        )}
      </form>
      {blocker.state === "blocked" && (
        <Confirm
          title="Leave Unsaved Storefront Changes?"
          body="Your changes have not been saved."
          confirmLabel="Leave Without Saving"
          onClose={() => blocker.reset()}
          onConfirm={async () => {
            dirty.current = false;
            blocker.proceed();
          }}
        />
      )}
    </>
  );
}

type ProductDefaults = Pick<
  StoreInput,
  "defaultLicenseKind" | "defaultRefundPolicyId" | "defaultUpdatePolicy"
>;
/** Terms a storefront's new products start from. Each product still saves its own exact
 * license, refund and update policy versions when it is created. */
function StoreProductDefaults({
  storeId,
  value,
  error,
  onChange
}: {
  storeId: string;
  value: ProductDefaults;
  error?: string;
  onChange: (value: Partial<ProductDefaults>) => void;
}) {
  const person = usePerson()!;
  // Shares the product editor's account read, which carries the current policy choices.
  const account = useExpansion(`market-editor-account:${person.id}:${storeId}`, () =>
    market.account({ targetId: storeId })
  );
  return (
    <fieldset className="form-stack">
      <legend>Default Terms for New Products</legend>
      <p className="small muted">
        New products start with these terms. You confirm them on each product before it is
        published, and each product keeps the exact policy version it was published with.
      </p>
      <ErrorBox error={account.error} retry={() => void account.refresh()} />
      <div className="form-grid">
        <Field label="Default License">
          <select
            value={value.defaultLicenseKind}
            onChange={e => onChange({ defaultLicenseKind: e.target.value })}
          >
            <option value="">No Default</option>
            {account.data?.licenses.map(license => (
              <option value={license.id} key={`${license.id}@${license.version}`}>
                {license.title}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Default Refund Policy" error={error}>
          <select
            value={value.defaultRefundPolicyId}
            onChange={e => onChange({ defaultRefundPolicyId: e.target.value })}
          >
            <option value="">No Default</option>
            {account.data?.refunds.map(policy => (
              <option value={policy.id} key={policy.id}>
                {policy.title}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Default Update Entitlement">
          <select
            value={value.defaultUpdatePolicy}
            onChange={e =>
              onChange({
                defaultUpdatePolicy: e.target.value as ProductDefaults["defaultUpdatePolicy"]
              })
            }
          >
            <option value="">No Default</option>
            <option value="purchased-release">Purchased Release</option>
            <option value="one-year">One Year of Updates</option>
            <option value="all-updates">All Future Updates</option>
          </select>
        </Field>
      </div>
    </fieldset>
  );
}

export function SellerPaymentSetup({
  readiness,
  beforeStart,
  application,
  profileId,
  onboarding = false,
  setupError
}: {
  readiness: ReturnType<typeof useExpansion<Awaited<ReturnType<typeof market.sellerReadiness>>>>;
  beforeStart?: () => Promise<void>;
  application: string;
  profileId: string | null;
  onboarding?: boolean;
  setupError?: Error;
}) {
  const countries = useExpansion("market-seller-countries", () => market.countries(), {
    maxAge: 3600000
  });
  const [country, setCountry] = useState("");
  const task = useTask(),
    scope = `${application}:${profileId}`,
    latestScope = useRef(scope);
  latestScope.current = scope;
  const lastRefreshAt = useRef(0);
  const refresh = useEffectEvent(() => {
    if (document.visibilityState !== "hidden") {
      if (Date.now() - lastRefreshAt.current < 5000) return;
      lastRefreshAt.current = Date.now();
      void readiness.refresh({ background: true });
    }
  });
  useEffect(() => {
    latestScope.current = scope;
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      latestScope.current = "";
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [scope]);
  const value = readiness.data,
    selectedCountry = value?.country || country;
  if (onboarding && value?.ready) return null;
  return (
    <section className="panel market-form">
      {!onboarding && (
        <>
          <div className="section-heading">
            <h2>Payment Setup</h2>
            {value && (
              <Badge>
                {value.paymentStatus === "ready" ? "Ready for Paid Products" : "Setup Required"}
              </Badge>
            )}
          </div>
          <p>Needed before you publish paid products. Free products don’t need payment setup.</p>
          <p>{DIRECT_PAYMENTS_NOTE}</p>
        </>
      )}
      {readiness.loading && !value && <SectionLoader label="Checking Seller Setup…" />}
      <ErrorBox
        variant={onboarding ? "inline" : "section"}
        error={readiness.error}
        retry={() => void readiness.refresh()}
      />
      {value && (
        <>
          <ul>
            <li>Identity: {value.identityReady ? "Verified" : "Verification Required"}</li>
            <li>
              Seller agreement:{" "}
              {value.agreementReady ? "Current Agreement Accepted" : "Acceptance Required"}
            </li>
            <li>
              Payments:{" "}
              {value.paymentStatus === "ready"
                ? "Ready"
                : value.paymentStatus === "not-started"
                  ? "Not Set Up"
                  : value.paymentState === "pending-verification"
                    ? "Pending Verification"
                    : value.paymentState === "information-required" ||
                        value.paymentStatus === "restricted"
                      ? "Information Required"
                      : "Setup Incomplete"}
            </li>
          </ul>
          {!value.agreementReady && (
            <p>Review and accept the current Marketplace Seller Agreement. You can accept it before verifying your identity.</p>
          )}
          {!value.ready && (
            <>
              {!value.available && (
                <p className="info-box">
                  Payment setup is unavailable right now. Your identity verification and seller
                  agreement are saved, so check back later.
                </p>
              )}
              {!value.country && (
                <Field
                  label="Seller Country"
                  required
                  hint="Choose the country for the seller payment account."
                >
                  <select
                    value={country}
                    aria-busy={countries.loading}
                    onChange={event => setCountry(event.target.value)}
                    disabled={
                      task.pending ||
                      countries.loading ||
                      !!countries.error ||
                      !countries.data?.length ||
                      !value.identityReady ||
                      !value.agreementReady ||
                      !value.available
                    }
                  >
                    <option value="">
                      {countries.loading
                        ? "Loading Countries…"
                        : countries.error
                          ? "Countries Unavailable"
                          : "Select Country"}
                    </option>
                    {country && !countries.data?.includes(country) && (
                      <option value={country}>
                        {new Intl.DisplayNames(["en"], { type: "region" }).of(country) || country}
                      </option>
                    )}
                    {countries.data?.map(code => (
                      <option key={code} value={code}>
                        {new Intl.DisplayNames(["en"], { type: "region" }).of(code) || code}
                      </option>
                    ))}
                  </select>
                </Field>
              )}
              <ErrorBox
                variant={onboarding ? "inline" : "section"}
                error={countries.error}
                retry={() => void countries.refresh()}
              />
              <button
                className="button"
                disabled={
                  task.pending ||
                  !!readiness.error ||
                  !value.identityReady ||
                  !value.agreementReady ||
                  !value.available ||
                  (!value.country &&
                    (!!countries.error || !countries.data?.includes(selectedCountry))) ||
                  !selectedCountry
                }
                onClick={() =>
                  void task.run(async () => {
                    const requestedScope = latestScope.current;
                    await openStripeWindow(
                      async () => {
                        await beforeStart?.();
                        return market.setupSeller(selectedCountry);
                      },
                      () => requestedScope === latestScope.current
                    );
                    void readiness.refresh({ background: true });
                  })
                }
              >
                {value.paymentStatus === "not-started" ? (
                  "Set Up Payments"
                ) : (
                  "Continue Setup"
                )}
              </button>
            </>
          )}
          <button
            className="button subtle"
            disabled={task.pending || readiness.loading}
            onClick={() => void readiness.refresh()}
          >
            Refresh Seller Setup Status
          </button>
        </>
      )}
      <ErrorBox
        variant={onboarding ? "inline" : "section"}
        error={task.error?.message === setupError?.message ? undefined : task.error}
      />
    </section>
  );
}
export function SellerIdentity({
  account,
  onSaved,
  onboarding = false,
  onPendingChange
}: {
  account: MarketAccount;
  onSaved: () => Promise<void>;
  onboarding?: boolean;
  onPendingChange?: (pending: boolean) => void;
}) {
  const [consent, setConsent] = useState(false),
    task = useTask(),
    { account: sharedAccount, data } = useApp(),
    eligible = account.sellerEligibility?.allowed !== false;
  useEffect(() => {
    onPendingChange?.(task.pending);
    return () => onPendingChange?.(false);
  }, [task.pending, onPendingChange]);
  const sign = () => {
    if (task.pending || !eligible || !consent) return;
    void task.run(async () => {
      await market.sign(account.agreement, account.consent);
      setConsent(false);
      await onSaved();
    });
  };
  useEffect(() => {
    setConsent(false);
  }, [account.agreement.digest, sharedAccount?.identityStatus, data.session.profileId]);
  return (
    <section className="panel market-form">
      <form
        id={onboarding ? "onboarding-seller-agreement" : undefined}
        onSubmit={event => {
          event.preventDefault();
          sign();
        }}
      >
        {!onboarding && <h2>Marketplace Seller Agreement</h2>}
        <a className="text-link" href={market.agreementUrl()} download>
          Download Seller Agreement
        </a>
        <p className="small">
          Version {account.agreement.version} · Effective{" "}
          <DateLabel value={account.agreement.effectiveAt} />
        </p>
        <p>
          <Link
            className="text-link"
            to="/marketplace/seller-agreement"
            target="_blank"
            rel="noopener noreferrer"
          >
            Read the Seller Agreement
          </Link>
        </p>
        {account.sellerEligibility?.allowed === false && (
          <p className="info-box" role="status">
            {account.sellerEligibility.reason}
          </p>
        )}
        <p className="small">Accept this agreement for paid selling. You can prepare drafts before identity verification and payment setup. Free products do not require this agreement.</p>
        {!account.agreementSigned ? (
          <>
            <label className="checkbox-label market-consent">
              <input
                type="checkbox"
                required={onboarding}
                name="marketplaceSellerAgreement"
                checked={consent}
                onChange={e => setConsent(e.target.checked)}
                disabled={!eligible || task.pending}
              />
              {account.consent}
            </label>
            {!onboarding && (
              <button
                type="button"
                className="button"
                disabled={task.pending || !eligible || !consent}
                onClick={sign}
              >
                {"Accept Marketplace Seller Agreement"}
              </button>
            )}
          </>
        ) : (
          <p className="info-box" role="status">Marketplace Seller Agreement Accepted</p>
        )}
        {(account.signatures.length > 0 || !!account.pages?.signatures?.total) && (
          <SignatureHistory />
        )}
        <ErrorBox variant={onboarding ? "inline" : "section"} error={task.error} />
      </form>
    </section>
  );
}
function SignatureHistory() {
  const [open, setOpen] = useState(false),
    [page, setPage] = useState(1);
  const state = useExpansion(
    `market-signatures:${page}`,
    () => market.account({ collection: "signatures", page, pageSize: 20 }),
    { enabled: open }
  );
  return (
    <details onToggle={event => setOpen(event.currentTarget.open)}>
      <summary>Seller Agreement Acceptance History</summary>
      <ErrorBox error={state.error} />
      {state.error && (
        <button type="button" className="text-link" onClick={() => void state.refresh()}>
          Retry Agreements
        </button>
      )}
      {state.loading && (
        <p>
          <InlineLoader status label="Loading Agreements…" />
        </p>
      )}
      {state.data?.signatures.map(signature => (
        <p key={signature.id}>
          <a className="text-link" href={market.signatureUrl(signature.id)}>
            Download Version {signature.version}
          </a>{" "}
          <DateLabel value={signature.signedAt} />
        </p>
      ))}
      {state.data?.pages?.signatures && (
        <PageNavigation {...state.data.pages.signatures} pending={state.loading} onPage={setPage} />
      )}
    </details>
  );
}
