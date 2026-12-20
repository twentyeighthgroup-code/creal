// Run with: node --test tests/upload.test.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('static/js/creal.js', 'utf8');
const code = source.slice(source.indexOf('function openUpload()'), source.indexOf('\n/* ---------------- Профиль ---------------- */'));

function harness(profile = false) {
  const elements = {};
  function element(selector) {
    return elements[selector] ||= {
      style: {}, attrs: {}, value: '', textContent: '', disabled: false,
      classList: { add() {}, remove() {}, toggle() {} },
      setAttribute(key, value) { this.attrs[key] = value; },
      removeAttribute(key) { delete this[key]; }, load() {},
    };
  }
  const requests = [], revoked = [], navigations = [];
  class XHR {
    constructor() { this.upload = {}; requests.push(this); }
    open() {} setRequestHeader() {} send() {}
  }
  class FormData { append() {} }
  const context = {
    $: element, $$: () => [], t: key => key, showToast() {},
    state: { uploadFile: null, uploadPreviewUrl: null, uploading: false, discover: {} },
    URL: { createObjectURL: file => 'blob:' + file.name, revokeObjectURL: url => revoked.push(url) },
    XMLHttpRequest: XHR, FormData, CSRF: 'test', IS_PROFILE: profile,
    location: {}, document: { body: { style: {} } }, showView: name => navigations.push(name),
    loadFeed: (tab, options) => navigations.push({ tab, options }),
  };
  vm.createContext(context);
  vm.runInContext(code, context);
  return { ...context, elements, requests, revoked, navigations, element };
}

test('validation explains invalid replacement and keeps previous file', () => {
  const h = harness();
  const valid = { name: 'test.mp4', size: 100 };
  h.setUploadFile(valid);
  h.setUploadFile({ name: 'bad.txt', size: 100 });
  assert.equal(h.state.uploadFile, valid);
  assert.match(h.element('#uploadStatus').textContent, /bad_format.*previous_file/);
  h.setUploadFile({ name: 'empty.mp4', size: 0 });
  assert.match(h.element('#uploadStatus').textContent, /empty_video/);
  h.setUploadFile({ name: 'large.mp4', size: 50 * 1024 * 1024 });
  assert.match(h.element('#uploadStatus').textContent, /too_big/);
});

test('upload reports progress, blocks duplicate submission and can retry failure', () => {
  const h = harness();
  h.setUploadFile({ name: 'test.mp4', size: 100 });
  h.publishCreal();
  h.publishCreal();
  assert.equal(h.requests.length, 1);
  h.closeUpload();
  assert.equal(h.state.uploading, true);
  h.requests[0].upload.onprogress({ lengthComputable: true, loaded: 50, total: 100 });
  assert.equal(h.element('#uploadProgress').attrs['aria-valuenow'], '50');
  assert.equal(h.element('#uploadStatus').textContent, 'upload_progress: 50%');
  h.requests[0].upload.onprogress({ lengthComputable: true, loaded: 100, total: 100 });
  assert.equal(h.element('#uploadStatus').textContent, 'upload_processing');
  h.requests[0].onerror();
  assert.equal(h.state.uploading, false);
  assert.equal(h.element('#publishCreal').disabled, false);
  h.publishCreal();
  assert.equal(h.requests.length, 2);
  h.requests[1].status = 413;
  h.requests[1].responseText = '';
  h.requests[1].onload();
  assert.equal(h.element('#uploadStatus').textContent, 'too_big');
});

test('preview resources are released on replacement and close', () => {
  const h = harness();
  h.setUploadFile({ name: 'a.mp4', size: 100 });
  h.setUploadFile({ name: 'b.mp4', size: 100 });
  h.closeUpload();
  assert.deepEqual(h.revoked, ['blob:a.mp4', 'blob:b.mp4']);
  assert.equal(h.state.uploadFile, null);
});

test('successful upload from a profile opens the new video', () => {
  const h = harness(true);
  h.setUploadFile({ name: 'test.mp4', size: 100 });
  h.publishCreal();
  h.requests[0].status = 200;
  h.requests[0].responseText = JSON.stringify({ success: true, creal: { id: 42 } });
  h.requests[0].onload();
  assert.equal(h.location.href, '/c/42');
});
