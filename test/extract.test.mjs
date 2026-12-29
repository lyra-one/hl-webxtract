import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { extract } from '../src/hl_extract.mjs';
import { formatAiChatMarkdown } from '../extension/ai_chat.mjs';
import { extractImageUrls, buildOfflineBundleZip } from '../extension/offline_bundle.mjs';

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

test('formats AI chat across single-reply, single-turn Q+A, all-turns, and thinking toggle', () => {
  const turns = [
    { role: 'user', html: '<p>Explain FlashAttention tiling in one snippet.</p>' },
    {
      role: 'assistant',
      thinking: 'First recall online softmax rescaling across SRAM tiles.',
      html: '<p>FlashAttention fuses QK^T, online softmax, and V matmul in SRAM.</p><p>Copy code</p><pre><code class="language-python">def online_softmax(x):\n    return x\n</code></pre>'
    },
    { role: 'user', html: '<p>What is the memory complexity?</p>' },
    { role: 'assistant', html: '<p>O(N) HBM memory instead of O(N^2) attention matrix storage.</p>' }
  ];

  // 1. Single reply without thinking
  const replyOut = formatAiChatMarkdown({
    platform: 'ChatGPT',
    title: 'FlashAttention Notes',
    url: 'https://chatgpt.com/c/demo',
    date: '2026-12-29',
    scope: 'reply',
    includeThinking: false,
    turns: [turns[1]]
  });
  assert.match(replyOut.markdown, /scope: "single-reply"/);
  assert.match(replyOut.markdown, /```python\ndef online_softmax\(x\):/);
  assert.doesNotMatch(replyOut.markdown, /Copy code/);
  assert.doesNotMatch(replyOut.markdown, /\[!note\]- Thinking/);

  // 2. Single turn Q+A with thinking callout enabled
  const turnOut = formatAiChatMarkdown({
    platform: 'Claude',
    title: 'FlashAttention Notes',
    url: 'https://claude.ai/chat/demo',
    date: '2026-12-29',
    scope: 'turn',
    includeThinking: true,
    turns: turns.slice(0, 2)
  });
  assert.match(turnOut.markdown, /scope: "single-turn"/);
  assert.match(turnOut.markdown, /## User/);
  assert.match(turnOut.markdown, /## Claude/);
  assert.match(turnOut.markdown, /> \[!note\]- Thinking\n> First recall online softmax/);

  // 3. All turns
  const allOut = formatAiChatMarkdown({
    platform: 'DeepSeek',
    title: 'FlashAttention Notes',
    url: 'https://chat.deepseek.com/a/chat/s/demo',
    date: '2026-12-29',
    scope: 'all',
    includeThinking: false,
    turns
  });
  assert.equal(allOut.turnCount, 4);
  assert.match(allOut.markdown, /## Turn 1 · User/);
  assert.match(allOut.markdown, /## Turn 2 · User/);
  assert.match(allOut.markdown, /O\(N\) HBM memory/);
});

test('builds standard UTF-8 offline ZIP bundle with rewritten relative image paths', () => {
  const wxUrl = 'https://mmbiz.qpic.cn/mmbiz_jpg/sample/640?wx_fmt=jpeg';
  const zhUrl = 'https://picx.zhimg.com/v2-sample_r.png';
  const md = `# 五道口基模组的年轻人\n\n![](${wxUrl})\n\n正文段落\n\n![图注](${zhUrl})`;
  const urls = extractImageUrls(md);
  assert.deepEqual(urls, [wxUrl, zhUrl]);

  const fakeJpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  const fakePng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);
  const bundle = buildOfflineBundleZip('五道口基模组的年轻人', md, [
    { url: wxUrl, bytes: fakeJpg, mimeType: 'image/jpeg' },
    { url: zhUrl, bytes: fakePng, mimeType: 'image/png' }
  ]);
  assert.equal(bundle.imageCount, 2);
  assert.match(bundle.markdown, /!\[\]\(assets\/img-01\.jpg\)/);
  assert.match(bundle.markdown, /!\[图注\]\(assets\/img-02\.png\)/);
  assert.equal(bundle.zipBytes[0], 0x50); // 'P'
  assert.equal(bundle.zipBytes[1], 0x4b); // 'K'
  fs.writeFileSync('/tmp/hl_test_offline.zip', bundle.zipBytes);
});
