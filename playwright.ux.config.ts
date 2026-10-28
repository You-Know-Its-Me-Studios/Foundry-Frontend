import { defineConfig } from "@playwright/test";
import base from "./playwright.identity.config";
export default defineConfig({
  ...base,
  testDir: "./tests/ux",
  testMatch: "**/*.spec.ts",
  outputDir: "artifacts/ux/test-results",
  timeout: 120000,
  use: { ...base.use, actionTimeout: 15000 },
});
