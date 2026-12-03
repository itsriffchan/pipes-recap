const test = require('node:test');
const assert = require('node:assert/strict');
const initSqlJs = require('../vendor/sql.js');
const { zipSync } = require('../vendor/fflate.js');
const { importBackup, LIMITS } = require('../src/import-newpipe.js');
const { analyze } = require('../src/analytics.js');
const { fixture, databaseBytes, pipepipeDatabaseBytes } = require('./helpers.cjs');
let SQL;
test.before(async () => { SQL = await initSqlJs(); });

test('imports source-shaped SQLite and Java-style deflated ZIP without touching settings', () => {
  const bytes = databaseBytes(SQL);
  const raw = importBackup(bytes, SQL);
  for (const level of [0, 6]) {
    const archive = zipSync({ 'newpipe.db': bytes, 'newpipe.settings': new Uint8Array([172, 237, 0, 5, 255]), 'preferences.json': new Uint8Array([255]) }, { level });
    const zipped = importBackup(archive, SQL);
    assert.deepEqual(zipped, raw);
  }
  assert.equal(analyze(raw.items).plays, 8);
  assert.equal(raw.schemaVersion, 9);
});
test('valid, partial, malformed-row, and empty fixtures remain distinguishable', () => {
  assert.equal(importBackup(databaseBytes(SQL, fixture('partial')), SQL).items.length, 2);
  const malformed = importBackup(databaseBytes(SQL, fixture('malformed')), SQL);
  assert.equal(malformed.items.length, 0);
  assert.equal(malformed.warnings[0].count, 3);
  assert.equal(importBackup(databaseBytes(SQL, []), SQL).rowCount, 0);
});
test('Java ZIP data descriptors and checkpointed WAL-mode headers are supported', () => {
  const bytes = databaseBytes(SQL);
  bytes[18] = 2; bytes[19] = 2;
  const zip = zipSync({ 'newpipe.db': bytes });
  const original = new DataView(zip.buffer);
  const central = original.getUint32(zip.length - 6, true);
  const archive = new Uint8Array(zip.length + 16);
  archive.set(zip.subarray(0, central));
  archive.set(zip.subarray(central), central + 16);
  const data = new DataView(archive.buffer);
  data.setUint32(central, 0x08074b50, true);
  data.setUint32(central + 4, original.getUint32(central + 16, true), true);
  data.setUint32(central + 8, original.getUint32(central + 20, true), true);
  data.setUint32(central + 12, original.getUint32(central + 24, true), true);
  data.setUint16(6, data.getUint16(6, true) | 8, true);
  data.setUint16(central + 24, data.getUint16(central + 24, true) | 8, true);
  data.setUint32(archive.length - 6, central + 16, true);
  data.setUint32(14, 0, true); data.setUint32(18, 0, true); data.setUint32(22, 0, true);
  assert.equal(analyze(importBackup(archive, SQL).items).plays, 8);
});
test('invalid input yields actionable fixed errors rather than SQLite data or filenames', () => {
  assert.throws(() => importBackup(new Uint8Array(), SQL), { code: 'empty-file' });
  assert.throws(() => importBackup(new TextEncoder().encode('{"subscriptions":[]}'), SQL), { code: 'not-sqlite' });
  assert.throws(() => importBackup(new Uint8Array([80, 75, 1]), SQL), { code: 'invalid-zip' });
  assert.throws(() => importBackup(zipSync({ 'preferences.json': new Uint8Array() }), SQL), { code: 'missing-database' });
  assert.throws(() => importBackup(databaseBytes(SQL, [], 8), SQL), { code: 'schema-version' });
  const damaged = new Uint8Array(100); damaged.set(new TextEncoder().encode('SQLite format 3\0'));
  assert.throws(() => importBackup(damaged, SQL), { code: 'database-read' });
});
test('unsupported table structures and orphan rows are not silently accepted', () => {
  const db = new SQL.Database(databaseBytes(SQL));
  try {
    db.run('DROP TABLE stream_history; CREATE VIEW stream_history AS SELECT 1 AS stream_id');
    assert.throws(() => importBackup(db.export(), SQL), { code: 'schema-structure' });
  } finally { db.close(); }
  const orphan = new SQL.Database(databaseBytes(SQL, []));
  try {
    orphan.run('INSERT INTO stream_history VALUES (999, 0, 1)');
    const result = importBackup(orphan.export(), SQL);
    assert.equal(result.items.length, 0);
    assert.equal(result.warnings[0].code, 'invalid');
  } finally { orphan.close(); }
});
test('size and row limits reject rather than truncate', () => {
  assert.throws(() => importBackup(new Uint8Array(LIMITS.fileBytes + 1), SQL), { code: 'file-size' });
  const db = new SQL.Database(databaseBytes(SQL, []));
  try {
    db.run(`WITH RECURSIVE n(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM n WHERE x <= ${LIMITS.rows}) INSERT INTO stream_history SELECT x, 0, 1 FROM n`);
    assert.throws(() => importBackup(db.export(), SQL), { code: 'row-limit' });
  } finally { db.close(); }
});
test('damaged, duplicate, encrypted, oversized, and live-journal ZIP entries are rejected', () => {
  const bytes = databaseBytes(SQL);
  const stored = zipSync({ 'newpipe.db': bytes }, { level: 0 });
  const corrupt = stored.slice(); corrupt[45] ^= 255;
  assert.throws(() => importBackup(corrupt, SQL), { code: 'checksum' });
  const large = stored.slice();
  const view = new DataView(large.buffer);
  const central = view.getUint32(large.length - 6, true);
  view.setUint32(central + 24, LIMITS.databaseBytes + 1, true);
  assert.throws(() => importBackup(large, SQL), { code: 'database-size' });
  const encrypted = stored.slice();
  const flags = new DataView(encrypted.buffer); flags.setUint16(central + 8, 1, true);
  assert.throws(() => importBackup(encrypted, SQL), { code: 'unsupported-zip' });
  const duplicate = zipSync({ 'newpipe.db': bytes, 'another.db': bytes }, { level: 0 });
  // Equal-length synthetic entry names let us make a duplicate central name.
  for (let i = 0; i < duplicate.length - 10; i++) {
    if (new TextDecoder().decode(duplicate.subarray(i, i + 10)) === 'another.db') duplicate.set(new TextEncoder().encode('newpipe.db'), i);
  }
  assert.throws(() => importBackup(duplicate, SQL), { code: 'duplicate-database' });
  assert.throws(() => importBackup(zipSync({ 'newpipe.db': bytes, 'newpipe.db-wal': new Uint8Array([1]) }), SQL), { code: 'live-database' });
});
test('optional channel URL column may be absent, with name grouping disclosed', () => {
  const db = new SQL.Database(databaseBytes(SQL));
  try {
    db.run('ALTER TABLE streams DROP COLUMN uploader_url');
    const result = importBackup(db.export(), SQL);
    assert(result.warnings.some(item => item.code === 'namedChannels'));
    assert.equal(analyze(result.items).plays, 8);
  } finally { db.close(); }
});

