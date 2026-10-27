import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir:"./tests/visual",workers:1,fullyParallel:false,timeout:1800000,
  expect:{timeout:15000},reporter:"list",outputDir:"artifacts/visual/test-results",
  use:{baseURL:"http://localhost:5191",channel:"chrome",headless:true,viewport:{width:1440,height:1000},actionTimeout:12000,trace:"retain-on-failure"},
  webServer:[
    {command:"npx tsx tests/visual-browser-server.ts",cwd:"../Backend",url:"http://localhost:3021/health",reuseExistingServer:false,timeout:180000},
    {command:"npm run dev -- --port 5191",url:"http://localhost:5191",reuseExistingServer:false,timeout:30000,env:{VITE_API_BASE_URL:"http://localhost:3021/api",VITE_DATA_SOURCE:"api",VITE_SHOWCASE:"false"}},
    {command:"npm run dev -- --port 5192",url:"http://localhost:5192",reuseExistingServer:false,timeout:30000,env:{VITE_API_BASE_URL:"http://localhost:3021/api",VITE_DATA_SOURCE:"api",VITE_SHOWCASE:"true"}},
  ],
});
