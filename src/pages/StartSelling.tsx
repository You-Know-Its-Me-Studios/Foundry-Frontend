import { PageFrame } from "../components/PageFrame";
import { Link } from "../components/ApplicationNavigation";
import { useApp, usePerson } from "../app/state";
import { PageHead } from "../components/ui";
import { useEffect, useState } from "react";
import { request } from "../services/api";
import { SectionLoader } from "../components/loading/Loaders";
import "./creator-program.css";

type ProgramStatus = {
  rolloutControlled: boolean;
  canPublish: boolean;
  application: { status: string; createdAt: string } | null;
  creator: { status: string; promotion: { startsAt: string; endsAt: string } | null } | null;
};

export function StartSelling() {
  const person = usePerson(),
    { workspace } = useApp();
  const personId = person?.id;
  const owned = !!workspace?.ownedStoreCount,
    managed = !!workspace?.managedStoreCount;
  const [program, setProgram] = useState<ProgramStatus | null>(null);
  const [programError, setProgramError] = useState("");
  const [loading, setLoading] = useState(false);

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
            error instanceof Error ? error.message : "Your selling options could not be loaded."
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [personId]);

  // A visitor who is not signed in starts by signing in; the storefront page takes it from there.
  const mayOpenStorefront = owned || !person || program?.canPublish;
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
              Before paid publication, accept the Marketplace Seller Agreement, verify your identity
              if needed, and set up payments. Drafts and genuinely free products do not require
              these paid-selling steps.
            </p>
          </div>
        </li>
      </ol>
      {loading && <SectionLoader label="Loading your selling options…" />}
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
                      : "Your selling options could not be loaded."
                  )
                )
                .finally(() => setLoading(false));
            }}
          >
            Retry
          </button>
        </p>
      )}
      {/* Founding Creators is by invitation, so only someone already in it sees it here. */}
      {program?.creator || program?.application ? (
        <section className="panel seller-creator-program" aria-labelledby="seller-program-title">
          <h2 id="seller-program-title">Founding Creators</h2>
          {program.creator ? (
            <p>
              Your creator status is <strong>{program.creator.status}</strong>
              {program.creator.promotion?.endsAt
                ? ` · your Pro membership runs through ${new Date(program.creator.promotion.endsAt).toLocaleDateString()}`
                : ""}
              .
            </p>
          ) : (
            <p>
              Your application status is <strong>{program.application!.status}</strong>.
            </p>
          )}
        </section>
      ) : (
        program?.rolloutControlled &&
        !program.canPublish && (
          <p>Publishing Marketplace products is limited to invited creators for now.</p>
        )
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
