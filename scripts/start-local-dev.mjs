import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";

const frontend = fileURLToPath(new URL("../", import.meta.url));
const vite = spawn(
  process.execPath,
  [fileURLToPath(new URL("../node_modules/vite/bin/vite.js", import.meta.url)), "--host", "localhost", "--port", "5173", "--strictPort"],
  { cwd: frontend, stdio: "inherit" }
);

let delivery;
try {
  const backend = parseEnv(readFileSync(new URL("../../Backend/.env", import.meta.url), "utf8"));
  if (!/^[a-fA-F0-9]{64}$/.test(backend.MARKETPLACE_DELIVERY_SECRET || "")) {
    throw new Error("Backend/.env needs a valid MARKETPLACE_DELIVERY_SECRET");
  }
  if (backend.MARKETPLACE_DELIVERY_ORIGIN !== "http://127.0.0.1:8787") {
    throw new Error("Set MARKETPLACE_DELIVERY_ORIGIN=http://127.0.0.1:8787 in Backend/.env and restart the backend");
  }
  if (backend.FRONTEND_URL !== "http://localhost:5173" || backend.BACKEND_URL !== "http://localhost:3000") {
    throw new Error("Local delivery requires the frontend on localhost:5173 and backend on localhost:3000");
  }
  delivery = spawn(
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
} catch (error) {
  console.warn(`Local product downloads are unavailable: ${error.message}`);
}

let stopping = false;
function stop(signal = "SIGTERM") {
  if (stopping) return;
  stopping = true;
  if (vite.exitCode === null) vite.kill(signal);
  if (delivery?.exitCode === null) delivery.kill(signal);
}

vite.on("error", error => {
  console.error(`Frontend could not start: ${error.message}`);
  process.exitCode = 1;
  stop();
});
vite.on("exit", code => {
  if (!stopping) process.exitCode = code ?? 1;
  stop();
});
delivery?.on("error", error => {
  console.error(`Local product downloads could not start: ${error.message}`);
});
delivery?.on("exit", code => {
  if (!stopping) console.error(`Local product downloads stopped (exit ${code ?? "unknown"}); the frontend is still running.`);
});
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => stop(signal));
}
