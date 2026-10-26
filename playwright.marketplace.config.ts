import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/marketplace",
  workers: 1,
  fullyParallel: false,
  timeout: 120000,
  expect: { timeout: 20000 },
  reporter: "list",
  outputDir: "artifacts/marketplace/test-results",
  use: {
    baseURL: "http://localhost:5185",
    channel: "chrome",
    headless: true,
    viewport: { width: 1440, height: 1000 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "npx tsx tests/marketplace-browser-server.ts",
      cwd: process.env.FOUNDRY_TEST_BACKEND_DIR || "../Backend",
      url: "http://localhost:3013/health",
      reuseExistingServer: false,
      timeout: 180000,
    },
    {
      command: "npm run dev -- --port 5185",
      url: "http://localhost:5185",
      reuseExistingServer: false,
      timeout: 30000,
      env: {
        VITE_API_BASE_URL: "http://localhost:3013/api",
        VITE_DATA_SOURCE: "api",
        VITE_SHOWCASE: "true",
      },
    },
    {
      command:
        "npx wrangler dev --config wrangler.delivery.jsonc --local --port 3015 --var API_URL:http://localhost:3013 --var LIVE_ORIGIN:http://localhost:5185 --var DEMO_ORIGIN:http://localhost:5185 --var DELIVERY_SECRET:abababababababababababababababababababababababababababababababab",
      url: "http://localhost:3015/health",
      reuseExistingServer: false,
      timeout: 60000,
    },
  ],
});
