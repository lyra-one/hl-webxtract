<div align="center">

<img src="assets/logo.png" width="76" height="76" alt="HL-WebXtract Logo" />

# HL-WebXtract

**Clip any webpage, WeChat article, single Zhihu / X answer, or AI conversation into clean Markdown & offline image bundles — 12.65 KB, zero dependencies, zero ML weights.**

[English](README.md) · [简体中文](README_zh.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-18181B.svg?style=flat-square)](LICENSE)
[![Bundle Size](https://img.shields.io/badge/gzip--9-12.65_KB-EA580C.svg?style=flat-square)](#benchmarks)
[![Dependencies](https://img.shields.io/badge/dependencies-0-16A34A.svg?style=flat-square)](#js--cli-api)
[![Chrome MV3](https://img.shields.io/badge/HL%20Clipper-v0.3.0%20MV3-2563EB.svg?style=flat-square)](#install-extension)

[Live UI Playground](https://lyra-one.github.io/hl-webxtract/) · [Install Extension](#install-extension) · [JS & CLI API](#js--cli-api) · [Benchmarks](#benchmarks)

</div>

<br />

<div align="center">
  <img src="assets/hero_showcase.png" width="100%" alt="HL Clipper Chrome Extension Showcase" />
</div>

<br />

## Why HL-WebXtract

Most web clippers either ship heavy DOM + Readability + Turndown stacks or embed tens of kilobytes of quantized ML weights that only return flat plain text. **HL-WebXtract** is evolved via **Heuristic Learning** (gradient-free code evolution) into a single pure JavaScript file (`12.65 KB` gzip-9) with its own monomorphic V8 HTML5 parser, metadata heads, Markdown renderer, and a Chrome MV3 extension built for modern web & AI workflows.

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>AI Chat 3-Level Clipping (v0.3)</h3>
      Native turn-aware clipping for <strong>ChatGPT, Claude, Gemini, DeepSeek, Perplexity &amp; Grok</strong>. Choose <strong>Single Reply</strong>, <strong>Single Turn (Q+A)</strong>, or <strong>All Turns</strong> via right-click, popup tabs, or pressing <code>Tab</code> inside Block Picker — with code fence preservation, UI chrome stripping, and an optional <code>&gt; [!note]- Thinking</code> toggle.
    </td>
    <td width="50%" valign="top">
      <h3>Offline Image Bundles (Anti-Hotlink Bypass)</h3>
      Downloads article images directly inside the active tab's Referer/cookie context (bypassing <strong>WeChat</strong> <code>mmbiz.qpic.cn</code> and <strong>Zhihu</strong> hotlink blocks) and packs a zero-dependency standard UTF-8 <code>.zip</code> (<code>article.md</code> + <code>assets/img-01.jpg</code>) ready for Obsidian or Typora offline.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Single-Answer &amp; Block Picker</h3>
      Right-click any <strong>Zhihu answer</strong>, <strong>X/Twitter post</strong>, or forum reply — or toggle the orange <strong>Block Picker</strong> — to clip just that item with per-item author, date, and permalink YAML frontmatter.
    </td>
    <td width="50%" valign="top">
      <h3>WeChat &amp; CJK Native · 100% Local</h3>
      Preserves short CJK chapter headings (<code>## 0引子</code>), figure captions, blockquotes, script <code>create_time</code> dates, and lazy <code>data-src</code> / <code>data-actualsrc</code> images. Zero network calls, zero telemetry, zero dependencies.
    </td>
  </tr>
</table>

---

## Install Extension (HL Clipper v0.3.0)

HL Clipper (Manifest V3) runs directly on the live rendered DOM — so authenticated pages, WeChat articles, Zhihu threads, X/Twitter SPAs, and AI chat apps work without any backend server.

1. Download the repository (or `hl-clipper-chrome-extension.zip`) and unzip `extension/`.
2. Open `chrome://extensions` (or `edge://extensions`) and enable **Developer mode** in the top right.
3. Click **Load unpacked** and select the `extension/` folder.
4. Use it anywhere:
   - Press `Alt+Shift+C` for smart clip (Selection → current AI Q+A Turn → Full Page)
   - Right-click any **Zhihu answer / X post / AI message** to clip Single Reply, Single Turn (Q+A), or All Turns
   - Click **Offline Image Bundle** in the popup to export `.md` + local `assets/` images in a single `.zip`

---

## JS & CLI API

```js
import { extract } from './src/hl_extract.mjs';

const page = extract(rawHtml, { url: 'https://mp.weixin.qq.com/s/...' });
console.log({
  isArticle: page.isArticle,
  title: page.title,
  authors: page.authors,
  publishedAt: page.publishedAt,
  markdown: page.markdown
});
```

```bash
# Extract clean Markdown or JSON from the command line
npx hl-webxtract page.html --format markdown
cat page.html | npx hl-webxtract --format json
```

---

## Benchmarks (v0.3 · 1,136 Real Pages in Node/V8)

Evaluated in the **same Node/V8 process** against [`webxtract`](https://github.com/taehnkim/webxtract) v0.0.7 (6 quantized GBDT models, `96.22 KB` gzip-9) under a strict zero-leakage protocol (WCXB Held-Out Test 511, AndyTheFactory 424, and AEB Blind 54 were never inspected during evolution).

| Benchmark / Capability | HL-WebXtract v0.3 | `webxtract` v0.0.7 | Delta |
| :--- | :---: | :---: | :---: |
| **Gzip-9 Bundle Size** (parser + extractor + Markdown) | **12.65 KB** | 96.22 KB | **7.6× smaller** |
| **Node/V8 Median Latency** (AEB / Andy / WCXB / ClipBench) | **3.5–13.9 ms** | 6.9–25.8 ms | **1.9×–2.1× faster** |
| **4.53 MB WeChat Long-Form Live Test** (20k chars + 8 imgs) | **17.99 ms** | 70.83 ms | **3.94× faster** |
| **WCXB Held-Out Test (511p)** — Body F1 / `isArticle` Acc | **0.8488 / 66.5%** | 0.8188 / 61.4% | **+0.030 / +5.1%** |
| **ClipBench-20 (Blogs, Docs & Social)** — Body F1 | **0.9727** | 0.9209 | **+0.052** |
| **AndyTheFactory (424p)** — Title / Author / Date Acc | **96.2% / 88.1% / 80.8%** | 97.2% / 92.2% / 83.6% | Zero ML weights |
| **Markdown + Lazy Images + Offline ZIP + AI 3-Level Chat** | **Built-in** | Plain text only | Full clipper workflow |

<p align="center">
  <img src="assets/speed_dumbbell_v8.png" width="100%" alt="Node/V8 Latency Dumbbell and Gzip-9 Bundle Size" />
</p>

<p align="center">
  <img src="assets/radar_f1_18_axes.png" width="100%" alt="18-Axis Unified F1 Radar" />
</p>

<details>
<summary><strong>View full 18-Axis Recall Radar &amp; 6-Axis Metadata Radar</strong></summary>
<br />
<p align="center">
  <img src="assets/radar_recall_18_axes.png" width="100%" alt="18-Axis Unified Recall Radar" />
</p>
<p align="center">
  <img src="assets/radar_metadata_6_axes.png" width="100%" alt="6-Axis Metadata and Article-Classification Radar" />
</p>
</details>

---

## Acknowledgments & License

Built on and benchmarked against:
- [taehnkim/webxtract](https://github.com/taehnkim/webxtract) (MIT) — quantized GBDT HTML extractor that inspired this Heuristic Learning study
- [Murrough-Foley/web-content-extraction-benchmark (WCXB)](https://github.com/Murrough-Foley/web-content-extraction-benchmark) (CC-BY-4.0)
- [AndyTheFactory/article-extraction-dataset](https://github.com/AndyTheFactory/article-extraction-dataset) (Apache-2.0)
- [scrapinghub/article-extraction-benchmark](https://github.com/scrapinghub/article-extraction-benchmark) (MIT)

Released under the [MIT License](LICENSE).
