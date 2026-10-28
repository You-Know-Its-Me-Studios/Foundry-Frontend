import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/alloy-live",
  outputDir: "artifacts/alloy-results/live",
  fullyParallel: false,
  workers: 1,
  timeout: 120000,
  expect: { timeout: 15000 },
  reporter: "list",
  use: {
    baseURL: "http://localhost:5179",
    channel: "chrome",
    headless: true,
    viewport: { width: 1488, height: 1058 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "npx tsx tests/alloy-browser-server.ts",
      cwd: "../Backend",
      url: "http://localhost:4319/health",
      reuseExistingServer: false,
      timeout: 90000,
    },
    {
      command: "npm run dev -- --host localhost --port 5179 --strictPort",
      url: "http://localhost:5179",
      reuseExistingServer: false,
      timeout: 30000,
      env: {
        VITE_API_BASE_URL: "http://localhost:4319/api",
        VITE_DATA_SOURCE: "http",
      },
    },
  ],
});
