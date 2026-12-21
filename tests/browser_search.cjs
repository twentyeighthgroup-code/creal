// Optional real-browser test. Use ONLY with a local disposable demo-mode server.
// Requires playwright-core, CREAL_E2E_URL and CREAL_BROWSER_EXECUTABLE.
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');

(async () => {
  const raw = process.env.CREAL_E2E_URL;
  const url = raw && new URL(raw).origin;
  const executablePath = process.env.CREAL_BROWSER_EXECUTABLE;
  if (!url || !executablePath) throw new Error('Set CREAL_E2E_URL and CREAL_BROWSER_EXECUTABLE');
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(new URL(url).hostname))
    throw new Error('Browser tests are restricted to a local disposable server');
  const browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    await page.goto(url + '/login', { waitUntil: 'domcontentloaded' });
    await page.locator('#demoHint').click();
    await page.locator('#authForm button[type=submit]').click();
    await page.waitForURL(url + '/', { timeout: 15000 });
    let calls = 0;
    await page.route('**/api/search?*', async route => {
      calls++;
      if (calls === 1) return route.fulfill({ status: 503, contentType: 'application/json', body: '{"success":false}' });
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, users: [], tags: [], posts: [] }) });
    });
    await page.locator('#sidebar [data-open-search]').click();
    await page.locator('#searchInput').fill('test');
    await page.locator('#searchResults [role=alert] button').click();
    await page.locator('#searchResults').getByText('Ничего не найдено').waitFor();
    assert.equal(calls, 2);
    await page.unroute('**/api/search?*');

    let releaseOld, signalOld;
    const oldStarted = new Promise(resolve => { signalOld = resolve; });
    const release = new Promise(resolve => { releaseOld = resolve; });
    await page.route('**/api/search?*', async route => {
      const query = new URL(route.request().url()).searchParams.get('q');
      if (query === 'old') { signalOld(); await release; }
      const tag = query === 'old' ? 'old-result' : 'new-result';
      await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, users: [], tags: [{ tag, count: 1 }], posts: [] }) });
    });
    await page.locator('#searchInput').fill('old');
    await oldStarted;
    await page.locator('#searchInput').fill('new');
    await page.locator('#searchResults').getByText('#new-result').waitFor();
    const oldResponse = page.waitForResponse(response => response.url().includes('q=old'));
    releaseOld();
    await oldResponse;
    await page.waitForTimeout(50);
    assert.equal(await page.locator('#searchResults').getByText('#old-result').count(), 0);
    await page.locator('#searchClose').click();

    let trendingCalls = 0;
    await page.route('**/api/trending', async route => {
      if (++trendingCalls === 1) return route.fulfill({ status: 503, contentType: 'application/json', body: '{"success":false}' });
      return route.continue();
    });
    await page.locator('#sidebar [data-view=discover]').click();
    await page.locator('#discoverGrid [role=alert] button').click();
    await page.locator('#tagChips [data-tag-chip]:not([data-tag-chip=""])').first().waitFor();
    assert.equal(trendingCalls, 2);
    let tagCalls = 0;
    await page.route('**/api/creals?*', async route => {
      const tab = new URL(route.request().url()).searchParams.get('tab') || '';
      if (!tab.startsWith('tag:')) return route.continue();
      tagCalls++;
      if (tagCalls === 1) return route.fulfill({ status: 503, contentType: 'application/json', body: '{"success":false}' });
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, items: [] }) });
    });
    await page.locator('#tagChips [data-tag-chip]:not([data-tag-chip=""])').first().click();
    await page.locator('#discoverGrid [role=alert] button').click();
    await page.locator('#discoverGrid').getByText('По этому хэштегу пока нет видео.').waitFor();
    assert.equal(tagCalls, 2);
    console.log('Search and discover recovery checks passed.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
