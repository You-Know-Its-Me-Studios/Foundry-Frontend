import type { ComponentProps } from "react";
import {
  CalendarBlank,
  FileText,
  GraduationCap,
  ShoppingBag
} from "@/components/icons";
import { Link } from "../../components/ApplicationNavigation";
import { dollars, label, recordPath } from "../../components/ExpansionUI";
import { Badge, DateLabel, Empty, ErrorBox, Field, Modal } from "../../components/ui";
import { CourseRefund } from "../../courses/CourseRefund";
import type { Order, RefundRequest } from "../../domain/expansion";
import type { RefundIntent } from "../../services/refundIntent";
import { B2BInvoiceSettings } from "./B2BAndCharges";
import { GlintOrdersSection } from "./GlintBillingSections";

export const isPack = (order: Order) => order.kind.startsWith("amity-pack-");

export interface OrdersHistoryPanelProps {
  orders: Order[];
  personId?: string;
  embedded: boolean;
  taskPending: boolean;
  onReconcile: (orderId: string) => void;
  onResumeCheckout: (orderId: string) => void;
  onOpenRefund: (order: Order) => void;
}

export function OrdersHistoryPanel({
  orders,
  personId,
  embedded,
  taskPending,
  onReconcile,
  onResumeCheckout,
  onOpenRefund
}: OrdersHistoryPanelProps) {
  return (
    <>
      <h2 className="sr-only">Purchase History</h2>
      {!orders.length ? (
        <Empty title="No Purchases" body="Completed and pending orders will appear here." />
      ) : (
        <div className="order-list">
          <div className="commerce-order-labels" aria-hidden="true">
            <span>Item</span>
            <span>Date</span>
            <span>Amount</span>
            <span>Status</span>
            <span>Continue</span>
          </div>
          {orders.map(o => (
            <article className="order-row" key={o.id}>
              <div className="commerce-order-item">
                <span className="commerce-order-icon" aria-hidden="true">
                  {o.kind === "course" ? (
                    <GraduationCap size={25} />
                  ) : ["resource", "challenge"].includes(o.kind) ? (
                    <FileText size={25} />
                  ) : o.kind === "session" ? (
                    <CalendarBlank size={25} />
                  ) : (
                    <ShoppingBag size={25} />
                  )}
                </span>
                <strong>{o.quote.title}</strong>
                <p className="small muted">
                  {label(o.kind)} · {o.id.slice(-8)}
                </p>
              </div>
              <span className="commerce-order-date">
                <DateLabel value={o.createdAt} />
              </span>
              <Badge
                tone={
                  ["paid", "partially-refunded"].includes(o.status)
                    ? "commerce-confirmed"
                    : ["refunded", "failed"].includes(o.status)
                      ? "commerce-refunded"
                      : ["refund-pending", "disputed"].includes(o.status)
                        ? "commerce-attention"
                        : "neutral"
                }
              >
                {o.zeroPriceConfirmed ||
                (o.quote.total === 0 &&
                  ["paid", "partially-refunded", "refunded"].includes(o.status))
                  ? "No Charge"
                  : label(o.status)}
              </Badge>
              {o.membershipFulfillmentHeld && (
                <p className="info-box">
                  We're reviewing your membership update. Your current plan hasn't changed.
                </p>
              )}
              <strong>{dollars(o.totalPaid || o.quote.total)}</strong>
              <div className="actions">
                {o.kind === "course" && o.targetId && (
                  <Link
                    className="text-link"
                    to={`/learning/courses/${encodeURIComponent(o.targetId)}`}
                  >
                    View Course
                  </Link>
                )}
                {o.buyerId === personId &&
                  o.targetId &&
                  ["resource", "session", "challenge"].includes(o.kind) && (
                    <Link
                      className="text-link"
                      to={
                        o.kind === "resource"
                          ? recordPath("resources", encodeURIComponent(o.targetId))
                          : recordPath("sessions", encodeURIComponent(o.targetId), o.kind)
                      }
                    >
                      {o.kind === "resource"
                        ? "View Resource"
                        : o.kind === "challenge"
                          ? "View Challenge"
                          : "View Session"}
                    </Link>
                  )}
                {["pending", "refund-pending", "disputed"].includes(o.status) && (
                  <button
                    className="button subtle small"
                    disabled={taskPending}
                    onClick={() => onReconcile(o.id)}
                  >
                    Check Status
                  </button>
                )}
                {o.buyerId === personId && o.status === "pending" && (
                  <button
                    className="text-link"
                    disabled={taskPending}
                    onClick={() => onResumeCheckout(o.id)}
                  >
                    {"Resume Checkout"}
                  </button>
                )}
                {o.buyerId === personId &&
                  ["paid", "partially-refunded"].includes(o.status) &&
                  (o.totalPaid || o.quote.total) > 0 && (
                    <a
                      className="text-link"
                      href={`/api/member-tools/invoices/${encodeURIComponent(o.id)}`}
                    >
                      Tax Invoice
                    </a>
                  )}
                {o.kind !== "course" &&
                  ["paid", "partially-refunded"].includes(o.status) && (
                    <button
                      className="text-link"
                      onClick={() => {
                        onOpenRefund(o);
                      }}
                    >
                      {isPack(o) ? "Request Refund" : "Request or Approve Refund"}
                    </button>
                  )}
              </div>
              {o.kind === "course" && (
                <section className="course-order-details">
                  <h3>Purchase &amp; Refund Details</h3>
                  {o.courseFulfillmentHeld && (
                    <p>Payment confirmed. Course access is awaiting review.</p>
                  )}
                  <CourseRefund orderId={o.id} />
                </section>
              )}
            </article>
          ))}
        </div>
      )}
      <GlintOrdersSection />
      {!embedded && <B2BInvoiceSettings />}
    </>
  );
}

