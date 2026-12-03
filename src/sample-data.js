(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports ? require('./normalize.js') : root.RecapNormalize);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RecapSample = api;
})(typeof globalThis === 'object' ? globalThis : this, function (normalization) {
  'use strict';
  const { normalizeRows } = normalization;
  function createSample() {
    const values = [
      ['a', 'Making a tiny observatory', 'The Curious Corner', 'curious', 5, Date.UTC(2025, 8, 14)],
      ['b', 'A quiet walk through a forest', 'Somewhere Outside', 'outside', 2, Date.UTC(2025, 3, 20)],
      ['c', 'Building a paper camera', 'The Curious Corner', 'curious', 1, Date.UTC(2025, 8, 27)],
      ['d', 'A desk made from offcuts', 'Offbeat Workshop', 'offbeat', 3, Date.UTC(2026, 0, 2)],
      ['e', 'The shape of a cloud', 'Somewhere Outside', 'outside', 1, Date.UTC(2025, 11, 31)]
    ];
    const rows = values.map(([id, title, uploader, channel, repeat_count, access_date], i) => ({ uid: i + 1, stream_id: i + 1, service_id: 0, url: `https://example.invalid/video/${id}`, title, uploader, uploader_url: `https://example.invalid/channel/${channel}`, repeat_count, access_date }));
    return { ...normalizeRows(rows), schemaVersion: 9, source: 'Synthetic sample', sample: true };
  }
  return { createSample };
});
