// Deletes only notes in a supplied production-UAT ownership manifest.
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.NOTEFLOW_PLAYWRIGHT || 'playwright');
const manifestPath = process.argv[2];
if (!manifestPath) throw new Error('Pass the results.json from the specific production UAT run.');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
assert.equal(manifest.base, 'https://noteflow-server-production.up.railway.app');
assert.ok(manifest.prefix.startsWith('NF-PROD-UAT-'));
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const deleted = [];
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    colorScheme: 'light',
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  await page.goto(manifest.base);
  await page.getByRole('searchbox', { name: 'Search notes' }).fill(manifest.prefix);
  for (const note of manifest.remainingOwnedNotes) {
    assert.ok(note.title.startsWith(manifest.prefix));
    const response = await context.request.get(`${manifest.base}/api/notes/${note.id}`);
    if (response.status() === 404) {
      deleted.push({ id: note.id, result: 'Already absent; no DELETE sent' });
      continue;
    }
    assert.equal(response.status(), 200);
    const current = (await response.json()).data;
    assert.equal(current.title, note.title, 'Stop: owned note title changed');
    assert.equal(current.content, note.content, 'Stop: owned note content changed');
    await page.getByRole('button', { name: `Delete ${note.title}`, exact: true }).click();
    const deletion = page.waitForResponse(
      (r) =>
        r.request().method() === 'DELETE' && new URL(r.url()).pathname === `/api/notes/${note.id}`,
    );
    await page.getByRole('button', { name: 'Delete note', exact: true }).click();
    assert.equal((await deletion).status(), 204);
    await page.getByRole('alertdialog').waitFor({ state: 'hidden' });
    assert.equal(
      (await context.request.get(`${manifest.base}/api/notes/${note.id}`)).status(),
      404,
    );
    deleted.push({
      id: note.id,
      result: 'Deleted through UI confirmation; HTTP 204 then verified 404',
    });
  }
  await page.waitForFunction(
    () =>
      !document.querySelector('.skeleton-grid') &&
      document.querySelectorAll('.note-card').length === 0,
  );
  await page.screenshot({ path: join(dirname(manifestPath), 'cleanup-no-test-notes.png') });
  const all = (await (await context.request.get(`${manifest.base}/api/notes`)).json()).data;
  assert.equal(all.filter((note) => note.title.startsWith(manifest.prefix)).length, 0);
  const baseline = JSON.parse(await readFile(join(dirname(manifestPath), 'baseline.json'), 'utf8'));
  assert.ok(baseline.existingIdsOnly.every((id) => all.some((note) => note.id === id)));
  const result = {
    at: new Date().toISOString(),
    deleted,
    remainingTestNotes: 0,
    existingIdsPreserved: baseline.existingIdsOnly.length,
    persistenceVerification:
      'BLOCKED: no Railway restart or redeployment event could be verified. Sentinel removed to leave no test data.',
  };
  await writeFile(join(dirname(manifestPath), 'cleanup.json'), JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result, null, 2));
} finally {
  await browser.close();
}
