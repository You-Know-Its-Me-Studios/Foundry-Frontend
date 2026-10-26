import assert from "node:assert/strict";
import { createServer, request as httpRequest } from "node:http";
import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";

// Local workerd + synthetic public metadata. No Cloudflare deployment or live writes.
const calls = [];
const fixture = createServer((request, response) => {
  calls.push({
    path: request.url,
    cookie: request.headers.cookie,
    authorization: request.headers.authorization,
  });
  response.setHeader("Content-Type", "application/json");
  if (request.url.endsWith("/missing")) {
    response.writeHead(404).end("{}");
  } else if (request.url.endsWith("/broken")) {
    response.end("not json");
  } else if (request.url.startsWith("/api/portfolio-host/")) {
    response.end(
      JSON.stringify({
        profile: {
          name: "Avery & Co",
          bio: "Selected work",
          avatar: "/media/foundry-mark.webp",
        },
        portfolio: {
          title: "Independent Practice",
          description: "Interfaces and research",
        },
      }),
    );
  } else {
    response.end(
      JSON.stringify({
        title: '<Avery & "Studio"> — Work',
        description: '<svg onload="bad()"> & evidence',
        image: "/media/foundry-mark.webp",
      }),
    );
  }
});
fixture.listen(0, "127.0.0.1");
await once(fixture, "listening");
const fixturePort = fixture.address().port;
const portProbe = createServer();
portProbe.listen(0, "127.0.0.1");
await once(portProbe, "listening");
const port = portProbe.address().port;
await new Promise((resolve) => portProbe.close(resolve));

const worker = spawn(
  process.execPath,
  [
    "node_modules/wrangler/bin/wrangler.js",
    "dev",
    "--local",
    "--ip",
    "127.0.0.1",
    "--port",
    String(port),
    "--inspector-port",
    "0",
    "--log-level",
    "error",
    "--show-interactive-dev-session=false",
    "--var",
    `API_BASE_URL:http://127.0.0.1:${fixturePort}/api`,
  ],
  {
    env: { ...process.env, CI: "true", WRANGLER_SEND_METRICS: "false" },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  },
);
let log = "";
worker.stdout.on("data", (chunk) => {
  log += chunk;
});
worker.stderr.on("data", (chunk) => {
  log += chunk;
});

function get(path, host = "joinfoundry.xyz", method = "GET") {
  return new Promise((resolve, reject) => {
    const req = httpRequest(
      {
        hostname: "127.0.0.1",
        port,
        path,
        method,
        headers: {
          Host: host,
          Accept: "text/html",
          Cookie: "test=private",
          Authorization: "Bearer synthetic",
        },
      },
      (response) => {
        const chunks = [];
        response.on("data", (chunk) => chunks.push(chunk));
        response.on("end", () =>
          resolve({
            status: response.statusCode,
            headers: response.headers,
            body: Buffer.concat(chunks).toString(),
          }),
        );
      },
    );
    req.on("error", reject);
    req.end();
  });
}

function security(response) {
  assert.equal(response.headers["x-content-type-options"], "nosniff");
  assert.equal(response.headers["x-frame-options"], "DENY");
  assert.equal(
    response.headers["referrer-policy"],
    "strict-origin-when-cross-origin",
  );
}

