import type { ReactNode } from "react";
import { PricingCard } from "@/components/ui/bento-pricing";
import { ArrowUpRight, GameController } from "@/components/icons";
import { useExpansion } from "../../app/expansion";
import { usePerson } from "../../app/state";
import { Link } from "../../components/ApplicationNavigation";
import { label } from "../../components/ExpansionUI";
import { Badge, DateLabel } from "../../components/ui";
import { glintUrl } from "../../domain/origins";
import { glintApi, priceLabel } from "../../glint/api";

export function GlintActionLink({
  path,
  className,
  children
}: {
  path: string;
  className: string;
  children: ReactNode;
}) {
  const href = glintUrl(path);
  if (href.startsWith("/")) {
    return (
      <Link className={className} to={href}>
        {children}
      </Link>
    );
  }
  return (
    <a className={className} href={href}>
      {children}
    </a>
  );
}

export function GlintPassSummary() {
  const person = usePerson();
  const state = useExpansion(`billing-glint-pass:${person?.id || "guest"}`, () => glintApi.pass(), {
    enabled: !!person
  });
  const status = state.data?.status;
  const includedVia = status?.active ? status.includedVia : undefined;
  const activeAmount = status?.active && !includedVia ? status.amount : undefined;
  const offerMonthly = !status?.active ? state.data?.offer?.monthly : undefined;
  const offerMonthlyLabel = offerMonthly ? `$${(offerMonthly / 100).toFixed(2)}/mo` : "$3.99/mo";
  const hasPrice = Boolean(activeAmount);
  return (
    <PricingCard
      titleBadge={status?.active ? "Player Pass" : "Glint Games"}
      priceLabel={
        includedVia
          ? "Included"
          : activeAmount
            ? `$${(activeAmount / 100).toFixed(2)}`
            : status?.active
              ? "Active"
              : "Free"
      }
      valueKind={hasPrice ? "amount" : "text"}
      priceSuffix={
        !hasPrice || !status?.active
          ? undefined
          : status.plan === "annual"
            ? "/ year"
            : "/ month"
      }
      status={
        status?.active ? (
          <Badge tone="active">
            {status.includedVia
              ? `Included (${status.includedVia})`
              : status.plan === "annual"
                ? "Annual"
                : "Monthly"}
          </Badge>
        ) : (
          <Badge>Free Tier</Badge>
        )
      }
      description={
        status?.active
          ? status.includedVia
            ? `Included with your ${status.includedVia} membership. Unlimited play on free Glint games, ad-free games and live streams, and live chat perks.`
            : status.cancelAtPeriodEnd
              ? "Auto-renewal is off. Unlimited free-game time stays active until your period ends."
              : "Unlimited free-game play time on Glint, ad-free games and live streams, and live PASS chat perks."
          : `Includes monthly free-game time on Glint. Add Player Pass (${offerMonthlyLabel}) or Foundry Complete for unlimited play.`
      }
    >
      {status?.active && status.periodEnd && (
        <dl className="billing-meta">
          <div>
            <dt>{status.cancelAtPeriodEnd ? "Access through" : "Renews"}</dt>
            <dd>
              <DateLabel value={status.periodEnd} />
            </dd>
          </div>
        </dl>
      )}
      <div className="actions">
        <GlintActionLink
          className="button subtle small"
          path={status?.active ? "/account" : "/glint-pass"}
        >
          {status?.active ? "Manage Player Pass" : "View Player Pass"}{" "}
          <ArrowUpRight size={15} aria-hidden="true" />
        </GlintActionLink>
      </div>
    </PricingCard>
  );
}

export function GlintOrdersSection() {
  const person = usePerson();
  const state = useExpansion(
    `billing-glint-orders:${person?.id || "guest"}`,
    () => glintApi.purchases(),
    { enabled: !!person }
  );
  const items = state.data?.items || [];
  if (!items.length) return null;
  return (
    <section className="panel form-stack" aria-labelledby="glint-orders-heading">
      <div className="section-heading">
        <h3 id="glint-orders-heading">Glint Game Orders</h3>
        <GlintActionLink className="text-link" path="/account">
          View in Glint <ArrowUpRight size={15} aria-hidden="true" />
        </GlintActionLink>
      </div>
      <div className="order-list">
        {items.map(order => (
          <article className="order-row" key={order.id}>
            <div className="commerce-order-item">
              <span className="commerce-order-icon" aria-hidden="true">
                <GameController size={24} />
              </span>
              <strong>{order.title}</strong>
              <p className="small muted">Glint Game · {order.id.slice(-8)}</p>
            </div>
            <span className="commerce-order-date">
              <DateLabel value={order.paidAt || order.createdAt} />
            </span>
            <Badge>{label(order.state)}</Badge>
            <strong>{priceLabel(order.total)}</strong>
            <div className="actions">
              {order.path && (
                <GlintActionLink className="text-link" path={order.path}>
                  Open Game <ArrowUpRight size={14} aria-hidden="true" />
                </GlintActionLink>
              )}
              {order.receiptUrl && (
                <a
                  className="text-link"
                  href={order.receiptUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Receipt
                </a>
              )}
              {order.total > 0 && (
                <a
                  className="text-link"
                  href={`/api/member-tools/invoices/${encodeURIComponent(order.id)}`}
                >
                  Tax Invoice
                </a>
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
