const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { parseHTML } = require('linkedom');
const { zipSync } = require('../vendor/fflate.js');
const { databaseBytes, pipepipeDatabaseBytes, fixture } = require('./helpers.cjs');
const root = path.join(__dirname, '..');

function browser() {
  const { document, window } = parseHTML(fs.readFileSync(path.join(root, 'index.html'), 'utf8'));
  let focused = null;
  Object.defineProperty(document, 'activeElement', { get: () => focused });
  window.HTMLElement.prototype.focus = function () { focused = this; };
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.showModal = function () { this.open = true; };
    dialog.close = function () { this.open = false; };
  }
  for (const input of document.querySelectorAll('input[type="checkbox"]')) Object.defineProperty(input, 'checked', { get() { return this.hasAttribute('checked'); }, set(value) { this.toggleAttribute('checked', value); } });
  const diagnostics = [];
  const blobs = new Map();
  let networkAttempts = 0;
  const rejectNetwork = () => { networkAttempts++; throw new Error('Network forbidden in offline tests'); };
  const context = vm.createContext({ document, Uint8Array, Uint32Array, ArrayBuffer, DataView, TextDecoder, TextEncoder, Blob, WebAssembly, atob, btoa, performance, location: { href: 'file:///synthetic/index.html' }, navigator: { userAgent: 'synthetic-offline-test' }, fetch: rejectNetwork, XMLHttpRequest: rejectNetwork, setTimeout() {}, clearTimeout() {}, URL: { createObjectURL(blob) { const url = `blob:synthetic-${blobs.size}`; blobs.set(url, blob); return url; }, revokeObjectURL(url) { blobs.delete(url); } }, console: { log: (...args) => diagnostics.push(args), warn: (...args) => diagnostics.push(args), error: (...args) => diagnostics.push(args) } });
  context.window = context;
  context.self = context;
  for (const script of document.querySelectorAll('script[src]')) vm.runInContext(fs.readFileSync(path.join(root, script.getAttribute('src')), 'utf8'), context, { filename: script.getAttribute('src') });
  const get = id => document.getElementById(id);
  const click = id => { if (!get(id).disabled) get(id).click(); };
  const change = element => element.dispatchEvent(new window.Event('change'));
  const file = bytes => ({ size: bytes.length, get name() { throw new Error('File names must not be accessed'); }, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });
  const choose = input => { Object.defineProperty(get('history-file'), 'files', { value: [input], configurable: true }); change(get('history-file')); };
  const ready = async () => {
    for (let i = 0; i < 200; i++) {
      if (get('main').getAttribute('aria-busy') !== 'true') return;
      await new Promise(resolve => setTimeout(resolve, 5));
    }
    assert.fail('Synthetic import did not settle');
  };
  return { context, document, window, get, click, change, choose, file, ready, blobs, diagnostics, network: () => networkAttempts };
}

