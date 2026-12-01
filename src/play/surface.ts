import { createContext, useContext, useEffect, useState } from "react";

/** True inside Play's shell, where shared account pages (sign-in, sign-up, MFA, password
 * reset) show Play's branding instead of Foundry's. */
export const PlaySurface = createContext(false);
export const usePlaySurface = () => useContext(PlaySurface);

/** Phone and tablet-size screens: the only ones that are shown, and may play, Mobile Only games. */
const MOBILE_SCREEN = "(max-width: 1024px)";
export const isPlayMobileScreen = () =>
  typeof window !== "undefined" && Boolean(window.matchMedia?.(MOBILE_SCREEN).matches);
/** Follows the window: turning a tablet or resizing the browser updates the lists. */
export function usePlayMobileScreen() {
  const [mobile, setMobile] = useState(isPlayMobileScreen);
  useEffect(() => {
    const media = window.matchMedia?.(MOBILE_SCREEN);
    if (!media) return;
    const sync = () => setMobile(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  return mobile;
}
