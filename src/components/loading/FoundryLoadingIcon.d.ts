import type { CSSProperties, JSX } from "react";

export interface FoundryLoadingIconProps {
  /** Rendered width/height; px when a number. Default 96. */
  size?: number | string;
  /** Playback multiplier. Default 1. */
  speed?: number;
  /** Accessible label. Default "Loading". */
  label?: string;
  /** Pin to one frame (0–17). */
  frame?: number;
  className?: string;
  style?: CSSProperties;
  /** Redraw the outlines (line boil). Default true. */
  boilEnabled?: boolean;
}

declare function FoundryLoadingIcon(props: FoundryLoadingIconProps): JSX.Element;
declare namespace FoundryLoadingIcon {
  const FRAMES: number;
  const FPS: number;
}
export default FoundryLoadingIcon;
