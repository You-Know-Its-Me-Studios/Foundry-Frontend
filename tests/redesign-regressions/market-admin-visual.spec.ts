import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import { account, admin, administrationOrder, configuration, detail, generalAdministration, library, order, product, store } from "./market-admin-data";
const output = "artifacts/redesign-corrections/market-admin";
async function prepare(page: Page) {
  const unknown: string[] = [], writes: string[] = [], errors: string[] = [];
  const mutableProduct = structuredClone(product), mutableStore = structuredClone(store);
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", async route => {
    const req = route.request(), url = new URL(req.url());
    if (!["localhost", "127.0.0.1"].includes(url.hostname) && !["data:", "blob:"].includes(url.protocol)) return route.abort("blockedbyclient");
    if (!url.pathname.startsWith("/api/")) return route.continue();
    const path = url.pathname.slice(4), method = req.method();
    if (method !== "GET") writes.push(`${method} ${path}`);
    let json: unknown;
    if (path === "/auth/session") json = { application: "foundry", csrfToken: "isolated-market-token", profileId: "fixture-actor", account: { profileId: "fixture-actor", emailVerified: true }, providers: [] };
    else if (path === "/marketplace/configuration") json = configuration;
    else if (path === "/marketplace/account") json = { ...account, stores: [mutableStore], selectedStore: mutableStore };
    else if (path === "/membership-tools/entitlements") json = { tier: "pro", fullAccess: true, features: { "storefront-promotions": true }, definitions: [] };
    else if (path === "/membership-tools/usage") json = { metrics: [{ id: "storage", label: "Storage", used: 0, limit: null, nearLimit: false, percent: null }] };
    else if (path === "/data/options") json = { profiles: [{ id: "fixture-manager", name: "Local Store Manager", handle: "local-manager", blockedIds: [] }], pages: { profiles: { page: 1, pageSize: 20, total: 1 } } };
    else if (path === `/marketplace/stores/${store.id}/products`) json = { items: [mutableProduct], total: 1, page: 1, pageSize: 20 };
    else if (path === `/marketplace/manage/products/${product.id}` && method === "PATCH") { Object.assign(mutableProduct, req.postDataJSON(), { revision: mutableProduct.revision + 1 }); json = mutableProduct; }
    else if (path === `/marketplace/manage/products/${product.id}`) json = { ...detail, product: mutableProduct };
    else if (path === `/marketplace/stores/${store.id}` && method === "PATCH") { Object.assign(mutableStore, req.postDataJSON(), { revision: mutableStore.revision + 1 }); json = mutableStore; }
    else if (path === `/marketplace/stores/${store.id}/staff`) json = { items: [{ profileId: "fixture-manager", status: "accepted", invitedAt: "2026-11-01T12:00:00Z" }], total: 1, page: 1, pageSize: 20, related: { profiles: [{ id: "fixture-manager", name: "Local Store Manager", blockedIds: [] }] } };
    else if (path === `/marketplace/stores/${store.id}/orders`) json = { orders: [order], ledger: [], financial: true };
    else if (path === `/marketplace/stores/${store.id}/billing`) json = { store, allowance: store.allowance, paidAvailable: false, reason: configuration.paymentReason };
    else if (path === "/marketplace/countries") json = ["US"];
    else if (path === "/marketplace/library") json = { ...library, ...(url.searchParams.get("targetId") ? { selectedOrder: order } : {}) };
    else if (path === `/marketplace/orders/${order.id}/reconcile`) json = order;
    else if (path === "/marketplace/checkout") json = order;
    else if (path === "/marketplace/administration") json = admin;
    else if (path === "/administration") json = { ...generalAdministration, ...(url.searchParams.get("orderId") ? { selectedOrder: administrationOrder } : {}) };
    else if (path === "/administration/launch-health") json = { flows: [{ label: "Discovery to project", started: 8, continued: 3 }], days: 30, activity: [], errors: [] };
    else if (path === "/marketplace/administration/moderate") return route.fulfill({ status: 409, json: { error: { code: "CONFLICT", message: "Local fixture review changed. Recheck before applying moderation." } } });
    else { unknown.push(`${method} ${path}`); return route.fulfill({ status: 503, json: { error: { code: "UNAVAILABLE", message: "This endpoint is not modeled in the isolated visual fixture." } } }); }
    return route.fulfill({ json });
  });
  await page.route("**/verify-market/**", async route => route.request().resourceType() === "document" ? route.fulfill({ response: await route.fetch({ url: "http://localhost:5179/tests/redesign-regressions/market-admin-fixture.html" }) }) : route.continue());
  return { unknown, writes, errors };
}
async function capture(page: Page, name: string, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('[aria-label="Loading Results"]')).toHaveCount(0);
  await expect(page.locator('.data-state[role="status"]')).toHaveCount(0);
  const measurement = await page.evaluate(() => ({ overflow: document.documentElement.scrollWidth > innerWidth, width: innerWidth, scrollWidth: document.documentElement.scrollWidth }));
  fs.mkdirSync(output, { recursive: true });
  fs.appendFileSync(`${output}/measurements.jsonl`, JSON.stringify({ name, ...measurement }) + "\n");
  await page.screenshot({ path: `${output}/${name}-${width}.png`, fullPage: true });
  expect.soft(measurement.overflow, `${name} horizontal overflow`).toBe(false);
}
for (const width of [1280, 390]) {
  test(`general owner administration populated queues and adjustment form ${width}`, async ({ page }) => {
    const evidence = await prepare(page);
    for (const tab of ["overview", "orders", "credits", "reports", "audit"]) {
      await page.goto(`/verify-market/owner-controls?tab=${tab}${tab === "orders" ? `&orderId=${administrationOrder.id}` : ""}`);
      await expect(page.getByRole("heading", { name: "Administration", exact: true })).toBeVisible();
      if (tab === "overview") await expect(page.getByRole("heading", { name: "Launch Activity & Errors" })).toBeVisible();
      if (tab === "orders") { await expect(page.getByLabel("Decision Reason")).toBeVisible(); await page.getByText("Accepted Terms", { exact: true }).click(); }
      if (tab === "credits") { await expect(page.getByRole("heading", { name: "Project Bid Adjustment" })).toBeVisible(); await page.getByLabel("Project Bids to Add or Remove").fill("2"); await page.getByRole("textbox", { name: "Reason", exact: true }).fill("Local adjustment draft only; not submitted."); }
      if (tab === "reports") await expect(page.getByText("Authored local content report for visual review.")).toBeVisible();
      if (tab === "audit") await expect(page.getByText("Local recorded adjustment")).toBeVisible();
      await capture(page, `owner-controls-${tab}`, width);
    }
    fs.writeFileSync(`${output}/owner-controls-${width}-requests.json`, JSON.stringify(evidence, null, 2));
    expect(evidence.errors).toEqual([]); expect(evidence.unknown).toEqual([]); expect(evidence.writes).toEqual([]);
  });
  test(`marketplace seller and product management loaded surfaces ${width}`, async ({ page }) => {
    const evidence = await prepare(page);
    for (const tab of ["products", "setup", "team", "billing", "transactions"]) {
      await page.goto(`/verify-market/storefront?tab=${tab}`);
      await expect(page.getByRole("heading", { name: "Your Storefront", exact: true })).toBeVisible();
      if (tab === "products") await expect(page.getByText(product.title, { exact: true }).first()).toBeVisible();
      if (tab === "setup") await expect(page.getByLabel("Storefront Name", { exact: true })).toHaveValue(store.name);
      if (tab === "team") await expect(page.getByRole("heading", { name: "Storefront Team" })).toBeVisible();
      if (tab === "transactions") await expect(page.getByText("Seller Proceeds", { exact: true })).toBeVisible();
      await capture(page, `seller-${tab}`, width);
    }
    await page.goto(`/verify-market/products/${product.id}`);
    await expect(page.getByRole("heading", { name: "Edit Product", exact: true })).toBeVisible();
    for (const [step, title] of [["details", "Product Details"], ["previews", "Previews"], ["dependencies", "Dependencies"], ["pricing", "Price & Licenses"], ["listing", "Listing Status"], ["releases", "Releases & Files"]]) {
      await page.getByRole("navigation", { name: "Product Editor Steps" }).getByRole("button", { name: new RegExp(title.replace("&", "\\&")) }).click();
      await expect(page.locator('.commerce-editor-navigation [aria-current="step"]')).toContainText(title);
      await capture(page, `product-${step}`, width);
    }
    fs.writeFileSync(`${output}/seller-${width}-requests.json`, JSON.stringify(evidence, null, 2));
    expect(evidence.errors).toEqual([]);
    expect(evidence.unknown).toEqual([]);
  });
  test(`buyer owned library checkout receipt and consent ${width}`, async ({ page }) => {
    const evidence = await prepare(page);
    await page.goto("/verify-market/library");
    await expect(page.getByRole("heading", { name: product.title })).toBeVisible();
    await expect(page.getByText("Available", { exact: true })).toBeVisible();
    await capture(page, "buyer-owned-library", width);
    await page.goto(`/verify-market/library?order=${order.id}`);
    await expect(page.getByRole("link", { name: "Stripe Receipt", exact: true })).toHaveAttribute("href", order.receiptUrl);
    await page.getByText("Accepted License", { exact: true }).click();
    await expect(page.getByText("Local fixture license terms for an authored reusable component.", { exact: true })).toBeVisible();
    await capture(page, "buyer-order-receipt", width);
    await page.goto("/verify-market/checkout");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Add to Library", exact: true })).toBeDisabled();
    await capture(page, "checkout-review", width);
    await dialog.getByRole("checkbox").check();
    await dialog.getByRole("button", { name: "Add to Library", exact: true }).click();
    await expect(page).toHaveURL(/workspace\/library\?order=fixture-order/);
    await expect(page.getByRole("status").filter({ hasText: "Fixture acquisition completed" })).toBeVisible();
    expect(evidence.writes).toContain("POST /marketplace/checkout");
    fs.writeFileSync(`${output}/buyer-${width}-requests.json`, JSON.stringify(evidence, null, 2));
    expect(evidence.errors).toEqual([]); expect(evidence.unknown).toEqual([]);
  });
  test(`marketplace administration queues and conflict form ${width}`, async ({ page }) => {
    const evidence = await prepare(page);
    for (const collection of ["products", "stores", "reports", "orders", "refunds", "reviews", "audit"]) {
      await page.goto(`/verify-market/administration?collection=${collection}`);
      await expect(page.getByRole("heading", { name: "Marketplace Administration", exact: true })).toBeVisible();
      await expect(page.getByRole("heading", { name: "Actual Marketplace Activity", exact: true })).toBeVisible();
      if (["orders", "refunds"].includes(collection)) await page.locator("details > summary").filter({ hasText: order.id }).click();
      await capture(page, `admin-${collection}`, width);
    }
    await page.goto("/verify-market/administration?collection=products");
    await page.getByRole("button", { name: "Remove for Review", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("textbox").fill("An authored review reason retained after a local conflict.");
    await capture(page, "admin-moderation-form", width);
    await dialog.getByRole("button", { name: "Apply Decision", exact: true }).click();
    await expect(dialog.getByRole("alert")).toContainText("Local fixture review changed");
    await expect(dialog.getByRole("textbox")).toHaveValue("An authored review reason retained after a local conflict.");
    await capture(page, "admin-moderation-conflict", width);
    fs.writeFileSync(`${output}/admin-${width}-requests.json`, JSON.stringify(evidence, null, 2));
    expect(evidence.errors).toEqual([]); expect(evidence.unknown).toEqual([]);
  });
}