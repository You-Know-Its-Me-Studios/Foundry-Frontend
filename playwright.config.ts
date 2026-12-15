import { defineConfig, type PlaywrightTestConfig } from "@playwright/test";

function requestedProject(): string | undefined {
  if (process.env.PLAYWRIGHT_PROJECT) return process.env.PLAYWRIGHT_PROJECT;
  const argv = process.argv;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--project" && argv[i + 1]) return argv[i + 1];
    if (arg.startsWith("--project=")) return arg.slice("--project=".length);
  }
  return undefined;
}

const activeProject = requestedProject();
const isListOnly = process.argv.includes("--list");

if (activeProject === "identity" || activeProject === "ux") {
  process.env.FOUNDRY_INFO_API = "http://localhost:3003/api";
}

function webServerFor(project: string | undefined): PlaywrightTestConfig["webServer"] {
  if (isListOnly || !project || project === "api") return undefined;

  switch (project) {
    case "learning":
      return [
        {
          command: "npx tsx tests/learning-browser-server.ts",
          cwd: process.env.FOUNDRY_TEST_BACKEND_DIR || "../Backend",
          url: "http://localhost:3011/health",
          reuseExistingServer: false,
          timeout: 180000
        },
        {
          command: "npm run dev -- --port 5184",
          url: "http://localhost:5184",
          reuseExistingServer: false,
          timeout: 30000,
          env: { VITE_API_BASE_URL: "http://localhost:3011/api" }
        }
      ];

    case "live":
      return [
        {
          command: "npx tsx tests/browser-server.ts",
          cwd: "../Backend",
          url: "http://localhost:3001/health",
          reuseExistingServer: false,
          timeout: 180000
        },
        {
          command: "npm run dev -- --port 5174",
          url: "http://localhost:5174",
          reuseExistingServer: false,
          timeout: 30000,
          env: { VITE_API_BASE_URL: "http://localhost:3001/api" }
        }
      ];

    case "identity":
    case "ux":
      return [
        {
          command: "npx tsx tests/identity-browser-server.ts",
          cwd: "../Backend",
          url: "http://localhost:3003/health",
          timeout: 180000,
          reuseExistingServer: false
        },
        {
          command: "npm run dev -- --port 5179",
          url: "http://localhost:5179",
          timeout: 30000,
          reuseExistingServer: false,
          env: { VITE_API_BASE_URL: "http://localhost:3003/api" }
        }
      ];

    case "courses":
      return [
        {
          command: "npx tsx tests/courses-browser-server.ts",
          cwd: process.env.FOUNDRY_TEST_BACKEND_DIR || "../Backend",
          url: "http://localhost:4439/health",
          reuseExistingServer: false,
          timeout: 90000
        },
        {
          command: "npm run dev -- --host localhost --port 5189 --strictPort",
          url: "http://localhost:5189",
          reuseExistingServer: false,
          timeout: 30000,
          env: { VITE_API_BASE_URL: "http://localhost:4439/api" }
        }
      ];

    case "alloy":
      return {
        command: "npm run dev -- --host 127.0.0.1 --port 4183 --strictPort",
        url: "http://127.0.0.1:4183",
        reuseExistingServer: false,
        timeout: 30000,
        env: { VITE_API_BASE_URL: "http://127.0.0.1:3999/api" }
      };

    case "alloy-live":
      return [
        {
          command: "npx tsx tests/alloy-browser-server.ts",
          cwd: "../Backend",
          url: "http://localhost:4319/health",
          reuseExistingServer: false,
          timeout: 90000
        },
        {
          command: "npm run dev -- --host localhost --port 5179 --strictPort",
          url: "http://localhost:5179",
          reuseExistingServer: false,
          timeout: 30000,
          env: { VITE_API_BASE_URL: "http://localhost:4319/api" }
        }
      ];

    case "alloy-direct":
      return process.env.ALLOY_DIRECT_EXTERNAL_SERVERS
        ? undefined
        : [
            {
              command: "npx tsx tests/alloy-browser-server.ts",
              cwd: process.env.ALLOY_BACKEND_DIRECTORY || "../Backend",
              url: "http://localhost:4319/health",
              timeout: 90000,
              env: { ALLOY_QA_EXTENDED: "true" }
            },
            {
              command: "npm run dev -- --host localhost --port 5179 --strictPort",
              url: "http://localhost:5179",
              timeout: 30000,
              env: { VITE_API_BASE_URL: "http://localhost:4319/api" }
            }
          ];

    case "alloy-people":
      return process.env.ALLOY_PEOPLE_EXTERNAL_SERVERS
        ? undefined
        : [
            {
              command: "npx tsx tests/alloy-browser-server.ts",
              cwd: process.env.ALLOY_BACKEND_DIRECTORY || "../Backend",
              url: "http://localhost:4319/health",
              timeout: 90000,
              env: { ALLOY_QA_EXTENDED: "true" }
            },
            {
              command: "npm run dev -- --host localhost --port 5179 --strictPort",
              url: "http://localhost:5179",
              timeout: 30000,
              env: { VITE_API_BASE_URL: "http://localhost:4319/api" }
            }
          ];

    case "resource-upload":
      return [
        {
          command: "npx tsx ../Frontend/tests/resource-upload/server.ts",
          cwd: "../Backend",
          url: "http://localhost:3017/health",
          timeout: 180000,
          reuseExistingServer: false
        },
        {
          command: "npm run dev -- --port 5187",
          url: "http://localhost:5187",
          timeout: 30000,
          reuseExistingServer: false,
          env: { VITE_API_BASE_URL: "http://localhost:3017/api" }
        }
      ];

    case "project-decisions":
      return [
        {
          command: "npx tsx ../Frontend/tests/project-decisions/server.ts",
          cwd: "../Backend",
          url: "http://localhost:3027/health",
          timeout: 180000,
          reuseExistingServer: false
        },
        {
          command: "npm run dev -- --port 5194",
          url: "http://localhost:5194",
          timeout: 30000,
          reuseExistingServer: false,
          env: { VITE_API_BASE_URL: "http://localhost:3027/api" }
        }
      ];

    default:
      return undefined;
  }
}

