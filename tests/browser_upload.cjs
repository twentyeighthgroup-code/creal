// Optional real-browser test. Use ONLY against a disposable local server/database.
// Requires playwright-core and CREAL_E2E_URL, CREAL_BROWSER_EXECUTABLE.
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');

(async () => {
  const rawUrl = process.env.CREAL_E2E_URL;
  const url = rawUrl && new URL(rawUrl).origin;
  if (url && !['127.0.0.1', 'localhost', '[::1]'].includes(new URL(url).hostname))
    throw new Error('Browser tests are restricted to a local disposable server');
  const executablePath = process.env.CREAL_BROWSER_EXECUTABLE;
  if (!url || !executablePath) throw new Error('Set CREAL_E2E_URL and CREAL_BROWSER_EXECUTABLE');
  const browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(url + '/register', { waitUntil: 'domcontentloaded' });
    await page.locator('#username').fill('browsertest' + Date.now());
    await page.locator('#password').fill('test-password-123');
    await page.locator('#authForm button[type=submit]').click();
    await page.waitForURL(url + '/', { timeout: 15000 });
    await page.locator('#uploadBtn').focus();
    await page.keyboard.press('Enter');
    await page.locator('#uploadModal.open').waitFor();
    assert.equal(await page.evaluate(() => document.activeElement.id), 'dropZone');
    assert.equal(await page.locator('#uploadModal').getAttribute('role'), 'dialog');
    assert.equal(await page.locator('#crealDesc').getAttribute('aria-label'), 'Описание видео');
    // A native button must open the file picker with Space, not trigger the feed shortcut.
    const picker = page.waitForEvent('filechooser');
    await page.keyboard.press('Space');
    await (await picker).setFiles({ name: 'example.mp4', mimeType: 'video/mp4', buffer: Buffer.from('test') });
    await page.waitForFunction(() => document.activeElement.id === 'changeVideo');
    await page.locator('#uploadClose').focus();
    await page.keyboard.press('Shift+Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'publishCreal');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'uploadClose');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'uploadBtn');
    // Mobile: the same control stays inside the viewport and works with keyboard input.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('#bottomnav [data-open-upload]').focus();
    await page.keyboard.press('Enter');
    await page.locator('#uploadModal.open').waitFor();
    const box = await page.locator('#dropZone').boundingBox();
    assert.ok(box && box.x >= 0 && box.x + box.width <= 390, 'drop zone outside mobile viewport');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'dropZone');
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.activeElement.closest('#bottomnav') !== null), true);
    console.log('Desktop and mobile upload dialog checks passed.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
