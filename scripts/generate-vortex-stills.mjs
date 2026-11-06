import { chromium } from "@playwright/test";
import { createServer } from "vite";
import { writeFile } from "node:fs/promises";

// Capture time zero through the production scene's own ready callback. No
// approximation of its geometry, strand lighting, bloom or compositing.
const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true, include: ["three"] },
  server: { host: "127.0.0.1", port: 0 },
  plugins: [
    {
      name: "vortex-still-capture",
      configureServer(server) {
        server.middlewares.use("/__vortex-still", (req, res) => {
          const params = new URL(req.url, "http://localhost").searchParams;
          const width = Number(params.get("width")),
            height = Number(params.get("height"));
          if (
            !Number.isInteger(width) ||
            !Number.isInteger(height) ||
            width < 1 ||
            width > 3000 ||
            height < 1 ||
            height > 1200
          ) {
            res.statusCode = 400;
            res.end();
            return;
          }
          res.setHeader("Content-Type", "text/html");
          res.end(`<!doctype html><html><head><style>body{margin:0;background:#090909}#scene{width:${width}px;height:${height}px}canvas{display:block;width:100%;height:100%}</style></head><body><div id="scene"></div><script type="module">
          import { createVortex } from '/src/home/vortex/renderer.ts';
          const host = document.getElementById('scene');
          const engine = createVortex(host, { surface: host, connectors: [], onStage() {},
            ready(canvas) { window.firstFrame = canvas.toDataURL('image/webp', 1); queueMicrotask(() => engine.dispose()); },
            unavailable() { window.captureError = 'The actual WebGL scene could not render.'; }
          });
        </script></body></html>`);
        });
      },
    },
  ],
});
await server.listen();
const address = server.httpServer.address();
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const [name, width, height, viewport] of [
    ["800", 1920, 800, 1920],
    ["900", 2160, 900, 2160],
    ["1020", 2448, 1020, 2448],
    ["mobile", 594, 330, 390],
    ["mobile-440", 792, 440, 700],
  ]) {
    const page = await browser.newPage({
      viewport: { width: viewport, height: Math.max(height, 800) },
      deviceScaleFactor: 1,
    });
    await page.goto(
      `http://127.0.0.1:${address.port}/__vortex-still?width=${width}&height=${height}`,
    );
    await page.waitForFunction(() => window.firstFrame || window.captureError);
    const { data, error } = await page.evaluate(() => ({
      data: window.firstFrame,
      error: window.captureError,
    }));
    if (error || !data?.startsWith("data:image/webp;base64,"))
      throw new Error(error || "No rendered first frame.");
    const bytes = Buffer.from(data.split(",")[1], "base64");
    if (bytes.length < 10000)
      throw new Error("The captured frame is unexpectedly empty.");
    const file = `public/media/foundry-vortex-${name}.webp`;
    await writeFile(file, bytes);
    console.log(`${file}: ${width}×${height}, ${bytes.length} bytes`);
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
