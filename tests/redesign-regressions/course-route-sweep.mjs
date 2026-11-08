import { chromium, expect } from '@playwright/test';
import fs from 'node:fs';
const output = 'artifacts/redesign-corrections/course-sweep';
fs.mkdirSync(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext();
const api = 'http://localhost:4439/api', base = 'http://localhost:5189';
const results = [], blocked = [];
await context.routeWebSocket('**/*', socket => socket.close());
await context.route('**/*', route => {
  if (['localhost', '127.0.0.1'].includes(new URL(route.request().url()).hostname)) return route.continue();
  blocked.push(new URL(route.request().url()).origin); return route.abort('blockedbyclient');
});
const page = await context.newPage();
let errors = [];
page.on('pageerror', error => errors.push(error.message));
async function login(key) {
  const session = await (await context.request.get(`${api}/auth/session`)).json();
  const response = await context.request.post(`${api}/auth/login`, { headers: { 'X-CSRF-Token': session.csrfToken }, data: { email: `${key}@course.test`, password: 'Course browser isolated password 2026!' } });
  expect(response.ok(), `Local ${key} login`).toBe(true);
}
async function inspect(path, selector, state) {
  errors = [];
  await page.goto(base + path);
  await expect(page.locator(selector).first()).toBeVisible();
  await expect(page.getByText('Checking sign-in…', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Opening Test...', { exact: true })).toHaveCount(0);
  await expect(page.locator('.content-skeleton:visible')).toHaveCount(0);
  await expect.poll(async () => (await page.locator('body').innerText()).match(/Loading (Course|Learning Activity|Content)/)).toBeNull();
  await page.evaluate(() => document.fonts.ready);
  const geometry = await page.evaluate(() => ({ heading: [...document.querySelectorAll('h1')].map(x => x.textContent), overflow: document.documentElement.scrollWidth > innerWidth + 1, alerts: [...document.querySelectorAll('[role="alert"]')].map(x => x.textContent), text: document.body.innerText.slice(-2600) }));
  const screenshot = `${String(results.length).padStart(2, '0')}-${page.viewportSize().width}.png`;
  await page.screenshot({ path: `${output}/${screenshot}`, fullPage: true });
  results.push({ path, state, width: page.viewportSize().width, ...geometry, errors, screenshot });
  fs.writeFileSync(`${output}/results.json`, JSON.stringify({ generatedAt: new Date().toISOString(), results, blocked }, null, 2));
  expect(geometry.overflow, path).toBe(false);
  expect(errors, path).toEqual([]);
}
try {
  const boundary = await (await context.request.get('http://localhost:4440/fixture')).json();
  expect(boundary.isolated).toBe(true);
  const response = await context.request.post('http://localhost:4440/course');
  expect(response.ok(), 'Create isolated course fixture').toBe(true);
  const fixture = await response.json();
  const id = fixture.id, lesson = fixture.data.lessons[0].id, assessment = fixture.data.assessments.find(x => x.kind === 'test').id;
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await inspect(`/learning/courses/${id}`, '.learning-overview, .course-overview, h1', 'anonymous-public-overview');
    await inspect(`/learning/courses/${id}/lessons/${lesson}`, '.course-content', 'anonymous-free-lesson');
    await expect(page.getByRole('link', { name: 'Sign In to Enroll' })).toBeVisible();
  }
  await login('learner');
  await page.goto(`${base}/learning/courses/${id}`);
  await page.getByRole('button', { name: 'Enroll Free', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Start Learning', exact: true })).toBeVisible();
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await inspect(`/learning/courses/${id}/lessons/${lesson}?version=1`, '.course-content', 'enrolled-lesson');
    await inspect(`/learning/courses/${id}/tests/${assessment}?version=1`, '.learning-assessment-page', 'enrolled-assessment-ready');
    await expect(page.getByRole('button', { name: 'Start Test', exact: true })).toBeVisible();
    await inspect('/workspace/learning/courses', 'h1', 'enrolled-library');
  }
  await page.goto(`${base}/learning/courses/${id}/lessons/${lesson}?version=1`);
  await page.getByRole('button', { name: 'Mark Complete & Continue', exact: true }).click();
  await expect.poll(async () => (await (await context.request.get(`${api}/courses/${id}/progress?version=1`)).json()).lessonIds).toContain(lesson);
  await page.goto(`${base}/learning/courses/${id}/tests/${assessment}?version=1`);
  await page.getByRole('button', { name: 'Start Test', exact: true }).click();
  await page.getByLabel('Hello, Foundry', { exact: true }).check();
  await page.reload();
  await expect(page.getByLabel('Hello, Foundry', { exact: true })).toBeChecked();
  await expect(page.getByRole('button', { name: 'Submit Test', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Submit Test', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Passed', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Passed', exact: true })).toBeVisible();
  results.push({ state: 'learner-progress-and-assessment-persist-after-reload', passed: true });
  await login('creator');
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const suffix of ['', '/dashboard', '/edit', '/preview', `/preview/lessons/${lesson}`, `/preview/tests/${assessment}`]) {
      await inspect(`/workspace/courses/${id}${suffix}`, suffix === '/edit' ? 'input' : 'h1', 'actual-course-owner');
      if (suffix === '/edit') await expect(page.getByRole('textbox', { name: 'Course title, required to publish', exact: true })).toHaveValue('A Small Verified Program');
    }
  }
  console.log(`Verified ${results.length} course route/state observations and persisted learner progress/assessment.`);
} catch (error) {
  const text = await page.locator('body').innerText().catch(() => 'Page closed');
  await page.screenshot({ path: `${output}/failure.png`, fullPage: true }).catch(() => {});
  results.push({ failure: error.message, text });
  console.error(error.message);
  process.exitCode = 1;
} finally {
  fs.writeFileSync(`${output}/results.json`, JSON.stringify({ generatedAt: new Date().toISOString(), results, blocked }, null, 2));
  await browser.close();
}