test('the actual browser scripts initialize embedded SQLite without a network connection', async () => {
  const ui = browser();
  const SQL = await ui.context.initSqlJs({ print() {}, printErr() {} });
  const db = new SQL.Database();
  assert.equal(db.exec('SELECT 1')[0].values[0][0], 1);
  db.close();
  assert.equal(ui.network(), 0);
  assert.deepEqual(ui.diagnostics, []);
});
test('sample review precedes generation, cards navigate, and the year changes last-seen counts only', () => {
  const ui = browser();
  ui.click('load-sample');
  assert(ui.get('recap').hidden);
  assert.equal(ui.get('review-videos').textContent, '5');
  assert.equal(ui.get('review-plays').textContent, '12');
  ui.click('generate-recap');
  assert(!ui.get('recap').hidden);
  assert.equal(ui.get('insight-content').querySelector('.big-number').textContent, '12');
  ui.click('tab-activity');
  assert(ui.get('insight-content').textContent.includes('1 last seen in 2026'));
  const year = ui.get('activity-year');
  for (const option of year.querySelectorAll('option')) option.selected = option.value === '2025';
  ui.change(year);
  assert(ui.get('insight-content').textContent.includes('4 last seen in 2025'));
  assert.equal(ui.get('metric-explanation').querySelectorAll('tbody tr').length, 12);
  const key = new ui.window.Event('keydown');
  Object.defineProperty(key, 'key', { value: 'End' });
  ui.get('tab-activity').dispatchEvent(key);
  assert.equal(ui.get('insight-position').textContent, '4 of 4');
});
test('real ZIP bytes run through the file picker, review, generated recap, and clear flow', async () => {
  const ui = browser();
  const SQL = await ui.context.initSqlJs({ print() {}, printErr() {} });
  ui.choose(ui.file(zipSync({ 'newpipe.db': databaseBytes(SQL) })));
  await ui.ready();
  assert(!ui.get('sample-summary').hidden);
  assert(ui.get('recap').hidden);
  assert.equal(ui.get('review-plays').textContent, '8');
  assert.equal(ui.get('warning-list').children.length, 2);
  ui.click('generate-recap');
  assert.equal(ui.get('insight-content').querySelector('.big-number').textContent, '8');
  assert.equal(ui.get('sample-label').textContent, 'Retained history');
  ui.click('clear-sample');
  assert(ui.get('recap').hidden);
  assert.equal(ui.get('insight-content').textContent, '');
  assert.equal(ui.get('review-plays').textContent, '');
  assert.equal(ui.get('history-source').textContent, '');
  assert.equal(ui.get('warning-list').textContent, '');
  ui.click('share-button');
  assert(!ui.get('share-dialog').open);
  assert.equal(ui.network(), 0);
  assert.deepEqual(ui.diagnostics, []);
});
test('imported markup is inert; selected exports contain only aggregates and follow the theme', async () => {
  const ui = browser();
  const SQL = await ui.context.initSqlJs({ print() {}, printErr() {} });
  const rows = fixture('valid');
  for (const row of rows) { row.title = '<img src="https://example.invalid/leak" onerror="alert(1)">'; row.uploader = '<script>synthetic</script>'; }
  ui.choose(ui.file(databaseBytes(SQL, rows)));
  await ui.ready();
  ui.click('generate-recap');
  ui.click('tab-channels');
  assert.equal(ui.get('insight-content').querySelectorAll('script,img').length, 0);
  assert(ui.get('insight-content').textContent.includes('<script>synthetic</script>'));
  ui.click('tab-repeats');
  assert.equal(ui.get('insight-content').querySelectorAll('script,img').length, 0);
  ui.click('share-button');
  const inputs = [...ui.get('share-dialog').querySelectorAll('input')];
  inputs[0].checked = false; ui.change(inputs[0]);
  assert(!ui.get('share-preview').textContent.includes('Recorded plays'));
  assert(ui.get('share-preview').textContent.includes('Channel groups'));
  assert(!ui.get('share-preview').innerHTML.includes('example.invalid'));
  assert(!ui.get('share-preview').textContent.includes('synthetic'));
  ui.click('theme-toggle');
  assert(ui.get('share-preview').innerHTML.includes('#faf7f5'));
  assert.equal(ui.get('theme-toggle').getAttribute('aria-pressed'), 'false');
  ui.click('download-card');
  assert.equal(ui.blobs.size, 1);
  const saved = await [...ui.blobs.values()][0].text();
  assert(saved.includes('Channel groups') && !saved.includes('Recorded plays'));
  inputs[1].checked = false; ui.change(inputs[1]);
  assert(ui.get('download-card').disabled);
  ui.click('clear-sample');
  assert.equal(ui.blobs.size, 0);
  assert.equal(ui.get('share-preview').textContent, '');
  assert.equal(ui.network(), 0);
});
test('clear and replacement invalidate a pending asynchronous file read', async () => {
  const ui = browser();
  let resolveRead;
  ui.choose({ size: 100, arrayBuffer: () => new Promise(resolve => { resolveRead = resolve; }) });
  assert.equal(ui.get('main').getAttribute('aria-busy'), 'true');
  ui.click('clear-sample');
  resolveRead(new ArrayBuffer(100));
  await new Promise(resolve => setImmediate(resolve));
  assert(ui.get('recap').hidden);
  assert(ui.get('sample-summary').hidden);
  assert.equal(ui.get('import-message').textContent, '');
  ui.choose({ size: 100, arrayBuffer: () => new Promise(resolve => { resolveRead = resolve; }) });
  ui.click('load-sample');
  resolveRead(new ArrayBuffer(100));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(ui.get('review-plays').textContent, '12');
  assert.equal(ui.get('history-source').textContent, 'Synthetic sample');
});
test('failed and oversized imports clear prior results, and unknown cards are omitted', async () => {
  const ui = browser();
  const SQL = await ui.context.initSqlJs({ print() {}, printErr() {} });
  ui.click('load-sample'); ui.click('generate-recap');
  ui.choose(ui.file(new TextEncoder().encode('{"synthetic":"unsupported"}')));
  await ui.ready();
  assert(ui.get('recap').hidden);
  assert(!ui.get('import-message').hidden);
  assert(!ui.get('import-message').textContent.includes('synthetic'));
  let read = false;
  ui.choose({ size: 33 * 1024 * 1024, arrayBuffer: async () => { read = true; } });
  await ui.ready();
  assert(!read);
  assert(ui.get('import-message').textContent.includes('32 MiB'));
  const partial = fixture('partial').slice(0, 1);
  ui.choose(ui.file(databaseBytes(SQL, partial)));
  await ui.ready();
  ui.click('generate-recap');
  assert(ui.get('tab-activity').hidden);
  assert(ui.get('tab-channels').hidden);
  assert.equal(ui.get('insight-position').textContent, '1 of 2');
  ui.click('next-insight');
  assert.equal(ui.get('insight-position').textContent, '2 of 2');
});

