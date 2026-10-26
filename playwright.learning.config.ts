import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/learning",
  workers: 1,
  fullyParallel: false,
  timeout: 90000,
  expect: { timeout: 15000 },
  reporter: "list",
  outputDir: "artifacts/learning/test-results",
  use: {
    baseURL: "http://localhost:5184",
    channel: "chrome",
    headless: true,
    actionTimeout: 15000,
    viewport: { width: 1440, height: 1000 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "npx tsx tests/learning-browser-server.ts",
      cwd: process.env.FOUNDRY_TEST_BACKEND_DIR || "../Backend",
      url: "http://localhost:3011/health",
      reuseExistingServer: false,
      timeout: 180000,
    },
    {
      command: "npm run dev -- --port 5184",
      url: "http://localhost:5184",
      reuseExistingServer: false,
      timeout: 30000,
      env: {
        VITE_API_BASE_URL: "http://localhost:3011/api",
        VITE_DATA_SOURCE: "api",
        VITE_SHOWCASE: "false",
      },
    },
  ],
});
