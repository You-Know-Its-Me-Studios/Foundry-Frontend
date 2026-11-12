import { HttpFoundry, isLocalMockMode } from "./api";
import { HttpExpansion } from "./expansion";
import type { FoundryServices } from "./contracts";
// The mock adapter is available only when explicitly selected for development.
export const services: FoundryServices = isLocalMockMode
  ? new (await import("./mock")).MockFoundry(
      new (await import("./persistence")).BrowserPersistence()
    )
  : new HttpFoundry();
export const expansionServices = new HttpExpansion();
