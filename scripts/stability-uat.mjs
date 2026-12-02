// TC-063–070: real browser UAT with separate servers and a disposable SQLite DB.
// Set NOTEFLOW_PLAYWRIGHT to an existing Playwright module when not installed locally.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { createServer as createNetServer } from 'node:net';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { createServer as createViteServer } from 'vite';
import Database from 'better-sqlite3';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.NOTEFLOW_PLAYWRIGHT || 'playwright');
const root = fileURLToPath(new URL('../', import.meta.url));
const runId = new Date().toISOString().replace(/[:.]/g, '-');
const output = join(root, 'docs', 'stability-evidence', runId);
const isolated = await mkdtemp(join(tmpdir(), 'noteflow-uat-'));
const databasePath = join(isolated, 'stability.db');
await mkdir(output, { recursive: true });
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const freePort = async () => {
  const server = createNetServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  await new Promise((resolve) => server.close(resolve));
  return port;
};
const backendPort = await freePort(),
  frontendPort = await freePort();
const backendUrl = `http://127.0.0.1:${backendPort}`,
  frontendUrl = `http://127.0.0.1:${frontendPort}`;
const events = [],
  network = [],
  consoleEntries = [],
  pageErrors = [],
  cycles = [],
  cases = [];
let currentCase = 'setup',
  expectedFailure = null,
  backend,
  vite,
  browser,
  context,
  page,
  readDb;
const pendingResponses = new Set();
const event = (type, detail) =>
  events.push({ at: new Date().toISOString(), case: currentCase, type, detail });
