import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { extract } from '../src/hl_extract.mjs';

test('extracts article body, metadata, and markdown from HTML', () => {
  const html = `<!doctype html>
  <html><head>
    <title>Zero-Weight Extraction - Tech Blog</title>
    <meta property="og:title" content="Zero-Weight Extraction">
    <meta property="og:type" content="article">
    <meta name="author" content="Jane Doe">
    <meta property="article:published_time" content="2026-12-28T10:30:00Z">
  </head><body>
    <nav><a href="/">Home</a> <a href="/about">About</a></nav>
    <article>
      <h1>Zero-Weight Extraction</h1>
      <p>Heuristic Learning evolves compact pure JavaScript extractors without neural or tree weights, allowing web clippers and browser extensions to run with minimal bundle size and millisecond latency.</p>
      <p>By compiling structural DOM heuristics and a monomorphic HTML5 parser into a single dependency-free module, extraction stays fast across news articles, technical documentation, forums, and modern blogs.</p>
      <p>This third paragraph provides realistic article length so both the main-content scorer and the article classifier agree that this page is a full-length editorial piece ready for clean Markdown conversion.</p>
    </article>
    <footer>Copyright 2026</footer>
  </body></html>`;

  const res = extract(html);
  assert.equal(res.isArticle, true);
  assert.equal(res.title, 'Zero-Weight Extraction');
  assert.deepEqual(res.authors, ['Jane Doe']);
  assert.equal(res.publishedAt, '2026-12-28');
  assert.match(res.bodyText, /Heuristic Learning evolves compact pure JavaScript/);
  assert.match(res.markdown, /Heuristic Learning evolves compact pure JavaScript/);
  assert.doesNotMatch(res.bodyText, /Copyright 2026/);
});

test('extracts ClipBench-20 SPA fixtures cleanly', () => {
  const zhihu = fs.readFileSync('benchmarks/spa_fixtures/zhihu_zhuanlan.html', 'utf8');
  const xThread = fs.readFileSync('benchmarks/spa_fixtures/x_twitter_thread.html', 'utf8');
  assert.ok(extract(zhihu).bodyText.length > 200);
  assert.ok(extract(xThread).bodyText.length > 200);
});

test('CLI outputs valid JSON and Markdown', () => {
  const out = execFileSync(process.execPath, [
    'bin/cli.mjs',
    'benchmarks/spa_fixtures/x_twitter_thread.html',
    '--format',
    'json'
  ], { encoding: 'utf8' });
  const parsed = JSON.parse(out);
  assert.ok(typeof parsed.bodyText === 'string' && parsed.bodyText.length > 200);
  assert.ok(typeof parsed.markdown === 'string');
});
