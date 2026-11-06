// Loopback-only disposable data; no .env, external mail, payment or hosted storage.
import { createServer } from "node:http";
import {
  testEnvironment,
  testConfig,
  applicationAgent,
  completeTestOnboarding,
} from "../../../Backend/tests/support";
import { withRegistrationTerms } from "../../../Backend/tests/registration-terms-fixture";
import { createApp } from "../../../Backend/src/app";
const env = await testEnvironment();
const password = "Local transformation fixture password 2026!";
const fixtureKey = crypto.randomUUID();
async function register(name: string, handle: string) {
  const agent = applicationAgent(env.app),
    email = `${handle}@example.test`;
  let csrf = (await agent.get("/api/auth/session")).body.csrfToken;
  const created = await agent
    .post("/api/auth/register")
    .set("X-CSRF-Token", csrf)
    .send(await withRegistrationTerms(env, { name, handle, email, password }));
  if (created.status !== 201)
    throw Error(
      `Isolated registration failed: ${created.status} ${created.text}`,
    );
  csrf = (await agent.get("/api/auth/session")).body.csrfToken;
  const verified = await agent
    .post("/api/auth/verify")
    .set("X-CSRF-Token", csrf)
    .send({ token: env.mailer.token(email) });
  if (verified.status !== 200) throw Error("Fixture verification failed.");
  await completeTestOnboarding(agent);
  return { id: created.body.profile.id, email };
}
const owner = await register("Local Creator", "local_creator"),
  reviewer = await register("Local Reviewer", "local_reviewer");
// A deliberately public local reviewer can opt into the public availability queue.
// Other fixture accounts retain the default private profile.
await env.store.db.collection("profiles").updateOne({ id: reviewer.id }, { $set: { visibility: "public" } });
const challengeId = crypto.randomUUID();
await env.store.db.collection("memberSessions").insertOne({
  id: challengeId, ownerId: reviewer.id, title: "Local fixture: inspect an assumption", kind: "challenge",
  summary: "Choose a small text transformation. State its expected behavior, inspect an edge case, and explain what remains unchecked. This is disposable browser-test material.",
  access: "free", price: { amount: 0, currency: "usd" }, files: [], state: "published", visibility: "public", demo: true,
  createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
});
const app = createApp(
  env.store,
  {
    ...testConfig,
    PORT: 3029,
    FRONTEND_URL: "http://localhost:5196",
    BACKEND_URL: "http://localhost:3029",
    CORS_ORIGINS: "http://localhost:5196",
  },
  env.mailer,
  env.storage,
);
const server = app.listen(3029, "127.0.0.1");
const fixture = createServer((req, res) => { void (async () => {
  if (req.method === "POST" && req.url === "/test-boundary" && req.headers["x-fixture-key"] === fixtureKey) {
    // Independent browser scenarios share one disposable IP and server. Reset only
    // its counters between scenarios, never within a journey or in production.
    await env.store.db.collection("rateLimits").deleteMany({});
    res.writeHead(204); res.end(); return;
  }
  if (req.method !== "GET" || req.url !== "/") { res.writeHead(404); res.end(); return; }
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify({ owner, reviewer, password, challengeId, fixtureKey }));
})().catch(error => { console.error(error); res.writeHead(500); res.end("Fixture boundary failed."); });
}).listen(3030, "127.0.0.1");
console.log("Disposable transformation API ready on 3029; fixture on 3030.");
const stop = async () => {
  server.close();
  fixture.close();
  await env.close();
  process.exit(0);
};
process.on("SIGINT", () => void stop());
process.on("SIGTERM", () => void stop());
