import { extract } from './hl_extract.mjs';
import { formatAiChatMarkdown } from './ai_chat.mjs';
import { extractImageUrls, extractInlineDataImages, buildOfflineBundleZip } from './offline_bundle.mjs';

const titleEl = document.getElementById('title');
const metaRowEl = document.getElementById('metaRow');
const previewEl = document.getElementById('preview');
const richPreviewEl = document.getElementById('richPreview');
const viewRichBtn = document.getElementById('viewRich');
const viewRawBtn = document.getElementById('viewRaw');
const imgCountBadgeEl = document.getElementById('imgCountBadge');
const badgeEl = document.getElementById('statusBadge');
const modeTabsEl = document.getElementById('modeTabs');
const tabSelBtn = document.getElementById('tabSel');
const tabPageBtn = document.getElementById('tabPage');
const aiTabsEl = document.getElementById('aiTabs');
const tabAiTurnBtn = document.getElementById('tabAiTurn');
const tabAiAllBtn = document.getElementById('tabAiAll');
const tabAiReplyBtn = document.getElementById('tabAiReply');
const aiOptionsEl = document.getElementById('aiOptions');
const includeThinkingEl = document.getElementById('includeThinking');
const hintTextEl = document.getElementById('hintText');

let activeTab = null;
let currentUrl = '';
let pageResult = null;
let selResult = null;
let aiPayloads = null; // { turn, all, reply, platform }
let frameMediaMap = new Map(); // frameUrl -> Array<{alt, src}>
let currentMode = 'page'; // 'page' | 'selection' | 'ai-turn' | 'ai-all' | 'ai-reply'
let currentView = 'rich'; // 'rich' | 'raw'
const blobUrlCache = new Map();

function buildFrontmatterMarkdown(res, url) {
  const fm = ['---'];
  if (res.title) fm.push(`title: "${res.title.replace(/"/g, '\\"')}"`);
  if (res.authors?.length) fm.push(`authors: [${res.authors.map(a => `"${a.replace(/"/g, '\\"')}"`).join(', ')}]`);
  if (res.publishedAt) fm.push(`published: ${res.publishedAt}`);
  if (url) fm.push(`source: ${url}`);
  fm.push('---\n');
  return fm.join('\n') + '\n' + (res.markdown || res.bodyText || '');
}

function hydrateFramePlaceholders(md) {
  if (!md || !frameMediaMap.size) return md;
  const allFallback = [];
  for (const list of frameMediaMap.values()) allFallback.push(...list);
  let fallbackCursor = 0;
  return md.replace(/HLXFRAME:([^ \n]+?)END/g, (_m, rawSrc) => {
    const exact = frameMediaMap.get(rawSrc);
    if (exact && exact.length) {
      return exact.map((i) => `![${i.alt || 'diagram'}](${i.src})`).join('\n\n');
    }
    // Partial prefix match (e.g. URL query normalized)
    for (const [fUrl, list] of frameMediaMap.entries()) {
      if (fUrl && rawSrc && (fUrl.startsWith(rawSrc) || rawSrc.startsWith(fUrl))) {
        return list.map((i) => `![${i.alt || 'diagram'}](${i.src})`).join('\n\n');
      }
    }
    if (fallbackCursor < allFallback.length) {
      const item = allFallback[fallbackCursor++];
      return `![${item.alt || 'diagram'}](${item.src})`;
    }
    return '';
  });
}

function getActiveAiOutput() {
  if (!aiPayloads) return null;
  const scope = currentMode === 'ai-all' ? 'all' : (currentMode === 'ai-reply' ? 'reply' : 'turn');
  const raw = aiPayloads[scope];
  if (!raw?.turns?.length) return null;
  const t0 = performance.now();
  const out = formatAiChatMarkdown({ ...raw, scope, includeThinking: includeThinkingEl.checked });
  out.markdown = hydrateFramePlaceholders(out.markdown);
  out._ms = (performance.now() - t0).toFixed(1);
  return out;
}

async function fetchImageAsBlobUrl(url) {
  if (blobUrlCache.has(url)) return blobUrlCache.get(url);
  for (const opts of [
    { referrerPolicy: 'no-referrer', credentials: 'omit' },
    { referrerPolicy: 'no-referrer', credentials: 'include' }
  ]) {
    try {
      const resp = await fetch(url, opts);
      if (!resp.ok) continue;
      const blob = await resp.blob();
      if (blob.size > 0) {
        const objUrl = URL.createObjectURL(blob);
        blobUrlCache.set(url, objUrl);
        return objUrl;
      }
    } catch { /* try next */ }
  }
  return '';
}

