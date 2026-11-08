import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/redesign-regressions",
  testMatch: "*.spec.ts",
  timeout: 60000,
  workers: 1,
  reporter: [
    ["list"],
    ["json", { outputFile: "artifacts/redesign-corrections/results.json" }],
  ],
  use: {
    channel: "chrome",
    headless: true,
    baseURL: "http://localhost:5179",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  outputDir: "artifacts/redesign-corrections/traces",
  webServer: process.env.CORRECTION_EXTERNAL
    ? undefined
    : [
        {
          command: "npm run dev -- --host localhost --port 5179 --strictPort",
          url: "http://localhost:5179",
          env: {
            VITE_API_BASE_URL: "http://localhost:4319/api",
            VITE_DATA_SOURCE: "http",
          },
        },
        { command: "npm run dev:demo", url: "http://127.0.0.1:4175" },
      ],
});
