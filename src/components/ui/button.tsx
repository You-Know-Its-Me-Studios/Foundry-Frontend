import * as React from "react";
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
}
const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = "button", ...props }, ref) => {
    return (
      <button
        className={cn(buttonVariants({ variant, size }), className)}
        ref={ref}
        type={type}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
export { Button, buttonVariants };
