import { test, expect, type Page, type Route } from "@playwright/test";

const hosts = [
  { app: "foundry", host: "http://localhost:5179" },
  { app: "alloy", host: "http://localhost:5179" },
] as const;
const error = (route: Route, message: string, code = "STORAGE", status = 503) =>
  route.fulfill({ status, json: { error: { code, message } } });
async function install(
  page: Page,
  host: string,
  handler: (route: Route, url: URL) => Promise<unknown>,
) {
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/auth/session"))
      return route.fulfill({
        json: {
          application: route.request().headers()["x-foundry-app"] || "foundry",
          profileId: "fixture-actor",
          csrfToken: "local-only",
          providers: [],
          account: { profileId: "fixture-actor", emailVerified: true },
        },
      });
    if (url.pathname.endsWith("/entitlements"))
      return route.fulfill({
        json: {
          tier: "pro",
          fullAccess: true,
          features: {
            "workspace-templates": true,
            "recruiting-shortlists": true,
            alloy: true,
          },
          definitions: [],
        },
      });
    if (url.pathname.endsWith("/ready"))
      return route.fulfill({ json: { ready: true } });
    return handler(route, url); // No API request ever leaves the browser fixture.
  });
  await page.route("**/collection-test/**", async (route) =>
    route.request().resourceType() === "document"
      ? route.fulfill({
          response: await route.fetch({
            url: `${host}/tests/redesign-regressions/collections-fixture.html`,
          }),
        })
      : route.continue(),
  );
}

