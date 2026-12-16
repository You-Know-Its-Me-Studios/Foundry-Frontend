import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "@/components/icons";
import { AccountPage } from "../app/AccountLayout";
import { expansionServices, useExpansion } from "../app/expansion";
import { useApp, usePerson, useTask } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { DataState, label } from "../components/ExpansionUI";
import { UsageWarnings } from "../components/MembershipTools";
import { PageNavigation } from "../components/PageNavigation";
import { TabPanel, Tabs } from "../components/Tabs";
import { Confirm, DateLabel, ErrorBox } from "../components/ui";
import { supportContactEmail } from "../content/legal-contact";
import type { Order } from "../domain/expansion";
import {
  clearRefundIntent,
  definitiveRefundFailure,
  readRefundIntent,
  saveRefundIntent,
  type RefundIntent
} from "../services/refundIntent";
import { BillingAddonsPanel } from "./BillingAddonsPanel";
import { B2BInvoiceSettings, FoundryChargesTable } from "./billing/B2BAndCharges";
import { CreatorPayments } from "./billing/CreatorPayments";
import { MembershipBand, MembershipReturn } from "./billing/MembershipBand";
import {
  OrdersHistoryPanel,
  RefundRequestModal,
  RefundRequestsPanel
} from "./billing/OrdersAndRefunds";
import "../foundry-commerce.css";
import "./foundry-settings.css";
import "../courses/courseLearner.css";

