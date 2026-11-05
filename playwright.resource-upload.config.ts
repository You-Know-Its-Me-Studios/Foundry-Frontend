import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/resource-upload", workers: 1, fullyParallel: false, timeout: 90000,
  expect: { timeout: 15000 }, reporter: "list", outputDir: "artifacts/resource-upload/results",
  use: { baseURL: "http://localhost:5187", channel: "chrome", headless: true, viewport: { width: 1440, height: 1000 }, screenshot: "only-on-failure", trace: "retain-on-failure" },
  webServer: [
    { command: "npx tsx ../Frontend/tests/resource-upload/server.ts", cwd: "../Backend", url: "http://localhost:3017/health", timeout: 180000, reuseExistingServer: false },
    { command: "npm run dev -- --port 5187", url: "http://localhost:5187", timeout: 30000, reuseExistingServer: false, env: { VITE_API_BASE_URL: "http://localhost:3017/api", VITE_DATA_SOURCE: "api", VITE_SHOWCASE: "false" } },
  ],
});
