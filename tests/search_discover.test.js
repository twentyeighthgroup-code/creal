// Run with: node --test tests/search_discover.test.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('static/js/creal.js', 'utf8');
const sectionError = source.slice(source.indexOf('function showSectionError('), source.indexOf('\nasync function openComments('));
const content = source.slice(source.indexOf('let searchTimer = null;'), source.indexOf('\n/* ---------------- Сохранённые ---------------- */'));

function harness(api) {
  const elements = {};
  function element(selector) {
    return elements[selector] ||= {
      innerHTML: '', value: '', listener: null, dataset: {},
      classList: { add() {}, remove() {}, toggle() {} },
      addEventListener() {}, focus() {}, querySelectorAll: () => [],
      querySelector() { return { addEventListener: (_, callback) => { this.listener = callback; } }; },
    };
  }
  const state = { discover: { loaded: false, tag: null, data: null } };
  const context = { api, state, $: element, $$: () => [], t: key => key, esc: x => String(x),
    fmtCount: x => String(x), verifiedBadge: () => '', LANG: 'ru', IS_PROFILE: false,
    localStorage: { getItem: () => '[]', setItem() {}, removeItem() {} },
    window: { matchMedia: () => ({ matches: false }) }, document: { body: { style: {} } },
    history: { replaceState() {} }, location: {}, setTimeout() {}, clearTimeout() {},
    showView() {}, openFeedModal() {}, openComments() {}, encodeURIComponent };
  vm.createContext(context);
  vm.runInContext(sectionError + '\n' + content, context);
  return { ...context, element };
}
const search = () => ({ success: true, users: [], tags: [], posts: [] });
const trends = () => ({ success: true, tags: [], creators: [], grid: [] });

test('search failure offers retry, not a misleading empty result', async () => {
  let calls = 0;
  const h = harness(async () => { if (++calls === 1) throw Error('offline'); return search(); });
  h.element('#searchInput').value = 'cat';
  await h.runSearch('cat');
  assert.match(h.element('#searchResults').innerHTML, /section_error/);
  h.element('#searchResults').listener();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls, 2);
  assert.match(h.element('#searchResults').innerHTML, /nothing_found/);
});

test('older search results cannot overwrite the newest query or a cleared query', async () => {
  let finish;
  const h = harness(path => path.includes('old') ? new Promise(resolve => { finish = resolve; }) : Promise.resolve(search()));
  const old = h.runSearch('old');
  await h.runSearch('new');
  finish({ success: true, users: [], tags: [{ tag: 'oldtag', count: 1 }], posts: [] });
  await old;
  assert.doesNotMatch(h.element('#searchResults').innerHTML, /oldtag/);
  const pending = h.runSearch('old');
  await h.runSearch('');
  finish({ success: false });
  await pending;
  assert.match(h.element('#searchResults').innerHTML, /search_hint/);
});

test('closing search invalidates an in-flight response', async () => {
  let finish;
  const h = harness(() => new Promise(resolve => { finish = resolve; }));
  const pending = h.runSearch('cat');
  h.closeSearch();
  h.element('#searchResults').innerHTML = 'closed';
  finish({ success: false });
  await pending;
  assert.equal(h.element('#searchResults').innerHTML, 'closed');
});

test('discover failures are retryable and not marked loaded', async () => {
  let calls = 0;
  const h = harness(async () => { if (++calls === 1) throw Error('offline'); return trends(); });
  await h.loadDiscover();
  assert.equal(h.state.discover.loaded, false);
  assert.match(h.element('#discoverGrid').innerHTML, /section_error/);
  h.element('#discoverGrid').listener();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.state.discover.loaded, true);
  assert.match(h.element('#discoverGrid').innerHTML, /empty_feed_sub/);
});

test('hashtag errors are distinct from empty results and retry works', async () => {
  let calls = 0;
  const h = harness(async () => { if (++calls === 1) return { success: false }; return { success: true, items: [] }; });
  h.state.discover.tag = 'art';
  await h.renderDiscoverTag();
  assert.match(h.element('#discoverGrid').innerHTML, /section_error/);
  h.element('#discoverGrid').listener();
  await new Promise(resolve => setImmediate(resolve));
  assert.match(h.element('#discoverGrid').innerHTML, /empty_tag/);
});

test('old hashtag response cannot overwrite the currently selected hashtag', async () => {
  let finish;
  const h = harness(path => path.includes('old') ? new Promise(resolve => { finish = resolve; }) : Promise.resolve({ success: true, items: [] }));
  h.state.discover.tag = 'old';
  const pending = h.renderDiscoverTag();
  h.state.discover.tag = 'new';
  await h.renderDiscoverTag();
  finish({ success: false });
  await pending;
  assert.match(h.element('#discoverGrid').innerHTML, /empty_tag/);
  assert.match(h.element('#discoverTitle').innerHTML, /new/);
});