export function Billing({ embedded = false }: { embedded?: boolean }) {
  const { application, toast } = useApp();
  const [params, setParams] = useSearchParams();
  const tabs = [
    { value: "plan", label: "Your Plan" },
    { value: "orders", label: "Purchase History" },
    { value: "refunds", label: "Refund Requests" },
    { value: "credits", label: "Application History" },
    { value: "creator", label: "Creator Payouts" }
  ] as const;
  type BillingTab = (typeof tabs)[number]["value"];
  const paramTab: BillingTab | undefined =
    tabs.find(item => item.value === params.get("tab"))?.value ||
    (params.has("checkout") || params.has("cancelled") ? "orders" : undefined);
  const [embeddedTab, setEmbeddedTab] = useState<BillingTab>(paramTab || "plan");
  const [embeddedPage, setEmbeddedPage] = useState(Math.max(1, Number(params.get("page")) || 1));
  useEffect(() => {
    if (embedded && paramTab) setEmbeddedTab(paramTab);
  }, [embedded, paramTab]);
  // A checkout return shows the order it concerns; every other visit opens Your Plan.
  const tab: BillingTab = embedded ? embeddedTab : paramTab || "plan";
  const selectTab = (value: BillingTab) => {
    if (embedded) {
      setEmbeddedTab(value);
      setEmbeddedPage(1);
      return;
    }
    const next = new URLSearchParams(params);
    next.set("tab", value);
    next.delete("page");
    setParams(next, { preventScrollReset: true });
  };
  const page = embedded ? embeddedPage : Math.max(1, Number(params.get("page")) || 1);
  const selectPage = (value: number) => {
    if (embedded) {
      setEmbeddedPage(value);
      return;
    }
    const next = new URLSearchParams(params);
    value > 1 ? next.set("page", String(value)) : next.delete("page");
    setParams(next, { preventScrollReset: true });
  };
  const state = useExpansion(`billing:${page}`, () =>
      expansionServices.commerce.account(page, true)
    ),
    // The credit pack refund rule, shown with a pack's refund request.
    pricing = useExpansion("pricing", () => expansionServices.commerce.pricing()),
    task = useTask(),
    person = usePerson(),
    [cancel, setCancel] = useState(false),
    [refund, setRefund] = useState<Order>(),
    [refundRequestId, setRefundRequestId] = useState(""),
    [decline, setDecline] = useState(false),
    [reason, setReason] = useState("");
  const [refundIntent, setRefundIntent] = useState<RefundIntent>(),
    [intentDurable, setIntentDurable] = useState(true);
  const refundScope = (orderId: string) => ({
    application,
    profileId: person!.id,
    system: "core" as const,
    orderId
  });
  const openRefund = (order: Order, accepted?: { requestId: string; reason: string }) => {
    const existing = readRefundIntent(refundScope(order.id));
    setRefund(order);
    setRefundIntent(existing || accepted);
    setIntentDurable(true);
    setDecline(false);
    setRefundRequestId(existing?.requestId || accepted?.requestId || crypto.randomUUID());
    setReason(existing?.reason || accepted?.reason || "");
  };
  useEffect(() => {
    setRefund(undefined);
    setRefundIntent(undefined);
    setReason("");
  }, [application, person?.id]);
  const a = state.data,
    sub = a?.subscription;
  const fundedThrough = sub?.status === "active" ? sub.paidThrough : sub?.fundedTerms?.through;
  const fundedPeriodCurrent = !!fundedThrough && Date.parse(fundedThrough) > Date.now();

  const handleOpenPortal = () => {
    void task.run(async () => {
      const r = await expansionServices.commerce.portal();
      window.location.assign(r.url);
    });
  };
  const handleReconcile = (orderId: string) => {
    void task.run(async () => {
      await expansionServices.orders.reconcile(orderId);
      await state.refresh();
    });
  };
  const handleResumeCheckout = (orderId: string) => {
    void task.run(async () => {
      const result = await expansionServices.orders.resume(orderId);
      window.location.assign(result.url);
    });
  };
  const handleSubmitRefund = () => {
    if (!refund) return;
    void task.run(async () => {
      if (decline) await expansionServices.orders.declineRefund(refund.id, reason);
      else {
        const input = refundIntent || {
          requestId: refundRequestId,
          reason
        };
        if (!saveRefundIntent(refundScope(refund.id), input)) {
          setIntentDurable(false);
          throw new Error(
            "Couldn't save a temporary session key in your browser, so no refund request was sent. Enable session storage and try again."
          );
        }
        setRefundIntent(input);
        setIntentDurable(true);
        try {
          await expansionServices.commerce.refund(
            refund.id,
            input.requestId,
            input.reason,
            input.amount
          );
        } catch (error) {
          if (definitiveRefundFailure(error)) {
            clearRefundIntent(refundScope(refund.id));
            setRefundIntent(undefined);
          }
          throw error;
        }
        clearRefundIntent(refundScope(refund.id));
        setRefundIntent(undefined);
        toast("Refund request sent. Check its status in Refund Requests.");
      }
      setRefund(undefined);
      await state.refresh();
    });
  };

  const body = (
    <>
      <MembershipReturn
        funded={fundedPeriodCurrent}
        tier={sub?.fundedTerms?.membership?.benefits.id}
      />
      <UsageWarnings />
      <Tabs
        id="billing"
        label="Billing Sections"
        className="tab-bar commerce-billing-tabs"
        items={tabs}
        value={tab}
        onChange={selectTab}
      />
      {a && (
        <TabPanel id="billing" value="plan" active={tab === "plan"}>
          <div className="settings-stack">
            <MembershipBand
              account={a}
              fundedThrough={fundedThrough}
              fundedPeriodCurrent={fundedPeriodCurrent}
              taskPending={task.pending}
              onRefresh={state.refresh}
              onOpenPortal={handleOpenPortal}
              onRequestCancel={() => setCancel(true)}
            />
            <FoundryChargesTable pricing={a.pricing} />
            <BillingAddonsPanel />
            {embedded && <B2BInvoiceSettings />}
          </div>
        </TabPanel>
      )}
      <DataState
        loading={state.loading}
        hasData={state.data !== undefined}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {a && (
          <>
            {params.get("cancelled") && (
              <p className="info-box">
                Checkout was canceled. No access is granted from a return link.
              </p>
            )}
            {tab === "credits" && a.storage && (
              <p className="info-box">
                Stored uploads: {(a.storage.usedBytes / 1e9).toFixed(2)} GB{" "}
                <Link to="/workspace/files">Review files and retention deadlines</Link>
              </p>
            )}

            <ErrorBox error={task.error} />
            <TabPanel
              id="billing"
              value="orders"
              active={tab === "orders"}
              keepMounted
              className="billing-section"
            >
              <OrdersHistoryPanel
                orders={a.orders}
                personId={person?.id}
                embedded={embedded}
                taskPending={task.pending}
                onReconcile={handleReconcile}
                onResumeCheckout={handleResumeCheckout}
                onOpenRefund={openRefund}
              />
            </TabPanel>
            <TabPanel
              id="billing"
              value="refunds"
              active={tab === "refunds"}
              keepMounted
              className="billing-section"
            >
              <RefundRequestsPanel
                refunds={a.refunds}
                orders={a.orders}
                personId={person?.id}
                onApproveRefund={(order, accepted) => openRefund(order, accepted)}
                onDeclineRefund={order => {
                  setRefund(order);
                  setRefundIntent(undefined);
                  setReason("");
                  setDecline(true);
                }}
              />
            </TabPanel>
            <TabPanel
              id="billing"
              value="credits"
              active={tab === "credits"}
              keepMounted
              className="billing-section"
            >
              <h2>Application History</h2>
              {!a.credits.length ? (
                <p>No project application activity yet.</p>
              ) : (
                <div className="ledger-list">
                  {a.credits.map(c => (
                    <article className="ledger-row" key={c.id}>
                      <div>
                        <strong>{label(c.kind)}</strong>
                        <p className="small muted">{c.reason}</p>
                      </div>
                      <span>
                        {c.amount > 0 ? "+" : ""}
                        {c.amount}
                      </span>
                      <span className="small muted">
                        {c.expiresAt ? (
                          <>
                            Expires <DateLabel value={c.expiresAt} />
                          </>
                        ) : (
                          <DateLabel value={c.createdAt} />
                        )}
                      </span>
                    </article>
                  ))}
                </div>
              )}
            </TabPanel>
          </>
        )}
      </DataState>
      {a?.pagination && tab !== "plan" && tab !== "creator" && (
        <PageNavigation
          page={a.pagination.page}
          pageSize={a.pagination.pageSize}
          total={
            tab === "orders"
              ? a.pagination.ordersTotal
              : tab === "refunds"
                ? a.pagination.refundsTotal
                : tab === "credits"
                  ? a.pagination.creditsTotal
                  : 0
          }
          pending={state.loading}
          onPage={selectPage}
          label="Billing History Pages"
        />
      )}
      {a && (
        <TabPanel id="billing" value="creator" active={tab === "creator"} keepMounted>
          <CreatorPayments seller={a.seller} refresh={state.refresh} />
        </TabPanel>
      )}
      <footer className="commerce-billing-help">
        <p>Check an order's status above for current access and refund eligibility.</p>
        <Link className="text-link small" to="/help">
          Help & Billing Questions <ArrowUpRight size={16} />
        </Link>
        <a
          className="text-link small billing-quiet-link"
          href={`mailto:${supportContactEmail}?subject=Billing%20Support`}
        >
          Contact Billing Support
        </a>
      </footer>
      {cancel && (
        <Confirm
          title="Cancel Membership Renewal?"
          body={
            a?.entitlements.fullAccess
              ? "This cancels your existing paid membership renewal. Your complimentary access and purchases are preserved."
              : "Your membership continues through the paid period. Your profile, projects, messages and purchases are preserved."
          }
          confirmLabel="Cancel Renewal"
          onClose={() => setCancel(false)}
          onConfirm={async () => {
            await expansionServices.commerce.cancel();
            await state.refresh();
          }}
        />
      )}
      {refund && (
        <RefundRequestModal
          refund={refund}
          decline={decline}
          reason={reason}
          refundIntent={refundIntent}
          intentDurable={intentDurable}
          amityPackRefunds={pricing.data?.amityPackRefunds}
          pricingError={pricing.error}
          onRetryPricing={() => void pricing.refresh()}
          taskPending={task.pending}
          taskError={task.error}
          onReasonChange={setReason}
          onClose={() => setRefund(undefined)}
          onSubmit={handleSubmitRefund}
        />
      )}
    </>
  );
  if (embedded) {
    return <div className="unified-settings-subpage commerce-billing-page">{body}</div>;
  }
  return (
    <AccountPage
      className="commerce-billing-page"
      title="Billing & Usage"
      body="Your access, project applications, Amity AI credits and purchase history."
      actions={
        <Link className="text-link small" to="/pricing">
          Plans & Pricing
          <ArrowRight size={16} />
        </Link>
      }
    >
      {body}
    </AccountPage>
  );
}
