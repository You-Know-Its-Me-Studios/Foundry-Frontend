import { test, expect, type BrowserContext } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const output = fileURLToPath(new URL('../../artifacts/courses/screenshots/', import.meta.url));
mkdirSync(output, { recursive: true });
const api = 'http://localhost:4439/api', controls = 'http://localhost:4440';
async function fixture(context: BrowserContext) { const response = await context.request.post(`${controls}/course`); expect(response.ok(), await response.text()).toBe(true); return response.json(); }
async function login(context: BrowserContext, key: 'creator' | 'learner' | 'other') {
  const token = (await (await context.request.get(`${api}/auth/session`)).json()).csrfToken;
  const result = await context.request.post(`${api}/auth/login`, { headers: { 'X-CSRF-Token': token }, data: { email: `${key}@course.test`, password: 'Course browser isolated password 2026!' } });
  expect(result.ok(), await result.text()).toBe(true);
}
async function counts(context: BrowserContext, courseId: string) { return (await context.request.get(`${controls}/counts?courseId=${courseId}`)).json(); }
for (const width of [390, 1440]) test(`public lesson, enrollment, quiz, media, completion and review at ${width}`, async ({ page, context }) => {
  const f = await fixture(context); await page.setViewportSize({ width, height: 900 });
  await page.goto(`/learning/courses/${f.id}`); await expect(page.getByRole('heading', { name: 'A Small Verified Program', exact: true })).toBeVisible(); await expect(page.locator('.course-difficulty')).toHaveText('Beginner');
  expect((await context.request.get(`${api}/courses/${f.id}/lessons/${f.data.lessons[1].id}`)).status()).toBe(404);
  expect((await context.request.get(`${api}/courses/${f.id}/files/${f.videoId}/content`)).status()).toBe(404);
  await page.screenshot({ path: `${output}overview-${width}.png`, fullPage: true });
  await page.getByRole('link', { name: 'Read the Free Lesson' }).click(); await expect(page.getByRole('heading', { name: 'Write Your First Program', exact: true })).toBeVisible();
  const quiz = page.locator('.course-quiz'); await quiz.getByLabel('Nothing', { exact: true }).check(); await quiz.getByRole('button', { name: 'Check Answer' }).click(); await expect(quiz.getByText('Not quite. Try again.')).toBeVisible(); await expect(quiz.getByText('The console prints the supplied string.')).toHaveCount(0);
  await quiz.getByLabel('Hello, Foundry', { exact: true }).check(); await quiz.getByRole('button', { name: 'Check Answer' }).click(); await expect(quiz.getByText('The console prints the supplied string.')).toBeVisible();
  expect((await counts(context, f.id)).courseEnrollments).toBe(0);
  await login(context, 'learner'); await page.goto(`/learning/courses/${f.id}`); await page.getByRole('button', { name: 'Start Free Course' }).click(); await expect(page.getByRole('link', { name: 'Start Learning' })).toBeVisible(); await page.getByRole('link', { name: 'Start Learning' }).click(); await expect(page.getByRole('heading', { name: 'Write Your First Program', exact: true })).toBeVisible();
  await page.getByRole('textbox', { name: 'Your Submission', exact: true }).fill('I changed the greeting and compared the output with Hello, Learner.'); await page.getByRole('button', { name: 'Submit Exercise' }).click(); await expect(page.getByText('Round 1', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Report a Lesson Problem', exact: true }).click(); const report = page.getByRole('dialog', { name: 'Report a Lesson Problem', exact: true }); await report.getByLabel('Problem', { exact: true }).selectOption('inaccurate-steps'); await report.getByRole('textbox', { name: 'Details', exact: true }).fill('The terminal example should include the filename used to run the program.'); await report.getByRole('button', { name: 'Send to Creator' }).click(); await expect(report.getByText('Sent to the Creator', { exact: true })).toBeVisible(); await report.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: 'Mark Complete & Continue', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Verify the Result', exact: true })).toBeVisible(); await expect(page.getByText('1 of 2 lessons complete', { exact: true })).toBeVisible();
  const video = page.locator('video'); await expect(video).toBeVisible(); await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.readyState)).toBeGreaterThanOrEqual(1); await video.evaluate((element: HTMLVideoElement) => element.play()); await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Mark Complete & Continue', exact: true }).click(); await expect(page).toHaveURL(new RegExp(`/tests/${f.data.assessments[1].id}`));
  await page.goto(`/learning/courses/${f.id}/tests/${f.data.assessments[1].id}?version=1`); await page.getByRole('button', { name: 'Start Test', exact: true }).click(); await page.getByLabel('Hello, Foundry', { exact: true }).check(); await page.reload(); await expect(page.getByLabel('Hello, Foundry', { exact: true })).toBeChecked(); await page.getByRole('button', { name: 'Submit Test', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Passed', exact: true })).toBeVisible();
  await page.goto(`/learning/courses/${f.id}/lessons/${f.data.lessons[1].id}?version=1`); await expect(page.getByRole('heading', { name: 'Course Completed', exact: true })).toBeVisible(); await expect(page.getByText('2 of 2 lessons complete', { exact: true })).toBeVisible(); await expect(page.getByRole('button', { name: 'Mark Incomplete' })).toBeVisible();
  await page.screenshot({ path: `${output}lesson-${width}.png`, fullPage: true });
  const showOnProfile = page.getByLabel('Show this completed course on my profile', { exact: true }); await showOnProfile.check(); await expect(showOnProfile).toBeEnabled(); await expect.poll(async () => (await (await context.request.get(`${api}/courses/${f.id}/progress?version=1`)).json()).showOnProfile).toBe(true);
  await page.goto(`/learning/courses/${f.id}`); await page.getByRole('button', { name: 'Write a Review', exact: true }).click(); await page.getByRole('radio', { name: '4 stars', exact: true }).press('Space'); await page.getByRole('textbox', { name: 'Review', exact: true }).fill('The worked example made the expected result clear.'); await page.getByRole('button', { name: 'Save Review' }).click(); await expect(page.getByText('The worked example made the expected result clear.')).toBeVisible();
  await page.goto('/workspace/learning/courses'); await expect(page.getByRole('heading', { name: 'Completed', exact: true })).toBeVisible();
  const current = await counts(context, f.id); expect(current).toMatchObject({ courseEnrollments: 1, courseProgress: 1, courseAttempts: 1, courseReviews: 1, courseExerciseSubmissions: 1, courseLessonProblems: 1 });
  const size = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, viewport: innerWidth })); expect(size.scroll).toBeLessThanOrEqual(size.viewport + 1);
});
test('creator draft preview does not record learner state; saves preserve published version', async ({ page, context }) => {
  const f = await fixture(context); await login(context, 'creator'); await page.goto(`/workspace/courses/${f.id}/edit`);
  await expect(page.getByRole('textbox', { name: 'Course Title', exact: true })).toHaveValue('A Small Verified Program');
  await page.getByRole('textbox', { name: 'Course Title', exact: true }).fill('Unpublished Course Improvement'); await page.getByRole('button', { name: 'Save Draft', exact: true }).click(); await expect(page.getByText('Course Draft Saved!', { exact: true })).toBeVisible();
  const publicBefore = await (await context.request.get(`${api}/courses/${f.id}`)).json(); expect(publicBefore.details.title).toBe('A Small Verified Program');
  await page.getByRole('link', { name: 'Preview as Learner', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Unpublished Course Improvement', exact: true })).toBeVisible(); await page.getByRole('link', { name: 'Preview First Lesson', exact: true }).click(); await expect(page.getByRole('button', { name: /^Mark (Lesson Complete|Complete & Continue)$/ })).toHaveCount(0);
  await page.goto(`/workspace/courses/${f.id}/preview/tests/${f.data.assessments[1].id}`); await page.getByLabel('Hello, Foundry', { exact: true }).check(); await page.getByRole('button', { name: 'Submit Preview', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Passed', exact: true })).toBeVisible();
  expect(await counts(context, f.id)).toMatchObject({ courseEnrollments: 0, courseProgress: 0, courseAttempts: 0 });
  await page.screenshot({ path: `${output}creator-preview.png`, fullPage: true });
  await page.getByRole('link', { name: 'Back to Editor', exact: true }).click(); await page.getByRole('button', { name: '1. Course Details & Pricing', exact: true }).click(); await page.getByRole('textbox', { name: 'What Changed', exact: true }).fill('Clarified the course title while preserving the original lesson content.'); await page.getByRole('button', { name: 'Publish Changes', exact: true }).click(); await expect(page.getByRole('heading', { name: 'Unpublished Course Improvement', exact: true })).toBeVisible();
  const after = await (await context.request.get(`${api}/courses/${f.id}`)).json(); expect(after.version).toBe(2); expect(after.details.title).toBe('Unpublished Course Improvement'); expect((await (await context.request.get(`${api}/courses/${f.id}?version=1`)).json()).details.title).toBe('A Small Verified Program');
});
