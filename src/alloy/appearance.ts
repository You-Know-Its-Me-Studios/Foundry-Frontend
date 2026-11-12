import { createContext } from "react";
import type { AlloyPreferences } from "./api";
export const AlloyAppearanceContext = createContext<AlloyPreferences["appearance"] | undefined>(
  undefined
);
