import { useEffect, useRef, useState } from "react";
import { PageFrame } from "../components/PageFrame";
import { Link } from "../components/ApplicationNavigation";
import { ErrorBox, Field, PageHead } from "../components/ui";
import { DataState } from "../components/ExpansionUI";
import { expansionServices, useExpansion } from "../app/expansion";
import { useApp, usePerson, useTask } from "../app/state";
import { request } from "../services/api";
import "./creator-program.css";

export type CreatorProgram = {
  applicationsOpen: boolean;
  rolloutControlled: boolean;
  promotionDays: number;
  promotionAmityCredits: number;
};
type MemberStatus = {
  application: { status: string } | null;
  creator: { status: string; promotion: { endsAt: string } | null } | null;
};
const OPEN_APPLICATION = ["submitted", "waitlisted", "approved", "invited"];
const day = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });

/** What the program gives and how to join. Lengths, credits and plan limits come from the
 * server, so this copy follows the Admin settings and the membership catalog. */
export function FoundingCreatorsOverview({ program }: { program: CreatorProgram }) {
  const tiers = useExpansion("pricing", () => expansionServices.commerce.pricing()).data?.pricing
    .memberships;
  const products = (tier: "free" | "plus" | "pro") =>
    tiers![tier].paidProducts === null ? "unlimited" : String(tiers![tier].paidProducts);
  return (
    <div className="creator-program-overview">
      <p>
        Founding Creators are the first group of creators selling on Foundry. Places are limited,
        and we review every application.
      </p>
      <h2>What You Get</h2>
      <p>
        A full Pro membership for {program.promotionDays} days from the day you accept, with no
        payment:
      </p>
      <ul>
        <li>The full Alloy workspace</li>
        {program.promotionAmityCredits > 0 && (
          <li>{program.promotionAmityCredits.toLocaleString()} Amity AI credits a month</li>
        )}
        {tiers && (
          <>
            <li>
              {tiers.pro.paidProducts === null
                ? "Unlimited paid products"
                : `${tiers.pro.paidProducts} paid products`}
            </li>
            <li>{tiers.pro.storageBytes / 1e9} GB of storage</li>
          </>
        )}
        <li>Every other Pro feature, including recruiting, reporting and storefront tools</li>
      </ul>
      <p>
        Foundry’s seller fee on your paid sales stays at your own membership’s rate
        {tiers ? `, which is ${tiers.free.productCommissionBps / 100}% on Free` : ""}. When the{" "}
        {program.promotionDays} days end, your own membership’s limits apply again: paid products
        above your limit become inactive, and storage above your allowance has a 30-day grace
        period. Completed sales and your buyers’ access are kept.
      </p>
      <h2>How It Works</h2>
      <ol>
        <li>
          <strong>Apply.</strong> Tell us what you plan to make and share links to your work. You do
          not need an account yet.
        </li>
        <li>
          <strong>Get invited.</strong> If you are accepted, we email an invitation to the address
          you applied with.
        </li>
        <li>
          <strong>Create your account and accept.</strong> Sign up with that same email address,
          then accept the invitation before it expires. Your {program.promotionDays} days start when
          you accept.
        </li>
      </ol>
      <p>
        {program.rolloutControlled
          ? "For now, publishing Marketplace products requires Founding Creator access."
          : tiers
            ? `You do not need to be a Founding Creator to sell on Foundry. Anyone can publish within their membership’s limit on paid products: ${products("free")} on Free, ${products("plus")} on Plus and ${products("pro")} on Pro.`
            : "You do not need to be a Founding Creator to sell on Foundry."}{" "}
        <Link className="text-link" to="/marketplace/sell">
          Start Selling
        </Link>
      </p>
    </div>
  );
}