test('PipePipe schemas 901 and 902 import as SQLite or ZIP with the correct source label', () => {
  for (const version of [901, 902]) {
    const bytes = pipepipeDatabaseBytes(SQL, fixture('pipepipe-valid'), version);
    const raw = importBackup(bytes, SQL);
    assert.equal(raw.source, `PipePipe schema ${version}`);
    assert.equal(raw.schemaVersion, version);
    assert.equal(raw.sample, false);
    const metrics = analyze(raw.items);
    assert.equal(metrics.plays, 8);
    assert.equal(metrics.uniqueVideos, 3);
    assert.equal(metrics.channelCount, 2);
    assert.equal(metrics.repeatVideos, 2);
    assert.deepEqual(metrics.channels.map(channel => channel.plays), [6, 2]);
    assert.deepEqual(metrics.years.map(item => item.year), [2025]);
    assert.deepEqual(metrics.years[0].months, [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1]);
    assert.equal(raw.warnings.find(warning => warning.code === 'otherServices').count, 2);
    for (const level of [0, 6]) {
      const archive = zipSync({ 'newpipe.db': bytes, 'newpipe.settings': new Uint8Array([172, 237, 0, 5, 255]), 'preferences.json': new Uint8Array([255]) }, { level });
      assert.deepEqual(importBackup(archive, SQL), raw);
    }
  }
});
test('PipePipe partial, malformed-row, and empty fixtures preserve uncertainty for both schemas', () => {
  for (const version of [901, 902]) {
    const partial = importBackup(pipepipeDatabaseBytes(SQL, fixture('pipepipe-partial'), version), SQL);
    const metrics = analyze(partial.items);
    assert.equal(metrics.plays, 4);
    assert.equal(metrics.undatedVideos, 2);
    assert.equal(metrics.unknownChannelPlays, 3);
    assert.deepEqual(metrics.years, []);
    assert(partial.warnings.some(warning => warning.code === 'namedChannels'));
    const malformed = importBackup(pipepipeDatabaseBytes(SQL, fixture('pipepipe-malformed'), version), SQL);
    assert.equal(malformed.items.length, 0);
    assert.equal(malformed.warnings.find(warning => warning.code === 'invalid').count, 3);
    assert.equal(importBackup(pipepipeDatabaseBytes(SQL, [], version), SQL).rowCount, 0);
  }
});
test('PipePipe requires its source-shaped columns and does not accept unknown adjacent schema versions', () => {
  for (const version of [901, 902]) {
    assert.throws(() => importBackup(databaseBytes(SQL, [], version), SQL), { code: 'schema-structure' });
  }
  for (const version of [6, 900, 903]) {
    assert.throws(() => importBackup(pipepipeDatabaseBytes(SQL, [], version), SQL), { code: 'schema-version' });
  }
});
test('PipePipe missing stream records are reported and corrupt ZIPs still fail checksum validation', () => {
  const db = new SQL.Database(pipepipeDatabaseBytes(SQL, []));
  try {
    db.run('INSERT INTO stream_history VALUES (999, 0, 3)');
    const result = importBackup(db.export(), SQL);
    assert.equal(result.items.length, 0);
    assert.equal(result.warnings.find(warning => warning.code === 'invalid').count, 1);
  } finally { db.close(); }
  const archive = zipSync({ 'newpipe.db': pipepipeDatabaseBytes(SQL) }, { level: 0 });
  archive[45] ^= 255;
  assert.throws(() => importBackup(archive, SQL), { code: 'checksum' });
});
