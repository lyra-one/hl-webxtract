import { extract } from './hl_extract.mjs';

function buildFrontmatterMarkdown(res, url) {
  const fm = ['---'];
  if (res.title) fm.push(`title: "${res.title.replace(/"/g, '\\"')}"`);
  if (res.authors?.length) fm.push(`authors: [${res.authors.map(a => `"${a.replace(/"/g, '\\"')}"`).join(', ')}]`);
  if (res.publishedAt) fm.push(`published: ${res.publishedAt}`);
  if (url) fm.push(`source: ${url}`);
  fm.push('---\n');
  return fm.join('\n') + '\n' + (res.markdown || res.bodyText || '');
}

async function ensureContentScript(tabId) {
  try {
    await chrome.tabs.sendMessage(tabId, { type: 'hl_ping' });
  } catch {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
  }
}

function wrapFragment(html) {
  return `<!doctype html><html><body><article>${html}</article></body></html>`;
}

async function clipSelection(tabId) {
  await ensureContentScript(tabId);
  const resp = await chrome.tabs.sendMessage(tabId, { type: 'hl_get_selection' });
  if (!resp?.html) return false;
  const res = extract(wrapFragment(resp.html), { url: resp.url || '' });
  const md = res.markdown || res.bodyText || '';
  await chrome.tabs.sendMessage(tabId, {
    type: 'hl_copy_and_toast',
    text: md,
    message: `已复制选中 Markdown（${md.length} 字）`
  });
  return true;
}

async function clipBlock(tabId, preHtml = null, preMeta = null) {
  await ensureContentScript(tabId);
  let html = preHtml;
  let meta = preMeta;
  if (!html) {
    const resp = await chrome.tabs.sendMessage(tabId, { type: 'hl_get_context_block' });
    html = resp?.html;
    meta = resp?.meta;
  }
  if (!html) return clipPage(tabId);
  const res = extract(wrapFragment(html), { url: meta?.source || '' });
  if (meta?.title) res.title = meta.title;
  if (meta?.authors?.length) res.authors = meta.authors;
  if (meta?.publishedAt) res.publishedAt = meta.publishedAt;
  const md = buildFrontmatterMarkdown(res, meta?.source || '');
  const label = meta?.kind || '当前块';
  await chrome.tabs.sendMessage(tabId, {
    type: 'hl_copy_and_toast',
    text: md,
    message: `已复制 ${label} Markdown（${(res.bodyText || '').length} 字）`
  });
  return true;
}

async function clipPage(tabId) {
  await ensureContentScript(tabId);
  const resp = await chrome.tabs.sendMessage(tabId, { type: 'hl_get_page' });
  if (!resp?.html) return false;
  const res = extract(resp.html, { url: resp.url || '' });
  if (!res.title && resp.title) res.title = resp.title;
  const md = buildFrontmatterMarkdown(res, resp.url || '');
  await chrome.tabs.sendMessage(tabId, {
    type: 'hl_copy_and_toast',
    text: md,
    message: `已复制整页 Markdown（${(res.bodyText || '').length} 字）`
  });
  return true;
}

function setupMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'hl-clip-block',
      title: 'HL Clipper：复制这条回答 / 当前块',
      contexts: ['page', 'selection', 'link', 'image']
    });
    chrome.contextMenus.create({
      id: 'hl-clip-selection',
      title: 'HL Clipper：复制选中内容为 Markdown',
      contexts: ['selection']
    });
    chrome.contextMenus.create({
      id: 'hl-clip-page',
      title: 'HL Clipper：剪藏整页为 Markdown',
      contexts: ['page', 'selection']
    });
  });
}

chrome.runtime.onInstalled.addListener(setupMenus);
chrome.runtime.onStartup.addListener(setupMenus);

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab?.id) return;
  try {
    if (info.menuItemId === 'hl-clip-selection') await clipSelection(tab.id);
    else if (info.menuItemId === 'hl-clip-block') await clipBlock(tab.id);
    else if (info.menuItemId === 'hl-clip-page') await clipPage(tab.id);
  } catch (err) {
    console.error('HL Clipper contextMenu error:', err);
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'clip-smart') return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  const usedSel = await clipSelection(tab.id);
  if (!usedSel) await clipPage(tab.id);
});

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (msg.type === 'hl_picked_block' && sender.tab?.id) {
    clipBlock(sender.tab.id, msg.html, msg.meta).catch(console.error);
  }
});
