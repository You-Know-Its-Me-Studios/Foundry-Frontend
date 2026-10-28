import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/alloy",
  outputDir: "artifacts/alloy-results/contract",
  fullyParallel: false,
  workers: 1,
  timeout: 30000,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:4183",
    channel: "chrome",
    headless: true,
    viewport: { width: 1488, height: 1058 },
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 4183 --strictPort",
    url: "http://127.0.0.1:4183",
    reuseExistingServer: false,
    timeout: 30000,
    env: {
      VITE_API_BASE_URL: "http://127.0.0.1:3999/api",
      VITE_DATA_SOURCE: "http",
    },
  },
});
