import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const frontend = fileURLToPath(new URL("../", import.meta.url));
let backend;
try {
  backend = parseEnv(readFileSync(new URL("../../Backend/.env", import.meta.url), "utf8"));
} catch {
  console.error("Backend/.env is required for local product delivery.");
  process.exit(1);
}

if (!/^[a-fA-F0-9]{64}$/.test(backend.MARKETPLACE_DELIVERY_SECRET || "")) {
  console.error("Backend/.env needs a valid MARKETPLACE_DELIVERY_SECRET.");
  process.exit(1);
}
if (backend.MARKETPLACE_DELIVERY_ORIGIN !== "http://127.0.0.1:8787") {
  console.error("Set MARKETPLACE_DELIVERY_ORIGIN=http://127.0.0.1:8787 in Backend/.env and restart the backend.");
  process.exit(1);
}
if (backend.FRONTEND_URL !== "http://localhost:5173" || backend.BACKEND_URL !== "http://localhost:3000") {
  console.error("Local delivery requires the frontend on localhost:5173 and backend on localhost:3000.");
  process.exit(1);
}

const child = spawn(
  process.execPath,
  [
    fileURLToPath(new URL("../node_modules/wrangler/wrangler-dist/cli.js", import.meta.url)),
    "dev", "--config", "wrangler.delivery.local.jsonc", "--ip", "127.0.0.1", "--port", "8787"
  ],
  {
    cwd: frontend,
    env: {
      ...process.env,
      DELIVERY_SECRET: backend.MARKETPLACE_DELIVERY_SECRET,
      CLOUDFLARE_API_TOKEN: process.env.CLOUDFLARE_API_TOKEN || backend.CLOUDFLARE_API_TOKEN,
      CLOUDFLARE_ACCOUNT_ID: process.env.CLOUDFLARE_ACCOUNT_ID || backend.CLOUDFLARE_ACCOUNT_ID
    },
    stdio: "inherit"
  }
);
child.on("error", error => {
  console.error(`Local delivery could not start (${error.code || error.message}).`);
  process.exitCode = 1;
});
child.on("exit", code => { process.exitCode = code ?? 1; });
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}
