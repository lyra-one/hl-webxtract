<div align="center">

<img src="assets/logo.png" width="76" height="76" alt="HL-WebXtract Logo" />

# HL-WebXtract

**将任意网页、微信公众号长文或知乎 / X 单条回答一键剪藏为干净的 Markdown —— 仅 12.6 KB，零依赖，零模型权重。**

[English](README.md) · [简体中文](README_zh.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-18181B.svg?style=flat-square)](LICENSE)
[![Bundle Size](https://img.shields.io/badge/gzip--9-12.65_KB-EA580C.svg?style=flat-square)](#评测基准)
[![Dependencies](https://img.shields.io/badge/dependencies-0-16A34A.svg?style=flat-square)](#js-与-cli-调用)
[![Chrome MV3](https://img.shields.io/badge/Chrome%20%2F%20Edge-MV3%20插件-2563EB.svg?style=flat-square)](#安装浏览器插件)

[在线 UI 交互预览](https://lyra-one.github.io/hl-webxtract/) · [安装浏览器插件](#安装浏览器插件) · [JS 与 CLI 调用](#js-与-cli-调用) · [评测基准](#评测基准)

</div>

<br />

<div align="center">
  <img src="assets/hero_showcase.png" width="100%" alt="HL Clipper Chrome 插件产品展示" />
</div>

<br />

## 为什么选择 HL-WebXtract

大多数网页剪藏工具要么打包了沉重的 DOM + Readability + Turndown 依赖栈，要么内置几十 KB 的量化机器学习权重。**HL-WebXtract** 通过 **Heuristic Learning（启发式学习，无梯度代码演化）** 迭代出单个零依赖纯 JavaScript 文件，内置面向 V8 单态优化的轻量 HTML5 解析器、元数据头与 Markdown 转换器。

<table>
  <tr>
    <td width="33%" valign="top">
      <h3>单条回答与点选块拾取</h3>
      在<strong>知乎单条回答</strong>、<strong>X / Twitter 帖子</strong>或论坛回复上直接右键，或点击橙色<strong>点选块</strong>按钮，即可只剪藏当前条目，自动附带该答主、发布时间与原文链接的 YAML Frontmatter。
    </td>
    <td width="33%" valign="top">
      <h3>微信公众号与中文原生优化</h3>
      原生保留中文短章节标题（如 <code>## 0引子</code>）、配图图注、引用块、脚本 <code>create_time</code> 发布时间，以及 <code>data-src</code> / <code>data-actualsrc</code> 懒加载图片还原。
    </td>
    <td width="33%" valign="top">
      <h3>12.6 KB · 100% 本地离线</h3>
      零网络请求、零数据回传、零外部依赖。可在 Chrome MV3 插件、Node.js、Cloudflare Workers 与浏览器中一致运行，V8 速度较量化 GBDT 提取器快 <strong>3–4 倍</strong>。
    </td>
  </tr>
</table>

---

## 安装浏览器插件

HL Clipper（Manifest V3）直接读取浏览器标签页中已渲染完成的真实 DOM，因此登录态页面、微信公众号、知乎问答和 X / Twitter 单页应用均无需任何后端服务器。

1. 下载本仓库（或最新扩展压缩包）并解压 `extension/` 目录。
2. 在 Chrome 或 Edge 打开 `chrome://extensions`（或 `edge://extensions`），开启右上角 **开发者模式**。
3. 点击 **加载已解压的扩展程序**，选中 `extension/` 文件夹。
4. 按 `Alt+Shift+C`、点击工具栏图标，或在任意单条回答/选中文本上 **右键**，即可复制带 YAML Frontmatter 的干净 Markdown 或保存为 `.md`。

> **无需安装即可体验：** 打开 [在线 UI 交互预览](https://lyra-one.github.io/hl-webxtract/) 可直接在浏览器里体验插件弹窗、知乎单条回答点选、YAML 开关与 Toast 提示。

---

## JS 与 CLI 调用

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
# 在命令行直接提取 Markdown 或 JSON
npx hl-webxtract page.html --format markdown
cat page.html | npx hl-webxtract --format json
```

---

## 评测基准

在 **同一 Node/V8 进程** 中，跨 **1,136 个真实网页** 与 [`webxtract`](https://github.com/taehnkim/webxtract) v0.0.7（内置 6 个量化 GBDT 模型，`96.22 KB` gzip-9）同场对比；演化全程严格遵守零泄漏协议（WCXB Held-Out Test 511、AndyTheFactory 424 与 AEB Blind 54 从未参与规则演化）。

| 评测项 / 指标 | HL-WebXtract | `webxtract` v0.0.7 | 差值对比 |
| :--- | :---: | :---: | :---: |
| **Gzip-9 打包体积**（解析器 + 提取器 + Markdown） | **12.65 KB** | 96.22 KB | **小 7.6 倍** |
| **Node/V8 中位耗时**（AEB / Andy / WCXB / ClipBench） | **3.8–14.8 ms** | 12.5–42.6 ms | **快 2.9×–3.4×** |
| **4.53 MB 微信公众号两万字长文实测** | **17.99 ms** | 70.83 ms | **快 3.94 倍** |
| **WCXB Held-Out Test (511 页)** — 正文 F1 / 文章判别准确率 | **0.8488 / 66.5%** | 0.8188 / 61.4% | **+0.030 / +5.1%** |
| **ClipBench-20（技术博客、文档与社交）** — 正文 F1 | **0.9723** | 0.9209 | **+0.051** |
| **AndyTheFactory (424 页)** — 标题准确率 / 正文 F1 | **96.2% / 0.9048** | 97.2% / 0.9058 | **-1.0% / -0.001** |

<p align="center">
  <img src="assets/speed_dumbbell_v8.png" width="100%" alt="Node/V8 耗时哑铃图与 Gzip-9 体积对比" />
</p>

<p align="center">
  <img src="assets/radar_f1_18_axes.png" width="100%" alt="18 轴综合 F1 雷达图" />
</p>

<details>
<summary><strong>展开查看 18 轴 Recall 雷达图与 6 轴元数据/文章分类雷达图</strong></summary>
<br />
<p align="center">
  <img src="assets/radar_recall_18_axes.png" width="100%" alt="18 轴综合 Recall 雷达图" />
</p>
<p align="center">
  <img src="assets/radar_metadata_6_axes.png" width="100%" alt="6 轴元数据与文章分类雷达图" />
</p>
</details>

---

## 致谢与开源协议

本项目基于以下开源项目与公开基准构建并完成对比评测：
- [taehnkim/webxtract](https://github.com/taehnkim/webxtract) (MIT) — 启发本次启发式学习实验的轻量 6 头量化 GBDT 网页提取器
- [Murrough-Foley/web-content-extraction-benchmark (WCXB)](https://github.com/Murrough-Foley/web-content-extraction-benchmark) (CC-BY-4.0)
- [AndyTheFactory/article-extraction-dataset](https://github.com/AndyTheFactory/article-extraction-dataset) (Apache-2.0)
- [scrapinghub/article-extraction-benchmark](https://github.com/scrapinghub/article-extraction-benchmark) (MIT)

基于 [MIT License](LICENSE) 开源。
