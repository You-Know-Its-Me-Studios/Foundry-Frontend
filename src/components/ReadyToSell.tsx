import type { ReactNode } from "react";
import { CheckCircle, Circle } from "@phosphor-icons/react";
import { useApp } from "../app/state";
import { useExpansion } from "../app/expansion";
import { request } from "../services/api";
import { ErrorBox } from "./ui";
import { InlineLoader } from "./loading/Loaders";
import type { SellingScope } from "./SellingRequirements";

type Requirement = { id: string; complete: boolean; message?: string };
type Requirements = {
  scope: SellingScope;
  ready: boolean;
  requirements: Requirement[];
  missing: string[];
};
export type ReadyItem = { id: string; label: string; complete: boolean; detail?: ReactNode };

/** The server's paid-selling requirements for this account. The cache key matches the
 * Selling Requirements dialog, so finishing a step there updates the checklist here. */
export function useSellingReadiness(scope: SellingScope, enabled: boolean) {
  const { data } = useApp();
  return useExpansion(
    `selling-requirements:${scope}:${data.session.profileId}`,
    () => request<Requirements>(`/selling/requirements?scope=${scope}`),
    { maxAge: 0, enabled }
  );
}

const accountItems: Record<SellingScope, { id: string; label: string; requires: string[] }[]> = {
  marketplace: [
    { id: "agreement", label: "Seller Agreement Accepted", requires: ["account", "agreement"] },
    { id: "payouts", label: "Payouts Connected and Verified", requires: ["identity", "payments"] }
  ],
  learning: [
    { id: "account", label: "Account in Good Standing", requires: ["account"] },
    { id: "payouts", label: "Payouts Connected and Verified", requires: ["identity", "payments"] }
  ]
};

/** True only when the server reports the account ready and every listing item is complete. */
export function readyToSell(
  readiness: ReturnType<typeof useSellingReadiness>,
  items: ReadyItem[]
) {
  return readiness.data?.ready === true && items.every(item => item.complete);
}

/** Paid listings publish only when every item is complete. The server enforces the same
 * requirements on publish; this checklist shows what is left before trying. */
export function ReadyToSellChecklist({
  scope,
  readiness,
  items,
  onSetup
}: {
  scope: SellingScope;
  readiness: ReturnType<typeof useSellingReadiness>;
  items: ReadyItem[];
  onSetup: () => void;
}) {
  const requirements = readiness.data?.requirements || [];
  const complete = (ids: string[]) =>
    ids.every(id => requirements.find(item => item.id === id)?.complete !== false);
  const creator = requirements.find(item => item.id === "creatorProgram" && !item.complete);
  const rows: ReadyItem[] = [
    ...(readiness.data
      ? accountItems[scope].map(item => ({
          id: item.id,
          label: item.label,
          complete: complete(item.requires)
        }))
      : []),
    ...(creator
      ? [{ id: "creator", label: "Creator Publishing Access", complete: false, detail: creator.message }]
      : []),
    ...items
  ];
  return (
    <section className="ready-to-sell" aria-labelledby={`ready-to-sell-${scope}`}>
      <h3 id={`ready-to-sell-${scope}`}>Ready to Sell</h3>
      <p className="small muted">
        Paid listings publish only when every item is complete. Free listings skip this
        checklist.
      </p>
      <ErrorBox error={readiness.error} retry={() => void readiness.refresh()} />
      {readiness.loading && !readiness.data && (
        <InlineLoader status label="Checking Selling Requirements…" />
      )}
      <ol className="ready-to-sell-items">
        {rows.map(item => (
          <li key={item.id} data-complete={item.complete}>
            {item.complete ? (
              <CheckCircle size={20} weight="fill" aria-hidden="true" />
            ) : (
              <Circle size={20} aria-hidden="true" />
            )}
            <span>
              {item.label}
              <span className="sr-only">{item.complete ? ", complete" : ", not complete"}</span>
              {item.detail && <span className="small muted">{item.detail}</span>}
            </span>
          </li>
        ))}
      </ol>
      {readiness.data && !readiness.data.ready && (
        <button className="button subtle" type="button" onClick={onSetup}>
          Complete Selling Requirements
        </button>
      )}
    </section>
  );
}
