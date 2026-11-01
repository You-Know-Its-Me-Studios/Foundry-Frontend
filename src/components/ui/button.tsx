import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "tw:inline-flex tw:items-center tw:justify-center tw:gap-2 tw:shrink-0 tw:max-w-full tw:whitespace-normal tw:rounded-md tw:border tw:border-solid tw:text-sm tw:font-medium tw:no-underline tw:transition-colors tw:focus-visible:outline tw:focus-visible:outline-1 tw:focus-visible:outline-muted-foreground tw:focus-visible:outline-offset-2 tw:disabled:pointer-events-none tw:disabled:opacity-50",
  { variants: {
    variant: {
      default: "tw:border-transparent tw:bg-primary tw:text-primary-foreground tw:hover:bg-primary/90",
      destructive: "tw:border-transparent tw:bg-destructive tw:text-destructive-foreground tw:hover:bg-destructive/90",
      outline: "tw:border-input tw:bg-background tw:text-foreground tw:hover:bg-accent tw:hover:text-accent-foreground",
      secondary: "tw:border-transparent tw:bg-secondary tw:text-secondary-foreground tw:hover:bg-secondary/80",
      ghost: "tw:border-transparent tw:bg-transparent tw:text-foreground tw:hover:bg-accent",
      link: "tw:border-transparent tw:bg-transparent tw:text-primary tw:underline-offset-4 tw:hover:underline",
    },
    size: { default: "tw:min-h-10 tw:max-md:min-h-11 tw:px-4 tw:py-2", sm: "tw:min-h-9 tw:max-md:min-h-11 tw:px-3 tw:py-2", lg: "tw:min-h-11 tw:px-8 tw:py-2", icon: "tw:size-10 tw:max-md:size-11 tw:p-2" },
  }, defaultVariants: { variant: "default", size: "default" } },
);
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> { asChild?: boolean }
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild = false, type = "button", ...props }, ref) => {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant, size }), className)} ref={ref} {...(!asChild ? { type } : {})} {...props} />;
});
Button.displayName = "Button";
export { Button, buttonVariants };
