import { safeTaskReturn } from "./MembershipTools";
import { mergeView, useRelatedData } from "../app/data";
import { BrowseCardAside, BrowseCardMain, BrowseCardTitle, BrowseFacts, BrowseMedia } from "./browse/BrowseCard";
import { BrowseLink } from "./BrowseReturn";
import { BookOpen } from "@/components/icons";
import { buttonVariants } from "@/components/ui/button";
import { useEffect, useRef, useState, type ReactNode, type InputHTMLAttributes } from "react";

import { useLocation } from "react-router-dom";
import { Link } from "./ApplicationNavigation";
import { ConsentBox, ConsentStatement } from "./ConsentText";
import { PurchaseConfirmationBox, usePurchaseConfirmationState } from "./PurchaseConfirmation";
import { resourceTypeLabel } from "../domain/learning";
import { ArrowRight, ArrowUpRight } from "@/components/icons";
import { useApp, usePerson, useTask } from "../app/state";
import { useExpansion, expansionServices } from "../app/expansion";
import type { CommunityKind, LearningResource, OrderKind, Quote } from "../domain/expansion";
import {
  ContentLoading,
  ErrorBox,
  Modal,
  Field,
  RefreshIndicator,
  useFieldControl
} from "./ui";
export const displayLabels: Record<string, string> = {
  resources: "Resources",
  contributions: "Project Credits",
  submissions: "Practice Submissions",
  references: "Owner References",
  sessions: "Sessions & Challenges",
  rolePlans: "Recruitment Plans",
  wrapUps: "Project Wrap-Ups",
  products: "Products",
  portfolios: "Portfolio Publishing",
  partners: "Tools",
  inventory: "Promotional Inventory",
  campaigns: "Promotions",
  sponsorships: "Sponsorships",
  support: "Historical Project Payment",
  engagements: "Paid Engagements",
  alerts: "Matching Alerts",
  guide: "Guide",
  workshop: "Workshop",
  article: "Article",
  template: "Template",
  files: "Files",
  video: "Video",
  course: "Course",
  exercise: "Exercise",
  introductory: "Introductory",
  intermediate: "Intermediate",
  advanced: "Advanced",
  free: "Free",
  paid: "Paid",
  "suite-creator": "Creator Suite",
  "suite-alloy": "Alloy Suite",
  "suite-live": "Live Suite",
  creator: "Creator",
  studio: "Studio",
  draft: "Draft",
  published: "Published",
  withdrawn: "Withdrawn",
  hidden: "Hidden",
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  unsubmitted: "Unsubmitted",
  community: "Community",
  professional: "Professional",
  portfolio: "Portfolio",
  prototype: "Prototype",
  scope: "Scope",
  recruitment: "Recruitment",
  "in-progress": "In Progress",
  resolved: "Resolved",
  closed: "Closed",
  open: "Open",
  "self-reported": "Self-Reported",
  confirmed: "Collaborator-Confirmed",
  moderated: "Moderated",
  submitted: "Submitted",
  completed: "Self-Reported Completion",
  "peer-reviewed": "Peer-Reviewed",
  demonstration: "Demonstration",
  troubleshooting: "Troubleshooting",
  challenge: "Challenge",
  editorial: "Editorial",
  compact: "Compact",
  gallery: "Gallery",
  recommended: "Recommended",
  affiliate: "Affiliate",
  sponsored: "Sponsored",
  discount: "Member Discount",
  project: "Project",
  product: "Product",
  proposed: "Proposed",
  agreed: "Agreed",
  funded: "Funded",
  delivered: "Delivered",
  accepted: "Accepted",
  "changes-requested": "Changes Requested",
  disputed: "Disputed",
  refunded: "Refunded",
  cancelled: "Canceled",
  running: "Running",
  paused: "Paused",
  complete: "Complete",
  proposal: "Proposal",
  invoiced: "Invoiced",
  fulfilled: "Fulfilled",
  public: "Public",
  members: "Members",
  private: "Private",
  "plus-monthly": "Membership Monthly",
  "plus-annual": "Membership Annual",
  "custom-monthly": "Custom Plan Monthly",
  "custom-annual": "Custom Plan Annual",
  "addon-monthly": "Monthly Add-On",
  "addon-annual": "Annual Add-On",
  "amity-pack-5": "Amity AI Credits (250)",
  "amity-pack-10": "Amity AI Credits (600)",
  "bid-pack-15": "15 Project Applications",
  "bid-pack-40": "40 Project Applications",
  "pass-launch-sprint": "14-Day Launch Sprint Pass",
  "pass-hiring-sprint": "30-Day Hiring Sprint Pass",
  "pass-game-jam": "Glint Game Jam Host Pass",
  "pass-verified-trust": "Verified Identity Badge",
  "pass-spotlight-7d": "7-Day Labeled Spotlight Boost",
  resource: "Resource",
  engagement: "Engagement",
  session: "Session",
  campaign: "Campaign",
  sponsorship: "Sponsorship",
  failed: "Failed",
  expired: "Expired",
  "refund-pending": "Refund Pending",
  "partially-refunded": "Partially Refunded",
  included: "Monthly Application Allowance",
  spend: "Project Application",
  active: "Active",
  past_due: "Past Due",
  unpaid: "Unpaid",
  monthly: "Monthly",
  annual: "Annual",
  owner: "Owner",
  manager: "Manager",
  member: "Member",
  invited: "Invited",
  registered: "Registered",
  attended: "Attended",
  "not-started": "Not Started",
  ready: "Ready",
  restricted: "Restricted",
  required: "Required",
  preferred: "Preferred",
  tool: "Tool",
  subscription: "Subscription",
  hardware: "Hardware",
  access: "Access",
  contributor: "Contributor",
  none: "None",
  released: "Released",
  ended: "Ended",
  cpc: "Per Click",
  cpm: "Per 1,000 Impressions",
  flat: "Flat Placement",
  "project-discovery": "Project Discovery",
  learning: "Learning",
  people: "People",
  "hosting-pending": "Hosting Pending",
  verified: "DNS Verified",
  connected: "Connected",
  "not-applicable": "Not Applicable",
  "provider-managed": "Managed by Provider",
  "purchased-version": "Purchased Version",
  "all-versions": "All Versions",
  "one-year": "One Year",
  incomplete: "Incomplete",
  "needs-review": "Needs Review",
  requested: "Requested",
  "provider-pending": "Provider Pending",
  declined: "Declined",
  dismissed: "Dismissed",
  enabled: "Enabled",
  disabled: "Disabled"
};
export const label = (value: string) =>
  value === "projects" ? "Projects" : displayLabels[value] || value;
