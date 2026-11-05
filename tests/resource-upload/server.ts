// Loopback-only fixture. Uses a disposable MongoDB and private in-memory storage.
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { crc32 } from "node:zlib";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { setTimeout as delay } from "node:timers/promises";
import { testEnvironment, testConfig, applicationAgent, completeTestOnboarding } from "../../../Backend/tests/support";
import { withRegistrationTerms } from "../../../Backend/tests/registration-terms-fixture";
import { createApp } from "../../../Backend/src/app";
import { CommunityService } from "../../../Backend/src/expansion/community";
import { MarketplaceService } from "../../../Backend/src/marketplace/service";
import { SigningService } from "../../../Backend/src/signing/service";
import { MarketStorageFixture } from "../../../Backend/tests/marketplace-fixture";

const env = await testEnvironment();
// Model private signed storage links locally so browser downloads verify the
// actual inspected bytes. Tokens are issued only by the real authorized resolver.
const objectLinks = new Map<string, { key: string; mime?: string; name?: string; expires: number }>();
env.storage.url = async (key: string, mime?: string, name?: string) => {
  const token = randomUUID(); objectLinks.set(token, { key, mime, name, expires: Date.now() + 300_000 });
  return `http://localhost:3018/objects/${token}`;
};
const agent = applicationAgent(env.app);
const email = "resource-upload@example.test", password = "Isolated resource upload password 2026!";
let csrf = (await agent.get("/api/auth/session")).body.csrfToken;
const registered = await agent.post("/api/auth/register").set("X-CSRF-Token", csrf).send(await withRegistrationTerms(env, { name: "Resource Upload QA", handle: "resource_upload_qa", email, password }));
if (registered.status !== 201) throw Error(`Registration failed: ${registered.status}`);
csrf = (await agent.get("/api/auth/session")).body.csrfToken;
const verified = await agent.post("/api/auth/verify").set("X-CSRF-Token", csrf).send({ token: env.mailer.token(email) });
if (verified.status !== 200) throw Error("Verification failed.");
await completeTestOnboarding(agent);
const owner = registered.body.profile.id;
const courseLearner = { email: "course-files-learner@example.test", password: "Isolated course files learner 2026!", name: "Course Files Learner" };
const learnerAgent = applicationAgent(env.app);
let learnerCsrf = (await learnerAgent.get("/api/auth/session")).body.csrfToken;
const learnerRegistration = await learnerAgent.post("/api/auth/register").set("X-CSRF-Token", learnerCsrf).send(await withRegistrationTerms(env, { ...courseLearner, handle: "course_files_learner" }));
if (learnerRegistration.status !== 201) throw Error(`Course learner registration failed: ${learnerRegistration.status}`);
learnerCsrf = (await learnerAgent.get("/api/auth/session")).body.csrfToken;
if ((await learnerAgent.post("/api/auth/verify").set("X-CSRF-Token", learnerCsrf).send({ token: env.mailer.token(courseLearner.email) })).status !== 200) throw Error("Course learner verification failed.");
await completeTestOnboarding(learnerAgent);
const sharp = createRequire(new URL("../../../Backend/package.json", import.meta.url))("sharp");
const imageBytes = await sharp({ create: { width: 960, height: 420, channels: 3, background: "#d4a42d" } }).png().toBuffer();
const replacementBytes = await sharp({ create: { width: 960, height: 420, channels: 3, background: "#346b8b" } }).png().toBuffer();
function sampleZip() {
  const name = Buffer.from("index.js"), body = Buffer.from("export const greeting = 'Hello from a starter project';\n"), crc = crc32(body);
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50); local.writeUInt16LE(20, 4); local.writeUInt32LE(crc, 14); local.writeUInt32LE(body.length, 18); local.writeUInt32LE(body.length, 22); local.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt32LE(crc, 16); central.writeUInt32LE(body.length, 20); central.writeUInt32LE(body.length, 24); central.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10); end.writeUInt32LE(central.length + name.length, 12); end.writeUInt32LE(local.length + name.length + body.length, 16);
  return Buffer.concat([local, name, body, central, name, end]);
}
const bytes = process.env.RESOURCE_UPLOAD_SAMPLE ? await readFile(process.env.RESOURCE_UPLOAD_SAMPLE) : sampleZip();
const existing = await agent.post("/api/media").set("X-CSRF-Token", csrf).attach("file", bytes, { filename: "react-browser-app-starter-kit.zip", contentType: "application/zip" });
if (existing.status !== 201) throw Error(`Initial upload failed: ${existing.status} ${existing.text}`);
for (let attempt = 0; attempt < 120; attempt++) {
  const file = await env.store.db.collection("media").findOne({ id: existing.body.id });
  if (file?.inspectionState === "passed") break;
  if (["failed", "review_required", "threat_detected"].includes(file?.inspectionState)) throw Error(`Inspection did not pass: ${file?.validationError}`);
  if (attempt === 119) throw Error("Inspection did not finish.");
  await delay(500);
}
const service = new CommunityService(env.store, owner, env.storage);
const imageUpload = await agent.post("/api/media").set("X-CSRF-Token", csrf).attach("file", imageBytes, { filename: "resource-thumbnail.png", contentType: "image/png" });
if (imageUpload.status !== 201) throw Error(`Image upload failed: ${imageUpload.status} ${imageUpload.text}`);
for (let attempt = 0; attempt < 120; attempt++) {
  const file = await env.store.db.collection("media").findOne({ id: imageUpload.body.id });
  if (file?.inspectionState === "passed") break;
  if (["failed", "review_required", "threat_detected"].includes(file?.inspectionState)) throw Error(`Image inspection did not pass: ${file?.validationError}`);
  if (attempt === 119) throw Error("Image inspection did not finish.");
  await delay(500);
}
const drafts = await Promise.all(["existing", "new", "blocked"].map(label => service.save("resources", {
  title: `Isolated ${label} ZIP Resource`, summary: "An isolated resource used to verify attaching inspected uploads without changing the real resource.",
  kind: "starter-kit", format: "files", access: "free", visibility: "private", license: "MIT",
  contents: ["React browser starter files"],
  thumbnailMediaId: imageUpload.body.id,
})));
const published = await service.save("resources", {
  title: "Existing Published Starter Resource", summary: "An already published resource retaining its content and downloadable starter files while adding a thumbnail.",
  kind: "starter-kit", format: "files", access: "free", visibility: "public", license: "MIT", contents: ["Starter files"],
  files: [{ id: "published-files", mediaId: existing.body.id, version: "1.0", notes: "Existing release notes", createdAt: new Date().toISOString() }],
});
// Model an existing published record created before thumbnails were required.
await env.store.db.collection("resources").updateOne({ id: published.id }, { $set: { state: "published" } });
const config = { ...testConfig, PORT: 3017, FRONTEND_URL: "http://localhost:5187", BACKEND_URL: "http://localhost:3017", CORS_ORIGINS: "http://localhost:5187" };
const blobs = new MarketStorageFixture();
blobs.part = async (_key, id, part) => `http://localhost:3018/upload/${id}/${part}`;
const marketplace = new MarketplaceService(env.store, config, new SigningService(env.store, config), { blobs });
const app = createApp(env.store, config, env.mailer, env.storage, { marketplace });
// Preserve the real inspector; delay only to make the pending UI observable.
const inspect = app.locals.generalMediaValidation.inspector.inspect.bind(app.locals.generalMediaValidation.inspector);
app.locals.generalMediaValidation.inspector.inspect = async (...args: Parameters<typeof inspect>) => { await delay(args[0].name === "save-during-inspection.png" ? 7000 : 1200); return inspect(...args); };
// An owner draft exercises the real Marketplace editor without fabricating seller
// verification or payment readiness. Publication guards remain unchanged.
const ownerAccount = await env.store.db.collection("accounts").findOne({ profileId: owner });
const marketStore = "isolated-gallery-store", at = new Date().toISOString();
await env.store.db.collection("marketStores").insertOne({
  id: marketStore, ownerId: owner, ownerAccountId: ownerAccount!.id, handle: "isolated-gallery-store", name: "Isolated Gallery Store",
  description: "A private fixture storefront for gallery checks.", brandingUrl: "", visibility: "private", website: "", supportEmail: "", supportText: "", sellerDisclosure: "",
  state: "active", staff: [], plan: "standard", originalAnniversary: null, paidThrough: null, subscriptionStatus: "none", cancelAtPeriodEnd: false, pendingPlan: null,
  paymentStatus: "not-started", createdAt: at, updatedAt: at, revision: 1,
});
const videoPreview = "https://example.test/isolated-product-video";
const marketDraft = await app.locals.marketplace.saveProduct(owner, marketStore, {
  revision: 0, title: "Isolated Marketplace Gallery", summary: "A source package with inspected presentation images.", description: "An isolated source package used to verify ordered gallery editing while retaining video preview links and the original product record.",
  category: "code-components", releaseState: "finished", pricing: "free", currency: "usd",
  licenses: [{ id: "code", kind: "code-commercial", price: 0, minimum: 0, upstreamName: "", upstreamText: "", attribution: "" }], updatePolicy: { kind: "all-updates", majorVersion: "" },
  refundPolicyId: "before-access:1.0", deliverables: "Source files and clear documentation.", compatibility: "Modern browser.", platforms: ["Browser"],
  previews: [{ kind: "image", mediaId: imageUpload.body.id, url: "", alt: "Original gallery image" }, { kind: "video", url: videoPreview, alt: "Existing video preview" }],
  documentationUrl: "", dependencies: [], aiDisclosure: "None.", rightsConfirmed: true, ecosystem: "standalone", releaseDate: null, bundleProductIds: [], freePlay: "members", demoPlay: "anonymous",
});
const timedSession = await service.save("sessions", {
  kind: "workshop", title: "Isolated Timed Workshop", summary: "A scheduled workshop used to verify existing Session booking and editor fields remain unchanged.", visibility: "public",
  startsAt: new Date(Date.now() + 86400000 * 3).toISOString(), endsAt: new Date(Date.now() + 86400000 * 3 + 3600000).toISOString(), meetingUrl: "https://example.test/isolated-meeting", capacity: 12,
  eligibility: "Anyone interested in browser state.", deliverables: "A guided walkthrough and discussion.", price: { amount: 0, currency: "usd" },
});
await service.action("sessions", timedSession.id, "publish");
const api = app.listen(3017, "127.0.0.1");
const info = createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", config.FRONTEND_URL);
  res.setHeader("Access-Control-Allow-Methods", "GET,PUT,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Expose-Headers", "ETag");
  if (req.method === "OPTIONS") { res.statusCode = 204; res.end(); return; }
  const part = /^\/upload\/([^/]+)\/(\d+)$/.exec(req.url || "");
  if (req.method === "PUT" && part) {
    const upload = blobs.uploads.get(part[1]);
    if (!upload) { res.statusCode = 404; res.end(); return; }
    const chunks: Buffer[] = []; let size = 0;
    for await (const chunk of req) { size += chunk.length; if (size > 16 * 1024 * 1024) { res.statusCode = 413; res.end(); return; } chunks.push(Buffer.from(chunk)); }
    upload.parts.set(Number(part[2]), Buffer.concat(chunks)); res.setHeader("ETag", `part-${part[2]}`); res.end(); return;
  }
  if (req.url?.startsWith("/objects/")) {
    const link = objectLinks.get(req.url.slice("/objects/".length));
    const bytes = link && link.expires > Date.now() ? env.storage.objects.get(link.key) : undefined;
    if (!bytes) { res.statusCode = 404; res.end(); return; }
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Content-Type", link?.mime || "application/octet-stream");
    res.setHeader("Content-Disposition", `attachment; filename="${(link?.name || "download").replace(/[^a-zA-Z0-9._-]/g, "_")}"`);
    res.end(bytes); return;
  }
  res.setHeader("Content-Type", "application/json");
  if (req.url === "/market-gallery") {
    const product = await env.store.db.collection("products").findOne({ id: marketDraft.id }, { projection: { _id: 0, id: 1, state: 1, previews: 1, projectId: 1 } });
    res.end(JSON.stringify(product)); return;
  }
  if (req.url === "/challenges") {
    const records = await env.store.db.collection("memberSessions").find({ ownerId: owner, kind: "challenge" }, { projection: { _id: 0 } }).toArray();
    res.end(JSON.stringify(records)); return;
  }
  if (req.url === "/records") {
    const records = await env.store.db.collection("resources").find({ ownerId: owner }, { projection: { _id: 0, id: 1, title: 1, summary: 1, state: 1, files: 1, thumbnailMediaId: 1, imageMediaIds: 1, contents: 1 } }).toArray();
    res.end(JSON.stringify(records)); return;
  }
  res.end(JSON.stringify({ email, password, courseLearner, sessionId: timedSession.id, marketProductId: marketDraft.id, marketStore, videoPreview, sample: bytes.toString("base64"), image: imageBytes.toString("base64"), replacementImage: replacementBytes.toString("base64"), imageId: imageUpload.body.id, existingId: existing.body.id, publishedId: published.id, drafts: drafts.map(draft => draft.id) }));
}).listen(3018, "127.0.0.1");
console.log("Isolated resource upload API ready on 3017; fixture info on 3018.");
const stop = async () => { api.close(); info.close(); await env.close(); process.exit(0); };
process.on("SIGINT", () => void stop());
process.on("SIGTERM", () => void stop());
