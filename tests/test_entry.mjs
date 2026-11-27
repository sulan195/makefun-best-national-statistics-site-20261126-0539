// Test harness for the NusaData entry (run: node tests/test_entry.mjs).
// Checks: no external URLs, size caps, screenshot dims, main.ts determinism,
// dossier validity, route coverage, JS syntax. No network, stdlib only.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const appDir = join(root, 'app');
const shotsDir = join(root, 'screenshots');
let pass = 0, fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) { pass++; console.log('PASS', name); }
  else { fail++; console.log('FAIL', name, detail); }
};
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');

function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out); else if (e.isFile()) out.push(p);
  }
  return out;
}

// 1. No external URLs anywhere in app/ source (comments included).
const srcFiles = walk(appDir).filter((p) => /\.(html|js|css|json)$/.test(p));
let extHits = [];
for (const p of srcFiles) {
  const t = readFileSync(p, 'utf8');
  const m = t.match(/https?:\/\/[^\s"'<>]+|\/\/[a-z0-9-]+\.[a-z]{2,}/gi);
  if (m) extHits.push(p + ': ' + m.slice(0, 3).join(','));
}
check('no-external-urls', extHits.length === 0, extHits.join(' | '));

// 2. Size caps.
const idx = statSync(join(appDir, 'index.html'));
check('index-under-1MiB', idx.size <= 1048576, idx.size + ' bytes');
let appBytes = 0, appCount = 0;
for (const p of walk(appDir)) { appBytes += statSync(p).size; appCount++; }
check('app-under-16MiB', appBytes <= 16777216, appBytes + ' bytes');
check('app-under-993-entries', appCount <= 993, appCount + ' entries');

// 3. Screenshots: 3-4 files, each <=256KiB, dims long<=1280 short>=360.
function pngDims(b) { return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; }
function jpgDims(b) {
  let o = 2;
  while (o < b.length) {
    if (b[o] !== 0xff) break;
    const m = b[o + 1];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      return { h: b.readUInt16BE(o + 5), w: b.readUInt16BE(o + 7) };
    }
    o += 2 + b.readUInt16BE(o + 2);
  }
  return null;
}
const shots = readdirSync(shotsDir).filter((f) => /\.(png|jpe?g)$/i.test(f) && !f.startsWith('.'));
check('screenshots-3-or-4', shots.length >= 3 && shots.length <= 4, shots.length + ' files');
for (const f of shots) {
  const p = join(shotsDir, f);
  const b = readFileSync(p);
  const d = /\.png$/i.test(f) ? pngDims(b) : jpgDims(b);
  const okSize = statSync(p).size <= 262144;
  const okDims = d && Math.max(d.w, d.h) <= 1280 && Math.min(d.w, d.h) >= 360;
  check('shot-' + f, okSize && !!okDims, (d ? d.w + 'x' + d.h : 'no-dims') + ' ' + statSync(p).size + 'B');
}

// 4. Vendor file unchanged vs kit.
const kitVendor = '/home/hatch/workspace/makefun/best-national-statistics-site-20261126-0539-kit/best-national-statistics-site-20261126-0539-kit/starter/vendor/makefun-frontend.ts';
check('vendor-unchanged', sha(join(root, 'vendor/makefun-frontend.ts')) === sha(kitVendor));

// 5. JS syntax (classic script parse via node --check through a temp import check).
import { execSync } from 'node:child_process';
for (const f of ['data.js', 'charts.js', 'app.js']) {
  try { execSync('node --check ' + join(appDir, f), { stdio: 'pipe' }); check('syntax-' + f, true); }
  catch (e) { check('syntax-' + f, false, String(e.message).slice(0, 200)); }
}

// 6. main.ts determinism: run twice to two dirs, compare dossier bytes.
function runMain(out) {
  execSync('node main.ts', { cwd: root, env: { ...process.env, MAKEFUN_OUTPUT_DIR: out }, stdio: 'pipe' });
}
const outA = join(root, 'out-test-a'), outB = join(root, 'out-test-b');
runMain(outA); runMain(outB);
const dA = readFileSync(join(outA, 'dossier.json'));
const dB = readFileSync(join(outB, 'dossier.json'));
check('main-deterministic', dA.equals(dB), 'dossier bytes differ');
const dossier = JSON.parse(dA.toString('utf8'));
check('dossier-has-screenshots', Array.isArray(dossier.images) && dossier.images.length >= 3 && dossier.images.length <= 4 && dossier.images.every((im) => typeof im.base64 === 'string' && im.base64.length > 1000 && typeof im.sha256 === 'string' && typeof im.name === 'string') && Number.isInteger(dossier.cover) && dossier.cover >= 0 && dossier.cover < dossier.images.length, 'images: ' + (dossier.images || []).length + ', cover: ' + dossier.cover);
check('dossier-text-present', typeof dossier.text === 'string' && dossier.text.length > 1000, 'text len ' + (dossier.text || '').length);

// 7. Routes: every nav href in index.html has a handler in app.js.
const html = readFileSync(join(appDir, 'index.html'), 'utf8');
const appJs = readFileSync(join(appDir, 'app.js'), 'utf8');
const hrefs = [...new Set([...html.matchAll(/href="#\/([a-z-]*)"/g)].map((m) => m[1]))];
const missing = hrefs.filter((r) => !appJs.includes("'" + r + "'") && !appJs.includes('"' + r + '"') && !appJs.includes('/' + r));
check('routes-covered', missing.length === 0, 'missing: ' + missing.join(','));

// 8b. Revisi V2: groupedBar diekspor; grafik dagang + cerita + TPT terbaru ada;
// tidak ada lagi headline TPT 2025; grafik IPM memakai batang tahun observasi.
const chartsJs = readFileSync(join(appDir, 'charts.js'), 'utf8');
const dataJs = readFileSync(join(appDir, 'data.js'), 'utf8');
check('v2-groupedbar-exported', chartsJs.includes('groupedBar') && chartsJs.includes('window.Charts = { bar, groupedBar, line, donut, hbar }'));
check('v2-trade-chart', appJs.includes("chart-eko-trade") && appJs.includes('Charts.groupedBar'));
check('v2-cerita-section', appJs.includes('cerita-grid') && appJs.includes('Ekonomi Tumbuh Stabil') && appJs.includes('Kemiskinan Turun Terus') && appJs.includes('Kesenjangan IPM Antarprovinsi'));
check('v2-tpt-latest', dataJs.includes('id: "tpt-2026"') && !dataJs.includes('id: "tpt-2024"') && appJs.includes("year: 'Agu 2026 · BPS', value: '4,75'"));
check('v2-ipm-bars', appJs.includes("title: 'IPM Nasional per Tahun Observasi'") && appJs.includes('Charts.bar(') && !appJs.includes("chart-ipm-nat'),\n        hdi.points.map((p) => String(p.year)),\n        hdi.points.map((p) => p.value),\n        { color: '#0C4A4A', unit: '', decimals: 2, xValues"));
check('v2-cerita-numbers', ['23.821,1', '8,07', '29,72', '32 dari 38'].every((s) => appJs.includes(s)));

// 8. Serve + fetch smoke test (index + one theme route hash is client-side; check 200 + no 404 for linked locals).
const srv = spawn(process.execPath, ['serve.ts', '--port', '8931'], { cwd: root, stdio: 'pipe' });
await new Promise((r) => setTimeout(r, 1200));
try {
  for (const f of ['/', '/style.css', '/data.js', '/charts.js', '/app.js']) {
    const res = await fetch('http://127.0.0.1:8931' + f);
    check('serve-' + f, res.status === 200, 'status ' + res.status);
  }
} finally { srv.kill(); }

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
