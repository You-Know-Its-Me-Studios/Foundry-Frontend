// Loopback-only fixture using disposable MongoDB and normal registration/session flows.
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { setTimeout as delay } from "node:timers/promises";
import { testEnvironment, testConfig, applicationAgent, completeTestOnboarding } from "../../../Backend/tests/support";
import { withRegistrationTerms } from "../../../Backend/tests/registration-terms-fixture";
import { createApp } from "../../../Backend/src/app";
import { DomainService } from "../../../Backend/src/services/domain";
import { MongoPersistence } from "../../../Backend/src/store";
import { defaultTerms, defaultCompensation } from "../../../Backend/src/domain/validation";
import { project as projectSchema, role as roleSchema } from "../../../Backend/src/input";
import type { ProjectInput, RoleInput } from "../../../Backend/src/domain/models";

const env = await testEnvironment();
const password = "Isolated project decision password 2026!";
async function register(name: string, handle: string) {
  const agent = applicationAgent(env.app), email = `${handle}@example.test`;
  let csrf = (await agent.get("/api/auth/session")).body.csrfToken;
  const result = await agent.post("/api/auth/register").set("X-CSRF-Token", csrf).send(await withRegistrationTerms(env, { name, handle, email, password }));
  if (result.status !== 201) throw Error(`Fixture registration failed: ${result.status} ${result.text}`);
  csrf = (await agent.get("/api/auth/session")).body.csrfToken;
  const verified = await agent.post("/api/auth/verify").set("X-CSRF-Token", csrf).send({ token: env.mailer.token(email) });
  if (verified.status !== 200) throw Error("Fixture verification failed.");
  await completeTestOnboarding(agent);
  return { id: result.body.profile.id, email };
}
const owner = await register("Project Owner QA", "project_owner_qa"), member = await register("Project Team QA", "project_team_qa");
const service = new DomainService(new MongoPersistence(env.store, owner.id));
const terms = { ...defaultTerms(), deliverables: "Implement and document the next scoped feature." };
const input = projectSchema.parse({ name: "Long-Lived Browser Project", tagline: "A continuing project that recruits as work changes.", overview: "This isolated project verifies that recruitment can close and reopen without removing the project, its team, evidence or recruitment history.", category: "software", categories: ["developer-tools"], stage: "prototype", recruitment: "active", funding: "self-funded", status: "draft", visibility: "public", stack: ["TypeScript"], platforms: "Web", cover: "", preview: "image", nextMilestone: "Complete the next scoped contribution.", aiTools: "None.", aiResponsibilities: "People implement and review the work.", humanReview: "Owner reviews changes.", expectations: "Communicate clearly.", interestNeeds: "Private instructions must not appear in public project text.", evidence: [{ id: "browser-evidence", kind: "technical / design work", visibility: "public", title: "Inspectable Starter", description: "An isolated technical artifact that demonstrates the intended contribution scope.", url: "https://example.test/source" }], terms }) as ProjectInput;
const role = (title: string) => roleSchema.parse({ title, discipline: "Programming", disciplines: ["Programming"], skills: ["TypeScript"], description: "Implement the next scoped feature.", responsibilities: "Review and implement the agreed work.", relationship: "contractor", status: "open", compensation: defaultCompensation(), terms, seats: 2, opportunities: [] }) as RoleInput;
const project = await service.projects.save(input, [role("First Browser Role"), role("Second Browser Role")]);
await service.projects.publish(project.id);
await env.store.db.collection("projects").updateOne({ id: project.id }, { $set: { completed: "Historical private user information must remain stored." } });
await env.store.db.collection("memberships").insertOne({ id: "browser-team-member", projectId: project.id, profileId: member.id, permission: "member", joinedAt: new Date().toISOString() });
const app = createApp(env.store, { ...testConfig, PORT: 3027, FRONTEND_URL: "http://localhost:5194", BACKEND_URL: "http://localhost:3027", CORS_ORIGINS: "http://localhost:5194" }, env.mailer, env.storage);
const sharp = createRequire(new URL("../../../Backend/package.json", import.meta.url))("sharp");
const image = await sharp({ create: { width: 640, height: 360, channels: 3, background: "#ad8c28" } }).png().toBuffer();
const inspect = app.locals.generalMediaValidation.inspector.inspect.bind(app.locals.generalMediaValidation.inspector);
app.locals.generalMediaValidation.inspector.inspect = async (...args: Parameters<typeof inspect>) => { if (args[0].name === "project-save-race.png") await delay(1800); return inspect(...args); };
const api = app.listen(3027, "127.0.0.1");
const info = createServer(async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  if (req.url === "/records") { res.end(JSON.stringify({ project: await env.store.db.collection("projects").findOne({ id: project.id }, { projection: { _id: 0, id: 1, status: 1, recruitment: 1, completed: 1, imageMediaIds: 1 } }), roles: await env.store.db.collection("roles").find({ projectId: project.id }, { projection: { _id: 0, id: 1, title: 1, status: 1 } }).toArray(), memberships: await env.store.db.collection("memberships").countDocuments({ projectId: project.id }) })); return; }
  res.end(JSON.stringify({ owner, member, password, projectId: project.id, image: image.toString("base64") }));
}).listen(3028, "127.0.0.1");
console.log("Isolated project decisions API ready on 3027; fixture info on 3028.");
const stop = async () => { api.close(); info.close(); await env.close(); process.exit(0); };
process.on("SIGINT", () => void stop()); process.on("SIGTERM", () => void stop());
