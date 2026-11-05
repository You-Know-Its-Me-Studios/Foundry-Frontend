import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowRight } from "@phosphor-icons/react";
import { usePerson, useTask } from "../app/state";
import { useExpansion, expansionServices } from "../app/expansion";
import {
  PageHead,
  Field,
  Badge,
  ErrorBox,
  Pending,
  Confirm,
  Unavailable,
} from "../components/ui";
import { DataState, dollars, label } from "../components/ExpansionUI";
import { isDemoSite } from "../services/api";
export function CommercialDemo({
  page,
}: {
  page:
    "checkout" | "portal" | "onboarding" | "seller" | "controls" | "meeting";
}) {
  const { id } = useParams(),
    person = usePerson(),
    task = useTask(),
    navigate = useNavigate(),
    [agree, setAgree] = useState(false),
    [cancel, setCancel] = useState(false),
    [method, setMethod] = useState("4242");
  const account = useExpansion(`demo-provider:${page}:${id}`, () =>
    expansionServices.commerce.account(),
  );
  const paymentMethod = useExpansion(`demo-method:${page}`, async () =>
    isDemoSite ? expansionServices.demo.readMethod() : undefined,
  );
  useEffect(() => {
    if (paymentMethod.data) setMethod(paymentMethod.data.last4);
  }, [paymentMethod.data]);
  const order = useExpansion(`demo-checkout:${id}`, async () =>
    page === "checkout" && id ? expansionServices.demo.checkout(id) : undefined,
  );
  const event = useExpansion(`demo-meeting:${id}`, async () =>
    page === "meeting" && id
      ? expansionServices.community.get("sessions", id)
      : undefined,
  );
  if (!isDemoSite) return <Unavailable label="Demo Provider" />;
  if (!person)
    return (
      <div className="container narrow section">
        <PageHead title="Choose a Demo Persona" />
        <Link
          className="button"
          to={`/sign-in?next=${encodeURIComponent(window.location.pathname)}`}
        >
          Enter Demo
          <ArrowRight size={17} />
        </Link>
      </div>
    );
  const title = {
    checkout: "Demo Checkout",
    portal: "Demo Billing Portal",
    onboarding: "Demo Seller Onboarding",
    seller: "Demo Seller Dashboard",
    controls: "Commercial Preview Controls",
    meeting: "Demo Meeting Link",
  }[page];
  const control = (action: string) =>
    void task.run(async () => {
      await expansionServices.demo.control(action);
      await account.refresh();
    });
  return (
    <div className="container narrow section demo-provider-page">
      <PageHead eyebrow="Foundry Demo" title={title} />
      <p className="demo-note">
        Simulated Provider · No Real Charges, Cards or Payouts
      </p>
      {page === "checkout" && (
        <DataState
          loading={order.loading} hasData={order.data !== undefined}
          error={order.error}
          retry={() => void order.refresh()}
        >
          {order.data && (
            <section className="panel">
              <p className="eyebrow">{order.data.quote.title}</p>
              <h2>{dollars(order.data.quote.total)}</h2>
              {order.data.quote.recurring && (
                <p>
                  Renews{" "}
                  {order.data.quote.recurring === "year"
                    ? "Annually"
                    : "Monthly"}{" "}
                  in the demo.
                </p>
              )}
              <dl className="price-breakdown">
                <div>
                  <dt>Demo Tax</dt>
                  <dd>$0.00</dd>
                </div>
                {order.data.sellerId && (
                  <>
                    <div>
                      <dt>Platform Fee</dt>
                      <dd>{dollars(order.data.quote.platformFee)}</dd>
                    </div>
                    <div>
                      <dt>Seller Proceeds</dt>
                      <dd>{dollars(order.data.quote.sellerProceeds)}</dd>
                    </div>
                  </>
                )}
              </dl>
              <details>
                <summary>Accepted Terms</summary>
                <p className="preserve-lines small">{order.data.quote.terms}</p>
              </details>
              <div className="demo-payment-method">
                <strong>Demo Card · {method}</strong>
              </div>
              <ErrorBox error={task.error}/>
              {order.data.status === "paid" ? (
                <Link className="button" to="/workspace/billing">
                  View Demo Receipt
                </Link>
              ) : (
                <div className="actions">
                  <button
                    className="button"
                    disabled={task.pending}
                    onClick={() =>
                      void task.run(async () => {
                        await expansionServices.demo.pay(id!);
                        navigate(`/workspace/billing?checkout=${id}`);
                      })
                    }
                  >
                    {task.pending ? <Pending /> : "Confirm Demo Payment"}
                  </button>
                  <button
                    className="button subtle"
                    disabled={task.pending}
                    onClick={() =>
                      void task.run(() => expansionServices.demo.pay(id!, true))
                    }
                  >
                    Simulate a Decline
                  </button>
                  <Link
                    className="text-link"
                    to={`/workspace/billing?cancelled=${id}`}
                  >
                    Cancel Checkout
                  </Link>
                </div>
              )}
            </section>
          )}
        </DataState>
      )}
      {page === "onboarding" && (
        <section className="panel">
          <h2>Sample Seller Details</h2>
          <dl>
            <dt>Member</dt>
            <dd>{person.name}</dd>
            <dt>Identity</dt>
            <dd>Fictional Demo Identity</dd>
            <dt>Bank Account</dt>
            <dd>Demo Bank · 6789</dd>
          </dl>
          <label className="check-label">
            <input
              type="checkbox"
              checked={agree}
              onChange={(e) => setAgree(e.target.checked)}
            />
            Use the Sample Details
          </label>
          <button
            className="button"
            disabled={!agree || task.pending}
            onClick={() =>
              void task.run(async () => {
                await expansionServices.demo.onboard();
                navigate("/workspace/creator?tab=products&seller=refresh");
              })
            }
          >
            {task.pending ? <Pending /> : "Complete Demo Onboarding"}
          </button>
        </section>
      )}
      {page === "portal" && (
        <DataState
          loading={account.loading} hasData={account.data !== undefined}
          error={account.error}
          retry={() => void account.refresh()}
        >
          {account.data && (
            <section className="panel">
              <h2>
                {account.data.entitlements.plus ? "Foundry Plus" : "Free"}
              </h2>
              {account.data.subscription && (
                <p>
                  {label(account.data.subscription.plan)} ·{" "}
                  {label(account.data.subscription.status)}
                </p>
              )}
              <Field label="Demo Payment Method">
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value)}
                >
                  <option value="4242">Demo Visa · 4242</option>
                  <option value="4444">Demo Mastercard · 4444</option>
                </select>
              </Field>
              <button
                className="button subtle"
                disabled={task.pending}
                onClick={() =>
                  void task.run(
                    () => expansionServices.demo.method(method),
                    "Demo payment method updated.",
                  )
                }
              >
                Save Demo Method
              </button>
              {account.data.subscription &&
                !account.data.subscription.cancelAtPeriodEnd && (
                  <button className="text-link" onClick={() => setCancel(true)}>
                    Cancel Membership Renewal
                  </button>
                )}
              <Link className="text-link" to="/workspace/billing">
                Invoices & Receipts
              </Link>
            </section>
          )}
        </DataState>
      )}
      {page === "seller" && (
        <DataState
          loading={account.loading} hasData={account.data !== undefined}
          error={account.error}
          retry={() => void account.refresh()}
        >
          {account.data && (
            <section className="panel">
              <h2>Seller Status</h2>
              <Badge>{label(account.data.seller.status)}</Badge>
              <h3>Demo Sales</h3>
              {account.data.orders
                .filter((o) => o.sellerId === person.id)
                .map((o) => (
                  <article className="record-row" key={o.id}>
                    <div>
                      <strong>{o.quote.title}</strong>
                      <p>
                        {label(o.status)} · {label(o.payoutStatus)}
                      </p>
                    </div>
                    <span>{dollars(o.quote.sellerProceeds)}</span>
                  </article>
                ))}
              {!account.data.orders.some((o) => o.sellerId === person.id) && (
                <p>No demo sales for this persona.</p>
              )}
              <button
                className="button subtle"
                disabled={
                  task.pending || account.data.seller.status !== "ready"
                }
                onClick={() => control("simulate-payout")}
              >
                Simulate an Eligible Payout
              </button>
            </section>
          )}
        </DataState>
      )}
      {page === "controls" && (
        <section className="panel">
          <h2>Membership Scenarios</h2>
          <div className="control-list">
            {[
              ["advance-month", "Advance One Subscription Month"],
              ["renewal-failed", "Fail a Renewal"],
              ["renew", "Restore / Renew Membership"],
              ["end-membership", "End Membership"],
              ["simulate-payout", "Simulate Seller Payout"],
            ].map(([action, title]) => (
              <button
                key={action}
                className="button subtle"
                disabled={task.pending}
                onClick={() => control(action)}
              >
                {title}
              </button>
            ))}
          </div>
          {account.data && (
            <dl>
              <dt>Plan</dt>
              <dd>{account.data.entitlements.plus ? "Plus" : "Free"}</dd>
              <dt>Included Introductions</dt>
              <dd>{account.data.entitlements.included}</dd>
              <dt>Purchased Credits</dt>
              <dd>{account.data.entitlements.purchased}</dd>
            </dl>
          )}
          <Link className="text-link" to="/preview">
            Personas, Service Failures & Reset
            <ArrowRight size={16} />
          </Link>
        </section>
      )}
      {page === "meeting" && (
        <DataState
          loading={event.loading} hasData={event.data !== undefined}
          error={event.error}
          retry={() => void event.refresh()}
        >
          {event.data && event.data.kind !== "challenge" && (
            <section className="panel">
              <h2>{event.data.title}</h2>
              <p>{event.data.deliverables}</p>
              <p>
                This is the demo destination for an external meeting link. No
                live workshop is taking place.
              </p>
              <Link className="button subtle" to={`/learning/sessions/${id}`}>
                Return to Session
              </Link>
            </section>
          )}
        </DataState>
      )}
      {page!=="checkout"&&<ErrorBox error={task.error} />}
      <p>
        <Link className="text-link" to="/workspace/billing">
          Return to Billing
          <ArrowRight size={16} />
        </Link>
      </p>
      {cancel && (
        <Confirm
          title="Cancel Demo Renewal?"
          body="The demo membership keeps its remaining paid period. Purchased credits, work and messages are preserved."
          confirmLabel="Cancel Renewal"
          onClose={() => setCancel(false)}
          onConfirm={async () => {
            await expansionServices.commerce.cancel();
            await account.refresh();
          }}
        />
      )}
    </div>
  );
}
