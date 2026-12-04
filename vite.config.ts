import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";
export default defineConfig(({ mode }) => {
  const publicEnv = loadEnv(mode, process.cwd(), "VITE_");
  const approved = new Set(["VITE_API_BASE_URL", "VITE_LEGAL_CONTACT_EMAIL", "VITE_SUPPORT_CONTACT_EMAIL"]);
  if (Object.keys(publicEnv).some(key => !approved.has(key))) throw new Error("Unapproved browser environment variable. Keep credentials in server or Worker secret bindings.");
  const api = new URL(publicEnv.VITE_API_BASE_URL || "http://localhost:3000/api");
  if (api.username || api.password || api.search || api.hash) throw new Error("The public API URL must not contain credentials or query parameters.");
  const imageProxy = { "/presentation-images": { target: api.origin, changeOrigin: true, rewrite: (path: string) => `${api.pathname.replace(/\/$/, "")}${path}` } };
  // Vite drops a CSS module whose class names a bundle does not read. A bare import of one
  // (src/app/publicPageStyles.ts) means its styles must ship where it is imported: the entry
  // stylesheet that server-rendered pages first paint with.
  const keepImportedStyleModules = {
    name: "foundry-keep-imported-style-modules",
    enforce: "post" as const,
    transform(code: string, id: string) {
      return /\.module\.css(?:\?|$)/.test(id) ? { code, map: null, moduleSideEffects: "no-treeshake" as const } : null;
    },
  };
  return ({
  plugins: [react(), keepImportedStyleModules],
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
      input: {
        index: fileURLToPath(new URL("./index.html", import.meta.url)),
        alloy: fileURLToPath(new URL("./alloy.html", import.meta.url)),
        glint: fileURLToPath(new URL("./glint.html", import.meta.url)),
      },
      output: {
        manualChunks: {
          "react-vendor": ["react", "react-dom", "react-router-dom"],
          services: ["./src/services/index.ts"],
        },
      },
    },
  },
  });
});
