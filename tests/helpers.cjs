const fs = require('node:fs');
const path = require('node:path');
const fixture = name => JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', name + '.json'), 'utf8'));
function databaseBytes(SQL, records = fixture('valid'), version = 9) {
  const db = new SQL.Database();
  try {
    db.run(fs.readFileSync(path.join(__dirname, 'fixtures', 'schema.sql'), 'utf8'));
    db.run(`PRAGMA user_version = ${version}`);
    const streams = new Set();
    for (const row of records) {
      if (!streams.has(row.uid)) {
        db.run('INSERT INTO streams VALUES (?, ?, ?, ?, ?, ?)', [row.uid, row.service_id, row.url, row.title, row.uploader, row.uploader_url || null]);
        streams.add(row.uid);
      }
      db.run('INSERT INTO stream_history VALUES (?, ?, ?)', [row.uid, row.access_date, row.repeat_count]);
    }
    return db.export();
  } finally { db.close(); }
}
const joined = records => records.map(row => ({ ...row, stream_id: row.uid }));
function pipepipeDatabaseBytes(SQL, records = fixture('pipepipe-valid'), version = 902) {
  const db = new SQL.Database();
  try {
    db.run(fs.readFileSync(path.join(__dirname, 'fixtures', 'pipepipe-schema.sql'), 'utf8'));
    db.run(`PRAGMA user_version = ${version}`);
    const streams = new Set();
    for (const row of records) {
      if (!streams.has(row.uid)) {
        db.run('INSERT INTO streams (uid, service_id, url, title, stream_type, duration, uploader, uploader_url, is_paid) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [row.uid, row.service_id, row.url, row.title, 'VIDEO_STREAM', 60, row.uploader, row.uploader_url || null, row.is_paid]);
        streams.add(row.uid);
      }
      db.run('INSERT INTO stream_history VALUES (?, ?, ?)', [row.uid, row.access_date, row.repeat_count]);
    }
    return db.export();
  } finally { db.close(); }
}
module.exports = { fixture, databaseBytes, pipepipeDatabaseBytes, joined };
