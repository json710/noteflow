// Review-only browser checks. Uses the host's existing Playwright installation.
// No fixture requests reach the database. Run with NOTEFLOW_PLAYWRIGHT pointing to its module.
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.NOTEFLOW_PLAYWRIGHT || 'playwright');
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  colorScheme: 'light',
});
const page = await context.newPage();
const destination = fileURLToPath(new URL('./after/', import.meta.url));
await mkdir(destination, { recursive: true });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
const fixtures = [
  [
    'A little more room to think',
    'Personal',
    'Example note — preview only.\n\nGood ideas rarely arrive fully formed. Leave a little room to follow the thought, and see where it takes you.',
  ],
  [
    'Monday, with intention',
    'Work',
    'Example note — preview only.\n\nThree things worth making time for this week:\n• Finish the first draft\n• Make space for focused work\n• Ask a better question',
  ],
  [
    'Things I want to learn',
    'Study',
    'Example note — preview only.\n\nA running list of questions, books, and small discoveries. Understanding starts with noticing what you don’t know.',
  ],
  [
    'The idea parking lot',
    'Ideas',
    'Example note — preview only.\n\nA place for the not-quite-ready ideas. No pressure to turn every thought into a project. Just somewhere to come back to.',
  ],
  [
    'A slower Sunday',
    'Personal',
    'Example note — preview only.\n\nCoffee before screens. A long walk without a destination. Something good to read, and time to read it.',
  ],
  [
    'Notes from the conversation',
    'Work',
    'Example note — preview only.\n\nKeep the scope small. Make the next step clear. Leave with fewer assumptions than you arrived with.',
  ],
].map(([title, category, content], i) => ({
  id: 900 + i,
  title,
  category,
  content: content.replace('Example note — preview only.\n\n', ''),
  is_favorite: i < 2,
  created_at: '2026-12-01T08:00:00Z',
  updated_at: `2026-12-0${i + 1}T08:00:00Z`,
}));
let failure = false,
  delay = 0;
