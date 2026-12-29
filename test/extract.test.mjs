import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { extract, extractMainText } from '../src/hl_extract.mjs';

test('extracts article body, metadata, and markdown from HTML', () => {
  const html = `<!doctype html>
  <html><head>
    <title>Zero-Weight Extraction - Tech Blog</title>
    <meta property="og:title" content="Zero-Weight Extraction">
    <meta name="author" content="Jane Doe">
    <meta property="article:published_time" content="2026-12-28T10:30:00Z">
  </head><body>
    <nav><a href="/">Home</a> <a href="/about">About</a></nav>
    <article>
      <h1>Zero-Weight Extraction</h1>
      <p>Heuristic Learning evolves compact pure JavaScript extractors without neural or tree weights.</p>
      <p>This second paragraph ensures the article body is clearly identified and converted into clean Markdown output for downstream LLM and clipper workflows.</p>
    </article>
    <footer>Copyright 2026</footer>
  </body></html>`;

  const res = extract(html);
  assert.equal(res.isArticle, true);
  assert.equal(res.title, 'Zero-Weight Extraction');
  assert.deepEqual(res.authors, ['Jane Doe']);
  assert.equal(res.publishedAt, '2026-12-28');
  assert.match(res.text, /Heuristic Learning evolves compact pure JavaScript/);
  assert.match(res.markdown, /Heuristic Learning evolves compact pure JavaScript/);
  assert.doesNotMatch(res.text, /Copyright 2026/);
  assert.equal(extractMainText(html), res.text);
});

test('extracts ClipBench-20 SPA fixtures cleanly', () => {
  const zhihu = fs.readFileSync('benchmarks/spa_fixtures/zhihu_zhuanlan.html', 'utf8');
  const xThread = fs.readFileSync('benchmarks/spa_fixtures/x_twitter_thread.html', 'utf8');
  assert.ok(extract(zhihu).text.length > 200);
  assert.ok(extract(xThread).text.length > 200);
});

test('CLI outputs valid JSON and Markdown', () => {
  const out = execFileSync(process.execPath, [
    'bin/cli.mjs',
    'benchmarks/spa_fixtures/x_twitter_thread.html',
    '--format',
    'json'
  ], { encoding: 'utf8' });
  const parsed = JSON.parse(out);
  assert.ok(typeof parsed.text === 'string' && parsed.text.length > 200);
  assert.ok(typeof parsed.markdown === 'string');
});
