// Screenshots of the real UI with synthetic data, isolated from the normal database.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdir } from 'node:fs/promises';
import { createServer } from 'vite';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.NOTEFLOW_PLAYWRIGHT || 'playwright');
const destination = fileURLToPath(new URL('../docs/screenshots/', import.meta.url));
await mkdir(destination, { recursive: true });
const samples = [
  [
    'A little more room to think',
    'Personal',
    'Good ideas rarely arrive fully formed. Leave a little room to follow the thought, and see where it takes you.\n\nA place to notice things worth remembering.',
  ],
  [
    'Monday, with intention',
    'Work',
    'Three things worth making time for this week:\n\n• Finish the first draft\n• Make space for focused work\n• Ask a better question',
  ],
  [
    'Things I want to learn',
    'Study',
    'A running list of questions, books, and small discoveries.\n\nUnderstanding starts with noticing what you don’t know.',
  ],
  [
    'The idea parking lot',
    'Ideas',
    'A place for the not-quite-ready ideas. No pressure to turn every thought into a project. Just somewhere to come back to.',
  ],
  [
    'A slower Sunday',
    'Personal',
    'Coffee before screens. A long walk without a destination. Something good to read, and time to read it.',
  ],
  [
    'Notes from the conversation',
    'Work',
    'Keep the scope small. Make the next step clear. Leave with fewer assumptions than you arrived with.\n\nNext: turn the conversation into a first draft.',
  ],
].map(([title, category, content], index) => ({
  id: index + 1,
  title,
  category,
  content,
  is_favorite: index < 2,
  created_at: `2026-11-${29 - index}T08:00:00Z`,
  updated_at: `2026-11-${29 - index}T08:00:00Z`,
}));
let preview;
let previewUrl = process.env.NOTEFLOW_PREVIEW_URL;
if (!previewUrl) {
  const clientRoot = fileURLToPath(new URL('../client/', import.meta.url));
  process.chdir(clientRoot);
  preview = await createServer({
    root: clientRoot,
    server: { host: '127.0.0.1', port: 0 },
    clearScreen: false,
  });
  await preview.listen();
  previewUrl = `http://127.0.0.1:${preview.httpServer.address().port}`;
}
const browser = await chromium.launch({ channel: 'msedge', headless: true });
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    colorScheme: 'light',
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  await page.route('**/api/**', async (route) => {
    if (route.request().method() !== 'GET') return route.abort();
    const data = new URL(route.request().url()).pathname.endsWith('/stats')
      ? {
          totalNotes: 6,
          favoriteNotes: 2,
          categoryCount: 4,
          categories: { Personal: 2, Work: 2, Study: 1, Ideas: 1 },
        }
      : samples;
    await route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data }),
    });
  });
  await page.goto(previewUrl);
  await page.locator('.note-card').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${destination}/light.png` });
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await page.mouse.move(1200, 20);
  await page.screenshot({ path: `${destination}/dark.png` });
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: `${destination}/mobile.png` });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole('button', { name: 'Open A little more room to think', exact: true }).click();
  await page.getByRole('textbox', { name: 'Note content', exact: true }).focus();
  await page.screenshot({ path: `${destination}/editor.png` });
  console.log(
    'Captured light.png, dark.png, mobile.png and editor.png using synthetic browser-only sample notes.',
  );
} finally {
  await browser.close();
  if (preview) await preview.close();
}
