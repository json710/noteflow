// Prepare a real UI sentinel, then verify it after Railway reports a distinct successful deployment.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.NOTEFLOW_PLAYWRIGHT || 'playwright');
const base = 'https://noteflow-server-production.up.railway.app';
const github = 'https://api.github.com/repos/json710/noteflow';
const directory = fileURLToPath(new URL('../docs/production-evidence/', import.meta.url));
await mkdir(directory, { recursive: true });
const mode = process.argv[2];
assert.ok(
  ['prepare', 'verify'].includes(mode),
  'Use prepare or verify <exact-redeployment-commit-SHA>',
);
async function get(url) {
  const response = await fetch(url);
  assert.equal(response.status, 200, `${url}: ${response.status}`);
  return response.json();
}
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  colorScheme: 'light',
  reducedMotion: 'reduce',
});
const page = await context.newPage();
page.setDefaultTimeout(20000);
try {
  if (mode === 'prepare') {
    const deployments = await get(`${github}/deployments?per_page=5`);
    const prior = deployments.find((item) => item.environment === 'shimmering-caring / production');
    assert.ok(prior);
    const statuses = await get(prior.statuses_url);
    assert.ok(statuses.some((s) => s.state === 'success'));
    const prefix = `NF-PERSIST-${new Date().toISOString().replace(/[:.]/g, '-')}`;
    const title = `${prefix} temporary persistence proof`;
    const content =
      'This temporary note must survive the next Railway deployment.\nExact Unicode content: café 中文 ✓.\nRemove only this note after verification.';
    await page.goto(base);
    await page.getByRole('searchbox', { name: 'Search notes' }).fill(prefix);
    await page.getByRole('button', { name: 'New note', exact: true }).click();
    await page.getByRole('textbox', { name: 'Note title (required)' }).fill(title);
    await page.getByRole('textbox', { name: 'Note content', exact: true }).fill(content);
    await page.getByRole('combobox', { name: 'Filed under' }).selectOption('Uncategorized');
    const save = page.waitForResponse(
      (r) => r.request().method() === 'POST' && new URL(r.url()).pathname === '/api/notes',
    );
    await page.getByRole('button', { name: 'Save note', exact: true }).click();
    const response = await save;
    assert.equal(response.status(), 201);
    const note = (await response.json()).data;
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    await page.getByRole('button', { name: `Open ${title}`, exact: true }).waitFor();
    await page.screenshot({ path: `${directory}/persistence-before.png` });
    const evidence = {
      at: new Date().toISOString(),
      base,
      prefix,
      note,
      priorDeployment: {
        id: prior.id,
        sha: prior.sha,
        environment: prior.environment,
        created_at: prior.created_at,
        statuses: statuses.map((s) => ({
          id: s.id,
          state: s.state,
          created_at: s.created_at,
          creator: s.creator?.login,
        })),
      },
    };
    await writeFile(`${directory}/persistence-before.json`, JSON.stringify(evidence, null, 2));
    console.log(JSON.stringify(evidence, null, 2));
  } else {
    const sha = process.argv[3];
    assert.match(sha, /^[a-f0-9]{40}$/);
    const before = JSON.parse(await readFile(`${directory}/persistence-before.json`, 'utf8'));
    const deployments = await get(`${github}/deployments?sha=${sha}&per_page=10`);
    const deployment = deployments.find(
      (d) =>
        d.sha === sha &&
        d.environment === before.priorDeployment.environment &&
        d.id !== before.priorDeployment.id,
    );
    assert.ok(deployment, 'No distinct Railway deployment found for the required SHA');
    assert.ok(
      Date.parse(deployment.created_at) > Date.parse(before.note.created_at),
      'Deployment must follow sentinel creation',
    );
    const statuses = await get(deployment.statuses_url);
    assert.equal(statuses[0]?.state, 'success', 'Newest deployment status must be success');
    assert.equal(statuses[0]?.creator?.login, 'railway-app[bot]');
    const service = await get(`${github}/commits/${sha}/status`);
    assert.ok(
      service.statuses.some(
        (s) => s.context === 'shimmering-caring - noteflow-server' && s.state === 'success',
      ),
    );
    const note = await get(`${base}/api/notes/${before.note.id}`);
    assert.deepEqual(note.data, before.note);
    await page.goto(base);
    await page.getByRole('searchbox', { name: 'Search notes' }).fill(before.prefix);
    await page.getByRole('button', { name: `Open ${before.note.title}`, exact: true }).click();
    assert.equal(
      await page.getByRole('textbox', { name: 'Note title (required)' }).inputValue(),
      before.note.title,
    );
    assert.equal(
      await page.getByRole('textbox', { name: 'Note content', exact: true }).inputValue(),
      before.note.content,
    );
    await page.screenshot({ path: `${directory}/persistence-after-redeploy.png` });
    await page.getByRole('button', { name: 'Close editor', exact: true }).click();
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    await page.getByRole('button', { name: `Delete ${before.note.title}`, exact: true }).click();
    const deletion = page.waitForResponse(
      (r) =>
        r.request().method() === 'DELETE' &&
        new URL(r.url()).pathname === `/api/notes/${before.note.id}`,
    );
    await page.getByRole('button', { name: 'Delete note', exact: true }).click();
    assert.equal((await deletion).status(), 204);
    await page.getByRole('alertdialog').waitFor({ state: 'hidden' });
    assert.equal((await fetch(`${base}/api/notes/${before.note.id}`)).status, 404);
    const remaining = await get(`${base}/api/notes?search=${encodeURIComponent(before.prefix)}`);
    assert.equal(remaining.data.length, 0);
    const evidence = {
      at: new Date().toISOString(),
      result: 'PASS',
      method:
        'Actual browser-created sentinel checked after distinct Railway deployment reported successful by railway-app[bot]',
      before: before.note,
      after: note.data,
      priorDeployment: before.priorDeployment,
      deployment: {
        id: deployment.id,
        sha: deployment.sha,
        environment: deployment.environment,
        created_at: deployment.created_at,
        statuses: statuses.map((s) => ({
          id: s.id,
          state: s.state,
          created_at: s.created_at,
          creator: s.creator?.login,
        })),
      },
      serviceStatuses: service.statuses.map((s) => ({
        context: s.context,
        state: s.state,
        target_url: s.target_url,
      })),
      cleanup: {
        id: before.note.id,
        deleteStatus: 204,
        subsequentReadStatus: 404,
        remainingOwnedNotes: 0,
      },
      limitations: [
        'Detailed Railway logs and mounted filesystem inspection were not accessible; this verifies observed note persistence across an independently reported redeployment.',
      ],
    };
    await writeFile(`${directory}/persistence-after.json`, JSON.stringify(evidence, null, 2));
    console.log(JSON.stringify(evidence, null, 2));
  }
} finally {
  await browser.close();
}
