import type { HTMLAttributes, ReactNode } from "react";
import { useThemeValue } from "../app/theme";

export type SurfaceName = "foundry" | "alloy" | "play" | "amity";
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
 * so nested cross-surface regions (Amity inside Alloy, Alloy inside Foundry, Play previews inside
 * Foundry) resolve their own locked palette and density without mutating the document root.
 */
export function SurfaceScope({
  surface,
  theme,
  density,
  children,
  ...rest
}: SurfaceScopeProps) {
  const rootDark = useThemeValue() === 1;
  const resolvedTheme: SurfaceTheme =
    surface === "play" ? "dark" : (theme ?? (rootDark ? "dark" : "light"));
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
