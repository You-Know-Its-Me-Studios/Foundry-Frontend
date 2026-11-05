import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/project-decisions", workers: 1, fullyParallel: false, timeout: 120000,
  expect: { timeout: 15000 }, reporter: "list", outputDir: "artifacts/project-decisions/results",
  use: { baseURL: "http://localhost:5194", channel: "chrome", headless: true, viewport: { width: 1440, height: 1000 }, screenshot: "only-on-failure", trace: "retain-on-failure" },
  webServer: [
    { command: "npx tsx ../Frontend/tests/project-decisions/server.ts", cwd: "../Backend", url: "http://localhost:3027/health", timeout: 180000, reuseExistingServer: false },
    { command: "npm run dev -- --port 5194", url: "http://localhost:5194", timeout: 30000, reuseExistingServer: false, env: { VITE_API_BASE_URL: "http://localhost:3027/api", VITE_DATA_SOURCE: "api", VITE_SHOWCASE: "false" } },
  ],
});