async function normalHealth() {
  const results = {};
  for (const url of ['http://localhost:3000/api/health', 'http://localhost:5173']) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
      results[url] = response.status;
    } catch (error) {
      results[url] = error.message;
    }
  }
  return results;
}
const normalBefore = await normalHealth();
async function startBackend() {
  backend = spawn(process.execPath, ['server/src/server.js'], {
    cwd: root,
    env: { ...process.env, PORT: String(backendPort), DATABASE_PATH: databasePath },
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const processHandle = backend;
  processHandle.stdout.on('data', (bytes) => event('backend-stdout', bytes.toString()));
  processHandle.stderr.on('data', (bytes) => event('backend-stderr', bytes.toString()));
  processHandle.on('exit', (code, signal) =>
    event('backend-exit', { pid: processHandle.pid, code, signal }),
  );
  event('backend-start', { pid: processHandle.pid, backendUrl, databasePath });
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    if (processHandle.exitCode !== null)
      throw new Error(`Backend exited: ${processHandle.exitCode}`);
    try {
      const response = await fetch(`${backendUrl}/api/health`, {
        signal: AbortSignal.timeout(1000),
      });
      if (response.ok) {
        event('backend-ready', { pid: processHandle.pid });
        return;
      }
    } catch {
      /* not yet listening */
    }
    await pause(100);
  }
  throw new Error('Isolated backend did not become ready');
}
async function stopBackend() {
  if (!backend || backend.exitCode !== null) return;
  const exited = once(backend, 'exit');
  event('backend-stop-request', { pid: backend.pid, signal: 'SIGTERM' });
  backend.kill('SIGTERM');
  await Promise.race([
    exited,
    pause(10000).then(() => {
      if (backend.exitCode === null) throw new Error('Backend did not stop');
    }),
  ]);
}
function attach(target, name) {
  target.on('console', (message) =>
    consoleEntries.push({
      at: new Date().toISOString(),
      case: currentCase,
      tab: name,
      type: message.type(),
      text: message.text(),
      simulation: expectedFailure,
    }),
  );
  target.on('pageerror', (error) =>
    pageErrors.push({
      at: new Date().toISOString(),
      case: currentCase,
      tab: name,
      message: error.message,
      stack: error.stack,
    }),
  );
  target.on('requestfailed', (request) =>
    network.push({
      at: new Date().toISOString(),
      case: currentCase,
      tab: name,
      method: request.method(),
      url: request.url(),
      failure: request.failure(),
      simulation: expectedFailure,
    }),
  );
  target.on('response', (response) => {
    if (!response.url().includes('/api/')) return;
    const caseId = currentCase,
      simulation = expectedFailure;
    const capture = (async () => {
      const request = response.request();
      let body;
      try {
        body = response.status() === 204 ? null : await response.text();
      } catch (error) {
        body = { unavailable: error.message };
      }
      network.push({
        at: new Date().toISOString(),
        case: caseId,
        tab: name,
        method: request.method(),
        url: response.url(),
        status: response.status(),
        requestBody: request.postData(),
        body,
        simulation,
        timing: request.timing(),
      });
    })();
    pendingResponses.add(capture);
    capture.finally(() => pendingResponses.delete(capture));
  });
}
async function screenshot(name, target = page) {
  await target.screenshot({
    path: join(output, `${name}.png`),
    fullPage: !(await target.getByRole('dialog').count()),
  });
}
const rows = () => readDb.prepare('SELECT * FROM notes ORDER BY id').all();
const getByTitle = (title) => readDb.prepare('SELECT * FROM notes WHERE title = ?').all(title);
const waitList = async (target) => {
  await target.waitForFunction(
    () => !document.querySelector('.skeleton-grid') && !document.querySelector('.editor-dialog'),
  );
};
async function createNote(target, title, content, category = 'Work') {
  await target.getByRole('button', { name: 'New note', exact: true }).click();
  await target.getByRole('textbox', { name: 'Note title (required)' }).fill(title);
  await target.getByRole('textbox', { name: 'Note content', exact: true }).fill(content);
  await target.getByRole('combobox', { name: 'Filed under' }).selectOption(category);
  const response = target.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/notes' && r.request().method() === 'POST',
  );
  await target.getByRole('button', { name: 'Save note', exact: true }).click();
  assert.equal((await response).status(), 201);
  await target.getByRole('dialog').waitFor({ state: 'hidden' });
  await waitList(target);
  assert.equal(getByTitle(title).length, 1);
  assert.equal(getByTitle(title)[0].content, content);
  return getByTitle(title)[0];
}
async function editOpen(target, title, content) {
  await target.getByRole('textbox', { name: 'Note title (required)' }).fill(title);
  await target.getByRole('textbox', { name: 'Note content', exact: true }).fill(content);
  const response = target.waitForResponse(
    (r) => r.url().includes('/api/notes/') && r.request().method() === 'PUT',
  );
  await target.getByRole('button', { name: 'Save note', exact: true }).click();
  assert.equal((await response).status(), 200);
  await target.getByRole('dialog').waitFor({ state: 'hidden' });
  await waitList(target);
  assert.equal(getByTitle(title)[0].content, content);
}
async function deleteNote(target, title) {
  await target.getByRole('button', { name: `Delete ${title}`, exact: true }).click();
  const response = target.waitForResponse(
    (r) => r.request().method() === 'DELETE' && r.url().includes('/api/notes/'),
  );
  await target.getByRole('button', { name: 'Delete note', exact: true }).click();
  assert.equal((await response).status(), 204);
  await target.getByRole('alertdialog').waitFor({ state: 'hidden' });
  await waitList(target);
  assert.equal(getByTitle(title).length, 0);
}
async function run(id, fn) {
  currentCase = id;
  const start = performance.now();
  try {
    const actual = await fn();
    cases.push({ id, status: 'PASS', actual, durationMs: Math.round(performance.now() - start) });
    console.log(`${id} PASS ${JSON.stringify(actual)}`);
  } catch (error) {
    cases.push({
      id,
      status: 'FAIL',
      actual: error.message,
      stack: error.stack,
      durationMs: Math.round(performance.now() - start),
    });
    console.error(`${id} FAIL ${error.stack}`);
    try {
      await screenshot(`${id}-failure`);
    } catch {}
  } finally {
    expectedFailure = null;
    await persist();
  }
}
async function persist(extra = {}) {
  await Promise.allSettled([...pendingResponses]);
  await Promise.all([
    writeFile(
      join(output, 'results.json'),
      JSON.stringify(
        {
          runId,
          databasePath,
          backendUrl,
          frontendUrl,
          node: process.version,
          browser: browser?.version(),
          cases,
          cycles,
          pageErrors,
          normalBefore,
          ...extra,
        },
        null,
        2,
      ),
    ),
    writeFile(join(output, 'api-responses.json'), JSON.stringify(network, null, 2)),
    writeFile(join(output, 'console.json'), JSON.stringify(consoleEntries, null, 2)),
    writeFile(join(output, 'service-events.json'), JSON.stringify(events, null, 2)),
  ]);
}
try {
  await startBackend();
  readDb = new Database(databasePath, { readonly: true });
  assert.equal(rows().length, 0, 'Isolated database must start empty');
  // Tailwind resolves its config/content relative to cwd, as in npm run dev -w client.
  process.chdir(join(root, 'client'));
  vite = await createViteServer({
    root: join(root, 'client'),
    configFile: join(root, 'client', 'vite.config.js'),
    clearScreen: false,
    server: {
      host: '127.0.0.1',
      port: frontendPort,
      strictPort: true,
      proxy: { '/api': { target: backendUrl, changeOrigin: true } },
    },
  });
  await vite.listen();
  event('frontend-start', { frontendUrl });
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    colorScheme: 'light',
    reducedMotion: 'reduce',
  });
  page = await context.newPage();
  page.setDefaultTimeout(12000);
  attach(page, 'A');
  await page.goto(frontendUrl);
  await waitList(page);
  const sentinel = await createNote(
    page,
    'UAT persistence sentinel',
    'Keep this exact content through restarts and 50 cycles.\nUnicode: café, 中文, ✓.',
    'Personal',
  );
  await screenshot('setup-isolated-workspace');

  await run('TC-063', async () => {
    expectedFailure = 'intentional backend outage';
    await stopBackend();
    await page.getByRole('combobox', { name: 'Sort notes' }).selectOption('newest');
    await page.getByRole('heading', { name: 'Your notes couldn’t load' }).waitFor();
    assert.equal(
      await page.getByRole('button', { name: 'New note', exact: true }).isEnabled(),
      true,
    );
    const message = await page.locator('.error-state').innerText();
    await screenshot('TC-063-backend-stopped');
    assert.equal(pageErrors.length, 0);
    return {
      message,
      frontendResponsive: true,
      backendExited: backend.exitCode !== null || backend.signalCode !== null,
      exitCode: backend.exitCode,
      signalCode: backend.signalCode,
      noteCountInDatabase: rows().length,
    };
  });
  await run('TC-064', async () => {
    await startBackend();
    await page.getByRole('button', { name: 'Try again', exact: true }).click();
    await waitList(page);
    await page.getByRole('button', { name: `Open ${sentinel.title}`, exact: true }).waitFor();
    const recovered = await createNote(
      page,
      'UAT recovery sentinel',
      'Created successfully after backend restart.',
      'Ideas',
    );
    await screenshot('TC-064-backend-recovered');
    return {
      reloadSucceeded: true,
      createdAfterRestart: recovered.id,
      existingContentPreserved: getByTitle(sentinel.title)[0].content === sentinel.content,
    };
  });
  await run('TC-065', async () => {
    const title = 'UAT retry preserved title',
      content = 'Unsaved content must survive a failed POST.\nSecond line, café, 中文.';
    await page.getByRole('button', { name: 'New note', exact: true }).click();
    await page.getByRole('textbox', { name: 'Note title (required)' }).fill(title);
    await page.getByRole('textbox', { name: 'Note content', exact: true }).fill(content);
    const failSave = async (route) =>
      route.request().method() === 'POST'
        ? route.fulfill({
            status: 503,
            contentType: 'application/json',
            body: JSON.stringify({
              success: false,
              message: 'Simulated UAT API outage. Please try again.',
            }),
          })
        : route.continue();
    await page.route('**/api/notes', failSave);
    expectedFailure = 'intentional intercepted save 503';
    await page.getByRole('button', { name: 'Save note', exact: true }).click();
    await page.locator('#form-error').waitFor();
    assert.equal(
      await page.getByRole('textbox', { name: 'Note title (required)' }).inputValue(),
      title,
    );
    assert.equal(
      await page.getByRole('textbox', { name: 'Note content', exact: true }).inputValue(),
      content,
    );
    assert.equal(getByTitle(title).length, 0);
    await screenshot('TC-065-save-failure-preserves-draft');
    await page.unroute('**/api/notes', failSave);
    expectedFailure = null;
    const response = page.waitForResponse(
      (r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/notes',
    );
    await page.getByRole('button', { name: 'Save note', exact: true }).click();
    assert.equal((await response).status(), 201);
    await waitList(page);
    assert.equal(getByTitle(title).length, 1);
    assert.equal(getByTitle(title)[0].content, content);
    await screenshot('TC-065-retry-saved');
    return {
      titlePreserved: true,
      contentPreserved: true,
      failedSaveRows: 0,
      retryRows: 1,
      retryStatus: 201,
    };
  });
  await run('TC-066', async () => {
    const before = rows();
    const pidBefore = backend.pid;
    await stopBackend();
    await startBackend();
    await page.reload();
    await waitList(page);
    const after = rows();
    assert.deepEqual(after, before);
    assert.notEqual(backend.pid, pidBefore);
    await page.getByRole('button', { name: `Open ${sentinel.title}`, exact: true }).click();
    assert.equal(
      await page.getByRole('textbox', { name: 'Note content', exact: true }).inputValue(),
      sentinel.content,
    );
    await screenshot('TC-066-persisted-content-after-restart');
    await page.getByRole('button', { name: 'Close editor', exact: true }).click();
    await waitList(page);
    await writeFile(
      join(output, 'TC-066-database-snapshots.json'),
      JSON.stringify(
        {
          before,
          after,
          pidBefore,
          pidAfter: backend.pid,
          integrity: readDb.pragma('integrity_check'),
        },
        null,
        2,
      ),
    );
    return {
      identicalRows: before.length,
      pidBefore,
      pidAfter: backend.pid,
      sameDatabasePath: databasePath,
      sqliteIntegrity: readDb.pragma('integrity_check'),
    };
  });
  await run('TC-067', async () => {
    const tabB = await context.newPage();
    tabB.setDefaultTimeout(12000);
    attach(tabB, 'B');
    try {
      await tabB.goto(frontendUrl);
      await waitList(tabB);
      await Promise.all([
        createNote(page, 'UAT tab A note', 'Independent write A'),
        createNote(tabB, 'UAT tab B note', 'Independent write B'),
      ]);
      assert.equal(getByTitle('UAT tab A note').length, 1);
      assert.equal(getByTitle('UAT tab B note').length, 1);
      await Promise.all([page.reload(), tabB.reload()]);
      await Promise.all([waitList(page), waitList(tabB)]);
      await Promise.all([
        page.getByRole('button', { name: 'Open UAT tab A note', exact: true }).click(),
        tabB.getByRole('button', { name: 'Open UAT tab A note', exact: true }).click(),
      ]);
      await editOpen(page, 'UAT tab A note', 'First writer A');
      await editOpen(tabB, 'UAT tab A note', 'Last writer B');
      assert.equal(getByTitle('UAT tab A note')[0].content, 'Last writer B');
      await screenshot('TC-067-tab-A', page);
      await screenshot('TC-067-tab-B', tabB);
      await page.reload();
      await waitList(page);
      await deleteNote(page, 'UAT tab A note');
      await deleteNote(tabB, 'UAT tab B note');
      assert.equal(getByTitle(sentinel.title)[0].content, sentinel.content);
      assert.equal(pageErrors.length, 0);
      return {
        simultaneousCreates: 2,
        uniqueRows: true,
        bothTabsFunctional: true,
        sameNoteBehavior:
          'Last completed save wins (existing documented behavior); no merge/conflict detection or live refresh',
        sentinelPreserved: true,
      };
    } finally {
      await tabB.close();
    }
  });
  await run('TC-069', async () => {
    await page.reload();
    await waitList(page);
    const baseline = rows();
    const ids = new Set();
    const began = performance.now();
    // Keep the real 300 requests/minute limiter enabled. Each cycle sends ~9 requests.
    for (let i = 1; i <= 50; i++) {
      const start = performance.now();
      const title = `UAT stress ${String(i).padStart(2, '0')}`,
        editedTitle = `${title} edited`;
      const created = await createNote(
        page,
        title,
        `Cycle ${i}: original text.\nUnicode café 中文.`,
        categoriesForCycle(i),
      );
      assert.equal(ids.has(created.id), false, 'Duplicate generated note id');
      ids.add(created.id);
      assert.equal(rows().length, baseline.length + 1);
      await page.getByRole('button', { name: `Open ${title}`, exact: true }).click();
      await editOpen(page, editedTitle, `Cycle ${i}: edited text.\nExactly preserved.`);
      assert.equal(getByTitle(title).length, 0);
      assert.equal(getByTitle(editedTitle).length, 1);
      await deleteNote(page, editedTitle);
      assert.deepEqual(rows(), baseline, `Unexpected persistent data change after cycle ${i}`);
      const elapsedMs = Math.round(performance.now() - start);
      cycles.push({
        cycle: i,
        createdId: created.id,
        activeMs: elapsedMs,
        rowCountAfterDelete: rows().length,
        sentinelRowsIdentical: true,
      });
      if ([1, 25, 50].includes(i)) await screenshot(`TC-069-cycle-${String(i).padStart(2, '0')}`);
      if (i % 10 === 0) {
        console.log(`TC-069 progress ${i}/50; last cycle ${elapsedMs}ms`);
        await persist();
      }
      await pause(Math.max(0, 3000 - (performance.now() - start)));
    }
    const median = (values) => {
      const sorted = [...values].sort((a, b) => a - b);
      return (
        (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.ceil((sorted.length - 1) / 2)]) /
        2
      );
    };
    const firstTenMedianMs = median(cycles.slice(0, 10).map((c) => c.activeMs)),
      lastTenMedianMs = median(cycles.slice(-10).map((c) => c.activeMs));
    const limitMs = Math.max(firstTenMedianMs * 2, firstTenMedianMs + 500);
    assert.ok(lastTenMedianMs <= limitMs, `Timing degradation: ${lastTenMedianMs} > ${limitMs}`);
    assert.deepEqual(readDb.pragma('integrity_check'), [{ integrity_check: 'ok' }]);
    assert.equal(pageErrors.length, 0);
    assert.equal(network.filter((r) => r.case === 'TC-069' && r.status >= 400).length, 0);
    return {
      completedCycles: cycles.length,
      operations: 150,
      uniqueIds: ids.size,
      unchangedSentinelRows: baseline.length,
      firstTenMedianMs,
      lastTenMedianMs,
      degradationThresholdMs: limitMs,
      elapsedMs: Math.round(performance.now() - began),
      pacingMsPerCycle: 3000,
      integrity: 'ok',
    };
  });
  await run('TC-070', async () => {
    const notice = await page.locator('.demo-notice').innerText();
    assert.match(notice, /shared demo/i);
    assert.match(notice, /anyone with access can read, change, or delete notes/i);
    assert.match(notice, /sensitive information/i);
    await page.locator('.demo-notice').scrollIntoViewIfNeeded();
    await screenshot('TC-070-notice-desktop');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.demo-notice').scrollIntoViewIfNeeded();
    assert.equal(await page.locator('.demo-notice').isVisible(), true);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
      false,
    );
    await screenshot('TC-070-notice-mobile');
    await page.setViewportSize({ width: 1440, height: 1000 });
    return { notice, desktopVisible: true, mobileVisible: true, mobileOverflow: false };
  });
  await run('TC-068', async () => {
    await Promise.allSettled([...pendingResponses]);
    const expectedConsoleErrors = consoleEntries.filter((e) => e.type === 'error' && e.simulation);
    const unexpectedConsoleErrors = consoleEntries.filter(
      (e) => e.type === 'error' && !e.simulation,
    );
    assert.deepEqual(pageErrors, []);
    assert.deepEqual(unexpectedConsoleErrors, []);
    return {
      pageErrors: pageErrors.length,
      unexpectedConsoleErrors: unexpectedConsoleErrors.length,
      expectedSimulationConsoleErrors: expectedConsoleErrors.length,
      scope: 'Both tabs; normal CRUD, restarts, failure recovery and all 50 cycles',
    };
  });
} catch (error) {
  event('harness-error', error.stack);
  console.error(error.stack);
} finally {
  currentCase = 'cleanup';
  if (browser) await browser.close().catch((error) => event('cleanup-error', error.message));
  if (vite) await vite.close().catch((error) => event('cleanup-error', error.message));
  if (backend) await stopBackend().catch((error) => event('cleanup-error', error.message));
  if (readDb) readDb.close();
  for (let number = 63; number <= 70; number++) {
    const id = `TC-${String(number).padStart(3, '0')}`;
    if (!cases.some((test) => test.id === id))
      cases.push({
        id,
        status: 'BLOCKED',
        actual: 'Harness could not reach this case; inspect service-events.json.',
      });
  }
  const normalAfter = await normalHealth();
  await persist({
    normalAfter,
    cleanup:
      'Isolated browser, frontend and backend stopped; isolated SQLite retained in temporary directory for evidence. Normal manual-test services were never stopped.',
  });
  console.log(`EVIDENCE ${output}`);
  console.log(`SUMMARY ${JSON.stringify(cases.map(({ id, status }) => ({ id, status })))}`);
  process.exitCode = cases.some((test) => test.status !== 'PASS') ? 1 : 0;
}
function categoriesForCycle(i) {
  return ['Personal', 'Work', 'Study', 'Ideas', 'Uncategorized'][i % 5];
}