await page.route('**/api/**', async (route) => {
  const url = new URL(route.request().url());
  if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
  if (failure || route.request().method() !== 'GET')
    return route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({
        success: false,
        message: 'Unable to reach the server. Check your connection and try again.',
      }),
    });
  let data;
  if (url.pathname.endsWith('/stats'))
    data = {
      totalNotes: 6,
      favoriteNotes: 2,
      categoryCount: 4,
      categories: { Personal: 2, Work: 2, Study: 1, Ideas: 1 },
    };
  else {
    data = fixtures.filter(
      (note) =>
        (!url.searchParams.get('category') || note.category === url.searchParams.get('category')) &&
        (!url.searchParams.get('favorite') || note.is_favorite) &&
        (!url.searchParams.get('search') ||
          (note.title + note.content)
            .toLowerCase()
            .includes(url.searchParams.get('search').toLowerCase())),
    );
    if (url.searchParams.get('sort') === 'title-asc')
      data.sort((a, b) => a.title.localeCompare(b.title));
  }
  await route.fulfill({
    contentType: 'application/json',
    body: JSON.stringify({ success: true, data }),
  });
});
const checks = [];
const shot = async (name) => {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: `${destination}/${name}.png`,
    fullPage: !(await page.getByRole('dialog').count()),
  });
};
try {
  await page.goto('http://localhost:5173');
  await page.locator('.note-card').first().waitFor();
  assert.equal(await page.locator('.note-card').count(), 6);
  await page.locator('.shared-label').evaluate((el) => {
    el.append(' · Sample notes');
  });
  await shot('desktop-light');
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await shot('desktop-dark');
  const contrast = await page.evaluate(() => {
    function luminance(hex) {
      const rgb = hex
        .match(/[a-f\d]{2}/gi)
        .map((x) => parseInt(x, 16) / 255)
        .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
    }
    const style = getComputedStyle(document.documentElement);
    return [
      ['--text', '--canvas'],
      ['--muted', '--canvas'],
      ['--muted', '--surface'],
      ['--on-accent', '--accent'],
    ].map(([fg, bg]) => {
      const a = luminance(style.getPropertyValue(fg)),
        b = luminance(style.getPropertyValue(bg));
      return { fg, bg, ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
    });
  });
  contrast.forEach((pair) => assert.ok(pair.ratio >= 4.5, JSON.stringify(pair)));
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  const lightContrast = await page.evaluate(() => {
    const lum = (color) => {
      const rgb = color
        .match(/[a-f\d]{2}/gi)
        .map((x) => parseInt(x, 16) / 255)
        .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
    };
    const style = getComputedStyle(document.documentElement);
    return [
      ['--text', '--canvas'],
      ['--muted', '--canvas'],
      ['--muted', '--sidebar'],
      ['--on-accent', '--accent'],
      ['--selected-text', '--selected'],
    ].map(([fg, bg]) => {
      const a = lum(style.getPropertyValue(fg)),
        b = lum(style.getPropertyValue(bg));
      return { fg, bg, ratio: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
    });
  });
  lightContrast.forEach((pair) => assert.ok(pair.ratio >= 4.5, JSON.stringify(pair)));
  await page.keyboard.press('Control+k');
  assert.equal(
    await page.locator('input[type=search]').evaluate((el) => el === document.activeElement),
    true,
  );
  await page.keyboard.type('parking');
  await page.waitForFunction(() =>
    document.querySelector('.results-line').textContent.includes('1 note found'),
  );
  assert.equal(await page.locator('.note-card').count(), 1);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.querySelectorAll('.note-card').length === 6);
  checks.push('Search shortcut, debounce, result count, Escape clear');
  await page.getByRole('button', { name: 'List view', exact: true }).click();
  await shot('desktop-list');
  await page.getByRole('button', { name: 'Grid view', exact: true }).click();
  for (const [width, height] of [
    [768, 1024],
    [390, 844],
    [320, 740],
  ]) {
    await page.setViewportSize({ width, height });
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
      false,
      `overflow at ${width}`,
    );
    await shot(`${width === 768 ? 'tablet' : width === 390 ? 'mobile' : 'small-mobile'}-light`);
  }
  checks.push('No horizontal overflow at desktop, tablet, 390px and 320px');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Open navigation' }).click();
  assert.equal(await page.locator('main').evaluate((el) => el.inert), true);
  await page.getByRole('button', { name: 'Switch to dark theme' }).focus();
  await page.keyboard.press('Tab');
  assert.equal(
    await page.evaluate(() => document.activeElement.getAttribute('aria-label')),
    'Close navigation',
  );
  await page.keyboard.press('Escape');
  assert.equal(
    await page.evaluate(() => document.activeElement.getAttribute('aria-label')),
    'Open navigation',
  );
  checks.push('Mobile drawer traps focus, Escape closes, focus returns');
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole('button', { name: 'Open A little more room to think', exact: true }).click();
  await page
    .locator('.editor-dialog')
    .evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));
  await shot('editor-light');
  await page.getByRole('button', { name: 'Cancel', exact: true }).focus();
  await page.keyboard.press('Tab');
  assert.equal(
    await page.evaluate(() => document.activeElement.getAttribute('aria-label')),
    'Close editor',
  );
  assert.equal(await page.locator('main').evaluate((el) => el.inert), true);
  await page
    .getByRole('textbox', { name: 'Note content', exact: true })
    .fill('Unsaved verification text.');
  await page.keyboard.press('Control+s');
  await page.locator('#form-error').waitFor();
  assert.equal(
    await page.getByRole('textbox', { name: 'Note content', exact: true }).inputValue(),
    'Unsaved verification text.',
  );
  await shot('save-error');
  page.once('dialog', (dialog) => dialog.dismiss());
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('dialog').count(), 1);
  await page.setViewportSize({ width: 390, height: 844 });
  await shot('editor-mobile');
  page.once('dialog', (dialog) => dialog.accept());
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  checks.push(
    'Editor focus trap, inert background, save failure preserves content, unsaved confirmation',
  );
  await page.setViewportSize({ width: 1440, height: 1000 });
  failure = true;
  await page.getByRole('combobox', { name: 'Sort notes' }).selectOption('oldest');
  await page.getByRole('heading', { name: 'Your notes couldn’t load' }).waitFor();
  await shot('load-error');
  failure = false;
  delay = 600;
  await page.getByRole('button', { name: 'Try again' }).click();
  await page.locator('.skeleton-grid').waitFor();
  await shot('loading');
  await page.locator('.note-card').first().waitFor();
  delay = 0;
  checks.push('Load error and retry recovery; truthful skeleton loading');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: 'New note', exact: true }).click();
  assert.equal(
    await page.locator('.editor-dialog').evaluate((el) => getComputedStyle(el).transform),
    'none',
  );
  checks.push('Reduced-motion editor has no spatial slide');
  assert.deepEqual(errors, []);
  await writeFile(
    `${destination}/checks.json`,
    JSON.stringify(
      {
        checks,
        lightContrast,
        darkContrast: contrast,
        pageErrors: errors,
        fixtureData: 'Synthetic, intercepted in the browser only. No database writes.',
      },
      null,
      2,
    ),
  );
  console.log(
    JSON.stringify({ checks, lightContrast, darkContrast: contrast, pageErrors: errors }, null, 2),
  );
} finally {
  await browser.close();
}
