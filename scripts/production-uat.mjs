// Real production UI checks. Mutates only uniquely prefixed notes created by this run.
// Retains one persistence sentinel for a subsequent verified Railway restart/redeployment.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.NOTEFLOW_PLAYWRIGHT || 'playwright');
const base = 'https://noteflow-server-production.up.railway.app';
const run = new Date().toISOString().replace(/[:.]/g, '-');
const prefix = `NF-PROD-UAT-${run}`;
const directory = fileURLToPath(new URL(`../docs/production-evidence/${run}/`, import.meta.url));
await mkdir(directory, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  colorScheme: 'light',
  reducedMotion: 'reduce',
});
const page = await context.newPage();
page.setDefaultTimeout(20000);
const consoleLog = [],
  api = [],
  pageErrors = [],
  checks = [],
  owned = new Map();
const pending = new Set();
let sentinel;
page.on('console', (entry) => consoleLog.push({ type: entry.type(), text: entry.text() }));
page.on('pageerror', (error) => pageErrors.push(error.message));
page.on('requestfailed', (request) =>
  api.push({ method: request.method(), url: request.url(), failure: request.failure() }),
);
page.on('response', (response) => {
  if (!response.url().includes('/api/')) return;
  const capture = (async () => {
    const request = response.request();
    const record = {
      at: new Date().toISOString(),
      method: request.method(),
      url: response.url(),
      status: response.status(),
    };
    try {
      const json = response.status() === 204 ? null : await response.json();
      if (Array.isArray(json?.data))
        record.body = {
          success: json.success,
          matchingTestNotes: json.data.filter((note) => note.title.startsWith(prefix)),
          otherNoteCount: json.data.filter((note) => !note.title.startsWith(prefix)).length,
        };
      else if (json?.data?.title && !json.data.title.startsWith(prefix))
        record.body = { redacted: 'Non-test note content omitted' };
      else record.body = json;
    } catch {
      record.body = 'Non-JSON or unavailable response';
    }
    api.push(record);
  })();
  pending.add(capture);
  capture.finally(() => pending.delete(capture));
});
const titleField = () => page.getByRole('textbox', { name: 'Note title (required)' });
const contentField = () => page.getByRole('textbox', { name: 'Note content', exact: true });
async function search(value, count) {
  await page.getByRole('searchbox', { name: 'Search notes' }).fill(value);
  await page.waitForFunction(
    (n) =>
      !document.querySelector('.skeleton-grid') &&
      document.querySelectorAll('.note-card').length === n,
    count,
  );
}
async function create(label, content, category) {
  const title = `${prefix} ${label}`;
  await page.getByRole('button', { name: 'New note', exact: true }).click();
  await titleField().fill(title);
  await contentField().fill(content);
  await page.getByRole('combobox', { name: 'Filed under' }).selectOption(category);
  const response = page.waitForResponse(
    (r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/notes',
  );
  await page.getByRole('button', { name: 'Save note', exact: true }).click();
  const saved = await response;
  assert.equal(saved.status(), 201);
  const { data } = await saved.json();
  owned.set(data.id, data);
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: `Open ${title}`, exact: true }).waitFor();
  return data;
}
async function remove(note) {
  assert.ok(
    owned.has(note.id) && note.title.startsWith(prefix),
    'Refuse to delete a non-owned note',
  );
  await page.getByRole('button', { name: `Delete ${note.title}`, exact: true }).click();
  assert.equal(await page.getByRole('alertdialog').count(), 1);
  const response = page.waitForResponse(
    (r) =>
      r.request().method() === 'DELETE' && new URL(r.url()).pathname === `/api/notes/${note.id}`,
  );
  await page.getByRole('button', { name: 'Delete note', exact: true }).click();
  assert.equal((await response).status(), 204);
  owned.delete(note.id);
  await page.getByRole('alertdialog').waitFor({ state: 'hidden' });
  await page
    .getByRole('button', { name: `Open ${note.title}`, exact: true })
    .waitFor({ state: 'hidden' });
}
async function shot(name) {
  await page.screenshot({ path: `${directory}/${name}.png`, fullPage: false });
}
try {
  const health = await context.request.get(`${base}/api/health`);
  assert.equal(health.status(), 200);
  assert.equal((await health.json()).data.status, 'ok');
  const initial = await context.request.get(`${base}/api/notes`);
  assert.equal(initial.status(), 200);
  const initialIds = (await initial.json()).data.map((note) => note.id);
  await writeFile(
    `${directory}/baseline.json`,
    JSON.stringify(
      { existingIdsOnly: initialIds, reason: 'No pre-existing note content is retained.' },
      null,
      2,
    ),
  );
  const navigation = await page.goto(base);
  assert.equal(navigation.status(), 200);
  await search(prefix, 0);
  checks.push({
    name: 'Public HTTPS page and health',
    status: 'PASS',
    httpStatus: 200,
    certificateValidation: 'Enabled',
  });
  const a = await create(
    'Alpha',
    `${prefix} needle — original multiline content.\nUnicode café 中文.`,
    'Work',
  );
  const z = await create(
    'Zulu',
    'Temporary production test note; safe to remove by this run.',
    'Personal',
  );
  const m = await create(
    'Middle',
    'Temporary production test for categories and sorting.',
    'Ideas',
  );
  await page.getByRole('button', { name: `Open ${a.title}`, exact: true }).click();
  assert.equal(await titleField().inputValue(), a.title);
  assert.equal(await contentField().inputValue(), a.content);
  const editedTitle = `${a.title} edited`,
    editedContent = `${prefix} needle — edited text.\nExact preservation: café 中文 ✓.`;
  await titleField().fill(editedTitle);
  await contentField().fill(editedContent);
  await page.getByRole('combobox', { name: 'Filed under' }).selectOption('Study');
  const update = page.waitForResponse(
    (r) => r.request().method() === 'PUT' && new URL(r.url()).pathname === `/api/notes/${a.id}`,
  );
  await page.getByRole('button', { name: 'Save note', exact: true }).click();
  const updated = await update;
  assert.equal(updated.status(), 200);
  const edited = (await updated.json()).data;
  owned.set(a.id, edited);
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  assert.equal(edited.title, editedTitle);
  assert.equal(edited.content, editedContent);
  assert.equal(edited.category, 'Study');
  checks.push({
    name: 'Create, read, update',
    status: 'PASS',
    createdIds: [a.id, z.id, m.id],
    updatedId: a.id,
  });
  await search(`${prefix} needle`, 1);
  await shot('content-search');
  await search(prefix, 3);
  await page
    .getByRole('navigation')
    .getByRole('button', { name: /^Study \d/ })
    .click();
  await page.waitForFunction(
    () =>
      !document.querySelector('.skeleton-grid') &&
      document.querySelectorAll('.note-card').length === 1,
  );
  assert.equal(await page.locator('.note-body h2').innerText(), editedTitle);
  await shot('category-filter');
  await page
    .getByRole('navigation')
    .getByRole('button', { name: /^All Notes \d/ })
    .click();
  await page.waitForFunction(
    () =>
      !document.querySelector('.skeleton-grid') &&
      document.querySelectorAll('.note-card').length === 3,
  );
  await page.getByRole('button', { name: `Favorite: ${z.title}`, exact: true }).click();
  await page.getByRole('button', { name: `Remove favorite: ${z.title}`, exact: true }).waitFor();
  await page
    .getByRole('navigation')
    .getByRole('button', { name: /^Favorites \d/ })
    .click();
  await page.waitForFunction(
    () =>
      !document.querySelector('.skeleton-grid') &&
      document.querySelectorAll('.note-card').length === 1,
  );
  assert.equal(await page.locator('.note-body h2').innerText(), z.title);
  await shot('favorites');
  await page.getByRole('button', { name: `Remove favorite: ${z.title}`, exact: true }).click();
  await page.waitForFunction(
    () =>
      !document.querySelector('.skeleton-grid') &&
      document.querySelectorAll('.note-card').length === 0,
  );
  await page
    .getByRole('navigation')
    .getByRole('button', { name: /^All Notes \d/ })
    .click();
  await page.waitForFunction(
    () =>
      !document.querySelector('.skeleton-grid') &&
      document.querySelectorAll('.note-card').length === 3,
  );
  checks.push({
    name: 'Title/content search, category, favorite and unfavorite filters',
    status: 'PASS',
  });
  const orders = {
    'title-asc': [editedTitle, m.title, z.title],
    'title-desc': [z.title, m.title, editedTitle],
    oldest: [editedTitle, z.title, m.title],
    newest: [m.title, z.title, editedTitle],
  };
  for (const [sort, expected] of Object.entries(orders)) {
    const response = page.waitForResponse(
      (r) => r.request().method() === 'GET' && new URL(r.url()).searchParams.get('sort') === sort,
    );
    await page.getByRole('combobox', { name: 'Sort notes' }).selectOption(sort);
    assert.equal((await response).status(), 200);
    await page.waitForFunction(() => !document.querySelector('.skeleton-grid'));
    assert.deepEqual(await page.locator('.note-body h2').allTextContents(), expected);
  }
  // The most recent mutation was unfavoriting Zulu; updated sorting must place it first.
  const updatedSort = page.waitForResponse(
    (r) => new URL(r.url()).searchParams.get('sort') === 'updated',
  );
  await page.getByRole('combobox', { name: 'Sort notes' }).selectOption('updated');
  await updatedSort;
  await page.waitForFunction(() => !document.querySelector('.skeleton-grid'));
  assert.equal((await page.locator('.note-body h2').allTextContents())[0], z.title);
  checks.push({ name: 'All five sort orders', status: 'PASS' });
  await shot('desktop-light');
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await shot('desktop-dark');
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await page.getByRole('button', { name: 'List view', exact: true }).click();
  await shot('list-view');
  await page.getByRole('button', { name: 'Grid view', exact: true }).click();
  for (const [width, height] of [
    [768, 1024],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
      false,
    );
    await page.getByRole('button', { name: 'Open navigation' }).click();
    assert.equal(await page.locator('main').evaluate((el) => el.inert), true);
    await page.getByRole('button', { name: 'Close navigation' }).click();
    await shot(`responsive-${width}`);
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  checks.push({
    name: 'Light/dark, list/grid, tablet/mobile overflow and navigation',
    status: 'PASS',
    viewports: ['1440x1000', '768x1024', '390x844'],
  });
  await page.getByRole('button', { name: `Delete ${m.title}`, exact: true }).click();
  await page.getByRole('button', { name: 'Keep note', exact: true }).click();
  assert.equal(await page.getByRole('button', { name: `Open ${m.title}`, exact: true }).count(), 1);
  for (const note of [edited, z, m]) await remove(note);
  checks.push({
    name: 'Delete confirmation, cancel, confirmed deletion',
    status: 'PASS',
    deletedIds: [a.id, z.id, m.id],
  });
  sentinel = await create(
    'Persistence sentinel',
    `Production persistence proof for ${run}.\nKeep through one verified Railway restart, then remove only this test note.`,
    'Uncategorized',
  );
  await shot('persistence-sentinel-before-restart');
  const finalList = (await (await context.request.get(`${base}/api/notes`)).json()).data;
  assert.ok(
    initialIds.every((id) => finalList.some((note) => note.id === id)),
    'A pre-existing ID disappeared; investigate concurrent changes',
  );
  assert.equal(finalList.filter((note) => note.title.startsWith(prefix)).length, 1);
  await Promise.allSettled([...pending]);
  assert.deepEqual(pageErrors, []);
  assert.deepEqual(
    consoleLog.filter((entry) => entry.type === 'error'),
    [],
  );
  assert.equal(api.filter((entry) => entry.status >= 400).length, 0);
  checks.push({
    name: 'Browser console and API responses',
    status: 'PASS',
    pageErrors: 0,
    unexpectedConsoleErrors: 0,
    apiErrors: 0,
  });
  checks.push({
    name: 'Pre-existing note safety',
    status: 'PASS',
    existingIdsPreserved: initialIds.length,
  });
} catch (error) {
  checks.push({ name: 'Execution failure', status: 'FAIL', message: error.message });
  console.error(error.stack);
  process.exitCode = 1;
} finally {
  await Promise.allSettled([...pending]);
  const results = {
    run,
    base,
    prefix,
    browser: browser.version(),
    checks,
    sentinel: sentinel || null,
    remainingOwnedNotes: [...owned.values()],
    persistenceStatus: 'BLOCKED pending confirmed Railway restart/redeployment',
  };
  await writeFile(`${directory}/results.json`, JSON.stringify(results, null, 2));
  await writeFile(`${directory}/api-responses.json`, JSON.stringify(api, null, 2));
  await writeFile(`${directory}/console.json`, JSON.stringify({ consoleLog, pageErrors }, null, 2));
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
}
