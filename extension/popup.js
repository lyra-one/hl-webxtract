import { extract } from './hl_extract.mjs';

const titleEl = document.getElementById('title');
const metaRowEl = document.getElementById('metaRow');
const previewEl = document.getElementById('preview');
const badgeEl = document.getElementById('statusBadge');

let currentResult = null;
let currentUrl = '';

function buildFrontmatterMarkdown(res, url) {
  const fm = ['---'];
  if (res.title) fm.push(`title: "${res.title.replace(/"/g, '\"')}"`);
  if (res.authors?.length) fm.push(`authors: [${res.authors.map(a => `"${a.replace(/"/g, '\"')}"`).join(', ')}]`);
  if (res.publishedAt) fm.push(`published: ${res.publishedAt}`);
  if (url) fm.push(`source: ${url}`);
  fm.push('---\n');
  return fm.join('\n') + '\n' + (res.markdown || res.bodyText || '');
}

async function run() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error('No active tab');
    currentUrl = tab.url || '';
    const [{ result: html }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => document.documentElement.outerHTML
    });
    const t0 = performance.now();
    const res = extract(html, { url: currentUrl });
    const ms = (performance.now() - t0).toFixed(1);
    currentResult = res;

    titleEl.textContent = res.title || tab.title || 'Untitled Page';
    const metaBits = [];
    if (res.authors?.length) metaBits.push(`By ${res.authors.join(', ')}`);
    if (res.publishedAt) metaBits.push(res.publishedAt);
    metaBits.push(`${res.bodyText.length.toLocaleString()} chars`);
    metaBits.push(`${ms} ms`);
    metaRowEl.textContent = metaBits.join(' · ');

    badgeEl.textContent = res.isArticle ? 'Article' : 'Non-Article';
    badgeEl.className = 'badge ' + (res.isArticle ? 'ok' : 'non');
    previewEl.value = buildFrontmatterMarkdown(res, currentUrl);
  } catch (err) {
    titleEl.textContent = 'Cannot extract on this page';
    badgeEl.textContent = 'Restricted';
    previewEl.value = String(err?.message || err);
  }
}

async function flash(btn, text) {
  const orig = btn.textContent;
  btn.textContent = text;
  setTimeout(() => { btn.textContent = orig; }, 1200);
}

document.getElementById('copyMd').addEventListener('click', async (e) => {
  if (!currentResult) return;
  await navigator.clipboard.writeText(buildFrontmatterMarkdown(currentResult, currentUrl));
  flash(e.target, 'Copied!');
});

document.getElementById('copyTxt').addEventListener('click', async (e) => {
  if (!currentResult) return;
  await navigator.clipboard.writeText(currentResult.bodyText || '');
  flash(e.target, 'Copied!');
});

document.getElementById('downloadMd').addEventListener('click', () => {
  if (!currentResult) return;
  const md = buildFrontmatterMarkdown(currentResult, currentUrl);
  const slug = (currentResult.title || 'article').toLowerCase().replace(/[^a-z0-9一-鿿]+/g, '-').slice(0, 60) || 'article';
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${slug}.md`;
  a.click();
});

run();
