import type { CSSProperties } from "react";
import googleG from "../assets/brand/google-g.svg";
import githubBlack from "../assets/brand/github-invertocat-black.svg";
import githubWhite from "../assets/brand/github-invertocat-white.svg";
import "./ProviderLogos.css";

/**
 * Sign-in provider marks, from each company's own brand downloads (see ASSETS.md). Both are
 * decorative: the provider's name is always written beside them.
 */

/** Google's standard multicolour "G". Google allows it only unchanged, on a white, dark (#131314)
 * or neutral (#F2F2F2) background. */
export function GoogleLogo({ size = 20 }: { size?: number }) {
  return <img className="provider-logo" src={googleG} alt="" width={size} height={size} />;
}

/** GitHub's Invertocat: black on light pages and white on dark ones, never recoloured. */
export function GitHubLogo({ size = 20 }: { size?: number }) {
  return (
    <span
      className="provider-logo github-logo"
      style={{ "--provider-logo-size": `${size}px` } as CSSProperties}
      aria-hidden="true"
    >
      <img className="github-logo-on-light" src={githubBlack} alt="" />
      <img className="github-logo-on-dark" src={githubWhite} alt="" />
    </span>
  );
}