function renderRichPreview(markdown) {
  richPreviewEl.replaceChildren();
  const text = (markdown || '').replace(/^---\n[\s\S]*?\n---\n*/, '');
  const lines = text.split('\n');
  let inCode = false;
  let codeLines = [];

  const flushCode = () => {
    if (!codeLines.length) return;
    const pre = document.createElement('pre');
    const code = document.createElement('code');
    code.textContent = codeLines.join('\n');
    pre.appendChild(code);
    richPreviewEl.appendChild(pre);
    codeLines = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('```')) {
      if (inCode) { flushCode(); inCode = false; }
      else { inCode = true; }
      continue;
    }
    if (inCode) { codeLines.push(line); continue; }
    if (!trimmed) continue;

    // Image line: ![alt](src)
    const imgMatch = trimmed.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (imgMatch) {
      const [, alt, src] = imgMatch;
      const fig = document.createElement('figure');
      const img = document.createElement('img');
      img.alt = alt || 'image';
      img.referrerPolicy = 'no-referrer';
      img.loading = 'lazy';
      img.src = src;
      if (/^https?:\/\//i.test(src)) {
        img.addEventListener('error', async () => {
          if (img.dataset.retried) return;
          img.dataset.retried = '1';
          const blobUrl = await fetchImageAsBlobUrl(src);
          if (blobUrl) img.src = blobUrl;
        });
      }
      fig.appendChild(img);
      if (alt) {
        const cap = document.createElement('figcaption');
        cap.textContent = alt;
        fig.appendChild(cap);
      }
      richPreviewEl.appendChild(fig);
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      richPreviewEl.appendChild(document.createElement('hr'));
      continue;
    }
    const hMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (hMatch) {
      const el = document.createElement(`h${hMatch[1].length}`);
      el.textContent = hMatch[2];
      richPreviewEl.appendChild(el);
      continue;
    }
    if (trimmed.startsWith('>')) {
      const bq = document.createElement('blockquote');
      bq.textContent = trimmed.replace(/^>\s?/, '');
      richPreviewEl.appendChild(bq);
      continue;
    }
    const p = document.createElement('p');
    p.textContent = trimmed;
    richPreviewEl.appendChild(p);
  }
  if (inCode) flushCode();
}

function updatePreviewPanels(md) {
  previewEl.value = md;
  const totalImgs = extractImageUrls(md).length + extractInlineDataImages(md).length;
  imgCountBadgeEl.textContent = `${totalImgs} 图`;
  imgCountBadgeEl.className = totalImgs > 0 ? 'img-count has-img' : 'img-count';

  const isRich = currentView === 'rich';
  richPreviewEl.hidden = !isRich;
  previewEl.hidden = isRich;
  viewRichBtn.classList.toggle('active', isRich);
  viewRawBtn.classList.toggle('active', !isRich);
  if (isRich) renderRichPreview(md);
}

function render() {
  if (currentMode.startsWith('ai-') && aiPayloads) {
    const out = getActiveAiOutput();
    if (!out) return;
    titleEl.textContent = out.title;
    metaRowEl.textContent = `${out.platform} · ${out.turnCount} 条消息 · ${out.bodyText.length.toLocaleString()} 字 · ${out._ms} ms`;
    badgeEl.textContent = `${out.platform} 对话`;
    badgeEl.className = 'badge ai';
    tabAiTurnBtn.classList.toggle('active', currentMode === 'ai-turn');
    tabAiAllBtn.classList.toggle('active', currentMode === 'ai-all');
    tabAiReplyBtn.classList.toggle('active', currentMode === 'ai-reply');
    updatePreviewPanels(out.markdown);
    return;
  }

  const res = currentMode === 'selection' && selResult ? selResult : pageResult;
  if (!res) return;
  titleEl.textContent = res.title || activeTab?.title || 'Untitled Page';
  const metaBits = [];
  if (res.authors?.length) metaBits.push(`作者 ${res.authors.join(', ')}`);
  if (res.publishedAt) metaBits.push(res.publishedAt);
  metaBits.push(`${(res.bodyText || '').length.toLocaleString()} 字`);
  metaBits.push(`${res._ms} ms`);
  metaRowEl.textContent = metaBits.join(' · ');

  let md = '';
  if (currentMode === 'selection') {
    badgeEl.textContent = '选中片段';
    badgeEl.className = 'badge ok';
    md = res.markdown || res.bodyText || '';
  } else {
    badgeEl.textContent = res.isArticle ? '文章' : '非文章';
    badgeEl.className = 'badge ' + (res.isArticle ? 'ok' : 'non');
    md = buildFrontmatterMarkdown(res, currentUrl);
  }
  tabSelBtn.classList.toggle('active', currentMode === 'selection');
  tabPageBtn.classList.toggle('active', currentMode === 'page');
  updatePreviewPanels(md);
}

