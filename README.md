<div align="center">

<img src="assets/logo.png" width="76" height="76" alt="HL-WebXtract Logo" />

# HL-WebXtract

**Clip any webpage, WeChat article, or single Zhihu / X answer into clean Markdown — 12.6 KB, zero dependencies, zero ML weights.**

[English](README.md) · [简体中文](README_zh.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-18181B.svg?style=flat-square)](LICENSE)
[![Bundle Size](https://img.shields.io/badge/gzip--9-12.65_KB-EA580C.svg?style=flat-square)](#benchmarks)
[![Dependencies](https://img.shields.io/badge/dependencies-0-16A34A.svg?style=flat-square)](#js--cli-api)
[![Chrome MV3](https://img.shields.io/badge/Chrome%20%2F%20Edge-MV3%20Extension-2563EB.svg?style=flat-square)](#install-extension)

[Live UI Playground](https://lyra-one.github.io/hl-webxtract/) · [Install Extension](#install-extension) · [JS & CLI API](#js--cli-api) · [Benchmarks](#benchmarks)

</div>

<br />

<div align="center">
  <img src="assets/hero_showcase.png" width="100%" alt="HL Clipper Chrome Extension Showcase" />
</div>

<br />

## Why HL-WebXtract

Most web clippers either ship heavy DOM + Readability + Turndown stacks or embed tens of kilobytes of quantized ML weights. **HL-WebXtract** is evolved via **Heuristic Learning** (gradient-free code evolution) into a single pure JavaScript file with its own monomorphic V8 HTML5 parser, metadata heads, and Markdown renderer.

<table>
  <tr>
    <td width="33%" valign="top">
      <h3>Single-Answer &amp; Block Picker</h3>
      Right-click any <strong>Zhihu answer</strong>, <strong>X/Twitter post</strong>, or forum reply — or toggle the orange <strong>Block Picker</strong> — to clip just that item with per-item author, date, and permalink YAML frontmatter.
    </td>
    <td width="33%" valign="top">
      <h3>WeChat &amp; CJK Native</h3>
      Preserves short CJK chapter headings (<code>## 0引子</code>), figure captions, blockquotes, script <code>create_time</code> dates, and lazy-loaded <code>data-src</code> / <code>data-actualsrc</code> images out of the box.
    </td>
    <td width="33%" valign="top">
      <h3>12.6 KB · 100% Local</h3>
      Zero network calls, zero telemetry, zero external dependencies. Runs identically in Chrome MV3 extensions, Node.js, Cloudflare Workers, and browsers at <strong>3–4×</strong> the speed of GBDT extractors.
    </td>
  </tr>
</table>

---

## Install Extension

HL Clipper (Manifest V3) runs directly on the live rendered DOM — so authenticated pages, WeChat articles, Zhihu threads, and X/Twitter SPAs work without any backend server.

1. Download the repository (or latest extension zip) and unzip `extension/`.
2. Open `chrome://extensions` (or `edge://extensions`) and enable **Developer mode** in the top right.
3. Click **Load unpacked** and select the `extension/` folder.
4. Press `Alt+Shift+C`, click the toolbar icon, or **right-click any answer/selection** to copy clean Markdown with YAML frontmatter.

> **Try it in your browser right now:** Open the [Live Interactive UI Playground](https://lyra-one.github.io/hl-webxtract/) to test the popup, single-answer picker, YAML toggle, and Toast feedback without installing anything.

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

## Benchmarks

Evaluated in the **same Node/V8 process** across **1,136 real pages** against [`webxtract`](https://github.com/taehnkim/webxtract) v0.0.7 (6 quantized GBDT models, `96.22 KB` gzip-9) under a strict zero-leakage protocol (WCXB Held-Out Test 511, AndyTheFactory 424, and AEB Blind 54 were never inspected during evolution).

| Benchmark / Metric | HL-WebXtract | `webxtract` v0.0.7 | Delta |
| :--- | :---: | :---: | :---: |
| **Gzip-9 Bundle Size** (parser + extractor + Markdown) | **12.65 KB** | 96.22 KB | **7.6× smaller** |
| **Node/V8 Median Latency** (AEB / Andy / WCXB / ClipBench) | **3.8–14.8 ms** | 12.5–42.6 ms | **2.9×–3.4× faster** |
| **4.53 MB WeChat Long-Form Live Test** (20k chars) | **17.99 ms** | 70.83 ms | **3.94× faster** |
| **WCXB Held-Out Test (511p)** — Body F1 / `isArticle` Acc | **0.8488 / 66.5%** | 0.8188 / 61.4% | **+0.030 / +5.1%** |
| **ClipBench-20 (Blogs, Docs & Social)** — Body F1 | **0.9723** | 0.9209 | **+0.051** |
| **AndyTheFactory (424p)** — Title Acc / Body F1 | **96.2% / 0.9048** | 97.2% / 0.9058 | **-1.0% / -0.001** |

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