export default defineConfig({
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 90000,
  expect: { timeout: 15000 },
  reporter:
    activeProject === "live"
      ? [
          ["list"],
          ["html", { outputFolder: "artifacts/live-ux/playwright-report", open: "never" }]
        ]
      : "list",
  use: {
    channel: "chrome",
    headless: true,
    viewport: { width: 1440, height: 1000 },
    screenshot: "only-on-failure",
    trace: "retain-on-failure"
  },
  projects: [
    {
      name: "learning",
      testDir: "./tests/learning",
      outputDir: "artifacts/learning/test-results",
      use: { baseURL: "http://localhost:5184", actionTimeout: 15000 }
    },
    {
      name: "live",
      testDir: "./tests/live",
      outputDir: "artifacts/live-ux/test-results",
      use: { baseURL: "http://localhost:5174", actionTimeout: 15000 }
    },
    {
      name: "identity",
      testDir: "./tests/identity",
      outputDir: "artifacts/identity/test-results",
      use: { baseURL: "http://localhost:5179" }
    },
    {
      name: "ux",
      testDir: "./tests/ux",
      testMatch: "**/*.spec.ts",
      outputDir: "artifacts/ux/test-results",
      timeout: 120000,
      use: { baseURL: "http://localhost:5179", actionTimeout: 15000 }
    },
    {
      name: "courses",
      testDir: "./tests/courses",
      outputDir: "artifacts/courses/test-results",
      use: { baseURL: "http://localhost:5189" }
    },
    {
      name: "alloy",
      testDir: "./tests/alloy",
      outputDir: "artifacts/alloy-results/contract",
      timeout: 30000,
      use: { baseURL: "http://127.0.0.1:4183", viewport: { width: 1488, height: 1058 } }
    },
    {
      name: "alloy-live",
      testDir: "./tests/alloy-live",
      outputDir: "artifacts/alloy-results/live",
      timeout: 120000,
      use: { baseURL: "http://localhost:5179", viewport: { width: 1488, height: 1058 } }
    },
    {
      name: "alloy-direct",
      testDir: "./tests/alloy-direct",
      outputDir: "test-results/alloy-direct",
      use: { baseURL: "http://localhost:5179" }
    },
    {
      name: "alloy-people",
      testDir: "./tests/alloy-people",
      outputDir: "test-results/alloy-people",
      timeout: 60000,
      use: { baseURL: "http://localhost:5179" }
    },
    {
      name: "resource-upload",
      testDir: "./tests/resource-upload",
      outputDir: "artifacts/resource-upload/results",
      use: { baseURL: "http://localhost:5187" }
    },
    {
      name: "project-decisions",
      testDir: "./tests/project-decisions",
      outputDir: "artifacts/project-decisions/results",
      timeout: 120000,
      use: { baseURL: "http://localhost:5194" }
    },
    {
      name: "api",
      testDir: "./integration",
      outputDir: "test-results-api",
      timeout: 120000,
      use: {
        baseURL: "http://localhost:5174",
        actionTimeout: 10000,
        navigationTimeout: 20000
      }
    }
  ],
  webServer: webServerFor(activeProject)
});
