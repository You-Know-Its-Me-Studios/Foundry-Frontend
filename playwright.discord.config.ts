import { defineConfig } from "@playwright/test";
process.env.FOUNDRY_INFO_DEMO = "http://localhost:5188";
process.env.FOUNDRY_INFO_API = "http://localhost:3003/api/showcase/domain";
export default defineConfig({
  testDir: "./tests/discord",
  workers: 1,
  fullyParallel: false,
  timeout: 90000,
  expect: { timeout: 15000 },
  reporter: "list",
  outputDir: "artifacts/discord-entry/test-results",
  use: {
    baseURL: "http://localhost:5179",
    channel: "chrome",
    headless: true,
    viewport: { width: 1440, height: 1000 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "npm run dev -- --port 5188",
      url: "http://localhost:5188",
      timeout: 30000,
      reuseExistingServer: false,
      env: {
        VITE_API_BASE_URL: "http://localhost:3003/api",
        VITE_DATA_SOURCE: "api",
        VITE_SHOWCASE: "true",
      },
    },
    {
      command: "npx tsx tests/discord-browser-server.ts",
      cwd: "../Backend",
      url: "http://localhost:3003/health",
      timeout: 180000,
      reuseExistingServer: false,
    },
    {
      command: "npm run dev -- --port 5179",
      url: "http://localhost:5179",
      timeout: 30000,
      reuseExistingServer: false,
      env: {
        VITE_API_BASE_URL: "http://localhost:3003/api",
        VITE_DATA_SOURCE: "api",
        VITE_SHOWCASE: "false",
      },
    },
  ],
});