export const dollars = (amount: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount / 100);
export const decimalCents = (value: string) =>
  /^\d*(\.\d{0,2})?$/.test(value) ? Math.round(Number(value || 0) * 100) : undefined;
export function MoneyInput({
  value,
  onChange,
  ...attributes
}: {
  value?: { amount: number; currency: string };
  onChange: (v: { amount: number; currency: "usd" }) => void;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  const fieldControl = useFieldControl();
  const amount = value?.amount;
  const [raw, setRaw] = useState(amount === undefined ? "" : String(amount / 100)),
    focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setRaw(amount === undefined ? "" : String(amount / 100));
  }, [amount]);
  return (
    <input
      {...attributes}
      {...fieldControl}
      inputMode="decimal"
      pattern="[0-9]+([.][0-9]{1,2})?"
      value={raw}
      onFocus={() => {
        focused.current = true;
      }}
      onBlur={() => {
        focused.current = false;
      }}
      onChange={e => {
        setRaw(e.target.value);
        const n = decimalCents(e.target.value);
        e.currentTarget.setCustomValidity(
            n === undefined ? "Use an amount with up to two decimal places." : ""
          );
        if (n !== undefined) onChange({ amount: n, currency: "usd" });
      }}
    />
  );
}
/** A record's page. Learning records live under /learning: resources, sessions, challenges (sessions
 * of kind "challenge", so pass the session's kind) and practice submissions. */
