import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
const evidence = "artifacts/redesign-corrections";
const fixtureHTML = fs.readFileSync(
  "tests/redesign-regressions/fixture.html",
  "utf8",
);
async function fixture(page: Page, path: string) {
  await page.route("**/api/auth/session", (route) =>
    route.fulfill({
      json: {
        application: route.request().headers()["x-foundry-app"] || "foundry",
        csrfToken: "isolated-fixture-token",
        profileId: "fixture-actor",
        providers: [],
        account: { profileId: "fixture-actor", emailVerified: true },
      },
    }),
  );
  await page.route("**/test/**", async (route) =>
    route.request().resourceType() === "document"
      ? route.fulfill({
          response: await route.fetch({
            url: "http://localhost:5179/tests/redesign-regressions/fixture.html",
          }),
        })
      : route.continue(),
  );
  await page.goto(path);
}
function luminance(rgb: number[]) {
  return rgb
    .map((v) => v / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
}
function contrast(a: string, b: string) {
  const x = luminance(
      a
        .match(/[\d.]+/g)!
        .slice(0, 3)
        .map(Number),
    ),
    y = luminance(
      b
        .match(/[\d.]+/g)!
        .slice(0, 3)
        .map(Number),
    );
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
async function shot(page: Page, name: string) {
  fs.mkdirSync(evidence, { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${evidence}/${name}.png`, fullPage: true });
}
test("F01: project identity and navigation precede body at every breakpoint", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:4175/sign-in");
  await page.getByRole("button", { name: /Morgan Vale/ }).click();
  await page.waitForURL(/workspace/);
  const id = await page.evaluate(async () => {
    const { services } = await import("/src/services/index.ts");
    const data = await services.view();
    const p = data.projects.find(
      (p) => p.status === "published" && p.visibility === "public",
    );
    if (!p) throw Error("Missing local project fixture");
    return p.id;
  });
  for (const width of [1440, 1280, 1024, 1001, 1000, 801, 800, 768, 390, 360]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`http://127.0.0.1:4175/projects/${id}`);
    await expect(page.locator(".project-detail-body")).toBeVisible();
    const r = await page.evaluate(() => {
      const box = (s: string) =>
        document.querySelector(s)!.getBoundingClientRect().toJSON();
      return {
        header: box(".detail-top"),
        nav: box(".project-section-navigation"),
        body: box(".project-detail-body"),
        content: box(".project-content"),
        side: box(".project-sidebar"),
      };
    });
    expect(r.header.bottom).toBeLessThanOrEqual(r.nav.top + 1);
    expect(r.nav.bottom).toBeLessThanOrEqual(r.body.top + 1);
    if (width > 1000) {
      expect(r.content.right).toBeLessThanOrEqual(r.side.left);
      expect(Math.abs(r.content.top - r.side.top)).toBeLessThan(2);
    } else expect(r.side.bottom).toBeLessThanOrEqual(r.content.top + 1);
    if ([1280, 390].includes(width)) await shot(page, `project-${width}`);
  }
});
const product = (mode: string) => ({
  product: {
    id: "test-product",
    title:
      "Long Product Title — A Complete Work Handover Template for Collaborative Projects",
    summary: "Explicit local browser fixture",
    description: "Detailed product information. ".repeat(100),
    pricing: mode === "free" ? "free" : "fixed",
    licenses: [{ id: "standard", kind: "standard", price: 99999900 }],
    previews: [],
    platforms: ["web"],
    compatibility: "Modern browser",
    aiDisclosure: "Fixture content",
    dependencies: [],
    attribution: "",
    releaseState: "released",
    state: mode === "unavailable" ? "draft" : "published",
    updatedAt: "2026-11-01T00:00:00Z",
    updatePolicy: { kind: "included" },
    category: "tools",
    refundPolicyId: "refund",
    demo: true,
  },
  store: { id: "test-store", name: "Local Fixture Store", handle: "fixture" },
  owner: null,
  releases: [],
  reviews: [],
  playables: [],
  acquired: mode === "owned",
  licenses: [
    {
      id: "standard",
      title: "Standard License for a Long Localized Choice",
      text: "Fixture license",
    },
  ],
  refunds: [{ id: "refund", title: "Refund Policy", text: "Fixture policy" }],
  paidAvailable: true,
  paymentReason: "",
  wishlisted: false,
});
test("F02: available, unavailable, owned, free and paid products use one mobile column", async ({
  page,
}) => {
  let mode = "paid";
  await page.route("**/api/marketplace/products/test-product**", (r) =>
    r.fulfill({ json: product(mode) }),
  );
  for (mode of ["paid", "free", "owned", "unavailable"]) {
    for (const width of [320, 360, 390, 430, 768, 1000, 1001, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await fixture(page, "/test/products/test-product?app=foundry");
      await expect(page.locator(".market-purchase")).toBeVisible();
      const r = await page
        .locator(".market-product-layout")
        .evaluate((el) => ({
          cols: getComputedStyle(el).gridTemplateColumns.split(" ").length,
          side: el
            .querySelector(".market-purchase")!
            .getBoundingClientRect()
            .toJSON(),
          main: el
            .querySelector(".commerce-product-main")!
            .getBoundingClientRect()
            .toJSON(),
          overflow: document.documentElement.scrollWidth > innerWidth,
        }));
      expect(r.overflow).toBe(false);
      if (width <= 1000) {
        expect(r.cols).toBe(1);
        expect(r.side.bottom).toBeLessThanOrEqual(r.main.top + 1);
        expect(r.side.right).toBeLessThanOrEqual(width);
      } else expect(r.main.right).toBeLessThanOrEqual(r.side.left);
      if (mode === "paid" && [390, 1280].includes(width))
        await shot(page, `product-${width}`);
    }
  }
});
test("F03/F09: rendered control contrast and live dialog preferences", async ({
  page,
}) => {
  await fixture(page, "/test/controls");
  const input = page.getByRole("switch", {
    name: "Enabled Switch",
    exact: true,
  });
  const colors = await input.evaluate((el) => ({
    track: getComputedStyle(el).backgroundColor,
    thumb: getComputedStyle(el, "::after").backgroundColor,
  }));
  expect(contrast(colors.track, colors.thumb)).toBeGreaterThanOrEqual(3);
  await input.uncheck();
  const off = await input.evaluate((el) => ({
    track: getComputedStyle(el).backgroundColor,
    thumb: getComputedStyle(el, "::after").backgroundColor,
  }));
  expect(contrast(off.track, off.thumb)).toBeGreaterThanOrEqual(3);
  await input.focus();
  await page.keyboard.press("Space");
  await expect(input).toBeChecked();
  const marker = await page
    .locator(".alloy-image-pin.selected")
    .evaluate((el) => ({
      fg: getComputedStyle(el).color,
      bg: getComputedStyle(el).backgroundColor,
    }));
  expect(contrast(marker.fg, marker.bg)).toBeGreaterThanOrEqual(4.5);
  await page
    .getByRole("button", { name: "Fixture Dialog", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Preference Dialog" });
  let previous = 0;
  for (const size of ["small", "standard", "large"]) {
    await page.evaluate((value) => {
      const select = document.querySelector<HTMLSelectElement>(
        '[aria-label="Fixture Text Size"]',
      )!;
      select.value = value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }, size);
    await expect(dialog).toHaveAttribute("data-font-scale", size);
    const font = await dialog.evaluate((el) =>
      parseFloat(getComputedStyle(el).fontSize),
    );
    expect(font).toBeGreaterThan(previous);
    previous = font;
  }
  await page.evaluate(() => {
    const select = document.querySelector<HTMLSelectElement>(
      '[aria-label="Fixture Density"]',
    )!;
    select.value = "comfortable";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await expect(dialog).toHaveAttribute("data-density", "comfortable");
  expect(await dialog.evaluate((el) => getComputedStyle(el).paddingTop)).toBe(
    "24px",
  );
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Fixture Dialog", exact: true }),
  ).toBeFocused();
  await shot(page, "control-states");
});
test("F11: mobile reading and exercise numbers remain legible with usable Copy", async ({
  page,
}) => {
  for (const width of [320, 360, 390, 768]) {
    await page.setViewportSize({ width, height: 900 });
    await fixture(page, "/test/reading?app=foundry");
    await expect(page.locator(".learning-instruction").first()).toBeVisible();
    const r = await page.evaluate(() => {
      const prose = document.querySelector(".learning-instruction")!,
        li = document.querySelector(".course-practical-activity li")!;
      return {
        size: parseFloat(getComputedStyle(prose).fontSize),
        fg: getComputedStyle(li, "::before").color,
        bg: getComputedStyle(li, "::before").backgroundColor,
        overflow: document.documentElement.scrollWidth > innerWidth,
      };
    });
    expect(r.size).toBeGreaterThanOrEqual(16);
    expect(r.overflow).toBe(false);
    expect(contrast(r.fg, r.bg)).toBeGreaterThanOrEqual(4.5);
    const copy = page.getByRole("button", { name: /Copy/ }).first();
    await expect(copy).toBeVisible();
    expect((await copy.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    if (width === 390) await shot(page, "reading-390");
  }
});

test("F07/F08: templates and candidate notes retain selection and failed edits on both hosts", async ({
  page,
}) => {
  let items: any[] = [
      {
        id: "one",
        title: "Reusable Contribution Brief",
        revision: 1,
        content: {
          kind: "role",
          title: "Environment Artist",
          description: "An explicit browser-test template",
          responsibilities: "Review current work",
          skills: [],
        },
      },
    ],
    fail = false;
  await page.route("**/api/membership-tools/templates**", async (r) => {
    const method = r.request().method();
    if (method === "GET")
      return r.fulfill({ json: { items, total: items.length } });
    if (fail)
      return r.fulfill({
        status: 503,
        json: {
          error: { code: "STORAGE", message: "Local save failure. Retry." },
        },
      });
    if (method === "DELETE") {
      items = items.filter(item=>item.id!==r.request().url().split("/").pop());
      return r.fulfill({ json: {} });
    }
    const saved = { ...r.request().postDataJSON(), id: "one", revision: 2 };
    items = [...items.filter(item=>item.id!==saved.id),saved];
    return r.fulfill({ json: saved });
  });
  await page.route(
    "**/api/membership-tools/projects/fixture-project/shortlists",
    (r) =>
      fail
        ? r.fulfill({
            status: 503,
            json: {
              error: { code: "STORAGE", message: "Local note failure. Retry." },
            },
          })
        : r.fulfill({ json: r.request().postDataJSON() }),
  );
  for (const app of ["foundry", "alloy"])
    for (const width of [1280, 390]) {
      items = [
        {
          id: "one",
          title: "Reusable Contribution Brief",
          revision: 1,
          content: {
            kind: "role",
            title: "Environment Artist",
            description: "An explicit browser-test template",
            responsibilities: "Review current work",
            skills: [],
          },
        },
      ];
      await page.setViewportSize({ width, height: 900 });
      await fixture(page, `/test/templates?app=${app}`);
      await page
        .getByRole("button", { name: /Reusable Contribution Brief/ })
        .click();
      await expect(
        page.getByRole("textbox", { name: "Template Name", exact: true }),
      ).toHaveValue("Reusable Contribution Brief");
      await page
        .getByRole("textbox", { name: "Template Name", exact: true })
        .fill("Retained Template Draft");
      fail = true;
      await page
        .getByRole("button", { name: "Save Template", exact: true })
        .click();
      await expect(page.getByRole("alert")).toContainText("Local save failure");
      await expect(
        page.getByRole("textbox", { name: "Template Name", exact: true }),
      ).toHaveValue("Retained Template Draft");
      fail = false;
      await page
        .getByRole("button", { name: "Save Template", exact: true })
        .click();
      await expect(page.getByRole("alert")).toHaveCount(0);
      await page
        .getByRole("button", { name: "Back to Library", exact: true })
        .click();
      await expect(page.locator(".template-choice")).toContainText(
        "Retained Template Draft",
      );
      await page.getByRole('button',{name:'Create Template',exact:true}).click();
    await page.getByRole('textbox',{name:'Template Name',exact:true}).fill('New Reusable Template');
    await page.getByRole('button',{name:'Save Template',exact:true}).click();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await page.getByRole('textbox',{name:'Template Name',exact:true}).fill('Canceled Edit');
    await page.getByRole('button',{name:'Cancel',exact:true}).click();
    await expect(page.getByRole('textbox',{name:'Template Name',exact:true})).toHaveValue('New Reusable Template');
    await page.getByRole('button',{name:'Delete Template',exact:true}).click();
    await page.getByRole('dialog',{name:'Delete Template?',exact:true}).getByRole('button',{name:'Delete Template',exact:true}).click();
    await expect(page.locator('.template-choice').filter({hasText:'New Reusable Template'})).toHaveCount(0);
    if (width === 390) await shot(page, `templates-${app}`);
      await fixture(page, `/test/notes?app=${app}`);
      await page
        .getByRole("button", { name: "Edit private note", exact: true })
        .nth(1)
        .click();
      const note = page.getByRole("textbox", {
        name: "Private Note — Second Candidate",
        exact: true,
      });
      await note.fill("Second candidate private note ".repeat(40));
      fail = true;
      await page
        .getByRole("button", { name: "Save Note", exact: true })
        .click();
      await expect(note).toHaveValue(
        "Second candidate private note ".repeat(40),
      );
      await expect(page.getByRole("alert")).toContainText("Local note failure");
      await page.getByRole("button", { name: "Cancel", exact: true }).click();
      await expect(
        page
          .getByRole("button", { name: "Edit private note", exact: true })
          .nth(1),
      ).toBeFocused();
      fail = false;
    }
});
test("F09/F10: file selection replaces browsing and file dialogs inherit preferences", async ({
  page,
}) => {
  const image = fs.readFileSync("public/media/woodland.webp");
  await page.route("**/api/media/**/image/**", r => r.fulfill({
    contentType: "image/webp",
    headers: { "Access-Control-Allow-Origin": "http://localhost:5179", "Access-Control-Allow-Credentials": "true" },
    body: image,
  }));
  const rows = [1, 2].map((n) => ({
    key: `media:file-${n}`,
    id: `file-${n}`,
    source: "media",
    kind: "file",
    name: `Reference ${n}.webp`,
    mime: "image/webp",
    size: image.length,
    state: "stored",
    inspectionState: "passed",
    modifiedAt: "2026-11-01T00:00:00Z",
    createdAt: "2026-10-30T00:00:00Z",
    folderId: null,
    starred: false,
    revision: 1,
  }));
  await page.route("**/api/files**", (r) => {
    const url = new URL(r.request().url());
    if (url.pathname === "/api/files/retention")
      return r.fulfill({
        json: {
          usedBytes: 0,
          protectedBytes: 0,
          limitBytes: 1000000000,
          overQuota: false,
          policyPending: false,
          policy: "Fixture policy",
          files: [],
          total: 0,
          products: [],
          productTotal: 0,
          listingLimit: 10,
        },
      });
    if (url.pathname === "/api/files")
      return r.fulfill({
        json: {
          items: url.searchParams.get("kind") === "folder" ? [] : rows,
          total: 2,
          page: 1,
          pageSize: 50,
          folder: null,
          breadcrumbs: [],
        },
      });
    if (url.pathname.endsWith("/content"))
      return r.fulfill({
        contentType: "image/webp",
        headers: {
          "Access-Control-Allow-Origin": "http://localhost:5179",
          "Access-Control-Allow-Credentials": "true",
        },
        body: image,
      });
    if (url.pathname.endsWith("/references"))
      return r.fulfill({
        json: {
          used: false,
          items: [],
          binConsequence: "",
          deleteConsequence: "",
        },
      });
    return r.fulfill({ json: {} });
  });
  for (const app of ["foundry", "alloy"])
    for (const width of [1280, 390, 360]) {
      await page.setViewportSize({ width, height: 900 });
      await fixture(page, `/test/files?app=${app}`);
      await expect(
        page.getByRole("checkbox", {
          name: "Select Reference 1.webp",
          exact: true,
        }),
      ).toBeVisible();
      await page
        .getByRole("checkbox", { name: "Select Reference 1.webp", exact: true })
        .check();
      await expect(page.locator(".my-files-toolbar")).toHaveCount(0);
      await expect(
        page.getByRole("toolbar", { name: "Selected File Actions" }),
      ).toContainText("1 Selected");
      await page
        .getByRole("button", { name: "Select Page", exact: true })
        .click();
      await expect(
        page.getByRole("toolbar", { name: "Selected File Actions" }),
      ).toContainText("2 Selected");
      await page
        .getByRole("button", { name: "Clear Selection", exact: true })
        .click();
      await expect(page.locator(".my-files-toolbar")).toBeVisible();
      await expect(
        page.getByRole("searchbox", { name: "Search Files", exact: true }),
      ).toBeFocused();
      await expect(
        page.getByRole("toolbar", { name: "Selected File Actions" }),
      ).toHaveCount(0);
      if (app === "alloy") {
        await page.getByLabel("Fixture Text Size").selectOption("large");
        await page.getByLabel("Fixture Density").selectOption("comfortable");
      }
      await page
        .getByRole("button", { name: "New Folder", exact: true })
        .click();
      const folder = page.getByRole("dialog", {
        name: "New Folder",
        exact: true,
      });
      await expect(folder).toBeVisible();
      if (app === "alloy") {
        await expect(folder).toHaveAttribute("data-font-scale", "large");
        await expect(folder).toHaveAttribute("data-density", "comfortable");
        expect(
          await folder.evaluate((el) =>
            parseFloat(getComputedStyle(el).fontSize),
          ),
        ).toBeCloseTo(16.8, 1);
      }
      await page.keyboard.press("Escape");
      await expect(folder).toHaveCount(0);
      await page
        .getByRole("checkbox", { name: "Select Reference 1.webp", exact: true })
        .check();
      await page.getByRole("button", { name: "Move", exact: true }).click();
      const move = page.getByRole("dialog", {
        name: "Move to Folder",
        exact: true,
      });
      await expect(move).toBeVisible();
      if (app === "alloy")
        await expect(move).toHaveAttribute("data-font-scale", "large");
      await page.keyboard.press("Escape");
      await page
        .getByRole("button", { name: "Clear Selection", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Fixture Existing Files", exact: true })
        .click();
      const picker = page.getByRole("dialog", { name: "Choose From My Files" });
      await expect(picker).toBeVisible();
      if (app === "alloy")
        await expect(picker).toHaveAttribute("data-font-scale", "large");
      await page.keyboard.press("Escape");
      if(app === "alloy" && width === 1280){
      await page.locator('.my-files-row-menu summary').first().click();
      await page.locator('.my-files-row-menu[open]').getByRole('button',{name:'Rename',exact:true}).click();
      const rename=page.getByRole('dialog',{name:'Rename',exact:true});await expect(rename).toHaveAttribute('data-font-scale','large');
      expect(await rename.locator('input').evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeCloseTo(16.8,1);
      await page.keyboard.press('Escape');
      await page.getByRole('button',{name:'Preview Reference 1.webp',exact:true}).click();
      const preview=page.getByRole('dialog',{name:'Reference 1.webp',exact:true});await expect(preview).toHaveAttribute('data-density','comfortable');await expect.poll(()=>preview.locator('img').evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);await page.keyboard.press('Escape');
    }
    if (width === 390) await shot(page, `files-${app}`);
    }
});
test("F06: recruitment and support keep a continuous transcript and retain failed replies", async ({
  page,
}) => {
  const messages = [
    {
      id: "first",
      senderId: "fixture-actor",
      createdAt: "2026-11-01T12:00:00Z",
      body: "A first participant message.",
    },
    {
      id: "second",
      senderId: "fixture-actor",
      createdAt: "2026-11-01T12:01:00Z",
      body: "A consecutive participant message.",
    },
  ];
  await page.route("**/api/recruitment/conversations/**", (r) =>
    r.request().method() === "POST"
      ? r.fulfill({
          status: 503,
          json: {
            error: { code: "STORAGE", message: "Local reply failure. Retry." },
          },
        })
      : r.fulfill({
          json: {
            conversation: { subject: "Local Recruitment Conversation" },
            messages,
          },
        }),
  );
  await page.route("**/api/marketplace/support/test-case/messages**", (r) =>
    r.request().method() === "POST"
      ? r.fulfill({
          status: 503,
          json: {
            error: { code: "STORAGE", message: "Local reply failure. Retry." },
          },
        })
      : r.fulfill({ json: { messages } }),
  );
  for (const route of ["/test/recruitment/local-conversation", "/test/support"])
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await fixture(page, route);
      await expect(page.locator(".foundry-transcript article")).toHaveCount(2);
      await expect(page.locator(".foundry-transcript .is-grouped")).toHaveCount(
        1,
      );
      await expect(
        page.locator(".foundry-transcript article.panel"),
      ).toHaveCount(0);
      await page
        .locator(".foundry-composer textarea")
        .fill("Retained reply draft");
      await page
        .getByRole("button", { name: "Send Reply", exact: true })
        .click();
      await expect(page.getByRole("alert")).toContainText(
        "Local reply failure",
      );
      await expect(page.locator(".foundry-composer textarea")).toHaveValue(
        "Retained reply draft",
      );
      if (width === 390)
        await shot(
          page,
          route.includes("support") ? "support-390" : "recruitment-390",
        );
    }
});

test("F04/F05: real demo contribution evidence precedes long biography and availability stays near contact",async({page})=>{
 await page.goto('http://127.0.0.1:4175/sign-in');await page.getByRole('button',{name:/Avery Chen/}).click();await page.waitForURL(/workspace/);
 const id=await page.evaluate(async()=>{const {services}=await import('/src/services/index.ts');const data=await services.view(),actor=data.profiles.find(p=>p.id===data.session.profileId)!;await services.profiles.update({bio:'A substantial biography with professional context. '.repeat(80)});const viewer=data.profiles.find(p=>p.name==='Morgan Vale')!;await services.session.enter(viewer.id);return actor.id;});
 for(const width of [1280,768,390,360]){await page.setViewportSize({width,height:900});await page.goto('http://127.0.0.1:4175/people/'+id);await expect(page.locator('.profile-availability')).toBeVisible();await expect(page.locator('#portfolio')).toBeVisible();const positions=await page.evaluate(()=>{const box=(s:string)=>document.querySelector(s)!.getBoundingClientRect();return {identity:box('.profile-header').bottom,availability:box('.profile-availability').top,work:box('#portfolio').top,bio:box('#overview').top,overflow:document.documentElement.scrollWidth>innerWidth};});expect(positions.identity).toBeLessThanOrEqual(positions.availability);expect(positions.availability).toBeLessThan(positions.work);expect(positions.work).toBeLessThan(positions.bio);expect(positions.overflow).toBe(false);if(width===390)await shot(page,'person-390');}
 await page.goto('http://127.0.0.1:4175/people');await expect(page.locator('.browse-person-skills').first()).toBeVisible();await expect(page.locator('.browse-person-work').first()).toBeVisible();await page.goto('http://127.0.0.1:4175/projects');await expect(page.locator('.browse-card-contributions').first()).toContainText(/Seeking/);
});

test("F06: collaboration history keeps transcript and previous contribution versions accessible",async({page})=>{
 await page.route('**/api/collaboration-history**',r=>r.fulfill({json:new URL(r.request().url()).pathname.endsWith('/local-history') ? {title:'Local Collaboration History',cutoff:'2026-11-01T00:00:00Z',items:[{id:'record',createdAt:'2026-10-01T00:00:00Z',body:'Historical collaboration message'}],versions:[{id:'version-one',number:1,notes:'Previous authored iteration',text:'Preserved historical writing'}]} : {items:[{id:'local-history',title:'Local Collaboration History',cutoff:'2026-11-01T00:00:00Z'}]}}));
 await fixture(page,'/test/history');await page.getByRole('button',{name:'Local Collaboration History',exact:true}).click();await expect(page.locator('.foundry-transcript')).toContainText('Historical collaboration message');await page.getByText('Version 1',{exact:true}).click();await expect(page.getByText('Preserved historical writing',{exact:true})).toBeVisible();await shot(page,'collaboration-history');
});
