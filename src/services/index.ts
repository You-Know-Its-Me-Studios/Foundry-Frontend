import { BrowserPersistence } from "./persistence";
import { MockFoundry } from "./mock";
import type { FoundryServices } from "./contracts";
// Replace this construction with an HTTP implementation of FoundryServices.
// Screens, forms and hooks depend only on the contract, never on the adapter.
export const services: FoundryServices = new MockFoundry(
  new BrowserPersistence(),
);
