const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeRows } = require('../src/normalize.js');
const { analyze } = require('../src/analytics.js');
const { createCard } = require('../src/export-card.js');
const { fixture, joined } = require('./helpers.cjs');
const analyzeRows = rows => analyze(normalizeRows(rows).items);

test('source counts aggregate across retained rows; latest dates are not individual events', () => {
  const result = normalizeRows(joined(fixture('valid')));
  const metrics = analyze(result.items);
  assert.equal(metrics.plays, 8);
  assert.equal(metrics.uniqueVideos, 3);
  assert.equal(metrics.repeatVideos, 2);
  assert.equal(metrics.channelCount, 2);
  assert.deepEqual(metrics.channels.map(item => item.plays), [6, 2]);
  assert.deepEqual(metrics.years.map(item => item.year), [2025]);
  assert.deepEqual(metrics.years[0].months, [1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1]);
  assert.deepEqual(result.warnings.map(item => item.code), ['otherServices', 'markedOnly']);
});
test('empty and malformed data are deterministic and do not invent events', () => {
  const empty = analyzeRows([]);
  assert.equal(empty.plays, 0);
  assert.equal(empty.earliest, null);
  assert.equal(empty.repeatVideos, 0);
  assert.deepEqual(empty.years, []);
  assert.equal(analyzeRows(joined(fixture('malformed'))).uniqueVideos, 0);
});
test('missing dates and metadata remain unknown without dropping known counts', () => {
  const normalized = normalizeRows(joined(fixture('partial')));
  const metrics = analyze(normalized.items);
  assert.equal(metrics.plays, 4);
  assert.equal(metrics.uniqueVideos, 2);
  assert.equal(metrics.undatedVideos, 2);
  assert.equal(metrics.unknownChannelPlays, 3);
  assert.equal(metrics.channelCount, 1);
  assert.equal(metrics.earliest, null);
  assert.deepEqual(metrics.years, []);
  assert(normalized.warnings.some(item => item.code === 'namedChannels'));
});
test('only identical known source keys are deduplicated; separate retained rows are summed', () => {
  const rows = joined(fixture('valid')).slice(0, 2);
  assert.equal(analyzeRows([...rows, rows[0]]).plays, 5);
  assert.equal(normalizeRows([...rows, rows[0]]).warnings.find(item => item.code === 'duplicate').count, 1);
  assert.throws(() => normalizeRows([rows[0], { ...rows[0], repeat_count: 7 }]), { code: 'conflicting-records' });
});
test('UTC day, month, and year boundaries do not depend on the host timezone', () => {
  const row = joined(fixture('valid'))[0];
  const times = ['2025-01-01T00:30:00+08:00', '2025-01-01T00:00:00Z', '2025-02-01T00:30:00+08:00', '2025-03-01T00:00:00Z'];
  const metrics = analyzeRows(times.map((time, i) => ({ ...row, uid: i + 10, stream_id: i + 10, url: `https://example.invalid/video/boundary-${i}`, access_date: Date.parse(time), repeat_count: 1 })));
  assert.deepEqual(metrics.years.map(item => item.year), [2025, 2024]);
  assert.equal(metrics.years[0].months[0], 2);
  assert.equal(metrics.years[0].months[2], 1);
  assert.equal(metrics.years[1].months[11], 1);
});
test('unknown timestamps suppress a video date rather than asserting an older known date is latest', () => {
  const row = joined(fixture('valid'))[0];
  const metrics = analyzeRows([row, { ...row, access_date: null }]);
  assert.equal(metrics.plays, 4);
  assert.equal(metrics.undatedVideos, 1);
  assert.deepEqual(metrics.years, []);
});
test('epoch zero is a valid date; unsafe counts never produce rounded statistics', () => {
  const row = { ...joined(fixture('valid'))[0], access_date: 0 };
  assert.equal(analyzeRows([row]).years[0].year, 1970);
  assert.equal(analyzeRows([{ ...row, repeat_count: Number.MAX_SAFE_INTEGER + 1 }]).plays, 0);
  assert.throws(() => analyzeRows([{ ...row, repeat_count: Number.MAX_SAFE_INTEGER }, { ...row, access_date: 1, repeat_count: 1 }]), { code: 'count-overflow' });
});
test('rankings are stable under input order and known channel URLs separate equal names', () => {
  const rows = joined(fixture('valid'));
  assert.deepEqual(analyzeRows(rows), analyzeRows([...rows].reverse()));
  const row = rows[0];
  const metrics = analyzeRows([row, { ...row, uid: 9, stream_id: 9, url: 'https://example.invalid/video/other', uploader_url: 'https://example.invalid/channel/other' }]);
  assert.equal(metrics.channelCount, 2);
});
test('exports contain selected aggregates only, correct scope, and the chosen theme', () => {
  const metrics = analyzeRows(joined(fixture('valid')));
  for (const dark of [false, true]) {
    const svg = createCard({ metrics, selected: ['repeat'], dark, sample: false });
    assert(svg.includes('Repeat-watch videos'));
    assert(!svg.includes('Recorded plays'));
    assert(!svg.includes('Channel groups'));
    assert(!svg.includes('Synthetic video') && !svg.includes('Synthetic channel') && !svg.includes('example.invalid'));
    assert(svg.includes('not an annual total'));
    assert(svg.includes(dark ? '#862f38' : '#faf7f5'));
  }
  assert.equal(createCard({ metrics, selected: [], dark: true, sample: false }), '');
  assert(createCard({ metrics, selected: ['views'], dark: true, sample: true }).includes('Fictional sample data'));
});
test('display truncation never merges different uploader names into one identity', () => {
  const row = joined(fixture('valid'))[0];
  const name = 'Synthetic '.repeat(60);
  const metrics = analyzeRows([{ ...row, uploader_url: null, uploader: name + 'A' }, { ...row, uid: 20, stream_id: 20, url: 'https://example.invalid/video/long-name', uploader_url: null, uploader: name + 'B' }]);
  assert.equal(metrics.channelCount, 2);
});
