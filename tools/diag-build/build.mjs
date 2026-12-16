// Assembles LINGUA-AI-FULL-DIAGNOSTIC.ps1 from the parts in this folder:
// parts 01..07 (in order) + the two embedded Node probes (probe-static.cjs, probe-db.cjs).
// Output: UTF-8 with BOM, CRLF line endings, at the repository root.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '..', '..');
const read = (f) => fs.readFileSync(path.join(here, f), 'utf8').replace(/\r\n/g, '\n');

const staticProbe = read('probe-static.cjs').replace(/\s+$/, '');
const dbProbe = read('probe-db.cjs').replace(/\s+$/, '');
const probesPart = [
  '',
  '# ---------------------------------------------------------------------------',
  '#  پروب‌های Node (فقط‌خواندنی) — کد در %TEMP% نوشته و اجرا و سپس پاک می‌شود',
  '# ---------------------------------------------------------------------------',
  "$script:ProbeStaticCode = @'",
  staticProbe,
  "'@",
  '',
  "$script:ProbeDbCode = @'",
  dbProbe,
  "'@",
  '',
].join('\n');

const order = [
  '01-header-init.ps1',
  '02-probes.ps1', // placeholder: replaced below when empty/marker
  '03-discovery.ps1',
  '04-section2.ps1',
  '05a-section3.ps1',
  '05b-section4.ps1',
  '06a-section5.ps1',
  '06b-section6.ps1',
  '07-section7-main.ps1',
];

let full = '';
for (const f of order) {
  if (f === '02-probes.ps1') { full += probesPart; continue; }
  let t = read(f);
  if (!t.endsWith('\n')) t += '\n';
  full += t;
}
const outPath = path.join(repo, 'LINGUA-AI-FULL-DIAGNOSTIC.ps1');
const data = Buffer.concat([Buffer.from([0xEF, 0xBB, 0xBF]), Buffer.from(full.replace(/\n/g, '\r\n'), 'utf8')]);
fs.writeFileSync(outPath, data);
console.log('wrote', outPath, data.length, 'bytes,', full.split('\n').length - 1, 'lines');
