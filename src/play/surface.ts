import { createContext, useContext } from "react";

/** True inside Foundry Play's shell, where shared account pages (sign-in, sign-up, MFA, password
 * reset) show Play's branding instead of Foundry's. */
export const PlaySurface = createContext(false);
export const usePlaySurface = () => useContext(PlaySurface);
