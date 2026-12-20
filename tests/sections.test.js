// Run with: node --test tests/sections.test.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('static/js/creal.js', 'utf8');
const sections = source.slice(source.indexOf('function showSectionError('), source.indexOf('\nfunction startNotifPolling()'));
const saved = source.slice(source.indexOf('async function loadSaved()'), source.indexOf('\n/* ---------------- Посты ---------------- */'));

function harness(api) {
  const elements = {};
  function element(key) {
    if (!elements[key]) {
      const classes = new Set();
      const el = {
        html: '', textContent: '', listener: null,
        classList: { add: x => classes.add(x), remove: x => classes.delete(x), contains: x => classes.has(x) },
        set innerHTML(value) { this.html = value; }, get innerHTML() { return this.html; },
        querySelector: () => ({ addEventListener: (name, handler) => { el.listener = handler; } }),
        addEventListener() {}, focus() {},
      };
      elements[key] = el;
    }
    return elements[key];
  }
  const context = { api, $: element, $$: () => [], state: { savedLoaded: false, comments: null },
    t: key => key, window: { innerWidth: 400 }, updateBadge: () => {}, bindGrid: () => {},
    tileHTML: () => 'tile', showView: () => {}, esc: x => x, timeAgo: x => x };
  vm.createContext(context);
  vm.runInContext(sections + '\n' + saved, context);
  return { ...context, element };
}

test('saved section offers retry instead of reporting an empty result on failure', async () => {
  let calls = 0;
  const h = harness(async () => { if (++calls === 1) throw Error('offline'); return { success: true, items: [] }; });
  await h.loadSaved();
  assert.equal(h.state.savedLoaded, false);
  assert.match(h.element('#savedGrid').html, /section_error/);
  h.element('#savedGrid').listener();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.state.savedLoaded, true);
  assert.match(h.element('#savedGrid').html, /empty_saved_title/);
});

test('comment responses from an earlier selection do not overwrite the latest', async () => {
  let finish;
  const h = harness(path => path.endsWith('/1') ? new Promise(resolve => { finish = resolve; }) : Promise.resolve({ success: true, comments: [], comments_count: 0 }));
  const first = h.openComments('creal', 1);
  await h.openComments('creal', 2);
  finish({ success: false });
  await first;
  assert.match(h.element('#commentsList').html, /no_comments/);
  assert.equal(h.state.comments.id, 2);
});

test('notifications failure is retryable and does not mark items read', async () => {
  const paths = [];
  const h = harness(async path => { paths.push(path); return { success: false }; });
  await h.openNotifications();
  assert.match(h.element('#notifList').html, /section_error/);
  assert.deepEqual(paths, ['/api/notifications']);
});

test('comments failure is distinct from a genuinely empty list', async () => {
  const h = harness(async () => { throw Error('offline'); });
  await h.openComments('post', 4);
  assert.match(h.element('#commentsList').html, /section_error/);
  assert.doesNotMatch(h.element('#commentsList').html, /no_comments/);
});
