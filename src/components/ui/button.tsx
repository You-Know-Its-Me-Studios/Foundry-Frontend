import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

type ButtonVariant = "default" | "destructive" | "outline" | "secondary" | "ghost" | "link";
type ButtonSize = "default" | "sm" | "lg" | "icon";
function buttonVariants({
  variant = "default",
  size = "default"
}: { variant?: ButtonVariant | null; size?: ButtonSize | null } = {}) {
  return cn(
    "ui-button",
    `ui-button-${variant || "default"}`,
    `control-${size === "sm" ? "compact" : size === "lg" ? "large" : size === "icon" ? "icon" : "default"}`
  );
}
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant | null;
  size?: ButtonSize | null;
  asChild?: boolean;
}
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, type = "button", ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size }), className)}
        ref={ref}
        {...(!asChild ? { type } : {})}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
export { Button, buttonVariants };