test('PipePipe backup files pass review, generation, export, and clearing offline for both schemas', async () => {
  const ui = browser();
  const SQL = await ui.context.initSqlJs({ print() {}, printErr() {} });
  for (const version of [901, 902]) {
    const bytes = pipepipeDatabaseBytes(SQL, fixture('pipepipe-valid'), version);
    const file = version === 901 ? bytes : zipSync({ 'newpipe.db': bytes, 'preferences.json': new Uint8Array([255]) });
    ui.choose(ui.file(file));
    await ui.ready();
    assert.equal(ui.get('history-source').textContent, `PipePipe schema ${version}`);
    assert.equal(ui.get('review-plays').textContent, '8');
    assert.equal(ui.get('review-videos').textContent, '3');
    assert(ui.get('recap').hidden);
    assert(ui.get('warning-list').textContent.includes('2 non-YouTube history rows'));
    ui.click('generate-recap');
    assert.equal(ui.get('sample-label').textContent, 'Retained history');
    assert.equal(ui.get('insight-content').querySelector('.big-number').textContent, '8');
    ui.click('tab-channels');
    assert.equal(ui.get('insight-content').querySelectorAll('.channel-row').length, 2);
    ui.click('tab-activity');
    assert(ui.get('insight-content').textContent.includes('3 last seen in 2025'));
    ui.click('tab-repeats');
    assert.equal(ui.get('insight-content').querySelector('.big-number').textContent, '2');
    ui.click('share-button');
    const svg = ui.get('share-preview').innerHTML;
    assert(svg.includes('Recorded plays') && !svg.includes('Synthetic Pipe'));
    assert(!svg.includes('example.invalid'));
    ui.click('clear-sample');
    assert.equal(ui.get('insight-content').textContent, '');
    assert.equal(ui.get('history-source').textContent, '');
    assert.equal(ui.get('share-preview').textContent, '');
  }
  assert.equal(ui.network(), 0);
  assert.deepEqual(ui.diagnostics, []);
});
