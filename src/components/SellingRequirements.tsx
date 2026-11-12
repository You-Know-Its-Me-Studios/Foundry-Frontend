import { useRef, useState } from "react";
import { CheckCircle, Circle } from "@phosphor-icons/react";
import { useApp, useTask } from "../app/state";
import { useExpansion, expansionServices } from "../app/expansion";
import { ServiceError } from "../domain/models";
import { request } from "../services/api";
import { marketplaceServices as market } from "../services/marketplace";
import { openStripeWindow } from "../services/stripe-window";
import { AccountIdentity } from "./AccountIdentity";
import { ErrorBox, Modal, Pending } from "./ui";
import { SellerIdentity, SellerPaymentSetup } from "../pages/SellerSetup";
import { SectionLoader } from "./loading/Loaders";

export type SellingScope = "marketplace" | "learning";
type Requirement = {
  id: "account" | "identity" | "agreement" | "payments";
  complete: boolean;
  message?: string;
};
type Requirements = {
  scope: SellingScope;
  ready: boolean;
  requirements: Requirement[];
  missing: string[];
};
const titles: Record<Requirement["id"], string> = {
  account: "Account in Good Standing",
  identity: "Verify Your Identity",
  agreement: "Sign the Marketplace Seller Agreement",
  payments: "Set Up Payments"
};

/** A paid-publishing rejection names what is missing; everything else is an ordinary error. */
export function sellingRequirementsOf(
  error: unknown
): { scope: SellingScope; missing: string[] } | undefined {
  if (!(error instanceof ServiceError) || !error.fields.sellingRequirements) return;
  return {
    scope: error.fields.sellingScope === "learning" ? "learning" : "marketplace",
    missing: error.fields.sellingRequirements.split(" ")
  };
}

/** One workflow for every paid-publishing path. The draft stays where it is; finishing
 * the requirements runs the original publish action again. */
export function SellingRequirements({
  scope,
  close,
  resume
}: {
  scope: SellingScope;
  close: () => void;
  resume: () => Promise<unknown>;
}) {
  const { data } = useApp(),
    task = useTask();
  const state = useExpansion(
    `selling-requirements:${scope}:${data.session.profileId}`,
    () => request<Requirements>(`/selling/requirements?scope=${scope}`),
    { maxAge: 0 }
  );
  const value = state.data,
    current = value?.requirements.find(item => !item.complete);
  const refresh = () => state.refresh({ background: true });
  return (
    <Modal title="Selling Requirements" onClose={close}>
      <div className="selling-requirements form-stack">
        <p>
          Your draft is saved. Complete these to publish paid content, then continue where you left
          off.
        </p>
        <ErrorBox error={state.error} retry={() => void state.refresh()} />
        {state.loading && !value && <SectionLoader label="Checking Selling Requirements…" />}
        {value && (
          <ol className="selling-requirements-steps">
            {value.requirements.map(item => (
              <li
                key={item.id}
                data-complete={item.complete}
                aria-current={item === current ? "step" : undefined}
              >
                {item.complete ? (
                  <CheckCircle size={20} weight="fill" aria-hidden="true" />
                ) : (
                  <Circle size={20} aria-hidden="true" />
                )}
                <span>
                  {titles[item.id]}
                  <span className="sr-only">{item.complete ? ", complete" : ", not complete"}</span>
                </span>
              </li>
            ))}
          </ol>
        )}
        {current && (
          <section className="selling-requirements-current" aria-label={titles[current.id]}>
            {current.id === "account" && <p role="status">{current.message}</p>}
            {current.id === "identity" && <AccountIdentity onVerified={() => void refresh()} />}
            {current.id === "agreement" && <SellerAgreementStep done={refresh} />}
            {current.id === "payments" &&
              (scope === "marketplace" ? (
                <MarketplacePayments done={refresh} />
              ) : (
                <CreatorPaymentsStep done={refresh} />
              ))}
          </section>
        )}
        {value?.ready && <p role="status">All selling requirements are complete.</p>}
        <ErrorBox error={task.error} />
        <div className="actions">
          <button
            type="button"
            className="button"
            disabled={!value?.ready || task.pending}
            onClick={() =>
              void task.run(async () => {
                await resume();
                close();
              })
            }
          >
            {task.pending ? <Pending label="Publishing…" /> : "Continue Publishing"}
          </button>
          <button
            type="button"
            className="button subtle"
            disabled={task.pending || state.loading}
            onClick={() => void state.refresh()}
          >
            Refresh Status
          </button>
        </div>
      </div>
    </Modal>
  );
}

function SellerAgreementStep({ done }: { done: () => Promise<unknown> }) {
  const { data } = useApp();
  const account = useExpansion(`market-account:selling:${data.session.profileId}`, () =>
    market.account()
  );
  if (!account.data)
    return (
      <>
        <ErrorBox error={account.error} retry={() => void account.refresh()} />
        {account.loading && <SectionLoader label="Loading the Seller Agreement…" />}
      </>
    );
  return (
    <SellerIdentity
      account={account.data}
      onSaved={async () => {
        await account.refresh();
        await done();
      }}
    />
  );
}

function MarketplacePayments({ done }: { done: () => Promise<unknown> }) {
  const { data, application } = useApp();
  const readiness = useExpansion(`market-seller-readiness:${data.session.profileId}`, () =>
    market.sellerReadiness()
  );
  return (
    <SellerPaymentSetup
      readiness={{
        ...readiness,
        refresh: async (options?: Parameters<typeof readiness.refresh>[0]) => {
          await readiness.refresh(options);
          await done();
        }
      }}
      application={application}
      profileId={data.session.profileId}
    />
  );
}

/** Courses, resources and sessions are paid through Creator Payments. */
function CreatorPaymentsStep({ done }: { done: () => Promise<unknown> }) {
  const { application, data } = useApp(),
    task = useTask();
  const scope = useRef(`${application}:${data.session.profileId}`),
    [opened, setOpened] = useState(false);
  return (
    <div className="form-stack">
      <p>Connect a payment account through Stripe so learners can pay you.</p>
      <div className="actions">
        <button
          type="button"
          className="button"
          disabled={task.pending}
          onClick={() =>
            void task.run(async () => {
              const requested = scope.current;
              await openStripeWindow(
                () => expansionServices.commerce.seller("onboard"),
                () => requested === `${application}:${data.session.profileId}`
              );
              setOpened(true);
            })
          }
        >
          {task.pending ? (
            <Pending label="Opening Stripe…" />
          ) : opened ? (
            "Continue Payment Setup"
          ) : (
            "Set Up Creator Payments"
          )}
        </button>
        {opened && (
          <button
            type="button"
            className="button subtle"
            disabled={task.pending}
            onClick={() =>
              void task.run(async () => {
                await expansionServices.commerce.seller("refresh");
                await done();
              })
            }
          >
            Check Payment Status
          </button>
        )}
      </div>
      <ErrorBox error={task.error} />
    </div>
  );
}

/** Shown beside a publish error: opens the workflow when the error lists missing requirements. */
export function SellingRequirementsPrompt({
  error,
  retry
}: {
  error: unknown;
  retry: () => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const missing = sellingRequirementsOf(error);
  if (!missing) return null;
  return (
    <>
      <button type="button" className="button" onClick={() => setOpen(true)}>
        Complete Selling Requirements
      </button>
      {open && (
        <SellingRequirements scope={missing.scope} close={() => setOpen(false)} resume={retry} />
      )}
    </>
  );
}