export interface RefundRequestsPanelProps {
  refunds: RefundRequest[];
  orders: Order[];
  personId?: string;
  onApproveRefund: (order: Order, accepted: { requestId: string; reason: string }) => void;
  onDeclineRefund: (order: Order) => void;
}

export function RefundRequestsPanel({
  refunds,
  orders,
  personId,
  onApproveRefund,
  onDeclineRefund
}: RefundRequestsPanelProps) {
  return (
    <>
      <h2 className="sr-only">Refund Requests</h2>
      {!refunds.length ? (
        <Empty
          icon="products"
          title="No Refund Requests"
          body="Your refund requests and their status appear here."
        />
      ) : (
        refunds.map(r => {
          const order = r.order || orders.find(o => o.id === r.orderId);
          return (
            <article className="panel" key={r.key}>
              <strong>
                {order?.quote.title || "Order"} · {dollars(r.amount)}
              </strong>
              <Badge>{label(r.status)}</Badge>
              <p>{r.reason}</p>
              {r.decision && <p>{r.decision}</p>}
              {r.status === "needs-review" &&
                order &&
                order.kind !== "course" &&
                order.sellerId === personId && (
                  <div className="actions">
                    <button
                      className="button subtle"
                      onClick={() => {
                        onApproveRefund(order, {
                          requestId: r.requestId || r.key,
                          reason: r.reason
                        });
                      }}
                    >
                      Approve Refund
                    </button>
                    <button
                      className="text-link"
                      onClick={() => onDeclineRefund(order)}
                    >
                      Decline with a Reason
                    </button>
                  </div>
                )}
            </article>
          );
        })
      )}
    </>
  );
}

type ErrorProp = ComponentProps<typeof ErrorBox>["error"];

export interface RefundRequestModalProps {
  refund: Order;
  decline: boolean;
  reason: string;
  refundIntent?: RefundIntent;
  intentDurable: boolean;
  amityPackRefunds?: string;
  pricingError?: ErrorProp;
  onRetryPricing: () => void;
  taskPending: boolean;
  taskError?: ErrorProp;
  onReasonChange: (value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
}

export function RefundRequestModal({
  refund,
  decline,
  reason,
  refundIntent,
  intentDurable,
  amityPackRefunds,
  pricingError,
  onRetryPricing,
  taskPending,
  taskError,
  onReasonChange,
  onClose,
  onSubmit
}: RefundRequestModalProps) {
  return (
    <Modal title={"Refund Request"} onClose={onClose}>
      <form
        className="form-stack"
        onSubmit={e => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <p>
          {refund.quote.title} · {dollars(refund.totalPaid - refund.refunded)} Remaining
        </p>
        <Field label="Reason" required>
          <textarea
            required
            minLength={15}
            value={reason}
            readOnly={!decline && !!refundIntent}
            onChange={e => onReasonChange(e.target.value)}
            rows={5}
          />
        </Field>
        {isPack(refund) ? (
          amityPackRefunds ? (
            <p className="small muted">{amityPackRefunds}</p>
          ) : (
            <ErrorBox error={pricingError} retry={onRetryPricing} />
          )
        ) : (
          <p className="small muted">
            Buyers submit a request. Sellers can approve eligible refunds.
          </p>
        )}
        {!decline && refundIntent && (
          <p role="status">
            Your previous refund request is still saved. Submitting again will continue that
            request instead of creating a duplicate.
          </p>
        )}
        {!intentDurable && (
          <p role="alert">
            Browser session storage is unavailable, so your refund request wasn't sent. Your
            notes are still here. Enable session storage to try again.
          </p>
        )}
        <ErrorBox error={taskError} />
        <button className="button" disabled={taskPending}>
          {decline ? (
            "Decline Refund Request"
          ) : refundIntent ? (
            "Continue This Refund Request"
          ) : isPack(refund) ? (
            "Request Refund"
          ) : (
            "Submit Refund Review"
          )}
        </button>
      </form>
    </Modal>
  );
}