export const recordPath = (kind: CommunityKind, id: string, sessionKind?: string) =>
  kind === "resources"
    ? `/learning/resources/${id}`
    : kind === "sessions"
      ? `/learning/${sessionKind === "challenge" ? "challenges" : "sessions"}/${id}`
      : kind === "submissions"
        ? `/learning/submissions/${id}`
      : kind === "products"
        ? `/products/${id}`
        : `/community/${kind}/${id}`;
export function DataState({
  loading,
  refreshing = false,
  error,
  retry,
  children,
  retainContent = true,
  hasData = !!children,
  variant = "section",
  errorHeadingLevel = 2,
  loadingLabel = "Loading Content…"
}: {
  loading: boolean;
  /** A background read of data that is already shown. Place this DataState in
   * block flow so its indicator can float over the content start. */
  refreshing?: boolean;
  error?: Error;
  retry: () => void;
  children?: ReactNode;
  retainContent?: boolean;
  hasData?: boolean;
  variant?: "inline" | "section" | "page";
  errorHeadingLevel?: 1 | 2;
  loadingLabel?: string;
}) {
  const ErrorHeading = errorHeadingLevel === 1 ? "h1" : "h2";
  if (
    error &&
    "code" in error &&
    ["PERMISSION", "NOT_FOUND", "UNAUTHENTICATED", "AUTH", "MFA_REQUIRED"].includes(
      String(error.code)
    )
  )
    return (
      <section className={`data-state data-state-${variant}`}>
        <ErrorHeading>
          {String(error.code) === "NOT_FOUND" ? "Unavailable" : "Access Required"}
        </ErrorHeading>
        <p>{error.message}</p>
        <Link className="text-link" to="/workspace">
          Return to Workspace
        </Link>
      </section>
    );
  if (!error && loading && !hasData)
    return <ContentLoading variant={variant} label={loadingLabel} />;
  // One stable shape: an error or refresh appearing beside retained content
  // must not remount it and discard its local state.
  const visible =
    !error || (hasData && (retainContent || ("code" in error && error.code === "STORAGE")));
  return (
    <>
      {error && <ErrorBox error={error} variant={variant} retry={retry} />}
      {!error && hasData && (loading || refreshing) && <RefreshIndicator />}
      {visible ? children : null}
    </>
  );
}
export function ResourceCard({
  resource: r,
  browse = false
}: {
  resource: LearningResource;
  browse?: boolean;
}) {
  const { data: base } = useApp();
  const related = useRelatedData(
    { profileIds: r.ownerId },
    !base.profiles.some(person => person.id === r.ownerId)
  );
  const data = mergeView(base, related.data),
    author = data.profiles.find(p => p.id === r.ownerId);
  if (browse)
    return (
      <article className="browse-card">
        <BrowseMedia
          to={recordPath("resources", r.id)}
          mediaId={r.thumbnailMediaId}
          media={r.thumbnail}
          fallback={<BookOpen size={42} weight="thin" />}
          badge={r.demo ? "Demo" : undefined}
        />
        <BrowseCardMain>
          <BrowseCardTitle to={recordPath("resources", r.id)} title={r.title} />
          {(r.authorKind === "foundry" || author) && (
            <p className="browse-card-secondary">
              {r.authorKind === "foundry" ? "Foundry" : author?.name}
            </p>
          )}
          <p className="browse-card-description">{r.summary}</p>
        </BrowseCardMain>
        <BrowseCardAside>
          <strong className="browse-card-price">
            {r.access === "free"
              ? "Free"
              : r.plusIncluded
                ? `${r.price.amount > 0 ? dollars(r.price.amount) + " · " : ""}Included with Foundry Complete`
                : dollars(r.price.amount)}
          </strong>
          <BrowseFacts
            facts={[
              ["Type", resourceTypeLabel(r.kind)],
              ["Level", label(r.difficulty)],
              ["Format", label(r.format)]
            ]}
          />
          <div className="browse-card-actions">
            <BrowseLink className="text-link" to={recordPath("resources", r.id)}>
              Open resource
              <ArrowRight size={16} aria-hidden="true" />
            </BrowseLink>
          </div>
        </BrowseCardAside>
      </article>
    );
  return (
    <article className="learning-card card-clickable">
      {r.thumbnailMediaId && (
        <BrowseMedia
          to={recordPath("resources", r.id)}
          mediaId={r.thumbnailMediaId}
          media={r.thumbnail}
        />
      )}
      <div className="tags">
        <span>{resourceTypeLabel(r.kind)}</span>
        <span>{label(r.difficulty)}</span>
        {r.demo && <span>Sample</span>}
      </div>
      <h2>
        <BrowseLink to={recordPath("resources", r.id)} className="card-link">
          {r.title}
        </BrowseLink>
      </h2>
      <p>{r.summary}</p>
      <div className="learning-card-foot">
        <span>{r.authorKind === "foundry" ? "Foundry" : author?.name || "Member Resource"}</span>
        <strong>
          {r.access === "free"
            ? "Free"
            : r.plusIncluded
              ? `${r.price.amount > 0 ? dollars(r.price.amount) + " · " : ""}Included with Foundry Complete`
              : dollars(r.price.amount)}
        </strong>
        <ArrowUpRight size={18} />
      </div>
    </article>
  );
}
export function PurchaseButton({
  kind,
  targetId,
  amount,
  seats,
  title = "Review Purchase",
  className = buttonVariants(),
  next,
  onComplete
}: {
  kind: OrderKind;
  targetId?: string;
  amount?: number;
  seats?: number;
  title?: string;
  className?: string;
  /** Where a signed-out visitor returns after signing in; this page by default. */
  next?: string;
  onComplete?: () => void;
}) {
  const { account } = useApp(),
    person = usePerson(),
    location = useLocation(),
    task = useTask(),
    requestId = useRef(crypto.randomUUID());
  const [quote, setQuote] = useState<Quote>(),
    [open, setOpen] = useState(false),
    [discount, setDiscount] = useState("");
  const confirmation = usePurchaseConfirmationState();
  const config = useExpansion("purchase-pricing", () => expansionServices.commerce.pricing());
  const load = async () => {
    if (
      kind === "plus-monthly" ||
      kind === "plus-annual" ||
      kind === "custom-monthly" ||
      kind === "custom-annual"
    ) {
      const params = new URLSearchParams(location.search);
      sessionStorage.setItem(
        `membership-return:${person?.id}`,
        JSON.stringify({
          path: safeTaskReturn(params.get("returnTo")),
          tier: kind.startsWith("custom-") ? "custom" : targetId || "complete"
        })
      );
    }
    const q = await expansionServices.commerce.quote({
      kind,
      targetId,
      amount,
      ...(seats && seats > 1 ? { seats } : {}),
      ...(discount ? { discountCode: discount } : {})
    });
    setQuote(q);
    requestId.current = crypto.randomUUID();
    confirmation.reset();
    setOpen(true);
  };
  // Membership and suite purchases preserve query params across registration; all signed-out purchases start at sign-up.
  const isMembershipPurchase =
    kind === "plus-monthly" ||
    kind === "plus-annual" ||
    kind === "addon-monthly" ||
    kind === "addon-annual" ||
    kind === "custom-monthly" ||
    kind === "custom-annual";
  const nowIso = new Date().toISOString();
  const hasActiveDiscounts = (config.data?.pricing?.discounts ?? []).some(
    d => d.expiresAt > nowIso && (!d.kinds?.length || d.kinds.includes(kind))
  );
  if (!person) {
    let returnTarget = next ?? location.pathname + location.search;
    if (!next && isMembershipPurchase) {
      const returnUrl = new URL(location.pathname + location.search, "https://joinfoundry.xyz");
      if (kind === "addon-monthly" || kind === "addon-annual") {
        if (targetId) returnUrl.searchParams.set("suite", targetId);
      } else {
        const planParam = kind.startsWith("custom-") ? "custom" : targetId;
        if (planParam) returnUrl.searchParams.set("plan", planParam);
      }
      returnUrl.searchParams.set(
        "interval",
        kind === "plus-annual" || kind === "addon-annual" || kind === "custom-annual" ? "year" : "month"
      );
      returnTarget = returnUrl.pathname + returnUrl.search;
    }
    return (
      <Link
        className={className}
        to={`/register?next=${encodeURIComponent(returnTarget)}`}
      >
        {title}
        <ArrowRight size={17} />
      </Link>
    );
  }
  return (
    <>
      <button
        className={className}
        disabled={task.pending || config.loading}
        onClick={() => void task.run(load)}
      >
        {title}
      </button>
      {!open && <ErrorBox error={task.error} />}
      {!open && <ErrorBox error={config.error} retry={() => void config.refresh()} />}
      {open && quote && (
        <Modal title={"Review Purchase"} onClose={() => setOpen(false)}>
          <form
            className="form-stack"
            onSubmit={e => {
              e.preventDefault();
              const requiresSafeguard = quote.total > 0 || Boolean(quote.recurring);
              if (
                requiresSafeguard &&
                !confirmation.isReady({
                  recurring: Boolean(quote.recurring),
                  requireDigitalDelivery: !quote.recurring
                })
              ) {
                return;
              }
              void task.run(async () => {
                const payload = requiresSafeguard
                  ? confirmation.buildPayload({
                      recurring: Boolean(quote.recurring),
                      digitalDelivery: !quote.recurring
                    })
                  : undefined;
                const result = await expansionServices.commerce.checkout(
                  quote.id,
                  requestId.current,
                  false,
                  quote.renewal ? true : undefined,
                  payload
                );
                window.location.assign(result.url);
                onComplete?.();
              });
            }}
          >
            <p className="eyebrow">{quote.title}</p>
            <dl className="price-breakdown">
              <div>
                <dt>Price</dt>
                <dd>{dollars(quote.subtotal)}</dd>
              </div>
              {quote.discount > 0 && (
                <div>
                  <dt>Discount</dt>
                  <dd>−{dollars(quote.discount)}</dd>
                </div>
              )}
              <div>
                <dt>Tax</dt>
                <dd>
                  {quote.total === 0
                    ? "No Charge"
                    : quote.tax === "stripe"
                      ? "Calculated at Checkout"
                      : "Pending Activation"}
                </dd>
              </div>
              <div className="price-total">
                <dt>{quote.tax === "stripe" ? "Subtotal Before Tax" : "Total"}</dt>
                <dd>
                  {dollars(quote.total)}
                  {quote.recurring &&
                    (quote.discount > 0 && quote.discountTerms?.recurringDuration?.kind === "once"
                      ? ` first ${quote.recurring}`
                      : ` / ${quote.recurring}`)}
                </dd>
              </div>
              {quote.sellerId && quote.total > 0 && (
                <>
                  <div>
                    <dt>
                      {quote.platformFeeBps === undefined
                        ? "Platform Fee"
                        : `Platform Fee (${quote.platformFeeBps / 100}%)`}
                    </dt>
                    <dd>{dollars(quote.platformFee)}</dd>
                  </div>
                  <div>
                    <dt>Seller Proceeds</dt>
                    <dd>{dollars(quote.sellerProceeds)}</dd>
                  </div>
                </>
              )}
            </dl>
            <p className="preserve-lines purchase-summary">{quote.summary}</p>
            <section className="purchase-terms">
              <h3>Full Purchase Terms</h3>
              <p className="preserve-lines small">{quote.terms}</p>
            </section>
            {(hasActiveDiscounts || Boolean(discount.trim())) && (
              <section className="purchase-discount">
                <h3>Discount Code</h3>
                <Field label="Code">
                  <input
                    value={discount}
                    onChange={e => setDiscount(e.target.value)}
                    maxLength={40}
                  />
                </Field>
                <button
                  type="button"
                  className="button subtle"
                  disabled={task.pending}
                  onClick={() => void task.run(load)}
                >
                  Apply Code
                </button>
              </section>
            )}

            <ErrorBox error={task.error} />
            {quote.total > 0 && config.data?.mode === "disabled" && (
              <p className="info-box">
                Paid checkout is unavailable right now. You haven't been charged.
              </p>
            )}
            {quote.total > 0 && (
              <ErrorBox error={config.error} retry={() => void config.refresh()} />
            )}
            <ConsentBox>
              {quote.renewal ? (
                <p className="purchase-renewal">
                  <ConsentStatement
                    text={quote.renewal.consent}
                    links={[
                      { phrase: "Terms of Service", to: "/terms" },
                      { phrase: "Privacy Policy", to: "/privacy" }
                    ]}
                  />{" "}
                  {quote.renewal.notice}
                </p>
              ) : (
                <p>
                  This purchase follows the Full Purchase Terms above, the{" "}
                  <Link to="/terms" target="_blank" rel="noopener noreferrer">
                    Terms of Service
                  </Link>{" "}
                  and the{" "}
                  <Link to="/terms" target="_blank" rel="noopener noreferrer">
                    Payment Terms and Refund Policy
                  </Link>
                  .
                </p>
              )}
            </ConsentBox>
            {(quote.total > 0 || Boolean(quote.recurring)) && (
              <PurchaseConfirmationBox
                state={confirmation}
                itemTitle={quote.title}
                priceLabel={
                  quote.recurring
                    ? `${dollars(quote.total)}/${quote.recurring} before tax`
                    : `${dollars(quote.total)} before tax`
                }
                accountEmail={account?.email}
                recurring={Boolean(quote.recurring)}
                renewalLabel={quote.renewal?.consent}
                requireDigitalDelivery={!quote.recurring}
              />
            )}
            <button
              className="button full"
              disabled={
                task.pending ||
                ((quote.total > 0 || Boolean(quote.recurring)) &&
                  !confirmation.isReady({
                    recurring: Boolean(quote.recurring),
                    requireDigitalDelivery: !quote.recurring
                  })) ||
                (quote.total > 0 &&
                  (config.loading ||
                    !!config.error ||
                    !config.data ||
                    config.data?.mode === "disabled"))
              }
            >
              {quote.total === 0 && !quote.renewal ? (
                "Confirm Free Order"
              ) : (
                // The renewal statement names this label; keep the two the same.
                "Continue to Checkout"
              )}
              <ArrowRight size={18} />
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
export function LinkedRecords({
  kind,
  projectId,
  ownerId,
  subjectId,
  title
}: {
  kind: CommunityKind;
  projectId?: string;
  ownerId?: string;
  subjectId?: string;
  title?: string;
}) {
  const state = useExpansion(`linked:${kind}:${projectId}:${ownerId}:${subjectId}`, () =>
    expansionServices.community.list(kind, {
      projectId,
      ownerId,
      subjectId,
      pageSize: 6
    })
  );
  if (!state.data?.items.length) return null;
  return (
    <section className="linked-records">
      <h2>{title || label(kind)}</h2>
      {state.data.items.map(r => (
        <article className="record-row" key={r.id}>
          <div className="linked-record-copy">
            <Link to={recordPath(kind, r.id)}>
              <strong>{r.title}</strong>
            </Link>
            <p>{r.summary}</p>
          </div>
          <Link className="button subtle small" to={recordPath(kind, r.id)}>
            Open
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </article>
      ))}
    </section>
  );
}
