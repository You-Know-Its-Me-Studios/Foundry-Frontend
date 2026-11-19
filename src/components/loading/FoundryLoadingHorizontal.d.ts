import type { CSSProperties, JSX } from "react";

export interface FoundryLoadingHorizontalProps {
  /** Displayed width; px when a number. Default 640. */
  width?: number | string;
  /** Playback multiplier. Default 1. */
  speed?: number;
  /** Accessible description. Default "Loading". */
  label?: string;
  className?: string;
  style?: CSSProperties;
  /** Pin to one frame (0–59). */
  frame?: number;
  /** Override for the OS reduced-motion setting. */
  reducedMotion?: boolean;
  /** Redraw the outlines (line boil). Default true. */
  boilEnabled?: boolean;
}

declare function FoundryLoadingHorizontal(props: FoundryLoadingHorizontalProps): JSX.Element;
declare namespace FoundryLoadingHorizontal {
  const FRAMES: number;
  const FPS: number;
}
export default FoundryLoadingHorizontal;
