import { HttpFoundry } from "./api";
import { HttpExpansion } from "./expansion";
import type { FoundryServices } from "./contracts";
export const services: FoundryServices = new HttpFoundry();
export const expansionServices = new HttpExpansion();
