import { HttpFoundry, isLocalMockMode } from "./api";
import { HttpExpansion } from "./expansion";
import type { FoundryServices } from "./contracts";
import { MockFoundry } from "./mock";
import { BrowserPersistence } from "./persistence";
// The mock adapter is available only when explicitly selected for development.
export const services: FoundryServices = isLocalMockMode
  ? new MockFoundry(new BrowserPersistence())
  : new HttpFoundry();
export const expansionServices = new HttpExpansion();
