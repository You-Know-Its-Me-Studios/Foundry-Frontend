import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";
export default defineConfig(({ mode }) => {
  const publicEnv = loadEnv(mode, process.cwd(), "VITE_");
  const approved = new Set(["VITE_API_BASE_URL", "VITE_DATA_SOURCE"]);
  if (Object.keys(publicEnv).some(key => !approved.has(key))) throw new Error("Unapproved browser environment variable. Keep credentials in server or Worker secret bindings.");
  const api = new URL(publicEnv.VITE_API_BASE_URL || "http://localhost:3000/api");
  if (api.username || api.password || api.search || api.hash) throw new Error("The public API URL must not contain credentials or query parameters.");
  const imageProxy = { "/presentation-images": { target: api.origin, changeOrigin: true, rewrite: (path: string) => `${api.pathname.replace(/\/$/, "")}${path}` } };
  return ({
  define:
    mode === "demo"
      ? { "import.meta.env.VITE_DATA_SOURCE": JSON.stringify("mock") }
      : {},
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: {
    host: "127.0.0.1", port: 5173, proxy: imageProxy,
    // Browser traces contain HTML. They are evidence, not application inputs;
    // watching them reloads unrelated open journeys during verification.
    watch: { ignored: ["**/artifacts/**", "**/test-results/**", "**/playwright-report/**", "**/.local/**"] },
  },
  preview: { proxy: imageProxy },
  build: {
    target: "es2022",
    outDir: "dist",
    rollupOptions: {
      output: {
        manualChunks: {
          "react-vendor": ["react", "react-dom", "react-router-dom"],
          icons: ["@phosphor-icons/react"],
          services: ["./src/services/index.ts"],
        },
      },
    },
  },
  });
});
