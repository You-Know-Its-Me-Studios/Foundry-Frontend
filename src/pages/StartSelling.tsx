import { PageFrame } from "../components/PageFrame";
import { Link } from "../components/ApplicationNavigation";
import { useApp, usePerson } from "../app/state";
import { PageHead } from "../components/ui";
import { useEffect, useRef, useState } from "react";
import { request } from "../services/api";
import { SectionLoader } from "../components/loading/Loaders";
import { expansionServices, useExpansion } from "../app/expansion";
import "./creator-program.css";

type ProgramStatus = {
  applicationsOpen: boolean;
  rolloutControlled: boolean;
  canPublish: boolean;
  application: { status: string; createdAt: string } | null;
  creator: { status: string; promotion: { startsAt: string; endsAt: string } | null } | null;
};

/** What the program offers, per the creator promotion rules (Backend membership.ts and
 * admin-center/creators). Its length and Amity AI amount are admin settings, so they are not
 * stated here. The promotion never changes the platform fee, which follows the funded tier. */
function FoundingCreatorsOverview() {
  const tiers = useExpansion("pricing", () => expansionServices.commerce.pricing()).data?.pricing
    .memberships;
  const fee = (tier: "free" | "plus" | "pro") => `${tiers![tier].productCommissionBps / 100}%`;
  return (
    <div className="creator-program-overview">
      <p>
        Founding Creators are the first group of creators selling on Foundry. Places are limited,
        and the Foundry team reviews every application.
      </p>
      <ol>
        <li>
          <strong>Apply.</strong> Tell us what you plan to make and share links to your work.
        </li>
        <li>
          <strong>Get invited.</strong> If you are accepted, we email you an invitation. Accept it
          while signed in with that email address, before the invitation expires.
        </li>
        <li>
          <strong>Create with Pro limits.</strong> From the day you accept, you get Pro limits for
          paid products, storage and project bids, plus monthly Amity AI credits, without paying
          for a membership. These last for a promotional period, then your own membership's limits
          apply again.
        </li>
      </ol>
      <p>
        Joining does not change Foundry's platform fee on your paid sales. It is still set by your
        own membership
        {tiers
          ? `: ${fee("free")} on Free, ${fee("plus")} on Plus and ${fee("pro")} on Pro.`
          : "."}
      </p>
    </div>
  );
}

