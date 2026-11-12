import { useId, type ReactNode } from "react";
import { Check as CheckIcon } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge, badgeVariants } from "@/components/ui/badge";

export type PricingCardProps = {
  id?: string;
  titleBadge: string;
  priceLabel?: ReactNode;
  valueKind?: "amount" | "text";
  priceSuffix?: string;
  features?: ReactNode[];
  description?: ReactNode;
  action?: ReactNode;
  cta?: string;
  onAction?: () => void;
  disabled?: boolean;
  featured?: boolean;
  status?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  className?: string;
};
function FilledCheck() {
  return (
    <span aria-hidden="true" className="bento-feature-check">
      <CheckIcon size={12} weight="bold" />
    </span>
  );
}
export function PricingCard({
  titleBadge,
  priceLabel,
  valueKind = "amount",
  priceSuffix,
  features = [],
  description,
  action,
  cta,
  onAction,
  disabled,
  featured = false,
  status,
  children,
  footer,
  className
}: PricingCardProps) {
  const headingId = useId();
  return (
    <article
      aria-labelledby={headingId}
      className={cn("bento-pricing-card", featured && "bento-pricing-featured", className)}
    >
      {featured && <div aria-hidden="true" className="bento-pricing-pattern" />}
      <div className="bento-pricing-header">
        <h3
          id={headingId}
          className={cn(badgeVariants({ variant: "secondary" }), "bento-pricing-label")}
        >
          {titleBadge}
        </h3>
        {status && <Badge variant="outline">{status}</Badge>}
        {(action || (cta && onAction)) && (
          <div className="bento-pricing-action">
            {action || (
              <Button
                variant={featured ? "default" : "outline"}
                disabled={disabled}
                aria-label={`${cta} · ${titleBadge}`}
                onClick={onAction}
              >
                {cta}
              </Button>
            )}
          </div>
        )}
      </div>
      {(priceLabel !== undefined || description || features.length > 0) && (
        <div className={cn("bento-pricing-body", featured && "bento-pricing-body-featured")}>
          {(priceLabel !== undefined || description) && (
            <div className="bento-pricing-summary">
              {priceLabel !== undefined && (
                <div className="bento-pricing-amount">
                  <span
                    className={cn(
                      "bento-price-value",
                      valueKind === "amount" ? "bento-price-amount" : "bento-price-text"
                    )}
                  >
                    {priceLabel}
                  </span>
                  {priceSuffix && <span className="bento-price-suffix">{priceSuffix}</span>}
                </div>
              )}
              {description && <div className="bento-pricing-description">{description}</div>}
            </div>
          )}
          {!!features.length && (
            <ul className="bento-pricing-features">
              {features.map((feature, index) => (
                <li key={index}>
                  <FilledCheck />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {children && <div className="bento-pricing-content">{children}</div>}
      {footer && <div className="bento-pricing-footer">{footer}</div>}
    </article>
  );
}
export function BentoPricing({
  plans,
  className
}: {
  plans: PricingCardProps[];
  className?: string;
}) {
  return (
    <div className={cn("bento-pricing", className)}>
      {plans.map((plan, index) => (
        <PricingCard
          {...plan}
          key={plan.id || plan.titleBadge}
          className={cn(
            plan.featured
              ? "bento-plan-featured"
              : plans.length % 2 === 1 && index === plans.length - 1
                ? "bento-plan-last"
                : index === 1 && plans[0]?.featured
                  ? "bento-plan-side"
                  : "bento-plan-regular",
            plan.className
          )}
        />
      ))}
    </div>
  );
}
