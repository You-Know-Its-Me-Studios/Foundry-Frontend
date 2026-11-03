import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/alloy-direct",
  outputDir: "test-results/alloy-direct",
  workers: 1,
  timeout: 90000,
  expect: { timeout: 15000 },
  reporter: "list",
  use: { baseURL: "http://localhost:5179", channel: "chrome", headless: true, viewport: { width: 1440, height: 1000 }, screenshot: "only-on-failure", trace: "retain-on-failure" },
  webServer: process.env.ALLOY_DIRECT_EXTERNAL_SERVERS ? undefined : [
    { command: "npx tsx tests/alloy-browser-server.ts", cwd: process.env.ALLOY_BACKEND_DIRECTORY || "../Backend", url: "http://localhost:4319/health", timeout: 90000, env: { ALLOY_QA_EXTENDED: "true" } },
    { command: "npm run dev -- --host localhost --port 5179 --strictPort", url: "http://localhost:5179", timeout: 30000, env: { VITE_API_BASE_URL: "http://localhost:4319/api", VITE_DATA_SOURCE: "http" } },
  ],
});
