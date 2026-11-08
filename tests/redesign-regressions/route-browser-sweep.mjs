import { chromium } from '@playwright/test';
import fs from 'node:fs';

const output = 'artifacts/redesign-corrections/route-sweep';
fs.mkdirSync(output, { recursive: true });
const inventory = JSON.parse(fs.readFileSync('artifacts/redesign-corrections/route-inventory.json', 'utf8'));
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const blocked = [], results = [];
// An explicit network boundary prevents accidental production reads or writes,
// including demo's deliberate Alloy production redirect.
await context.route('**/*', async route => {
  const request = route.request(), url = new URL(request.url());
  if (!['localhost', '127.0.0.1'].includes(url.hostname)) {
    blocked.push({ url: url.origin + url.pathname, method: request.method() });
    return route.abort('blockedbyclient');
  }
  if (url.pathname.startsWith('/api/') && !['GET', 'HEAD', 'OPTIONS'].includes(request.method()) && !url.pathname.endsWith('/search')) {
    // Only read-only navigation is in scope. Login is performed separately by
    // the local demo adapter, which persists in this disposable context's IDB.
    return route.fulfill({ status: 503, json: { error: { code: 'UNAVAILABLE', message: 'This local route audit does not perform server mutations.' } } });
  }
  return route.continue();
});
const page = await context.newPage();
let errors = [];
page.on('pageerror', error => errors.push(error.message));
try {
  await page.goto('http://127.0.0.1:4175/sign-in');
  await page.getByRole('button', { name: /Morgan Vale/ }).click();
  await page.waitForURL(/workspace/);
  const records = await page.evaluate(async () => {
    const { services } = await import('/src/services/index.ts');
    const { BrowserPersistence } = await import('/src/services/persistence.ts');
    const domain = await new BrowserPersistence().load();
    const view = await services.view();
    const project = domain.projects.find(p => p.ownerId === view.session.profileId && p.status === 'published') || domain.projects.find(p => p.status === 'published');
    return {
      projectId: project?.id,
      roleId: domain.roles.find(r => r.projectId === project?.id)?.id,
      personId: domain.profiles.find(p => p.id !== view.session.profileId)?.id,
      applicationId: domain.applications.find(a => a.projectId === project?.id)?.id,
      invitationId: domain.invitations.find(a => a.projectId === project?.id)?.id,
      offerId: domain.offers.find(a => a.projectId === project?.id)?.id,
      conversationId: domain.conversations.find(a => a.projectId === project?.id)?.id,
      actor: view.session.profileId,
    };
  });
  fs.writeFileSync(`${output}/local-records.json`, JSON.stringify(records, null, 2));
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const [index, entry] of [...inventory.foundry, inventory.identity].entries()) {
      const missing = [];
      let path = entry.path.replace(/:([A-Za-z]+)\??/g, (_, name) => {
        if (name === 'tab') return 'overview';
        if (name === 'path') return 'learning';
        if (name === 'kind') return 'resources';
        if (name === 'id' && entry.path.includes('recruitment/conversations') && records.conversationId) return records.conversationId;
        if (records[name]) return records[name];
        missing.push(name); return `route-audit-unavailable-${name}`;
      });
      if (path === '/*') path = '/route-audit-unavailable';
      if (path.startsWith('/alloy/')) {
        results.push({ width, pattern: entry.path, status: 'not-run-demo-redirects-production', reason: 'Use API-mode Alloy host sweep; demo Alloy is intentionally not implemented.' });
        continue;
      }
      errors = [];
      try {
        await page.goto(`http://127.0.0.1:4175${path}`, { waitUntil: 'domcontentloaded', timeout: 15000 });
        await page.locator('main, [role="main"], .route-error, .identity-complete').first().waitFor({ timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(450);
        await page.evaluate(() => document.fonts.ready);
        const state = await page.evaluate(() => {
          const body = document.body.innerText;
          return {
            finalPath: location.pathname + location.search,
            heading: [...document.querySelectorAll('h1')].map(n => n.textContent),
            alerts: [...document.querySelectorAll('[role="alert"]')].map(n => n.textContent),
            busy: [...document.querySelectorAll('[role="status"], [aria-busy="true"]')].map(n => n.textContent).filter(Boolean),
            overflow: document.documentElement.scrollWidth > innerWidth + 1,
            family: document.querySelector('.page-frame')?.getAttribute('data-layout'),
            excerpt: body.slice(-2200),
          };
        });
        const file = `${String(index).padStart(3, '0')}-${width}.png`;
        await page.screenshot({ path: `${output}/${file}`, fullPage: true });
        const status = errors.length ? 'runtime-error' : missing.length ? 'missing-dynamic-fixture' : state.alerts.length ? 'error-or-validation-state' : /unavailable|couldn.t load|could not load|not found|access required/i.test(state.excerpt) ? 'unavailable-or-gated-state' : state.busy.some(s => /loading|opening/i.test(s)) ? 'loading-unsettled' : 'rendered';
        results.push({ width, pattern: entry.path, requestedPath: path, sourceFamily: entry.family, actor: records.actor, fixture: 'browser-local demo core; expansion API read states only', missing, status, ...state, errors, screenshot: file });
      } catch (error) {
        results.push({ width, pattern: entry.path, requestedPath: path, missing, status: 'navigation-failed', error: error.message });
      }
      fs.writeFileSync(`${output}/results.json`, JSON.stringify({ generatedAt: new Date().toISOString(), results, blocked }, null, 2));
      console.log(width, entry.path, results.at(-1).status);
    }
  }
} finally {
  fs.writeFileSync(`${output}/results.json`, JSON.stringify({ generatedAt: new Date().toISOString(), results, blocked }, null, 2));
  await browser.close();
}