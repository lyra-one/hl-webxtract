import { extract } from './hl_extract.mjs';
import { formatAiChatMarkdown } from './ai_chat.mjs';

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

async function clipAiChat(tabId, scope = 'turn', includeThinking = false, prePayload = null) {
  await ensureContentScript(tabId);
  const payload = prePayload || await chrome.tabs.sendMessage(tabId, {
    type: 'hl_get_ai_chat',
    scope,
    includeThinking
  });
  if (!payload?.isAiChat || !payload?.turns?.length) return false;
  const out = formatAiChatMarkdown({ ...payload, scope, includeThinking });
  const scopeName = scope === 'reply' ? '单条 AI 回复' : (scope === 'all' ? `全部 ${out.turnCount} 条对话` : '本轮问答 Q+A');
  await chrome.tabs.sendMessage(tabId, {
    type: 'hl_copy_and_toast',
    text: out.markdown,
    message: `已复制 ${payload.platform} ${scopeName}（${out.bodyText.length} 字）`
  });
  return true;
}

async function clipBlock(tabId, preHtml = null, preMeta = null) {
  await ensureContentScript(tabId);
  if (!preHtml) {
    // On AI chat sites, right-clicking "copy this reply / block" defaults to single AI reply
    const aiDone = await clipAiChat(tabId, 'reply', false);
    if (aiDone) return true;
  }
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
      title: 'HL Clipper：复制此条回答 / 当前块',
      contexts: ['page', 'selection', 'link', 'image']
    });
    chrome.contextMenus.create({
      id: 'hl-clip-ai-turn',
      title: 'HL Clipper：复制本轮 AI 问答（Q+A）',
      contexts: ['page', 'selection']
    });
    chrome.contextMenus.create({
      id: 'hl-clip-ai-all',
      title: 'HL Clipper：导出全部 AI 对话轮次',
      contexts: ['page', 'selection']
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
    else if (info.menuItemId === 'hl-clip-ai-turn') {
      const ok = await clipAiChat(tab.id, 'turn', false);
      if (!ok) await clipBlock(tab.id);
    } else if (info.menuItemId === 'hl-clip-ai-all') {
      const ok = await clipAiChat(tab.id, 'all', false);
      if (!ok) await clipPage(tab.id);
    } else if (info.menuItemId === 'hl-clip-block') await clipBlock(tab.id);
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
  if (usedSel) return;
  const usedAi = await clipAiChat(tab.id, 'turn', false);
  if (!usedAi) await clipPage(tab.id);
});

chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!sender.tab?.id) return;
  if (msg.type === 'hl_picked_ai' && msg.payload) {
    clipAiChat(sender.tab.id, msg.scope || 'turn', false, msg.payload).catch(console.error);
  } else if (msg.type === 'hl_picked_block') {
    clipBlock(sender.tab.id, msg.html, msg.meta).catch(console.error);
  }
});