try {
  let ready = false;
  for (let attempt = 0; attempt < 120; attempt++) {
    if (worker.exitCode !== null)
      throw new Error(`Local Worker exited: ${log}`);
    try {
      if ((await get("/")).status === 200) {
        ready = true;
        break;
      }
    } catch {
      /* Wait for local workerd to bind its port. */
    }
    await delay(250);
  }
  assert.ok(ready, `Local Worker did not start: ${log}`);
  calls.length = 0;
  let checks = 0;
  for (const path of [
    "/",
    "/projects",
    "/projects/afterlight",
    "/learning",
    "/workspace/account",
    "/people/example",
  ]) {
    const response = await get(path);
    assert.equal(response.status, 200, path);
    assert.match(response.body, /<div id="root"><\/div>/);
    security(response);
    checks++;
  }
  assert.equal(
    calls.length,
    0,
    "Ordinary SPA routes must not request portfolio metadata",
  );

  const index = await readFile("dist/index.html", "utf8");
  const script = index.match(/src="(\/assets\/[^\"]+\.js)"/)[1];
  for (const [path, type] of [
    [script, "javascript"],
    ["/media/foundry-mark.webp", "image/webp"],
  ]) {
    const response = await get(path);
    assert.equal(response.status, 200, path);
    assert.ok(response.headers["content-type"].includes(type));
    security(response);
    checks++;
  }
  assert.equal(calls.length, 0);

  for (const [host, endpoint] of [
    ["joinfoundry.xyz", "/api/portfolio-metadata/test"],
    ["demo.joinfoundry.xyz", "/api/showcase/domain/portfolio-metadata/test"],
    ["foundry-frontend.example.workers.dev", "/api/portfolio-metadata/test"],
  ]) {
    const response = await get("/portfolio/test?ignored=1", host);
    assert.equal(response.status, 200);
    assert.match(
      response.body,
      /<title>&lt;Avery &amp; "Studio"&gt; — Work<\/title>/,
    );
    assert.match(
      response.body,
      /content="&lt;svg onload=&quot;bad\(\)&quot;&gt; &amp; evidence"/,
    );
    assert.equal((response.body.match(/name="description"/g) || []).length, 1);
    assert.equal((response.body.match(/rel="canonical"/g) || []).length, 1);
    assert.ok(response.body.includes(`http://${host}/portfolio/test`));
    assert.ok(!response.body.includes("?ignored=1"));
    assert.equal(response.headers["cache-control"], "no-store");
    assert.equal(response.headers.etag, undefined);
    assert.equal(calls.at(-1).path, endpoint);
    security(response);
    checks++;
  }

  const custom = await get("/", "avery.example.test");
  assert.match(
    custom.body,
    /<title>Avery &amp; Co — Independent Practice<\/title>/,
  );
  assert.match(
    custom.body,
    /property="og:image" content="https:\/\/joinfoundry.xyz\/media\/foundry-mark.webp"/,
  );
  assert.equal(calls.at(-1).path, "/api/portfolio-host/avery.example.test");
  checks++;
  assert.ok(
    calls.every((call) => !call.cookie && !call.authorization),
    "Visitor credentials leaked to metadata API",
  );

  const count = calls.length;
  const head = await get("/portfolio/test", "joinfoundry.xyz", "HEAD");
  assert.equal(head.status, 200);
  assert.equal(head.body, "");
  assert.equal(calls.length, count);
  checks++;
  for (const id of ["missing", "broken"]) {
    const response = await get(`/portfolio/${id}`);
    assert.equal(response.status, 200);
    assert.match(response.body, /<title>Foundry/);
    security(response);
    checks++;
  }
  const canonical = await get(
    "/projects?category=games",
    "www.joinfoundry.xyz",
  );
  assert.equal(canonical.status, 301);
  assert.equal(
    canonical.headers.location,
    "https://joinfoundry.xyz/projects?category=games",
  );
  security(canonical);
  checks++;
  console.log(
    `Passed ${checks} local Worker checks: SPA, static assets, headers, live/demo/custom metadata, escaping, fallback, HEAD and canonical redirect.`,
  );
} catch (error) {
  console.error(log);
  throw error;
} finally {
  if (process.platform === "win32" && worker.exitCode === null) {
    const stop = spawn("taskkill", ["/pid", String(worker.pid), "/t", "/f"], {
      stdio: "ignore",
      windowsHide: true,
    });
    await once(stop, "exit");
  } else {
    worker.kill("SIGTERM");
    if (worker.exitCode === null) await once(worker, "exit");
  }
  await new Promise((resolve) => fixture.close(resolve));
}
