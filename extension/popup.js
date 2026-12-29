import { extract } from './hl_extract.mjs';
import { formatAiChatMarkdown } from './ai_chat.mjs';
import { extractImageUrls, extractInlineDataImages, buildOfflineBundleZip } from './offline_bundle.mjs';

const titleEl = document.getElementById('title');
const metaRowEl = document.getElementById('metaRow');
const previewEl = document.getElementById('preview');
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
let currentMode = 'page'; // 'page' | 'selection' | 'ai-turn' | 'ai-all' | 'ai-reply'

function buildFrontmatterMarkdown(res, url) {
  const fm = ['---'];
  if (res.title) fm.push(`title: "${res.title.replace(/"/g, '\\"')}"`);
  if (res.authors?.length) fm.push(`authors: [${res.authors.map(a => `"${a.replace(/"/g, '\\"')}"`).join(', ')}]`);
  if (res.publishedAt) fm.push(`published: ${res.publishedAt}`);
  if (url) fm.push(`source: ${url}`);
  fm.push('---\n');
  return fm.join('\n') + '\n' + (res.markdown || res.bodyText || '');
}

function getActiveAiOutput() {
  if (!aiPayloads) return null;
  const scope = currentMode === 'ai-all' ? 'all' : (currentMode === 'ai-reply' ? 'reply' : 'turn');
  const raw = aiPayloads[scope];
  if (!raw?.turns?.length) return null;
  const t0 = performance.now();
  const out = formatAiChatMarkdown({ ...raw, scope, includeThinking: includeThinkingEl.checked });
  out._ms = (performance.now() - t0).toFixed(1);
  return out;
}

function render() {
  if (currentMode.startsWith('ai-') && aiPayloads) {
    const out = getActiveAiOutput();
    if (!out) return;
    titleEl.textContent = out.title;
    metaRowEl.textContent = `${out.platform} · ${out.turnCount} 条消息 · ${out.bodyText.length.toLocaleString()} 字 · ${out._ms} ms`;
    badgeEl.textContent = `${out.platform} 对话`;
    badgeEl.className = 'badge ai';
    previewEl.value = out.markdown;
    tabAiTurnBtn.classList.toggle('active', currentMode === 'ai-turn');
    tabAiAllBtn.classList.toggle('active', currentMode === 'ai-all');
    tabAiReplyBtn.classList.toggle('active', currentMode === 'ai-reply');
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

  if (currentMode === 'selection') {
    badgeEl.textContent = '选中片段';
    badgeEl.className = 'badge ok';
    previewEl.value = res.markdown || res.bodyText || '';
  } else {
    badgeEl.textContent = res.isArticle ? '文章' : '非文章';
    badgeEl.className = 'badge ' + (res.isArticle ? 'ok' : 'non');
    previewEl.value = buildFrontmatterMarkdown(res, currentUrl);
  }
  tabSelBtn.classList.toggle('active', currentMode === 'selection');
  tabPageBtn.classList.toggle('active', currentMode === 'page');
}

async function ensureContentScript(tabId) {
  try {
    return await chrome.tabs.sendMessage(tabId, { type: 'hl_ping' });
  } catch {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
    return await chrome.tabs.sendMessage(tabId, { type: 'hl_ping' });
  }
}

async function run() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error('No active tab');
    activeTab = tab;
    currentUrl = tab.url || '';

    const ping = await ensureContentScript(tab.id).catch(() => ({ isAiChat: false }));
    if (ping?.isAiChat) {
      const [turn, all, reply] = await Promise.all([
        chrome.tabs.sendMessage(tab.id, { type: 'hl_get_ai_chat', scope: 'turn' }),
        chrome.tabs.sendMessage(tab.id, { type: 'hl_get_ai_chat', scope: 'all' }),
        chrome.tabs.sendMessage(tab.id, { type: 'hl_get_ai_chat', scope: 'reply' })
      ]);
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
    previewEl.value = String(err?.message || err);
  }
}

tabSelBtn.addEventListener('click', () => { currentMode = 'selection'; render(); });
tabPageBtn.addEventListener('click', () => { currentMode = 'page'; render(); });
tabAiTurnBtn.addEventListener('click', () => { currentMode = 'ai-turn'; render(); });
tabAiAllBtn.addEventListener('click', () => { currentMode = 'ai-all'; render(); });
tabAiReplyBtn.addEventListener('click', () => { currentMode = 'ai-reply'; render(); });
includeThinkingEl.addEventListener('change', () => render());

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
      // 1. Primary: CORS-free extension-context fetch with no-referrer (bypasses WeChat mmbiz.qpic.cn & Zhihu anti-hotlink)
      const extRes = await fetchRemoteImagesInExtension(urls, (d, t) => {
        btn.textContent = `抓图 ${d + inlineImgs.length}/${totalImgs}…`;
      });
      fetched = extRes.fetched;
      // 2. Fallback: page-context fetch for any cookies/same-origin-protected images that failed above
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
