import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/transformation",
  workers: 1,
  fullyParallel: false,
  timeout: 120000,
  expect: { timeout: 15000 },
  reporter: "list",
  outputDir: "artifacts/transformation/results",
  use: {
    baseURL: "http://localhost:5196",
    channel: "chrome",
    headless: true,
    viewport: { width: 1440, height: 1000 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "npx tsx ../Frontend/tests/transformation/server.ts",
      cwd: "../Backend",
      url: "http://localhost:3029/health",
      timeout: 180000,
      reuseExistingServer: false,
    },
    {
      command: process.env.FOUNDRY_PRODUCTION_QA === "true" ? "npx vite preview --host localhost --port 5196 --strictPort" : "npm run dev -- --port 5196",
      url: "http://localhost:5196",
      timeout: 30000,
      reuseExistingServer: false,
      env: {
        VITE_API_BASE_URL: "http://localhost:3029/api",
        VITE_DATA_SOURCE: "api",
        VITE_SHOWCASE: "false",
      },
    },
  ],
});
