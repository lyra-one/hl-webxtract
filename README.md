# HL-WebXtract

A **11.05 KB (gzipped), zero-dependency, zero-weight pure JavaScript** HTML main-content, Markdown, and metadata extractor evolved via **Heuristic Learning** (gradient-free code evolution) — plus a ready-to-install **Chrome MV3 Clipper Extension** and the open-source **ClipBench-20** benchmark.

- **9.7× smaller** than [`webxtract`](https://github.com/taehnkim/webxtract) v0.0.7 (`11.05 KB` vs `96.22 KB` gzip-9, including our own monomorphic V8 HTML5 parser)
- **2.9×–3.4× faster** in the same Node/V8 runtime (`3.8–14.8 ms` median vs `12.5–42.6 ms`)
- **Higher blind-test F1** on [WCXB Held-Out Test (511 pages)](https://github.com/Murrough-Foley/web-content-extraction-benchmark) (`0.8488` vs `0.8188`) and ClipBench-20 (`0.9723` vs `0.9209`), with higher `isArticle` accuracy (`66.5%` vs `61.4%`)
- **100% local & offline**: runs in Chrome MV3 extensions, browsers, Cloudflare Workers, and Node.js with zero external dependencies and zero ML weights

---

## Benchmarks (1,136 Real Pages in Node/V8)

### 18-Axis Unified F1 Radar (Official Benchmarks + Real-World Blogs & Social Clippers)

![18-Axis F1 Radar](assets/radar_18_axes.svg)

### Same-Process Node/V8 Speed & Gzip-9 Bundle Size

![V8 Speed and Size](assets/speed_size_v8.svg)

### Summary Metrics

| Benchmark | Pages | HL-WebXtract Gen 37 (11.05 KB) | webxtract v0.0.7 (96.22 KB) |
| :--- | :---: | :---: | :---: |
| **WCXB Held-Out Test (Overall)** | 511 | **0.8488 F1** (`5.5 ms`) | 0.8188 F1 (`18.6 ms`) |
| **WCXB Non-Article (6 types)** | 254 | **0.747+ F1** (`isArticle Acc 66.5%`) | 0.6862 F1 (`isArticle Acc 61.4%`) |
| **AndyTheFactory (212 sites)** | 424 | **0.9048 F1** (`2.77 ms` · Date `80.4%` · Author `82.5%`) | 0.9058 F1 (`5.97 ms` · Date `83.3%` · Author `85.6%`) |
| **ScrapingHub AEB (Blind / Full)** | 54 / 181 | 0.9459 / **0.9564 F1** (`3.75 ms`) | **0.9597** / 0.9439 F1 (`12.51 ms`) |
| **ClipBench-20 (Blogs & Social)** | 20 | **0.9723 F1** (`14.8 ms`) | 0.9209 F1 (`42.6 ms`) |

*Strict zero-leakage protocol: HL rules were evolved only on AEB Train (90 pages), WCXB Dev samples, and ClipBench-20. WCXB Held-Out Test (511), AndyTheFactory (424), and AEB Blind Test (54) were never inspected during evolution.*

---

## Quick Start

### 1. Chrome / Edge MV3 Clipper Extension (20 seconds)

1. Open `chrome://extensions` (or `edge://extensions`)
2. Enable **Developer mode** (top right)
3. Click **Load unpacked** and select the `extension/` folder
4. Visit any blog, WeChat article, Zhihu post, X thread, or ArXiv HTML paper and click **HL Clipper** to copy clean Markdown with YAML frontmatter or save `.md` locally.

Because the extension reads the live rendered DOM directly in the browser, it naturally handles client-side SPAs (X/Twitter, Zhihu) and authenticated pages without any backend server.

### 2. Node.js / Edge Workers / Browser ESM

```js
import { extract } from './src/hl_extract.mjs';

const page = extract(rawHtml, { url: 'https://example.com/post' });
console.log({
  isArticle: page.isArticle,
  title: page.title,
  authors: page.authors,
  publishedAt: page.publishedAt,
  bodyText: page.bodyText,
  markdown: page.markdown
});
```

---

## Open-Source ClipBench-20

`benchmarks/clipbench20_manifest.json` lists all 20 real-world clipper targets (18 live-fetched URLs across WeChat MP, Hacker News, Terence Tao, OpenAI, Anthropic, Karpathy, Overreacted, Cloudflare, GitHub README, Substack, ArXiv HTML, Lil'Log, Paul Graham, Hugging Face, Ruanyifeng, CNBlogs, and Juejin, plus 2 faithful post-hydration SPA fixtures in `benchmarks/spa_fixtures/` for Zhihu and X/Twitter).

Run the built-in sanity & bundle-size check:

```bash
npm run bench
```

---

## Acknowledgments & Cited Repositories

This project builds on and benchmarks against the following open-source projects and public datasets:

- **[taehnkim/webxtract](https://github.com/taehnkim/webxtract)** (MIT) — Tae Kim's tiny 6-head quantized GBDT HTML extractor that inspired this Heuristic Learning experiment.
- **[Murrough-Foley/web-content-extraction-benchmark (WCXB)](https://github.com/Murrough-Foley/web-content-extraction-benchmark)** (CC-BY-4.0) — 2,008-page, 7-page-type multi-domain web extraction benchmark.
- **[AndyTheFactory/article-extraction-dataset](https://github.com/AndyTheFactory/article-extraction-dataset)** (Apache-2.0) — 424-article multi-site news/blog extraction and metadata benchmark.
- **[scrapinghub/article-extraction-benchmark](https://github.com/scrapinghub/article-extraction-benchmark)** (MIT) — Classic 181-page article extraction benchmark.

## License

MIT
