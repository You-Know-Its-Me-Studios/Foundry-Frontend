import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/courses",
  workers: 1,
  retries: 0,
  timeout: 90000,
  expect: { timeout: 12000 },
  reporter: "list",
  outputDir: "artifacts/courses/test-results",
  use: {
    baseURL: "http://localhost:5189",
    channel: "chrome",
    headless: true,
    viewport: { width: 1440, height: 1000 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: "npx tsx tests/courses-browser-server.ts",
      cwd: process.env.FOUNDRY_TEST_BACKEND_DIR || "../Backend",
      url: "http://localhost:4439/health",
      reuseExistingServer: false,
      timeout: 90000,
    },
    {
      command: "npm run dev -- --host localhost --port 5189 --strictPort",
      url: "http://localhost:5189",
      reuseExistingServer: false,
      timeout: 30000,
      env: { VITE_API_BASE_URL: "http://localhost:4439/api", VITE_DATA_SOURCE: "http", VITE_SHOWCASE: "false" },
    },
  ],
});
