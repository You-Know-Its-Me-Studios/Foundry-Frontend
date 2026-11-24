import { openStripeWindow } from "../services/stripe-window";
import { ServiceError } from "../domain/models";
import { useEffectEvent, useEffect, useRef, useState, type SetStateAction } from "react";
import { useBeforeUnload, useBlocker } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { useApp, usePerson, useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import { marketplaceServices as market, type StoreInput } from "../services/marketplace";
import type { MarketAccount, PublicMarketStore } from "../domain/marketplace";
import { PageNavigation } from "../components/PageNavigation";
import { Field, ErrorBox, DateLabel, Confirm, MediaImage, Badge } from "../components/ui";
import { UploadField } from "../components/ui/upload-field";
import { InlineLoader, SectionLoader } from "../components/loading/Loaders";
import { DIRECT_PAYMENTS_NOTE } from "../content/seller-payments";

const storeBlank: StoreInput = {
  handle: "",
  name: "",
  description: "",
  brandingUrl: "",
  website: "",
  supportEmail: "",
  supportText: "",
  sellerDisclosure: "",
  defaultLicenseKind: "",
  defaultRefundPolicyId: "",
  defaultUpdatePolicy: "",
  revision: 0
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
  setupError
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
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      !onboarding &&
      dirty.current &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search)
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
            brandingUrl: store.brandingUrl,
            brandingMediaId: store.brandingMediaId,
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
  if (!store && !canCreate) return null;
  return (
    <>
      <form
        ref={formElement}
        id={onboarding ? "onboarding-storefront-form" : undefined}
        className="panel market-form"
        onSubmit={e => {
          e.preventDefault();
          void task.run(async () => {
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
          });
        }}
      >
        {!onboarding && (
          <h2>{store ? "Storefront Details" : "Your Storefront Name and Address"}</h2>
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
        <p className="journey-url">
          Public URL: {window.location.origin}/stores/
          {form.handle || "your-handle"}
        </p>
        {store && !onboarding && (
          <>
            <Field label="Description">
              <textarea
                value={form.description}
                maxLength={3000}
                onChange={e => setForm({ ...form, description: e.target.value })}
              />
            </Field>
            <div className="form-grid">
              <div>
                {form.brandingMediaId && (
                  <MediaImage
                    mediaId={form.brandingMediaId}
                    alt={`${form.name} branding`}
                    className="store-branding"
                  />
                )}
                <UploadField
                  destinationKey={`storefront-branding:${store?.id || "new"}`}
                  imageOnly
                  label="Storefront Branding"
                  onStored={id => setForm(v => ({ ...v, brandingMediaId: id }))}
                />
                <details>
                  <summary>Use an Image Link</summary>
                  <Field label="Branding Image Link">
                    <input
                      value={form.brandingUrl}
                      type="url"
                      onChange={e => setForm({ ...form, brandingUrl: e.target.value })}
                    />
                  </Field>
                </details>
              </div>
              <Field label="Creator Website">
                <input
                  value={form.website}
                  type="url"
                  placeholder="https://"
                  onChange={e => setForm({ ...form, website: e.target.value })}
                />
              </Field>
              <Field
                label="Public Support Email"
                required={store.visibility !== "private"}
                hint={
                  store.visibility === "private"
                    ? "Required to publish your storefront."
                    : undefined
                }
              >
                <input
                  type="email"
                  value={form.supportEmail}
                  required={store.visibility !== "private"}
                  onChange={e => setForm({ ...form, supportEmail: e.target.value })}
                />
              </Field>
              <Field label="Support Arrangements">
                <input
                  value={form.supportText}
                  maxLength={1500}
                  onChange={e => setForm({ ...form, supportText: e.target.value })}
                />
              </Field>
            </div>
            <Field
              label="Public Seller Disclosures"
              hint="Include the business or trader information required for your selling status. Identity-verification data stays private."
            >
              <textarea
                value={form.sellerDisclosure}
                maxLength={2000}
                onChange={e => setForm({ ...form, sellerDisclosure: e.target.value })}
              />
            </Field>
            <StoreProductDefaults
              storeId={store.id}
              value={form}
              error={errors.defaultRefundPolicyId}
              onChange={value => setForm(current => ({ ...current, ...value }))}
            />
          </>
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
        {!onboarding && (
          <>
            <button className="button" disabled={task.pending}>
              {store ? "Save Storefront Changes" : "Create Storefront"}
            </button>
          </>
        )}
        {store && !onboarding && (
          <Link className="text-link" to={`/stores/${store.id}`}>
            View Storefront
          </Link>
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
  const refresh = useEffectEvent(() => {
    if (document.visibilityState !== "hidden") void readiness.refresh({ background: true });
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
            <p>Review and accept the current Marketplace Seller Agreement. Acceptance does not require identity verification.</p>
          )}
          {!value.ready && (
            <>
              {!value.available && (
                <p className="info-box">
                  Seller payment setup is currently unavailable. Your identity and agreement state
                  are preserved; retry status later.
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
        <h3>{account.agreement.title}</h3>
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
