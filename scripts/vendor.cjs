const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const target = path.join(__dirname, '..', 'vendor');
fs.mkdirSync(target, { recursive: true });
const files = [
  ['sql.js/dist/sql-wasm-inline.js', 'sql.js'],
  ['sql.js/LICENSE', 'sql.js.LICENSE'],
  ['fflate/umd/index.js', 'fflate.js'],
  ['fflate/LICENSE', 'fflate.LICENSE']
];
const manifest = { versions: { 'sql.js': '1.17.0', fflate: '0.8.3' }, files: {} };
for (const [name, version] of Object.entries(manifest.versions)) {
  const installed = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'node_modules', name, 'package.json'), 'utf8'));
  if (installed.version !== version) throw new Error('Install the pinned packages with npm ci before vendoring.');
}
for (const [source, name] of files) {
  const bytes = fs.readFileSync(path.join(__dirname, '..', 'node_modules', source));
  fs.writeFileSync(path.join(target, name), bytes);
  manifest.files[name] = crypto.createHash('sha256').update(bytes).digest('hex');
}
fs.writeFileSync(path.join(target, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log('Vendored pinned offline SQLite and ZIP readers with licenses.');
