import * as React from "react";
import { cn } from "@/lib/utils";
type BadgeVariant = "default" | "secondary" | "destructive" | "outline";
function badgeVariants({ variant = "default" }: { variant?: BadgeVariant | null } = {}) {
  return cn("ui-badge", `ui-badge-${variant || "default"}`);
}
export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: BadgeVariant | null;
}
function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}
export { Badge, badgeVariants };