async function ensureContentScript(tabId) {
  try {
    return await chrome.tabs.sendMessage(tabId, { type: 'hl_ping' });
  } catch {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
    return await chrome.tabs.sendMessage(tabId, { type: 'hl_ping' });
  }
}

async function collectCrossOriginFrameMedia(tabId) {
  const map = new Map();
  try {
    const frames = await chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      func: () => {
        if (window === window.top) return null;
        const utf8ToB64 = (s) => {
          const b = new TextEncoder().encode(s);
          let bin = '';
          for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode(...b.subarray(i, i + 0x8000));
          return btoa(bin);
        };
        const items = [];
        document.querySelectorAll('svg').forEach((svg) => {
          if (svg.parentElement?.closest('svg')) return;
          const r = svg.getBoundingClientRect();
          const hasText = Boolean(svg.querySelector('text'));
          const big = Math.max(r.width, r.height) >= 80 && Math.min(r.width, r.height) >= 50;
          if (!hasText && !big) return;
          try {
            const c = svg.cloneNode(true);
            if (!c.getAttribute('xmlns')) c.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
            if (!c.getAttribute('width') && r.width > 0) c.setAttribute('width', String(Math.round(r.width)));
            if (!c.getAttribute('height') && r.height > 0) c.setAttribute('height', String(Math.round(r.height)));
            const xml = new XMLSerializer().serializeToString(c);
            const alt = (svg.querySelector('title')?.textContent || svg.querySelector('text')?.textContent || 'diagram')
              .replace(/[\[\]\r\n\s]+/g, ' ').trim().slice(0, 80) || 'diagram';
            items.push({ alt, src: `data:image/svg+xml;base64,${utf8ToB64(xml)}` });
          } catch {}
        });
        document.querySelectorAll('canvas').forEach((cv) => {
          try {
            if (Math.max(cv.width, cv.clientWidth) < 80 || Math.min(cv.height, cv.clientHeight) < 50) return;
            const src = cv.toDataURL('image/png');
            if (src.startsWith('data:image/')) items.push({ alt: cv.getAttribute('aria-label') || 'chart', src });
          } catch {}
        });
        return items.length ? { url: location.href, items } : null;
      }
    });
    for (const f of frames || []) {
      if (f?.result?.items?.length) {
        map.set(f.result.url || `frame-${f.frameId}`, f.result.items);
      }
    }
  } catch { /* ignore restricted frames */ }
  return map;
}

async function run() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error('No active tab');
    activeTab = tab;
    currentUrl = tab.url || '';

    const ping = await ensureContentScript(tab.id).catch(() => ({ isAiChat: false }));
    if (ping?.isAiChat) {
      const [turn, all, reply, fMap] = await Promise.all([
        chrome.tabs.sendMessage(tab.id, { type: 'hl_get_ai_chat', scope: 'turn' }),
        chrome.tabs.sendMessage(tab.id, { type: 'hl_get_ai_chat', scope: 'all' }),
        chrome.tabs.sendMessage(tab.id, { type: 'hl_get_ai_chat', scope: 'reply' }),
        collectCrossOriginFrameMedia(tab.id)
      ]);
      frameMediaMap = fMap;
      if (all?.turns?.length) {
        aiPayloads = { turn, all, reply, platform: all.platform };
        aiTabsEl.hidden = false;
        aiOptionsEl.hidden = false;
        modeTabsEl.hidden = true;
        currentMode = 'ai-turn';
        hintTextEl.textContent = `已识别 ${all.platform} · 点选块模式下按 Tab 切换单条 / 本轮 / 全部`;
        render();
        return;
      }
    }

    const [{ result: payload }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const sel = window.getSelection();
        let selHtml = '';
        if (sel && !sel.isCollapsed && sel.rangeCount > 0 && sel.toString().trim()) {
          const div = document.createElement('div');
          div.appendChild(sel.getRangeAt(0).cloneContents());
          selHtml = div.innerHTML;
        }
        return { pageHtml: document.documentElement.outerHTML, selHtml };
      }
    });

    const t0 = performance.now();
    pageResult = extract(payload.pageHtml, { url: currentUrl });
    pageResult._ms = (performance.now() - t0).toFixed(1);

    if (payload.selHtml) {
      const t1 = performance.now();
      selResult = extract(`<!doctype html><html><body><article>${payload.selHtml}</article></body></html>`, { url: currentUrl });
      selResult.title = pageResult.title || tab.title;
      selResult._ms = (performance.now() - t1).toFixed(1);
      modeTabsEl.hidden = false;
      currentMode = 'selection';
    } else {
      modeTabsEl.hidden = true;
      currentMode = 'page';
    }
    render();
  } catch (err) {
    titleEl.textContent = '当前页面无法提取';
    badgeEl.textContent = '受限页面';
    currentView = 'raw';
    updatePreviewPanels(String(err?.message || err));
  }
}

