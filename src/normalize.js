(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RecapNormalize = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  class DataError extends Error {
    constructor(code, message) { super(message); this.name = 'DataError'; this.code = code; }
  }
  const cleanText = (value, limit = 500) => typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, '').normalize('NFKC').trim().slice(0, limit) : '';
  const validDate = value => Number.isSafeInteger(value) && value >= 0 && value <= 253402300799999;
  const sum = (a, b) => {
    if (!Number.isSafeInteger(a + b)) throw new DataError('count-overflow', 'Play counts exceed the supported numeric range. No recap was generated.');
    return a + b;
  };

  // These are cumulative history records, not individual watch events.
  function normalizeRows(rows) {
    const items = new Map();
    const seen = new Map();
    const counts = { invalid: 0, otherServices: 0, markedOnly: 0, duplicate: 0, missingDates: 0, missingTitles: 0, namedChannels: 0, unknownChannels: 0 };
    for (const row of rows) {
      if (row.uid == null || !Number.isSafeInteger(row.stream_id) || row.stream_id <= 0 || row.uid !== row.stream_id || !Number.isSafeInteger(row.service_id)) { counts.invalid++; continue; }
      if (row.service_id !== 0) { counts.otherServices++; continue; }
      const url = typeof row.url === 'string' ? row.url.trim() : '';
      if (!url || url.length > 4096 || !Number.isSafeInteger(row.repeat_count) || row.repeat_count < 0) { counts.invalid++; continue; }
      if (row.repeat_count === 0) { counts.markedOnly++; continue; }
      const dated = validDate(row.access_date);
      if (dated) {
        const key = `${row.stream_id}:${row.access_date}`;
        const signature = JSON.stringify([url, row.repeat_count]);
        if (seen.has(key)) {
          if (seen.get(key) !== signature) throw new DataError('conflicting-records', 'Conflicting history records were found. Export a fresh backup from the source app.');
          counts.duplicate++;
          continue;
        }
        seen.set(key, signature);
      }
      const title = cleanText(row.title);
      const fullName = cleanText(row.uploader, 4097);
      const name = fullName.slice(0, 500);
      const channelUrl = typeof row.uploader_url === 'string' ? row.uploader_url.trim() : '';
      const channelKey = /^https?:\/\/[^\s]+$/i.test(channelUrl) && channelUrl.length <= 4096 ? `url:${channelUrl}` : fullName && fullName.length <= 4096 ? `name:${fullName.toLowerCase()}` : null;
      const key = `0:${url}`;
      const existing = items.get(key);
      if (existing) {
        existing.plays = sum(existing.plays, row.repeat_count);
        existing.lastSeen = existing.lastSeen === null || !dated ? null : Math.max(existing.lastSeen, row.access_date);
      } else {
        items.set(key, { id: key, title: title || null, channelKey, channelName: name || null, plays: row.repeat_count, lastSeen: dated ? row.access_date : null });
      }
      if (!dated) counts.missingDates++;
      if (!title) counts.missingTitles++;
      if (!channelKey) counts.unknownChannels++;
      else if (channelKey.startsWith('name:')) counts.namedChannels++;
    }
    const messages = {
      invalid: 'history rows were skipped because required identifiers or play counts were invalid or missing.',
      otherServices: 'non-YouTube history rows were excluded. This version covers YouTube only.',
      markedOnly: 'zero-play rows were excluded; marking a video as watched does not establish a playback.',
      duplicate: 'identical rows with the same source history key were counted once.',
      missingDates: 'rows have unknown last-access dates. Their plays remain included, but affected videos are omitted from the last-seen chart.',
      missingTitles: 'rows have no usable video title. No title was inferred.',
      namedChannels: 'rows use uploader names for channel grouping because a channel URL is unavailable. Names can overlap.',
      unknownChannels: 'rows lack channel identity. Their plays remain included under Unknown channel.'
    };
    const warnings = Object.entries(counts).filter(([, count]) => count).map(([code, count]) => ({ code, count, message: `${count} ${messages[code]}` }));
    return { items: [...items.values()], warnings, rowCount: rows.length };
  }
  return { normalizeRows, DataError, sum };
});
