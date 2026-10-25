import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./integration",
  outputDir: "test-results-api",
  workers: 1,
  timeout: 120000,
  expect: { timeout: 15000 },
  reporter: "list",
  use: {
    actionTimeout: 10000,
    navigationTimeout: 20000,
    baseURL: "http://localhost:5174",
    channel: "chrome",
    headless: true,
    viewport: { width: 1440, height: 1000 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
});