tabSelBtn.addEventListener('click', () => { currentMode = 'selection'; render(); });
tabPageBtn.addEventListener('click', () => { currentMode = 'page'; render(); });
tabAiTurnBtn.addEventListener('click', () => { currentMode = 'ai-turn'; render(); });
tabAiAllBtn.addEventListener('click', () => { currentMode = 'ai-all'; render(); });
tabAiReplyBtn.addEventListener('click', () => { currentMode = 'ai-reply'; render(); });
includeThinkingEl.addEventListener('change', () => render());
viewRichBtn.addEventListener('click', () => { currentView = 'rich'; updatePreviewPanels(previewEl.value); });
viewRawBtn.addEventListener('click', () => { currentView = 'raw'; updatePreviewPanels(previewEl.value); });

document.getElementById('pickBtn').addEventListener('click', async () => {
  if (!activeTab?.id) return;
  await ensureContentScript(activeTab.id);
  await chrome.tabs.sendMessage(activeTab.id, { type: 'hl_start_picker' });
  window.close();
});

function flash(btn, text) {
  const orig = btn.textContent;
  btn.textContent = text;
  setTimeout(() => { btn.textContent = orig; }, 1200);
}

document.getElementById('copyMd').addEventListener('click', async (e) => {
  if (!previewEl.value) return;
  await navigator.clipboard.writeText(previewEl.value);
  flash(e.target, '已复制!');
});

async function fetchRemoteImagesInExtension(urls, onProgress) {
  const fetched = [];
  const failed = [];
  const list = urls.slice(0, 40);
  let done = 0;
  for (const url of list) {
    let ok = false;
    for (const opts of [
      { referrerPolicy: 'no-referrer', credentials: 'omit' },
      { referrerPolicy: 'no-referrer', credentials: 'include' }
    ]) {
      try {
        const resp = await fetch(url, opts);
        if (!resp.ok) continue;
        const mimeType = resp.headers.get('content-type') || '';
        const buf = await resp.arrayBuffer();
        if (buf.byteLength > 0 && buf.byteLength <= 15 * 1024 * 1024) {
          fetched.push({ url, bytes: new Uint8Array(buf), mimeType });
          ok = true;
          break;
        }
      } catch { /* try next */ }
    }
    if (!ok) failed.push(url);
    done++;
    if (onProgress) onProgress(done, list.length);
  }
  return { fetched, failed };
}

document.getElementById('downloadBundle').addEventListener('click', async (e) => {
  const btn = e.currentTarget;
  const md = previewEl.value;
  if (!md || !activeTab?.id) return;
  const orig = btn.textContent;
  const rawTitle = titleEl.textContent || 'clip';
  const slug = rawTitle.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, '-').slice(0, 60) || 'clip';
  const urls = extractImageUrls(md);
  const inlineImgs = extractInlineDataImages(md);
  const totalImgs = urls.length + inlineImgs.length;
  try {
    btn.disabled = true;
    btn.textContent = totalImgs ? `抓图 0/${totalImgs}…` : '打包中…';
    let fetched = [];
    if (urls.length) {
      const extRes = await fetchRemoteImagesInExtension(urls, (d) => {
        btn.textContent = `抓图 ${d + inlineImgs.length}/${totalImgs}…`;
      });
      fetched = extRes.fetched;
      if (extRes.failed.length) {
        try {
          await ensureContentScript(activeTab.id);
          const resp = await chrome.tabs.sendMessage(activeTab.id, { type: 'hl_fetch_images', urls: extRes.failed });
          if (resp?.images?.length) fetched.push(...resp.images);
        } catch { /* ignore fallback errors */ }
      }
    }
    const bundle = buildOfflineBundleZip(slug, md, fetched);
    const blob = new Blob([bundle.zipBytes], { type: 'application/zip' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = bundle.filename;
    a.click();
    btn.textContent = bundle.imageCount ? `已存 ${bundle.imageCount} 图!` : '已存 .zip!';
  } catch (err) {
    btn.textContent = '打包失败';
    console.error('Offline bundle error:', err);
  } finally {
    btn.disabled = false;
    setTimeout(() => { btn.textContent = orig; }, 1600);
  }
});

document.getElementById('downloadMd').addEventListener('click', () => {
  const md = previewEl.value;
  if (!md) return;
  const rawTitle = titleEl.textContent || 'clip';
  const slug = rawTitle.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, '-').slice(0, 60) || 'clip';
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${slug}.md`;
  a.click();
});

run();
