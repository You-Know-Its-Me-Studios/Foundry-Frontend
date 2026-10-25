import { HttpFoundry, isDemoMode } from "./api";
import type { FoundryServices } from "./contracts";
// The mock adapter is available only when explicitly selected for development.
export const services: FoundryServices = isDemoMode
  ? new (await import("./mock")).MockFoundry(
      new (await import("./persistence")).BrowserPersistence(),
    )
  : new HttpFoundry();
