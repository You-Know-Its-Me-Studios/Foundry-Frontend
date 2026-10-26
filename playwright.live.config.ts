import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/live",
  workers: 1,
  fullyParallel: false,
  timeout: 90000,
  expect: { timeout: 12000 },
  reporter: [
    ["list"],
    [
      "html",
      { outputFolder: "artifacts/live-ux/playwright-report", open: "never" },
    ],
  ],
  outputDir: "artifacts/live-ux/test-results",
  use: {
    baseURL: "http://localhost:5174",
    channel: "chrome",
    headless: true,
    actionTimeout: 15000,
    viewport: { width: 1440, height: 1000 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "npx tsx tests/browser-server.ts",
      cwd: "../Backend",
      url: "http://localhost:3001/health",
      reuseExistingServer: false,
      timeout: 180000,
    },
    {
      command: "npm run dev -- --port 5174",
      url: "http://localhost:5174",
      reuseExistingServer: false,
      timeout: 30000,
      env: {
        VITE_API_BASE_URL: "http://localhost:3001/api",
        VITE_DATA_SOURCE: "api",
        VITE_SHOWCASE: "false",
      },
    },
  ],
});