function ApplicationForm({ onSent }: { onSent: (email: string) => void }) {
  const person = usePerson(),
    { account } = useApp(),
    task = useTask();
  const [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [pitch, setPitch] = useState(""),
    [links, setLinks] = useState(""),
    [categories, setCategories] = useState(""),
    [linkError, setLinkError] = useState("");
  const named = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!person || named.current === person.id) return;
    named.current = person.id;
    setName(person.name);
  }, [person]);
  const lines = (value: string, separator: RegExp) =>
    value
      .split(separator)
      .map(item => item.trim())
      .filter(Boolean);
  return (
    <form
      className="form-stack"
      onSubmit={event => {
        event.preventDefault();
        const urls = lines(links, /\r?\n/);
        if (urls.some(url => !/^https?:\/\/\S+$/i.test(url)))
          return setLinkError("Start each link with https:// and put one on each line.");
        setLinkError("");
        const address = account ? account.email : email.trim();
        void task.run(async () => {
          await request("/creator-program/applications", "POST", {
            name: name.trim(),
            ...(account ? {} : { email: address }),
            pitch: pitch.trim(),
            links: urls,
            categories: lines(categories, /,/)
          });
          onSent(address);
        });
      }}
    >
      <Field label="Name" required>
        <input
          value={name}
          onChange={event => setName(event.target.value)}
          required
          maxLength={120}
          autoComplete="name"
        />
      </Field>
      {account ? (
        <p>
          You are applying as <strong>{account.email}</strong>. Your invitation goes to this
          address.
        </p>
      ) : (
        <Field
          label="Email Address"
          required
          hint="Use the address you will sign up with. We send your invitation to it, and only an account with this address can accept."
        >
          <input
            type="email"
            value={email}
            onChange={event => setEmail(event.target.value)}
            required
            maxLength={320}
            autoComplete="email"
          />
        </Field>
      )}
      <Field label="What Do You Plan to Make?" required hint="At least 20 characters.">
        <textarea
          value={pitch}
          onChange={event => setPitch(event.target.value)}
          required
          minLength={20}
          maxLength={3000}
          rows={5}
        />
      </Field>
      <Field label="Portfolio Links" hint="Optional. One link on each line." error={linkError}>
        <textarea value={links} onChange={event => setLinks(event.target.value)} rows={3} />
      </Field>
      <Field label="Categories" hint="Optional. Separate with commas.">
        <input value={categories} onChange={event => setCategories(event.target.value)} />
      </Field>
      <ErrorBox error={task.error} />
      <button className="button" type="submit" disabled={task.pending}>
        {task.pending ? "Sending…" : "Send Application"}
      </button>
    </form>
  );
}

/** The public Founding Creators page. Anyone can read it and apply; no account is needed. */
export function FoundingCreators() {
  const { account } = useApp();
  const program = useExpansion("creator-program:status", () =>
    request<CreatorProgram>("/creator-program/status")
  );
  const [mine, setMine] = useState<MemberStatus | null>(null);
  const [sentTo, setSentTo] = useState("");
  const signedInAs = account?.email;
  useEffect(() => {
    setMine(null);
    if (!signedInAs) return;
    let active = true;
    // The page works without this: a member who cannot load it still sees the form.
    request<MemberStatus>("/creator-program/me").then(
      value => active && setMine(value),
      () => undefined
    );
    return () => {
      active = false;
    };
  }, [signedInAs]);
  const applied = mine?.application && OPEN_APPLICATION.includes(mine.application.status);
  return (
    <PageFrame className="seller-start">
      <PageHead
        variant="operational"
        eyebrow="Marketplace"
        title="Founding Creators"
        body="Be one of the first creators selling on Foundry."
      />
      <DataState
        loading={program.loading}
        error={program.error}
        retry={() => void program.refresh()}
        hasData={!!program.data}
      >
        {program.data && (
          <>
            <FoundingCreatorsOverview program={program.data} />
            <section
              className="panel seller-creator-program"
              aria-labelledby="creator-application-title"
            >
              <h2 id="creator-application-title">Apply</h2>
              {sentTo ? (
                <p role="status">
                  Your application was sent. We review every application and email{" "}
                  <strong>{sentTo}</strong> if you are invited. Sign up with that address to accept.
                </p>
              ) : mine?.creator ? (
                <p>
                  You are a Founding Creator
                  {mine.creator.status === "active" && mine.creator.promotion
                    ? `. Your Pro membership runs through ${day(mine.creator.promotion.endsAt)}.`
                    : `. Your creator status is ${mine.creator.status}.`}
                </p>
              ) : applied ? (
                <p>
                  Your application is <strong>{mine!.application!.status}</strong>. We email{" "}
                  {account?.email} if you are invited.
                </p>
              ) : !program.data.applicationsOpen ? (
                <p>Founding Creators applications are closed right now.</p>
              ) : account && !account.emailVerified ? (
                <p>Verify your email address before applying.</p>
              ) : (
                <ApplicationForm onSent={setSentTo} />
              )}
            </section>
          </>
        )}
      </DataState>
    </PageFrame>
  );
}
