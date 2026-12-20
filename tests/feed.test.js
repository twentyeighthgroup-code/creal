// Run with: node --test tests/feed.test.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('static/js/creal.js', 'utf8');
const loadFeedCode = source.slice(source.indexOf('async function loadFeed('), source.indexOf('\nfunction setupFeedSentinel()'));

function harness(api) {
  class Element {
    constructor() { this.children = []; this.listeners = {}; this.className = ''; this.dataset = {}; this.isConnected = true; }
    set innerHTML(value) { this.html = value; this.children = []; }
    get innerHTML() { return this.html || ''; }
    setAttribute() {}
    appendChild(child) { child.parent = this; this.children.push(child); }
    remove() { if (this.parent) this.parent.children = this.parent.children.filter(x => x !== this); }
    addEventListener(type, listener) { this.listeners[type] = listener; }
    querySelector(selector) {
      if (selector === 'button' || selector === '#emptyFeedBtn') {
        if (!this.button) this.button = new Element();
        return this.button;
      }
      if (selector === '.slide') return this.children.find(x => x.className === 'slide') || null;
      if (selector === '.feed-end') return this.children.find(x => x.className.includes('feed-end')) || null;
      if (selector === '.feed-error') return this.children.find(x => x.className.includes('feed-error')) || null;
      const match = selector.match(/data-id="(\d+)"/);
      return match ? this.children.find(x => String(x.dataset.id) === match[1]) || null : null;
    }
  }
  const container = new Element();
  const states = {};
  const context = {
    URLSearchParams, api, state: { view: 'feed' },
    feedState: tab => states[tab] ||= { offset: 0, hasMore: true, loading: false, items: [] },
    $: () => container, t: key => key,
    document: { createElement: () => new Element() },
    attachFeedObserver: c => { c._io = { observe() {}, disconnect() {} }; },
    createSlide: item => { const slide = new Element(); slide.className = 'slide'; slide.dataset.id = item.id; return slide; },
    pauseSlide() {}, playSlide() {}, showView() {}, openUpload() {}, setTimeout() {},
  };
  vm.createContext(context);
  vm.runInContext(loadFeedCode, context);
  return { ...context, container, states };
}
const ok = (items = [], has_more = false) => ({ success: true, items, has_more });

test('network failure offers retry and clears loading state', async () => {
  let calls = 0;
  const h = harness(async () => { if (++calls === 1) throw Error('offline'); return ok(); });
  await h.loadFeed('foryou', { reset: true });
  assert.equal(h.states.foryou.loading, false);
  assert.equal(h.states.foryou.error, true);
  const error = h.container.querySelector('.feed-error');
  assert.ok(error);
  error.querySelector('button').listeners.click();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls, 2);
  assert.equal(h.states.foryou.error, false);
  assert.match(h.container.querySelector('.feed-end').innerHTML, /empty_feed_title/);
});

test('pagination failure keeps loaded videos and retries same offset', async () => {
  let calls = 0;
  const urls = [];
  const h = harness(async url => { urls.push(url); if (++calls === 2) return { success: false }; return calls === 1 ? ok([{ id: 1 }], true) : ok([{ id: 2 }]); });
  await h.loadFeed('foryou', { reset: true });
  await h.loadFeed('foryou');
  assert.ok(h.container.querySelector('.slide[data-id="1"]'));
  assert.equal(h.states.foryou.offset, 1);
  h.container.querySelector('.feed-error').querySelector('button').listeners.click();
  await new Promise(resolve => setImmediate(resolve));
  assert.match(urls[2], /offset=1/);
  assert.ok(h.container.querySelector('.slide[data-id="2"]'));
});

test('old tab response cannot overwrite a newer selection', async () => {
  let resolveFirst;
  const h = harness(url => url.includes('tab=foryou') ? new Promise(resolve => { resolveFirst = resolve; }) : Promise.resolve(ok([{ id: 2 }])));
  const first = h.loadFeed('foryou', { reset: true });
  await h.loadFeed('following', { reset: true });
  resolveFirst(ok([{ id: 1 }]));
  await first;
  assert.ok(h.container.querySelector('.slide[data-id="2"]'));
  assert.equal(h.container.querySelector('.slide[data-id="1"]'), null);
  assert.equal(h.states.foryou.loading, false);
});

test('empty following feed suggests finding creators', async () => {
  const h = harness(async () => ok());
  await h.loadFeed('following', { reset: true });
  assert.match(h.container.querySelector('.feed-end').innerHTML, /empty_following_sub/);
  assert.match(h.container.querySelector('.feed-end').innerHTML, /find_creators/);
});