for (const { app, host } of hosts)
  for (const width of [1280, 390])
    for (const workflow of ["recruitment", "support"]) {
      test(`${app} ${width}: F06 ${workflow} chronological transcript, attachments, failed and pending replies`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 650 });
        let fail = false,
          delay = 0,
          readsFail = false,
          olderReads = 0;
        const writes: any[] = [];
        const latest = [
          {
            id: "m3",
            senderId: "participant",
            createdAt: "2026-11-01T12:02:00Z",
            body: "Second consecutive message",
            mediaIds: ["local-file"],
          },
          {
            id: "m1",
            senderId: "fixture-actor",
            createdAt: "2026-11-01T12:00:00Z",
            body: "Your earlier message",
          },
          {
            id: "m2",
            senderId: "participant",
            createdAt: "2026-11-01T12:01:00Z",
            body:
              "Collaborator reply with a long uninterrupted URL https://example.invalid/" +
              "long-path-".repeat(40),
          },
          {
            id: "m4",
            senderId: "participant",
            createdAt: "2026-11-01T12:03:00Z",
            body: "Removed secret",
            deletedAt: "2026-11-01T13:00:00Z",
            mediaIds: ["removed-file"],
          },
          {
            id: "m5",
            senderId: "participant",
            createdAt: "2026-11-01T12:04:00Z",
            body: "Application status updated",
            automated: true,
          },
        ];
        await install(page, host, async (route, url) => {
          if (
            !url.pathname.includes("/conversations/") &&
            !url.pathname.includes("/support/")
          )
            return error(route, "Unexpected fixture request", "NOT_FOUND", 404);
          if (route.request().method() === "POST") {
            writes.push(route.request().postDataJSON());
            if (delay)
              await new Promise((resolve) => setTimeout(resolve, delay));
            if (fail) return error(route, "Local reply failed. Retry.");
            latest.push({
              id: "sent",
              senderId: "fixture-actor",
              createdAt: "2026-11-01T12:10:00Z",
              body: writes.at(-1).body,
            });
            return route.fulfill({ json: { id: "sent" } });
          }
          if (readsFail)
            return error(
              route,
              "Local transcript unavailable. Retry.",
              "STORAGE",
              500,
            );
          if (url.searchParams.has("before")) olderReads++;
          return route.fulfill({
            json: {
              conversation: { subject: "Local Recruitment Discussion" },
              messages: url.searchParams.has("before")
                ? Array.from({ length: 30 }, (_, i) => ({
                    id: `older-${i}`,
                    senderId: "participant",
                    createdAt: `2026-10-01T12:${String(i).padStart(2, "0")}:00Z`,
                    body:
                      `Older transcript line ${i}. ` +
                      "Reading context. ".repeat(12),
                  }))
                : latest,
              nextBefore: url.searchParams.has("before") ? undefined : "older",
            },
          });
        });
        await page.goto(
          `${host}/collection-test/${workflow}${workflow === "recruitment" ? "/test-room" : ""}?app=${app}`,
        );
        const transcript = page.getByRole("list", {
          name: "Conversation Messages",
        });
        await expect(transcript.locator(":scope > li").first()).toContainText(
          "Your earlier message",
        );
        await expect(transcript.locator(".is-grouped")).toHaveCount(2);
        await expect(transcript).toContainText("Casey Collaborator");
        await expect(
          transcript.getByRole("link", { name: "Attachment 1" }),
        ).toHaveCount(1);
        await expect(transcript).not.toContainText("Removed secret");
        await expect(transcript.locator("article.panel")).toHaveCount(0);
        await expect(transcript.locator(".transcript-event")).toContainText(
          "Automated update",
        );
        await noOverflow(page);
        await page
          .getByRole("button", { name: "Earlier messages", exact: true })
          .click();
        await expect(transcript).toContainText("Older transcript line 0");
        await transcript
          .getByText(/Older transcript line 10\./)
          .scrollIntoViewIfNeeded();
        const scroll = await page.evaluate(() => scrollY);
        await page.evaluate(() =>
          window.dispatchEvent(new Event("collections:refresh")),
        );
        await expect.poll(() => olderReads).toBe(2);
        expect(await page.evaluate(() => scrollY)).toBe(scroll);
        await expect(transcript).not.toContainText(
          "Application status updated",
        );
        const reply = page.getByRole("textbox", {
          name: workflow === "support" ? "Reply to This Case" : "Reply",
          exact: true,
        });
        await reply.fill("Retained local reply draft");
        fail = true;
        await page
          .getByRole("button", { name: "Send Reply", exact: true })
          .click();
        await expect(page.getByRole("alert")).toContainText(
          "Local reply failed",
        );
        await expect(reply).toHaveValue("Retained local reply draft");
        fail = false;
        delay = 700;
        await page
          .getByRole("button", { name: "Send Reply", exact: true })
          .click();
        await expect(
          page.getByRole("button", { name: "Sending…", exact: true }),
        ).toBeDisabled();
        await expect(reply).toHaveValue("Retained local reply draft");
        await expect(reply).toHaveValue("");
        await expect(reply).toBeFocused();
        await expect(transcript).toContainText("Retained local reply draft");
        expect(writes[0].clientId).toBe(writes.at(-1).clientId);
        await page.reload();
        await expect(transcript).toContainText("Retained local reply draft");
        await page.screenshot({
          path: `artifacts/redesign-corrections/collections-${workflow}-${app}-${width}.png`,
          fullPage: true,
        });
        readsFail = true;
        await page.reload();
        await expect(page.getByRole("alert")).toContainText(
          "Local transcript unavailable",
        );
        await expect(
          page.getByRole("button", { name: "Send Reply", exact: true }),
        ).toHaveCount(0);
        readsFail = false;
        await page.getByRole("button", { name: "Retry", exact: true }).click();
        await expect(transcript).toBeVisible();
      });
    }

