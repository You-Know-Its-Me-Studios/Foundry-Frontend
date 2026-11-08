import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import fs from 'node:fs';

const dynamicOnly = process.argv.includes('--dynamic-only');
const foundryOnly = process.argv.includes('--foundry-only');
const output = `artifacts/redesign-corrections/${dynamicOnly ? 'host-dynamic-sweep' : foundryOnly ? 'foundry-http-sweep' : 'host-sweep'}`;
fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
await context.routeWebSocket('**/*', socket => socket.close());
const api = 'http://localhost:4319/api', local = 'http://localhost:5179';
const previous = process.argv.includes('--resume') && fs.existsSync(`${output}/results.json`) ? JSON.parse(fs.readFileSync(`${output}/results.json`, 'utf8')) : undefined;
const results = previous?.results || [], blocked = previous?.blocked || [], requests = previous?.requests || [];
let errors = [], statusHTML, customState = 'loaded';
const fixture = await (await context.request.get('http://localhost:4320/fixture')).json();
if (!fixture.isolated || fixture.api !== api) throw new Error('Local isolated fixture required');
// This existing loopback-only control clears only the disposable test database's
// request budget between serial verification runs, never a production limiter.
await context.request.post('http://localhost:4320/qa-reset-limits');
async function login(application) {
  const headers = { 'X-Foundry-App': application };
  const session = await (await context.request.get(`${api}/auth/session`, { headers })).json();
  const response = await context.request.post(`${api}/auth/login`, { headers: { ...headers, 'X-CSRF-Token': session.csrfToken }, data: { email: fixture.users[0].email, password: fixture.users[0].password } });
  if (!response.ok()) { await browser.close(); throw new Error(`Isolated ${application} login ${response.status()}`); }
}
await login('alloy'); await login('foundry');
const home = {};
for (const scope of ['hubs', 'direct']) {
  const response = await context.request.get(`${api}/alloy/navigation?scope=${scope}`, { headers: { 'X-Foundry-App': 'alloy' } });
  if (!response.ok()) { await browser.close(); throw new Error(`Local navigation ${response.status()}`); }
  const data = await response.json();
  home.communities = [...(home.communities || []), ...(data.communities || [])];
  home.conversations = [...(home.conversations || []), ...(data.conversations || [])];
}
fs.writeFileSync(`${output}/local-home-shape.json`, JSON.stringify({ keys: Object.keys(home), communities: home.communities?.map(x => ({ id: x.id, name: x.name })), conversations: home.conversations?.map(x => ({ id: x.id, subject: x.subject, communityId: x.communityId })) }, null, 2));
await context.route('**/*', async route => {
  const request = route.request(), url = new URL(request.url());
  try {
  const virtual = ['joinfoundry.xyz', 'alloy.joinfoundry.xyz', 'admin.joinfoundry.xyz', 'portfolio.route-audit.test', 'status.joinfoundry.xyz'].includes(url.hostname);
  if (url.hostname === 'status.joinfoundry.xyz' && request.resourceType() === 'document') return route.fulfill({ contentType: 'text/html', body: statusHTML });
  if (virtual) return route.fulfill({ response: await context.request.get(local + url.pathname + url.search) });
  if (!['localhost', '127.0.0.1'].includes(url.hostname)) {
    blocked.push({ method: request.method(), url: url.origin + url.pathname });
    return route.abort('blockedbyclient');
  }
  if (url.pathname.startsWith('/api/')) {
    requests.push({ method: request.method(), path: url.pathname });
    const cors = { 'Access-Control-Allow-Origin': request.headers().origin || '*', 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Headers': 'content-type,x-foundry-app,x-csrf-token', 'Access-Control-Allow-Methods': 'GET,HEAD,OPTIONS,POST' };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    if (url.pathname.includes('/portfolio-host/')) {
      if (customState === 'unavailable') return route.fulfill({ status: 404, headers: cors, json: { error: { code: 'NOT_FOUND', message: 'Explicit local unavailable-portfolio fixture.' } } });
      return route.fulfill({ headers: cors, json: {
        profile: { id: 'local-public-profile', name: 'Local Portfolio Author', headline: 'Independent maker', portfolio: [{ id: 'local-work', title: 'A Local Work Sample', description: 'Isolated public portfolio rendering fixture.', url: 'https://example.invalid/work' }], disciplines: [], skills: [] },
        portfolio: { id: 'local-portfolio', title: 'Selected Work', summary: 'A local work-led portfolio fixture.', description: 'Read-only browser verification.', theme: 'editorial', selectedWorkIds: ['local-work'], sections: [], published: true },
      } });
    }
    const application = request.headers()['x-foundry-app'] || 'foundry';
    const localUiEntry = ['/api/alloy/communities/entry', '/api/alloy/reconcile', '/api/auth/identity/reconcile', '/api/catalog/projects', '/api/catalog/people'].includes(url.pathname);
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method()) && !url.pathname.endsWith('/search') && !localUiEntry) return route.fulfill({ status: 503, headers: cors, json: { error: { code: 'UNAVAILABLE', message: 'The read-only host audit does not perform mutations.' } } });
    const headers = { 'X-Foundry-App': application, 'Content-Type': 'application/json' };
    if (localUiEntry) headers['X-CSRF-Token'] = (await (await context.request.get(`${api}/auth/session`, { headers })).json()).csrfToken;
    const response = await context.request.fetch(api + url.pathname.replace(/^\/api/, '') + url.search, { method: request.method(), headers, data: request.postData() || undefined });
    return route.fulfill({ response, headers: { ...response.headers(), ...cors } });
  }
  return route.continue();
  } catch {
    // A navigation can cancel an in-flight local request. Preserve that failure
    // as evidence without dumping request cookies into the verification log.
    requests.push({ method: request.method(), path: url.pathname, failure: 'Local request cancelled or unavailable' });
    await route.abort('failed').catch(() => {});
  }
});
const page = await context.newPage();
page.on('pageerror', error => errors.push(error.message));
async function inspect(host, pattern, path, state = 'local-authenticated') {
  errors = [];
  try {
    await page.goto(`https://${host}${path}`, { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.locator('h1, .alloy-conversation, [role="alert"]').first().waitFor({ timeout: 6000 }).catch(() => {});
    await page.waitForTimeout(500);
    const data = await page.evaluate(() => ({ heading: [...document.querySelectorAll('h1')].map(x => x.textContent), alerts: [...document.querySelectorAll('[role="alert"]')].map(x => x.textContent), busy: [...document.querySelectorAll('[role="status"]')].map(x => x.textContent), overflow: document.documentElement.scrollWidth > innerWidth + 1, finalPath: location.pathname + location.search, text: document.body.innerText.slice(-2500), alloyShell: !!document.querySelector('.alloy-layout'), adminShell: !!document.querySelector('.admin-application'), customPortfolio: !!document.querySelector('.custom-portfolio-root') }));
    const screenshot = `${String(results.length).padStart(3, '0')}-${page.viewportSize().width}.png`;
    await page.screenshot({ path: `${output}/${screenshot}`, fullPage: true });
    results.push({ host, pattern, path, state, width: page.viewportSize().width, ...data, errors, screenshot });
    console.log(host, path, data.heading.join('|'), data.overflow ? 'OVERFLOW' : '', errors.join('|'));
  } catch (error) { results.push({ host, pattern, path, state, error: error.message }); }
  fs.writeFileSync(`${output}/results.json`, JSON.stringify({ generatedAt: new Date().toISOString(), results, blocked, requests }, null, 2));
}
let server;
try {
  const inventory = JSON.parse(fs.readFileSync('artifacts/redesign-corrections/route-inventory.json', 'utf8'));
  const hub = home.communities?.[0], conversation = home.conversations?.find(x => !x.communityId && x.service !== 'flux') || home.conversations?.[0];
  if (dynamicOnly && (!hub || !conversation)) throw new Error('Seed the existing isolated qa-direct-fixture before a dynamic followup');
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    if (foundryOnly) {
      for (const route of inventory.foundry.filter(x => !x.path.includes(':') && !x.path.includes('*') && !x.path.startsWith('/alloy') && x.path !== '/preview')) {
        if (results.some(x => x.pattern === route.path && x.width === width && !x.error)) continue;
        await inspect('joinfoundry.xyz', route.path, route.path, 'real-isolated-foundry-http-session');
      }
      continue;
    }
    if (dynamicOnly) {
      await inspect('alloy.joinfoundry.xyz', '/messages/:conversationId', `/messages/${conversation.id}`, 'real-isolated-conversation');
      for (const suffix of ['', '?view=board', '?view=resources', '/settings', ...['members', 'roles', 'invitations', 'rooms', 'ownership'].map(x => `/settings/${x}`)]) await inspect('alloy.joinfoundry.xyz', '/communities/:communityId/*', `/communities/${hub.id}${suffix}`, 'real-isolated-hub');
      for (const path of ['/communities', '/settings/security']) await inspect('alloy.joinfoundry.xyz', path, path, 'real-isolated-ui-entry');
      continue;
    }
    for (const route of inventory.alloy) {
      const params = { conversationId: conversation?.id, communityId: hub?.id, section: 'members' };
      const missing = [];
      const path = route.path.replace(/:([A-Za-z]+)/g, (_, name) => params[name] || (missing.push(name), `local-unavailable-${name}`)).replace('*', 'local-unavailable');
      await inspect('alloy.joinfoundry.xyz', route.path, path, missing.length ? 'missing-dynamic-fixture' : 'local-authenticated');
    }
    for (const route of inventory.alloyHost.filter(x => x.path !== '/*')) await inspect('alloy.joinfoundry.xyz', route.path, route.path, 'local-authenticated-auth-route');
    for (const route of inventory.adminHost) await inspect('admin.joinfoundry.xyz', route.path, route.path.replace(':courseId', 'local-unavailable-course').replace('*', 'local-unavailable'), 'real-nonadministrator-permission-boundary');
    await inspect('portfolio.route-audit.test', '/', '/', 'explicit-public-portfolio-response-fixture');
    customState = 'unavailable'; await inspect('portfolio.route-audit.test', '/', '/', 'explicit-unavailable-response-fixture'); customState = 'loaded';
  }
  if (!dynamicOnly && !foundryOnly) {
  server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  const { statusPage, overviewHTML, incidentHTML } = await server.ssrLoadModule('/worker/status-view.ts');
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    statusHTML = statusPage(overviewHTML(undefined, undefined, true));
    await inspect('status.joinfoundry.xyz', '/', '/', 'actual-status-renderer-unknown-no-history');
    statusHTML = statusPage('<h1>Incident History</h1><p>No incidents are available.</p>', 'incidents');
    await inspect('status.joinfoundry.xyz', '/incidents', '/incidents', 'renderer-shell-only-not-worker-route');
    const incident = { id: 'incident-00000000-0000-4000-8000-000000000001', title: 'Isolated Service Interruption', components: ['foundry'], state: 'resolved', revision: 1, createdAt: '2026-11-01T01:00:00Z', updatedAt: '2026-11-01T02:00:00Z', updates: [{ at: '2026-11-01T02:00:00Z', state: 'resolved', body: 'The local status fixture is resolved.' }] };
    statusHTML = statusPage(incidentHTML(incident, true), 'incidents');
    await inspect('status.joinfoundry.xyz', '/incidents/:id', `/incidents/${incident.id}`, 'actual-incident-renderer-explicit-local-fixture');
  }
  }
} finally {
  fs.writeFileSync(`${output}/results.json`, JSON.stringify({ generatedAt: new Date().toISOString(), results, blocked, requests }, null, 2));
  await browser.close(); if (server) await server.close();
}