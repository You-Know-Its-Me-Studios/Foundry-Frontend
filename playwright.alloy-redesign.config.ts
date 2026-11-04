import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/alloy-redesign", outputDir: "artifacts/alloy-redesign/traces", workers: 1,
  fullyParallel: false, timeout: 90000, expect: { timeout: 15000 },
  reporter: [["list"], ["json", { outputFile: "artifacts/alloy-redesign/browser-results.json" }]],
  use: { baseURL: "http://localhost:5179", channel: "chrome", headless: true, viewport: { width:1586,height:992 }, screenshot:"only-on-failure", trace:"retain-on-failure" },
  webServer: process.env.ALLOY_REDESIGN_EXTERNAL_SERVERS ? undefined : [
    { command:"npx tsx tests/alloy-browser-server.ts", cwd:"../Backend", url:"http://localhost:4319/health", timeout:90000, env:{ALLOY_QA_EXTENDED:"true"} },
    { command:"npm run dev -- --host localhost --port 5179 --strictPort", url:"http://localhost:5179", timeout:30000, env:{VITE_API_BASE_URL:"http://localhost:4319/api",VITE_DATA_SOURCE:"http"} },
  ],
});
