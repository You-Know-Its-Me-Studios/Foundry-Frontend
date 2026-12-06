import { useId } from "react";
import "./foundry-brand.css";

/**
 * Standalone Foundry emblem: Direction 2 Luminous Glass split-blade F
 * (electric indigo-to-cyan upper wing + frosted silver/obsidian stem).
 */
export function FoundryMark({
  className = "",
  decorative = true
}: {
  className?: string;
  decorative?: boolean;
}) {
  const uid = useId();
  const wingId = `foundry-wing-${uid}`;
  const stemId = `foundry-stem-${uid}`;
  return (
    <svg
      className={className ? `foundry-brand-mark ${className}` : "foundry-brand-mark"}
      viewBox="0 0 112 112"
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "Foundry"}
      aria-hidden={decorative ? true : undefined}
      focusable="false"
    >
      <defs>
        <linearGradient id={wingId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop className="foundry-wing-stop-1" offset="0%" />
          <stop className="foundry-wing-stop-2" offset="54%" />
          <stop className="foundry-wing-stop-3" offset="100%" />
        </linearGradient>
        <linearGradient id={stemId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop className="foundry-stem-stop-1" offset="0%" />
          <stop className="foundry-stem-stop-2" offset="100%" />
        </linearGradient>
      </defs>
      <path
        className="foundry-brand-wing"
        fill={`url(#${wingId})`}
        d="M28 14 H92 C96 14 97 18 94 23 L85 37 C82 41 78 43 72 43 H17 C15 43 14 41 15 39 L20 22 C21 17 24 14 28 14 Z"
      />
      <path
        className="foundry-brand-stem"
        fill={`url(#${stemId})`}
        d="M22 53 H70 C74 53 75 57 72 62 L66 71 C63 75 59 77 54 77 H40 V94 C40 97 38 99 35 99 H21 C18 99 16 97 16 94 V59 C16 55 18 53 22 53 Z"
      />
    </svg>
  );
}

/**
 * Full Foundry wordmark: the Luminous Glass split-blade F integrated directly
 * as the leading F of "Foundry" with matched geometric sans-serif lettering.
 */
export function FoundryWordmark({
  className = "",
  decorative = false
}: {
  className?: string;
  decorative?: boolean;
}) {
  const uid = useId();
  const wingId = `foundry-word-wing-${uid}`;
  const stemId = `foundry-word-stem-${uid}`;
  return (
    <svg
      className={className ? `foundry-wordmark ${className}` : "foundry-wordmark"}
      viewBox="0 0 398 114"
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "Foundry"}
      aria-hidden={decorative ? true : undefined}
      focusable="false"
    >
      <defs>
        <linearGradient id={wingId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop className="foundry-wing-stop-1" offset="0%" />
          <stop className="foundry-wing-stop-2" offset="54%" />
          <stop className="foundry-wing-stop-3" offset="100%" />
        </linearGradient>
        <linearGradient id={stemId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop className="foundry-stem-stop-1" offset="0%" />
          <stop className="foundry-stem-stop-2" offset="100%" />
        </linearGradient>
      </defs>
      {/* Integrated Luminous Glass F */}
      <path
        className="foundry-brand-wing"
        fill={`url(#${wingId})`}
        d="M20 14 H74 C78 14 79 18 76 23 L70 32 C67.5 35.5 64 37 59 37 H12 C10 37 9 35 10 33 L13.5 21 C14.8 16.5 17 14 20 14 Z"
      />
      <path
        className="foundry-brand-stem"
        fill={`url(#${stemId})`}
        d="M14 45 H58 C61.5 45 62.5 48.5 60 53 L55 61 C52.5 64.5 49 66 44.5 66 H26 V89 C26 91 24.5 92 22.5 92 H13.5 C11.5 92 10 91 10 89 V49 C10 46.5 11.8 45 14 45 Z"
      />
      {/* Matched geometric lowercase "oundry" */}
      <g className="foundry-wordmark-letters" fillRule="evenodd">
        {/* o */}
        <path d="M93 37 C108.5 37 119 48.5 119 65 C119 81.5 108.5 93 93 93 C77.5 93 67 81.5 67 65 C67 48.5 77.5 37 93 37 Z M93 49.5 C85 49.5 80 55.8 80 65 C80 74.2 85 80.5 93 80.5 C101 80.5 106 74.2 106 65 C106 55.8 101 49.5 93 49.5 Z" />
        {/* u */}
        <path d="M129 38 H142 V69 C142 76.5 145.8 81 152.5 81 C159.2 81 164 76.2 164 67.5 V38 H177 V92 H164.5 V84.5 C160.5 89.8 154.8 93 147.5 93 C135.5 93 129 85 129 71.5 V38 Z" />
        {/* n */}
        <path d="M188 38 H200.5 V45.5 C204.5 40.2 210.2 37 217.5 37 C229.5 37 236 45 236 58.5 V92 H223 V61 C223 53.5 219.2 49 212.5 49 C205.8 49 201 53.8 201 62.5 V92 H188 V38 Z" />
        {/* d */}
        <path d="M284 14 H297 V92 H284.5 V84.5 C280.5 89.8 274.5 93 267 93 C253.5 93 245 81.8 245 65 C245 48.2 253.5 37 267 37 C274.5 37 280.5 40.2 284 45.2 V14 Z M271 49.5 C263.2 49.5 258.2 55.8 258.2 65 C258.2 74.2 263.2 80.5 271 80.5 C278.8 80.5 284 74.2 284 65 C284 55.8 278.8 49.5 271 49.5 Z" />
        {/* r */}
        <path d="M308 38 H320.5 V47 C323.5 40.8 328.8 37.5 335.5 37.5 H338 V50.5 H334 C325.8 50.5 321 55.2 321 64.5 V92 H308 V38 Z" />
        {/* y */}
        <path d="M340 38 H354 L366.5 76.5 L378.5 38 H392 L369.5 101 C366.5 108.5 361.5 111 353.5 111 H346.5 V99.5 H351.5 C355.8 99.5 358.2 97.5 359.8 93 L360.5 91 L340 38 Z" />
      </g>
    </svg>
  );
}
