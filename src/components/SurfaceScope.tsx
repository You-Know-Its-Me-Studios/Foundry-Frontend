import type { HTMLAttributes, ReactNode } from "react";
import { useThemeValue } from "../app/theme";

export type SurfaceName = "foundry" | "alloy" | "glint" | "amity";
export type SurfaceTheme = "light" | "dark";
export type SurfaceDensity = "comfortable" | "compact";

export interface SurfaceScopeProps extends HTMLAttributes<HTMLDivElement> {
  surface: SurfaceName;
  theme?: SurfaceTheme;
  density?: SurfaceDensity;
  children: ReactNode;
}

/**
 * Establishes an explicit Pillar 02 surface boundary (`data-surface`, `data-theme`, `data-density`)
 * so nested cross-surface regions (Amity inside Alloy, Alloy inside Foundry, Glint previews inside
 * Foundry) resolve their own accent, theme and density without mutating the document root. The
 * theme follows the platform choice unless a caller sets one.
 */
export function SurfaceScope({
  surface,
  theme,
  density,
  children,
  ...rest
}: SurfaceScopeProps) {
  const rootDark = useThemeValue() === 1;
  const resolvedTheme: SurfaceTheme = theme ?? (rootDark ? "dark" : "light");
  const resolvedDensity: SurfaceDensity =
    density ?? (surface === "alloy" ? "compact" : "comfortable");

  return (
    <div
      data-surface={surface}
      data-theme={resolvedTheme}
      data-density={resolvedDensity}
      data-surface-scope=""
      {...rest}
    >
      {children}
    </div>
  );
}
