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
import { agreementClient } from "../services/agreements";
import { CommercialAgreement } from "./CommercialAgreement";

export type SellingScope = "marketplace" | "learning";
type Requirement = {
  id: "account" | "identity" | "agreement" | "payments" | "creatorProgram";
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
  agreement: "Accept the Marketplace Seller Agreement",
  payments: "Set Up Payments",
  creatorProgram: "Creator Publishing Access"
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
  commercial = false,
  close,
  resume
}: {
  scope?: SellingScope;
  commercial?: boolean;
  close: () => void;
  resume: () => Promise<unknown>;
}) {
  const { data } = useApp(),
    task = useTask();
  const state = useExpansion(
    `selling-requirements:${scope}:${data.session.profileId}`,
    () => request<Requirements>(`/selling/requirements?scope=${scope}`),
    { maxAge: 0, enabled: !!scope }
  );
  const commercialState = useExpansion(
    `commercial-onboarding:${data.session.profileId}:${commercial}`,
    agreementClient.account,
    { enabled: commercial, maxAge: 0 }
  );
  const value = state.data,
    sellerAgreementComplete = scope !== "marketplace" || value?.requirements.some(item => item.id === "agreement" && item.complete) === true,
    current = value?.requirements.find(item => !item.complete && item.id !== "agreement" && (item.id !== "payments" || sellerAgreementComplete)),
    commercialComplete = !commercial || !!commercialState.data && commercialState.data.signing.canSign && ["signed-current", "signed-valid"].includes(commercialState.data.signing.agreement.state),
    ready = (!scope || value?.ready === true) && commercialComplete,
    identityMissing = commercial && commercialState.data?.signing.verification !== "verified" || current?.id === "identity";
  const refresh = async () => {
    if (scope) await state.refresh({ background: true });
    if (commercial) await commercialState.refresh({ background: true });
  };
  return (
    <Modal title={commercial ? "Commercial Onboarding" : "Selling Requirements"} onClose={close}>
      <div className="selling-requirements form-stack">
        <p>
          Complete only the requirements for your requested capabilities. Drafts and genuinely free products do not require paid-selling setup. Each agreement is accepted separately.
        </p>
        <ErrorBox error={state.error} retry={() => void state.refresh()} />
        {commercial && <ErrorBox error={commercialState.error} retry={() => void commercialState.refresh()} />}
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
        {commercial && commercialState.data && <CommercialAgreement value={commercialState.data} done={refresh} />}
        {commercial && commercialState.loading && !commercialState.data && <SectionLoader label="Loading Commercial Access Agreement…" />}
        {scope === "marketplace" && value && value.requirements.find(item => item.id === "account")?.complete && <SellerAgreementStep done={refresh} />}
        {identityMissing && <AccountIdentity onVerified={() => void refresh()} />}
        {current && current.id !== "identity" && (
          <section className="selling-requirements-current" aria-label={titles[current.id]}>
            {current.id === "account" && <p role="status">{current.message}</p>}
            {current.id === "creatorProgram" && <p role="status">{current.message}</p>}
            {current.id === "payments" &&
              (scope === "marketplace" ? (
                <MarketplacePayments done={refresh} />
              ) : (
                <CreatorPaymentsStep done={refresh} />
              ))}
          </section>
        )}
        {ready && <p role="status">All requested capability requirements are complete.</p>}
        <ErrorBox error={task.error} />
        <div className="actions">
          <button
            type="button"
            className="button"
            disabled={!ready || task.pending}
            onClick={() =>
              void task.run(async () => {
                await resume();
                close();
              })
            }
          >
            {task.pending ? <Pending label="Continuing…" /> : "Continue Original Action"}
          </button>
          <button
            type="button"
            className="button subtle"
            disabled={task.pending || state.loading}
            onClick={() => void refresh()}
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
