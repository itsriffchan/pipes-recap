const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const files = ['app.js', ...fs.readdirSync(path.join(root, 'src')).filter(name => name.endsWith('.js')).map(name => `src/${name}`), ...fs.readdirSync(__dirname).filter(name => name.endsWith('.cjs')).map(name => `scripts/${name}`)];
for (const file of files) execFileSync(process.execPath, ['--check', path.join(root, file)], { stdio: 'pipe' });
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
assert.equal(ids.length, new Set(ids).size, 'Unique HTML IDs');
for (const match of html.matchAll(/(?:src|href)="([^"#]+)"/g)) assert(fs.existsSync(path.join(root, match[1])), 'Local asset exists');
assert(html.includes("connect-src 'none'"), 'Runtime network connections blocked');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'vendor/manifest.json'), 'utf8'));
for (const [file, hash] of Object.entries(manifest.files)) assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'vendor', file))).digest('hex'), hash, 'Vendor integrity');
for (const file of files.filter(file => file === 'app.js' || file.startsWith('src/'))) {
  const source = fs.readFileSync(path.join(root, file), 'utf8');
  assert(!/console\.|localStorage|sessionStorage|fetch\(|XMLHttpRequest/.test(source), 'No application logging, storage, or network APIs');
}
console.log(`PASS: ${files.length} JavaScript syntax checks, local assets, unique IDs, vendor hashes, and offline/privacy checks.`);
