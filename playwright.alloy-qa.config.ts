import { defineConfig } from "@playwright/test";
import { outputDirectory as out } from "./tests/alloy-qa/output";
export default defineConfig({
  testDir: "./tests/alloy-qa", outputDir: `${out}/traces/${process.env.QA_RUN || "revised"}`, workers: 1,
  fullyParallel: false, retries: 0, timeout: 60000, expect: { timeout: 12000 },
  reporter: [["list"], ["json", { outputFile: `${out}/data/browser-${process.env.QA_RUN || "revised"}.json` }]],
  use: { baseURL: "http://localhost:5179", headless: true, viewport: { width: 1440, height: 1000 }, screenshot: "only-on-failure", trace: "on" },
  projects: [
    { name: "chrome", use: { browserName: "chromium", channel: "chrome" } },
    { name: "firefox", grep: /@compat/, use: { browserName: "firefox" } },
    { name: "webkit", grep: /@compat/, use: { browserName: "webkit" } },
  ],
  webServer: [
    { command: "npx tsx tests/alloy-browser-server.ts", cwd: "../Backend", url: "http://localhost:4319/health", reuseExistingServer: false, timeout: 90000, env: { ALLOY_QA_EXTENDED: "true" } },
    { command: "npm run dev -- --host localhost --port 5179 --strictPort", url: "http://localhost:5179", reuseExistingServer: false, timeout: 30000, env: { VITE_API_BASE_URL: "http://localhost:4319/api", VITE_DATA_SOURCE: "http" } },
  ],
});