export function StartSelling() {
  const person = usePerson(),
    { workspace, account } = useApp();
  const personId = person?.id,
    personName = person?.name;
  const owned = !!workspace?.ownedStoreCount,
    managed = !!workspace?.managedStoreCount;
  const [program, setProgram] = useState<ProgramStatus | null>(null);
  const [programError, setProgramError] = useState("");
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [pitch, setPitch] = useState("");
  const [links, setLinks] = useState("");
  const [categories, setCategories] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const nameAccount = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!personId || nameAccount.current === personId) return;
    nameAccount.current = personId;
    if (personName) setName(personName);
  }, [personId, personName]);

  useEffect(() => {
    if (!personId) return;
    let active = true;
    setLoading(true);
    request<ProgramStatus>("/creator-program/me")
      .then(value => {
        if (active) {
          setProgram(value);
          setProgramError("");
        }
      })
      .catch(error => {
        if (active)
          setProgramError(
            error instanceof Error ? error.message : "Creator status could not be loaded."
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [personId]);

  async function apply(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setProgramError("");
    setSubmitting(true);
    try {
      await request("/creator-program/applications", "POST", {
        name: name.trim(),
        pitch: pitch.trim(),
        links: links
          .split(/\r?\n/)
          .map(value => value.trim())
          .filter(Boolean),
        categories: categories
          .split(",")
          .map(value => value.trim())
          .filter(Boolean)
      });
      setProgram(await request<ProgramStatus>("/creator-program/me"));
      setSubmitted(true);
    } catch (error) {
      setProgramError(
        error instanceof Error ? error.message : "The application could not be sent."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const applicationOpen =
    program?.application &&
    ["submitted", "waitlisted", "approved", "invited"].includes(program.application.status);
  const showApplicationForm =
    !!account?.emailVerified && program?.applicationsOpen && !program.creator && !applicationOpen;
  const mayOpenStorefront = owned || (person && program?.canPublish);
  return (
    <PageFrame className="seller-start">
      <PageHead
        variant="operational"
        eyebrow="Marketplace"
        title="Start Selling"
        body="Distribute your games, tools and creative assets through Foundry."
      />
      <ol className="seller-steps">
        <li>
          <span className="seller-step-number" aria-hidden="true">
            1
          </span>
          <div>
            <h2>Create Your Storefront</h2>
            <p>Choose its name and public address, and add seller and support details.</p>
          </div>
        </li>
        <li>
          <span className="seller-step-number" aria-hidden="true">
            2
          </span>
          <div>
            <h2>Publish Free Products</h2>
            <p>Add previews, license terms and a release that passes file checks.</p>
          </div>
        </li>
        <li>
          <span className="seller-step-number" aria-hidden="true">
            3
          </span>
          <div>
            <h2>Sell Paid Products</h2>
            <p>
              Before paid publication, accept the Marketplace Seller Agreement, verify your
              identity if needed, and set up payments. Drafts and genuinely free products do not
              require these paid-selling steps.
            </p>
          </div>
        </li>
      </ol>
      {(
        <section className="panel seller-creator-program" aria-labelledby="seller-program-title">
          <h2 id="seller-program-title">Founding Creators</h2>
          {(!person || (program && !program.creator)) && <FoundingCreatorsOverview />}
          {!person ? (
            <p>
              Foundry is accepting creator interest.{" "}
              <Link className="text-link" to="/sign-in?next=%2Fmarketplace%2Fsell">
                Sign in
              </Link>{" "}
              to apply.
            </p>
          ) : loading ? (
            <SectionLoader label="Loading your creator status…" />
          ) : program ? (
            <>
              {program.creator ? (
                <p>
                  Your creator status is <strong>{program.creator.status}</strong>
                  {program.creator.promotion?.endsAt
                    ? ` · promotional access ends ${new Date(program.creator.promotion.endsAt).toLocaleDateString()}`
                    : ""}
                  .
                </p>
              ) : program.application ? (
                <p>
                  Your application status is <strong>{program.application.status}</strong>.
                </p>
              ) : (
                <p>
                  {program.rolloutControlled &&
                    "During the controlled rollout, publishing Marketplace products requires Founding Creator access. "}
                  You can continue using Foundry while your application is reviewed.
                </p>
              )}
              {submitted && (
                <p role="status">Your application was sent. The team will review it.</p>
              )}
              {!account?.emailVerified && !program.creator && (
                <p>Verify your email address before applying to the creator program.</p>
              )}
              {showApplicationForm && (
                <form onSubmit={event => void apply(event)}>
                  <label className="field">
                    Name
                    <input
                      value={name}
                      onChange={event => setName(event.target.value)}
                      required
                      maxLength={120}
                    />
                  </label>
                  <label className="field">
                    What do you plan to make?
                    <textarea
                      value={pitch}
                      onChange={event => setPitch(event.target.value)}
                      required
                      minLength={20}
                      maxLength={3000}
                      rows={4}
                    />
                  </label>
                  <label className="field">
                    Portfolio links (one URL per line, optional)
                    <textarea
                      value={links}
                      onChange={event => setLinks(event.target.value)}
                      rows={2}
                    />
                  </label>
                  <label className="field">
                    Categories (comma separated, optional)
                    <input
                      value={categories}
                      onChange={event => setCategories(event.target.value)}
                    />
                  </label>
                  <button className="button" type="submit" disabled={submitting}>
                    {submitting ? "Sending…" : "Apply to Be a Creator"}
                  </button>
                </form>
              )}
              {!program.applicationsOpen && !program.creator && (
                <p>Creator applications are currently closed.</p>
              )}
            </>
          ) : null}
          {programError && (
            <p role="alert">
              {programError}{" "}
              <button
                type="button"
                className="button subtle"
                onClick={() => {
                  setProgramError("");
                  setLoading(true);
                  void request<ProgramStatus>("/creator-program/me")
                    .then(setProgram)
                    .catch(error =>
                      setProgramError(
                        error instanceof Error
                          ? error.message
                          : "Creator status could not be loaded."
                      )
                    )
                    .finally(() => setLoading(false));
                }}
              >
                Retry
              </button>
            </p>
          )}
        </section>
      )}
      <div className="actions">
        {mayOpenStorefront && (
          <Link
            className="button"
            to={
              owned
                ? "/workspace/storefront"
                : person
                  ? "/workspace/storefront?create=true"
                  : "/sign-in?next=%2Fworkspace%2Fstorefront%3Fcreate%3Dtrue"
            }
          >
            {owned ? "Your Storefront" : "Create Your Storefront"}
          </Link>
        )}
        {managed && !owned && (
          <Link className="text-link" to="/workspace/storefront">
            Manage Another Storefront
          </Link>
        )}
        <Link className="text-link" to="/pricing#marketplace-plans">
          Memberships & Fees
        </Link>
      </div>
    </PageFrame>
  );
}
