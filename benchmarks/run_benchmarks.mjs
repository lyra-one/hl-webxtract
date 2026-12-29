import fs from 'fs';
import zlib from 'zlib';
import { performance } from 'perf_hooks';
import { extract } from '../src/hl_extract.mjs';

const manifest = JSON.parse(fs.readFileSync(new URL('./clipbench20_manifest.json', import.meta.url), 'utf8'));
console.log(`ClipBench-20 Manifest loaded: ${manifest.length} pages (${manifest.filter(x => x.type === 'live_url').length} live URLs + ${manifest.filter(x => x.type === 'spa_fixture').length} SPA fixtures)`);

for (const item of manifest.filter(x => x.type === 'spa_fixture')) {
  const html = fs.readFileSync(new URL('./' + item.fixture_file, import.meta.url), 'utf8');
  const t0 = performance.now();
  const res = extract(html, { url: item.url });
  const ms = (performance.now() - t0).toFixed(2);
  console.log(`  [SPA] ${item.id}: title="${res.title}" | isArticle=${res.isArticle} | chars=${res.bodyText.length} | ${ms}ms`);
}

const src = fs.readFileSync(new URL('../src/hl_extract.mjs', import.meta.url), 'utf8');
const min = src.replace(/\/\/[^\n]*/g, '').replace(/^\s+/gm, '').replace(/\n+/g, '\n');
console.log(`Bundle size (gzip-9): ${(zlib.gzipSync(Buffer.from(min), { level: 9 }).length / 1024).toFixed(2)} KB`);
