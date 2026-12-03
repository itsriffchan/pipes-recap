(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('./normalize.js') : root.RecapNormalize, node ? require('../vendor/fflate.js') : root.fflate);
  if (node) module.exports = api;
  else root.RecapImport = api;
})(typeof globalThis === 'object' ? globalThis : this, function (normalization, compression) {
  'use strict';
  const { normalizeRows, DataError } = normalization;
  const LIMITS = Object.freeze({ fileBytes: 32 * 1024 * 1024, databaseBytes: 64 * 1024 * 1024, rows: 100000, zipEntries: 1000 });
  // Released source profiles, not an inference from the selected file's name.
  // PipePipe 5.6.2 pins client bd446b9 and includes the 901/902 schemas.
  const FORMATS = Object.freeze({
    9: { source: 'NewPipe schema 9', streamColumns: [] },
    901: { source: 'PipePipe schema 901', streamColumns: ['is_paid'] },
    902: { source: 'PipePipe schema 902', streamColumns: ['is_paid'] }
  });
  const fail = (code, message) => { throw new DataError(code, message); };
  const crcTable = Uint32Array.from({ length: 256 }, (_, i) => {
    let value = i;
    for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ value >>> 1 : value >>> 1;
    return value >>> 0;
  });
  const crc32 = bytes => {
    let crc = 0xffffffff;
    for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ crc >>> 8;
    return (crc ^ 0xffffffff) >>> 0;
  };

  // Read the central directory first, then inflate only newpipe.db into a bounded
  // buffer. Preferences (including legacy Java serialization) are never decoded.
  function extractDatabase(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let end = -1;
    for (let offset = bytes.length - 22; offset >= Math.max(0, bytes.length - 65557); offset--) {
      if (view.getUint32(offset, true) === 0x06054b50 && offset + 22 + view.getUint16(offset + 20, true) === bytes.length) { end = offset; break; }
    }
    if (end < 0) fail('invalid-zip', 'The ZIP is incomplete or invalid. Export the database again from the source app.');
    const count = view.getUint16(end + 10, true);
    const directoryEnd = view.getUint32(end + 16, true) + view.getUint32(end + 12, true);
    let cursor = view.getUint32(end + 16, true);
    if (view.getUint16(end + 4, true) || view.getUint16(end + 6, true) || count !== view.getUint16(end + 8, true) || count > LIMITS.zipEntries || directoryEnd !== end) fail('unsupported-zip', 'Use a standard single-part NewPipe or PipePipe ZIP backup. Split archives and ZIP64 are unsupported.');
    let entry;
    for (let i = 0; i < count; i++) {
      if (cursor + 46 > directoryEnd || view.getUint32(cursor, true) !== 0x02014b50) fail('invalid-zip', 'The ZIP directory is damaged. Export a fresh backup.');
      const nameLength = view.getUint16(cursor + 28, true);
      const next = cursor + 46 + nameLength + view.getUint16(cursor + 30, true) + view.getUint16(cursor + 32, true);
      if (next > directoryEnd) fail('invalid-zip', 'The ZIP directory is damaged. Export a fresh backup.');
      const name = new TextDecoder().decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
      if (name === 'newpipe.db-wal' && view.getUint32(cursor + 24, true)) fail('live-database', 'This archive contains a live database journal. Use the source app’s Export database action instead.');
      if (name === 'newpipe.db') {
        if (entry) fail('duplicate-database', 'The backup contains more than one database. Export a fresh backup from the source app.');
        entry = { offset: view.getUint32(cursor + 42, true), flags: view.getUint16(cursor + 8, true), method: view.getUint16(cursor + 10, true), crc: view.getUint32(cursor + 16, true), size: view.getUint32(cursor + 24, true), compressed: view.getUint32(cursor + 20, true) };
      }
      cursor = next;
    }
    if (cursor !== directoryEnd) fail('invalid-zip', 'The ZIP directory is damaged. Export a fresh backup.');
    if (!entry) fail('missing-database', 'No newpipe.db was found. Use Export database in NewPipe or PipePipe; settings-only and subscriptions exports do not contain history.');
    if (entry.flags & 1 || ![0, 8].includes(entry.method)) fail('unsupported-zip', 'Encrypted ZIP files and this compression method are unsupported. Use the original backup from NewPipe or PipePipe.');
    if (entry.size < 100 || entry.size > LIMITS.databaseBytes) fail('database-size', 'The database is empty or exceeds the 64 MiB expanded limit.');
    const offset = entry.offset;
    if (offset + 30 > cursor || view.getUint32(offset, true) !== 0x04034b50) fail('invalid-zip', 'The database entry is damaged. Export a fresh backup.');
    const nameLength = view.getUint16(offset + 26, true);
    const start = offset + 30 + nameLength + view.getUint16(offset + 28, true);
    const name = new TextDecoder().decode(bytes.subarray(offset + 30, offset + 30 + nameLength));
    const directoryStart = view.getUint32(end + 16, true);
    if (name !== 'newpipe.db' || view.getUint16(offset + 6, true) !== entry.flags || view.getUint16(offset + 8, true) !== entry.method || start + entry.compressed > directoryStart) fail('invalid-zip', 'The database entry is damaged. Export a fresh backup.');
    const compressed = bytes.subarray(start, start + entry.compressed);
    let database;
    try {
      database = entry.method === 0 ? compressed.slice() : compression.inflateSync(compressed, { out: new Uint8Array(entry.size) });
    } catch { fail('invalid-zip', 'The database could not be decompressed. Export a fresh backup.'); }
    if (database.length !== entry.size || crc32(database) !== entry.crc) fail('checksum', 'The database checksum does not match. The backup may be damaged; export it again.');
    return database;
  }

  function importBackup(input, SQL) {
    if (!(input instanceof Uint8Array) || input.byteLength === 0) fail('empty-file', 'Choose a NewPipe or PipePipe ZIP backup, or its extracted newpipe.db.');
    if (input.byteLength > LIMITS.fileBytes) fail('file-size', 'This file exceeds the 32 MiB input limit. Choose a smaller backup.');
    let bytes = input;
    if (input[0] === 0x50 && input[1] === 0x4b) bytes = extractDatabase(input);
    if (bytes.length < 100 || new TextDecoder().decode(bytes.subarray(0, 16)) !== 'SQLite format 3\u0000') fail('not-sqlite', 'This is not a supported SQLite database. Choose Export database in NewPipe or PipePipe, then select the ZIP.');
    let database;
    let statement;
    try {
      database = new SQL.Database(bytes);
      database.run('PRAGMA trusted_schema = OFF; PRAGMA query_only = ON;');
      const version = database.exec('PRAGMA user_version')[0]?.values[0][0];
      const profile = Object.hasOwn(FORMATS, version) ? FORMATS[version] : null;
      if (!profile) fail('schema-version', 'This database version is unsupported. Source-verified formats: NewPipe schema 9 and PipePipe schemas 901/902. Older PipePipe and PipePipe X backups are not supported.');
      for (const [table, required] of [['streams', ['uid', 'service_id', 'url', 'title', 'uploader', ...profile.streamColumns]], ['stream_history', ['stream_id', 'access_date', 'repeat_count']]]) {
        const record = database.exec(`SELECT type, sql FROM sqlite_schema WHERE name = '${table}'`)[0]?.values[0];
        if (!record || record[0] !== 'table' || !/^CREATE TABLE\b/i.test(record[1])) fail('schema-structure', 'Required history tables are missing or unsupported. Use a full database export from NewPipe or PipePipe.');
        const columns = database.exec(`PRAGMA table_info(${table})`)[0]?.values || [];
        if (required.some(name => !columns.some(column => column[1] === name))) fail('schema-structure', 'Required history columns are missing for this format. Use a full database export from the source app.');
        if (table === 'streams' && !columns.some(column => column[1] === 'uid' && column[5] === 1)) fail('schema-structure', 'The stream identifier schema is unsupported. Use an original export from NewPipe or PipePipe.');
      }
      const optional = database.exec('PRAGMA table_info(streams)')[0].values.some(column => column[1] === 'uploader_url');
      const integrity = database.exec('PRAGMA quick_check(1)')[0]?.values[0][0];
      if (integrity !== 'ok') fail('database-integrity', 'The database is damaged. Export a fresh backup from the source app.');
      statement = database.prepare(`SELECT h.stream_id, h.access_date, h.repeat_count, s.uid, s.service_id, s.url, s.title, s.uploader, ${optional ? 's.uploader_url' : 'NULL AS uploader_url'} FROM stream_history h LEFT JOIN streams s ON s.uid = h.stream_id ORDER BY h.stream_id, h.access_date LIMIT ${LIMITS.rows + 1}`);
      const rows = [];
      while (statement.step()) {
        if (rows.length === LIMITS.rows) fail('row-limit', 'This history exceeds the 100,000-row limit. No records were silently truncated.');
        rows.push(statement.getAsObject());
      }
      return { ...normalizeRows(rows), schemaVersion: version, source: profile.source, sample: false };
    } catch (error) {
      if (error instanceof DataError) throw error;
      fail('database-read', 'The database could not be read. Export a fresh, complete backup from NewPipe or PipePipe and try again.');
    } finally {
      statement?.free();
      database?.close();
    }
  }
  return { importBackup, LIMITS, DataError };
});
