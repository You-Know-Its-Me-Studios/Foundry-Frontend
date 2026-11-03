import { useId, type ReactNode } from "react";
import { CheckIcon } from "lucide-react";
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
  return <span aria-hidden="true" className="tw:mt-0.5 tw:flex tw:size-4 tw:shrink-0 tw:items-center tw:justify-center tw:rounded-full tw:bg-primary tw:text-primary-foreground"><CheckIcon width={12} height={12} strokeWidth={3} /></span>;
}
export function PricingCard({ titleBadge, priceLabel, valueKind = "amount", priceSuffix, features = [], description, action, cta, onAction, disabled, featured = false, status, children, footer, className }: PricingCardProps) {
  const headingId = useId();
  return <article aria-labelledby={headingId} className={cn("bento-pricing-card tw:relative tw:flex tw:min-w-0 tw:flex-col tw:overflow-hidden tw:rounded-md tw:border tw:border-solid tw:border-input tw:bg-background tw:text-foreground", featured && "bento-pricing-featured", className)}>
    {featured && <div aria-hidden="true" className="bento-pricing-pattern" />}
    <div className="tw:relative tw:flex tw:min-w-0 tw:flex-wrap tw:items-start tw:gap-3 tw:p-4">
      <h3 id={headingId} className={cn(badgeVariants({ variant: "secondary" }), "bento-pricing-label tw:m-0 tw:min-w-0 tw:text-sm")}>{titleBadge}</h3>
      {status && <Badge variant="outline">{status}</Badge>}
      {(action || cta && onAction) && <div className="tw:ml-auto tw:flex tw:min-w-0 tw:max-w-full tw:flex-wrap tw:gap-2">{action || <Button variant={featured ? "default" : "outline"} disabled={disabled} aria-label={`${cta} · ${titleBadge}`} onClick={onAction}>{cta}</Button>}</div>}
    </div>
    {(priceLabel !== undefined || description || features.length > 0) && <div className={cn("tw:relative tw:flex tw:min-w-0 tw:flex-1 tw:flex-col tw:gap-6 tw:p-4 tw:pt-0", featured && "tw:lg:flex-row")}>
      {(priceLabel !== undefined || description) && <div className={cn("tw:min-w-0", featured && "tw:lg:w-1/3")}>
        {priceLabel !== undefined && <div className="tw:flex tw:min-w-0 tw:flex-wrap tw:items-baseline tw:gap-2"><span className={cn("bento-price-value tw:min-w-0 tw:font-semibold tw:tracking-tight", valueKind === "amount" ? "tw:font-mono tw:text-4xl tw:tabular-nums" : "bento-price-text tw:text-2xl")}>{priceLabel}</span>{priceSuffix && <span className="tw:text-sm tw:text-muted-foreground">{priceSuffix}</span>}</div>}
        {description && <div className="tw:mt-3 tw:text-sm tw:leading-relaxed tw:text-muted-foreground">{description}</div>}
      </div>}
      {!!features.length && <ul className={cn("tw:m-0 tw:grid tw:min-w-0 tw:list-none tw:gap-4 tw:p-0 tw:text-sm tw:text-muted-foreground", featured && "tw:lg:flex-1")}>
        {features.map((feature, index) => <li key={index} className="tw:flex tw:min-w-0 tw:items-start tw:gap-3"><FilledCheck /><span className="tw:min-w-0 tw:leading-relaxed">{feature}</span></li>)}
      </ul>}
    </div>}
    {children && <div className="bento-pricing-content tw:relative tw:grid tw:min-w-0 tw:gap-4 tw:px-4 tw:pb-4">{children}</div>}
    {footer && <div className="tw:relative tw:mt-auto tw:border-0 tw:border-t tw:border-solid tw:border-input tw:p-4 tw:text-sm tw:text-muted-foreground">{footer}</div>}
  </article>;
}
export function BentoPricing({ plans, className }: { plans: PricingCardProps[]; className?: string }) {
  return <div className={cn("bento-pricing tw:grid tw:min-w-0 tw:grid-cols-1 tw:gap-2 tw:md:grid-cols-2 tw:lg:grid-cols-8", className)}>
    {plans.map((plan, index) => <PricingCard {...plan} key={plan.id || plan.titleBadge} className={cn(plan.featured ? "tw:md:col-span-2 tw:lg:col-span-5" : plans.length % 2 === 1 && index === plans.length - 1 ? "tw:md:col-span-2 tw:lg:col-span-8" : index === 1 && plans[0]?.featured ? "tw:lg:col-span-3" : "tw:lg:col-span-4", plan.className)} />)}
  </div>;
}
