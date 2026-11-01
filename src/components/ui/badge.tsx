import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
const badgeVariants = cva("tw:inline-flex tw:max-w-full tw:items-center tw:rounded-md tw:border tw:border-solid tw:px-2.5 tw:py-1 tw:text-xs tw:font-medium tw:leading-normal", {
  variants: { variant: {
    default: "tw:border-transparent tw:bg-primary tw:text-primary-foreground",
    secondary: "tw:border-transparent tw:bg-secondary tw:text-secondary-foreground",
    destructive: "tw:border-transparent tw:bg-destructive tw:text-destructive-foreground",
    outline: "tw:border-input tw:text-foreground",
  } }, defaultVariants: { variant: "default" },
});
export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}
function Badge({ className, variant, ...props }: BadgeProps) { return <div className={cn(badgeVariants({ variant }), className)} {...props} />; }
export { Badge, badgeVariants };
