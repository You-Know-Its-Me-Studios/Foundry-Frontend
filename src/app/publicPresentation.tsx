import { createContext, useContext } from "react";

/** Only server-rendered public media needs an explicit configured API origin. */
export const PublicApiBase = createContext<string | undefined>(undefined);
export const usePublicApiBase = () => useContext(PublicApiBase);
