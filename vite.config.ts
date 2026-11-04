import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath, URL } from "node:url";
export default defineConfig(({ mode }) => {
  const api = new URL(loadEnv(mode, process.cwd(), "VITE_").VITE_API_BASE_URL || "http://localhost:3000/api");
  const imageProxy = { "/presentation-images": { target: api.origin, changeOrigin: true, rewrite: (path: string) => `${api.pathname.replace(/\/$/, "")}${path}` } };
  return ({
  define:
    mode === "demo"
      ? { "import.meta.env.VITE_DATA_SOURCE": JSON.stringify("mock") }
      : {},
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: { host: "127.0.0.1", port: 5173, proxy: imageProxy },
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