for (const { app, host } of hosts) {
  test(`${app}: F06 scoped missing participant names retry without losing transcript`, async ({
    page,
  }) => {
    let fail = true;
    const batches: string[] = [];
    await install(page, host, async (route, url) => {
      if (url.pathname === "/api/data/options") {
        batches.push(url.searchParams.get("profileIds") || "");
        if (fail) return error(route, "Name lookup failed", "STORAGE", 500);
        return route.fulfill({
          json: {
            profiles: [{ id: "unknown", name: "Authorized Participant" }],
          },
        });
      }
      if (url.pathname.includes("/support/"))
        return route.fulfill({
          json: {
            messages: [
              {
                id: "one",
                senderId: "unknown",
                createdAt: "2026-11-01T00:00:00Z",
                body: "Retained conversation",
              },
            ],
          },
        });
      return error(route, "Unexpected fixture request", "NOT_FOUND", 404);
    });
    await page.goto(`${host}/collection-test/support?app=${app}`);
    const transcript = page.getByRole("list", {
      name: "Conversation Messages",
    });
    await expect(transcript).toContainText("Retained conversation");
    if (app === "foundry") {
      await expect(
        page.getByText("Participant names could not be loaded.", {
          exact: false,
        }),
      ).toBeVisible();
      fail = false;
      await page
        .getByRole("button", { name: "Retry participant names" })
        .click();
      await expect(transcript).toContainText("Authorized Participant");
      expect(batches).toEqual(["unknown", "unknown"]);
    } else {
      // Demo readData intentionally resolves from its local store, not the HTTP fixture.
      await expect(transcript).toContainText("Case participant");
      expect(batches).toEqual([]);
    }
  });
  test(`${app}: F06 history is read-only, chronological, versions accessible and paging reversible`, async ({
    page,
  }) => {
    await install(page, host, async (route, url) => {
      if (url.pathname === "/api/collaboration-history")
        return route.fulfill({
          json: {
            items: [
              {
                id: "history",
                title: "Local Collaboration",
                cutoff: "2026-11-01T00:00:00Z",
              },
            ],
          },
        });
      if (url.pathname === "/api/collaboration-history/history")
        return route.fulfill({
          json: {
            title: "Local Collaboration",
            cutoff: "2026-11-01T00:00:00Z",
            items: url.searchParams.has("before")
              ? []
              : [
                  {
                    id: "newer",
                    senderId: "participant",
                    createdAt: "2026-10-02T00:00:00Z",
                    body: "Second historical message",
                  },
                  {
                    id: "older",
                    senderId: "participant",
                    createdAt: "2026-10-01T00:00:00Z",
                    body: "First historical message",
                  },
                ],
            next: url.searchParams.has("before") ? undefined : "older",
            versions: [
              {
                id: "version",
                number: 1,
                notes: "Previous authored iteration",
                text: "Preserved historical writing",
                mediaId: "local-file",
              },
            ],
          },
        });
      return error(route, "Unexpected fixture request", "NOT_FOUND", 404);
    });
    await page.goto(`${host}/collection-test/history?app=${app}`);
    await page
      .getByRole("button", { name: "Local Collaboration", exact: true })
      .click();
    const transcript = page.getByRole("list", {
      name: "Conversation Messages",
    });
    await expect(transcript.locator(":scope > li").first()).toContainText(
      "First historical message",
    );
    await page.getByText("Version 1", { exact: true }).click();
    await expect(
      page.getByText("Preserved historical writing", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Previous version file" }),
    ).toBeVisible();
    await expect(page.getByRole("textbox")).toHaveCount(0);
    await page.getByRole("button", { name: "Earlier records" }).click();
    await expect(transcript).toContainText("No messages yet.");
    await page.getByRole("button", { name: "Latest records" }).click();
    await expect(transcript).toContainText("Second historical message");
  });
}
async function noOverflow(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
}
const roleContent = {
  kind: "role",
  title: "Environment Artist",
  description: "A meaningful reusable brief. ".repeat(30),
  responsibilities: "Inspect current work\nPublish an iteration",
  skills: ["Blender"],
};

for (const { app, host } of hosts)
  for (const width of [1280, 390]) {
    test(`${app} ${width}: F07 template persistence, dirty navigation, pending and delete failure`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      let items = [
        {
          id: "one",
          revision: 1,
          title: "Reusable Contribution Brief",
          content: roleContent,
        },
      ];
      let fail = "",
        delay = 0;
      const writes: any[] = [];
      await install(page, host, async (route, url) => {
        if (!url.pathname.includes("/templates"))
          return error(route, "Unexpected fixture request", "NOT_FOUND", 404);
        const method = route.request().method();
        if (method === "GET")
          return route.fulfill({ json: { items, total: items.length } });
        if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
        if (fail) return error(route, fail);
        if (method === "DELETE") {
          items = items.filter(
            (item) => item.id !== url.pathname.split("/").pop(),
          );
          return route.fulfill({ json: { removed: true } });
        }
        const input = route.request().postDataJSON();
        writes.push(input);
        const saved = {
          ...input,
          title: input.title.trim(),
          id: method === "POST" ? "new" : "one",
          revision: (input.revision || 0) + 1,
        };
        items = [saved, ...items.filter((item) => item.id !== saved.id)];
        return route.fulfill({ json: saved });
      });
      await page.goto(`${host}/collection-test/templates?app=${app}`);
      const choice = page.getByRole("button", {
        name: /Reusable Contribution Brief/,
      });
      await choice.click();
      await expect(
        page.getByRole("heading", {
          name: "Reusable Contribution Brief",
          exact: true,
        }),
      ).toBeFocused();
      const name = page.getByRole("textbox", {
        name: "Template Name",
        exact: true,
      });
      await name.fill("Retained long template title ".repeat(4));
      await page.getByRole("link", { name: "Leave fixture workflow" }).click();
      await page
        .getByRole("dialog", { name: "Leave Unsaved Template?" })
        .getByRole("button", { name: "Cancel", exact: true })
        .click();
      await expect(name).toHaveValue("Retained long template title ".repeat(4));
      fail = "Local template save failed. Retry.";
      await page
        .getByRole("button", { name: "Save Template", exact: true })
        .click();
      await expect(page.getByRole("alert")).toContainText(fail);
      await expect(name).toHaveValue("Retained long template title ".repeat(4));
      fail = "";
      delay = 500;
      await page
        .getByRole("button", { name: "Save Template", exact: true })
        .click();
      await expect(name).toBeDisabled();
      await expect(page.getByRole("status")).toContainText("Template saved.");
      expect(writes[0].revision).toBe(1);
      await expect(name).toHaveValue(
        "Retained long template title ".repeat(4).trim(),
      );
      await page.getByRole("button", { name: "Back to Library" }).click();
      await expect(
        page.getByRole("button", { name: /Retained long template title/ }),
      ).toBeFocused();
      await page.reload();
      await page
        .getByRole("button", { name: /Retained long template title/ })
        .click();
      await name.fill("Cancel this draft");
      await page.getByRole("button", { name: "Cancel", exact: true }).click();
      await expect(name).toHaveValue(
        "Retained long template title ".repeat(4).trim(),
      );
      fail = "Local deletion failed. Retry.";
      delay = 0;
      await page
        .getByRole("button", { name: "Delete Template", exact: true })
        .click();
      const dialog = page.getByRole("dialog", {
        name: "Delete Template?",
        exact: true,
      });
      await dialog
        .getByRole("button", { name: "Delete Template", exact: true })
        .click();
      await expect(dialog).toBeVisible();
      await expect(dialog.getByRole("alert")).toContainText(fail);
      fail = "";
      await dialog
        .getByRole("button", { name: "Delete Template", exact: true })
        .click();
      await expect(dialog).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: "Create Template", exact: true }),
      ).toBeFocused();
      await expect(page.getByText("No saved templates yet.")).toBeVisible();
      await page
        .getByRole("button", { name: "Create Template", exact: true })
        .click();
      await name.fill("New Template");
      await page
        .getByRole("button", { name: "Save Template", exact: true })
        .click();
      await expect(
        page.getByRole("heading", { name: "New Template", exact: true }),
      ).toBeVisible();
      expect(writes.at(-1).revision).toBeUndefined();
      await noOverflow(page);
      await page.screenshot({
        path: `artifacts/redesign-corrections/collections-template-${app}-${width}.png`,
        fullPage: true,
      });
    });

    test(`${app} ${width}: F08 candidate-local notes save, conflict reload, failure and focus`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      const rows = [1, 2, 3].map((n) => ({
        id: `note-${n}`,
        personId: `person-${n}`,
        person: { id: `person-${n}`, name: `Candidate ${n}`, skills: [] },
        note: `Saved note ${n}`,
        revision: 1,
        applications: [],
        invitations: [],
        offers: [],
      }));
      let fail = "",
        conflict = false;
      const writes: any[] = [];
      await install(page, host, async (route, url) => {
        if (url.pathname.endsWith("/projects"))
          return route.fulfill({
            json: {
              items: [{ id: "project", name: "Local Project" }],
              total: 1,
            },
          });
        if (!url.pathname.endsWith("/shortlists"))
          return error(route, "Unexpected fixture request", "NOT_FOUND", 404);
        if (route.request().method() === "GET")
          return route.fulfill({
            json: { items: rows, roles: [], total: rows.length },
          });
        const input = route.request().postDataJSON();
        writes.push(input);
        if (fail)
          return error(
            route,
            fail,
            conflict ? "CONFLICT" : "STORAGE",
            conflict ? 409 : 503,
          );
        const row = rows.find((row) => row.personId === input.personId)!;
        if (input.revision !== row.revision)
          return error(route, "Stale note revision", "CONFLICT", 409);
        Object.assign(row, { note: input.note, revision: row.revision + 1 });
        return route.fulfill({ json: { id: row.id } });
      });
      await page.goto(`${host}/collection-test/shortlists?app=${app}`);
      await expect(
        page.getByText("Save a Person", { exact: true }),
      ).toBeHidden();
      const edit = page
        .getByRole("button", { name: "Edit private note", exact: true })
        .nth(1);
      await edit.click();
      const note = page.getByRole("textbox", {
        name: "Private Note — Candidate 2",
        exact: true,
      });
      await expect(note).toBeFocused();
      await note.fill("Long private draft for second candidate. ".repeat(100));
      fail = "Local note save failed. Retry.";
      await page
        .getByRole("button", { name: "Save Note", exact: true })
        .click();
      await expect(page.getByRole("alert")).toContainText(fail);
      await expect(note).toHaveValue(
        "Long private draft for second candidate. ".repeat(100),
      );
      fail = "";
      await page
        .getByRole("button", { name: "Save Note", exact: true })
        .click();
      await expect(edit).toBeFocused();
      expect(writes.at(-1).personId).toBe("person-2");
      expect(rows[0].note).toBe("Saved note 1");
      await page.reload();
      await edit.click();
      await expect(note).toHaveValue(
        "Long private draft for second candidate. ".repeat(100),
      );
      await note.fill("Stale draft retained");
      rows[1].note = "Concurrent saved revision";
      rows[1].revision++;
      fail = "This note changed. Reload before saving.";
      conflict = true;
      await page
        .getByRole("button", { name: "Save Note", exact: true })
        .click();
      await expect(note).toHaveValue("Stale draft retained");
      fail = "";
      await page.getByRole("button", { name: "Reload Saved Note" }).click();
      await expect(note).toHaveValue("Concurrent saved revision");
      await note.fill("New draft to cancel");
      await page.getByRole("button", { name: "Cancel", exact: true }).click();
      await expect(edit).toBeFocused();
      await edit.click();
      await expect(note).toHaveValue("Concurrent saved revision");
      await noOverflow(page);
      await page.screenshot({
        path: `artifacts/redesign-corrections/collections-note-${app}-${width}.png`,
        fullPage: true,
      });
    });
  }
