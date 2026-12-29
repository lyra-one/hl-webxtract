import { extract } from './hl_extract.mjs';

const titleEl = document.getElementById('title');
const metaRowEl = document.getElementById('metaRow');
const previewEl = document.getElementById('preview');
const badgeEl = document.getElementById('statusBadge');
const modeTabsEl = document.getElementById('modeTabs');
const tabSelBtn = document.getElementById('tabSel');
const tabPageBtn = document.getElementById('tabPage');

let activeTab = null;
let currentUrl = '';
let pageResult = null;
let selResult = null;
let currentMode = 'page';

function buildFrontmatterMarkdown(res, url) {
  const fm = ['---'];
  if (res.title) fm.push(`title: "${res.title.replace(/"/g, '\\"')}"`);
  if (res.authors?.length) fm.push(`authors: [${res.authors.map(a => `"${a.replace(/"/g, '\\"')}"`).join(', ')}]`);
  if (res.publishedAt) fm.push(`published: ${res.publishedAt}`);
  if (url) fm.push(`source: ${url}`);
  fm.push('---\n');
  return fm.join('\n') + '\n' + (res.markdown || res.bodyText || '');
}

function render() {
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

async function run() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error('No active tab');
    activeTab = tab;
    currentUrl = tab.url || '';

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
        return {
          pageHtml: document.documentElement.outerHTML,
          selHtml
        };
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

document.getElementById('pickBtn').addEventListener('click', async () => {
  if (!activeTab?.id) return;
  try {
    await chrome.tabs.sendMessage(activeTab.id, { type: 'hl_start_picker' });
  } catch {
    await chrome.scripting.executeScript({ target: { tabId: activeTab.id }, files: ['content.js'] });
    await chrome.tabs.sendMessage(activeTab.id, { type: 'hl_start_picker' });
  }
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

document.getElementById('copyTxt').addEventListener('click', async (e) => {
  const res = currentMode === 'selection' && selResult ? selResult : pageResult;
  if (!res) return;
  await navigator.clipboard.writeText(res.bodyText || '');
  flash(e.target, '已复制!');
});

document.getElementById('downloadMd').addEventListener('click', () => {
  const res = currentMode === 'selection' && selResult ? selResult : pageResult;
  if (!res) return;
  const md = previewEl.value;
  const slug = (res.title || 'article').toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, '-').slice(0, 60) || 'article';
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${slug}.md`;
  a.click();
});

run();
