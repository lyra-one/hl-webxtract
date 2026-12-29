(() => {
  if (window.__hlClipperLoaded) return;
  window.__hlClipperLoaded = true;

  let lastContextEl = null;
  let pickerActive = false;
  let pickerCleanup = null;

  document.addEventListener('contextmenu', (e) => {
    lastContextEl = e.target;
  }, true);

  const BLOCK_SELECTORS = [
    '.AnswerItem',
    '.ContentItem.AnswerItem',
    'article[data-testid="tweet"]',
    '[data-testid="tweet"]',
    'shreddit-comment',
    '.topic-body',
    '.post__body',
    '.comment-body',
    '.CommentItem',
    '.Post-content',
    '.RichContent',
    '.markdown-body',
    '.entry-content',
    '.post-content',
    '.article-content',
    'article',
    '[role="article"]',
    'main',
    'section'
  ];

  function detectBlockMeta(el) {
    const meta = { kind: 'block', title: '', authors: [], publishedAt: '', source: location.href };
    const h1 = document.querySelector('h1.QuestionHeader-title, h1');
    if (h1) meta.title = h1.innerText.trim().slice(0, 180);

    // Zhihu single answer metadata
    if (el.matches?.('.AnswerItem, .ContentItem.AnswerItem')) {
      meta.kind = '知乎回答';
      const authorEl = el.querySelector('.AuthorInfo-name .UserLink-link, meta[itemprop="name"]');
      const author = authorEl?.innerText?.trim() || authorEl?.getAttribute?.('content') || '';
      if (author) meta.authors = [author];
      const urlMeta = el.querySelector('meta[itemprop="url"]');
      if (urlMeta?.getAttribute('content')) meta.source = urlMeta.getAttribute('content');
      const timeEl = el.querySelector('.ContentItem-time, meta[itemprop="dateCreated"]');
      const tRaw = timeEl?.getAttribute?.('content') || timeEl?.innerText || '';
      const dm = tRaw.match(/(\d{4}-\d{2}-\d{2})/);
      if (dm) meta.publishedAt = dm[1];
      return meta;
    }

    // X / Twitter single tweet metadata
    if (el.matches?.('[data-testid="tweet"], article[data-testid="tweet"]')) {
      meta.kind = 'X 帖子';
      const userEl = el.querySelector('[data-testid="User-Name"]');
      if (userEl) {
        const line = userEl.innerText.split('\n')[0]?.trim();
        if (line) meta.authors = [line];
      }
      const timeEl = el.querySelector('time');
      if (timeEl) {
        const dt = timeEl.getAttribute('datetime') || '';
        const dm = dt.match(/(\d{4}-\d{2}-\d{2})/);
        if (dm) meta.publishedAt = dm[1];
        const link = timeEl.closest('a');
        if (link?.href) meta.source = link.href;
      }
      meta.title = meta.authors.length ? `${meta.authors[0]} on X` : 'Post on X';
      return meta;
    }

    if (el.matches?.('shreddit-comment, .comment-body, .CommentItem')) meta.kind = '评论';
    else if (el.matches?.('.topic-body, .post__body')) meta.kind = '帖子楼层';
    else if (el.matches?.('article, [role="article"]')) meta.kind = '文章块';

    const timeEl = el.querySelector?.('time');
    if (timeEl) {
      const dm = (timeEl.getAttribute('datetime') || timeEl.innerText || '').match(/(\d{4}-\d{2}-\d{2})/);
      if (dm) meta.publishedAt = dm[1];
    }
    return meta;
  }

  function findSmartBlock(startEl) {
    if (!startEl || !(startEl instanceof Element)) return null;
    for (const sel of BLOCK_SELECTORS) {
      const match = startEl.closest(sel);
      if (match && match !== document.body && match !== document.documentElement) {
        const txt = (match.innerText || '').trim();
        if (txt.length >= 20) return match;
      }
    }
    let cur = startEl;
    while (cur && cur !== document.body) {
      if ((cur.innerText || '').trim().length >= 80) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  function getSelectionHtml() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return '';
    const txt = sel.toString().trim();
    if (!txt) return '';
    const frag = sel.getRangeAt(0).cloneContents();
    const div = document.createElement('div');
    div.appendChild(frag);
    return div.innerHTML;
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch {}
      ta.remove();
      return ok;
    }
  }

  function showToast(message, isErr = false) {
    const prev = document.getElementById('__hl_clipper_toast');
    if (prev) prev.remove();
    const el = document.createElement('div');
    el.id = '__hl_clipper_toast';
    el.textContent = message;
    Object.assign(el.style, {
      position: 'fixed',
      bottom: '22px',
      right: '22px',
      zIndex: '2147483647',
      padding: '10px 14px',
      borderRadius: '8px',
      background: isErr ? '#991b1b' : '#0f172a',
      color: '#ffffff',
      fontSize: '13px',
      fontWeight: '600',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif',
      boxShadow: '0 8px 24px rgba(15, 23, 42, 0.25)',
      opacity: '1',
      transition: 'opacity 0.25s ease'
    });
    document.body.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 260); }, 2300);
  }

  function stopPicker() {
    if (pickerCleanup) { pickerCleanup(); pickerCleanup = null; }
    pickerActive = false;
  }

  function startPicker() {
    if (pickerActive) { stopPicker(); return; }
    pickerActive = true;

    const overlay = document.createElement('div');
    Object.assign(overlay.style, {
      position: 'fixed',
      pointerEvents: 'none',
      zIndex: '2147483646',
      border: '2px solid #ea580c',
      background: 'rgba(234, 88, 12, 0.10)',
      borderRadius: '6px',
      transition: 'all 0.08s ease'
    });
    const tag = document.createElement('div');
    Object.assign(tag.style, {
      position: 'fixed',
      pointerEvents: 'none',
      zIndex: '2147483647',
      background: '#ea580c',
      color: '#fff',
      fontSize: '11px',
      fontWeight: '600',
      padding: '2px 7px',
      borderRadius: '4px',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif'
    });
    document.body.appendChild(overlay);
    document.body.appendChild(tag);

    let currentBlock = null;
    const onMove = (e) => {
      const target = findSmartBlock(e.target);
      if (!target) return;
      currentBlock = target;
      const r = target.getBoundingClientRect();
      overlay.style.left = r.left + 'px';
      overlay.style.top = r.top + 'px';
      overlay.style.width = r.width + 'px';
      overlay.style.height = r.height + 'px';
      const meta = detectBlockMeta(target);
      tag.textContent = `点击剪藏 · ${meta.kind}`;
      tag.style.left = Math.max(8, r.left) + 'px';
      tag.style.top = Math.max(8, r.top - 22) + 'px';
    };
    const onClick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const target = currentBlock || findSmartBlock(e.target);
      stopPicker();
      if (!target) return;
      const meta = detectBlockMeta(target);
      chrome.runtime.sendMessage({
        type: 'hl_picked_block',
        html: target.outerHTML,
        meta
      });
    };
    const onKey = (e) => {
      if (e.key === 'Escape') { stopPicker(); showToast('已取消点选'); }
    };

    document.addEventListener('mousemove', onMove, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey, true);
    showToast('移动鼠标高亮块，点击剪藏（Esc 取消）');

    pickerCleanup = () => {
      document.removeEventListener('mousemove', onMove, true);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKey, true);
      overlay.remove();
      tag.remove();
    };
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg.type === 'hl_get_selection') {
      sendResponse({ html: getSelectionHtml(), url: location.href, title: document.title });
      return true;
    }
    if (msg.type === 'hl_get_context_block') {
      const block = findSmartBlock(lastContextEl);
      if (!block) { sendResponse({ html: '', meta: null }); return true; }
      sendResponse({ html: block.outerHTML, meta: detectBlockMeta(block) });
      return true;
    }
    if (msg.type === 'hl_get_page') {
      sendResponse({ html: document.documentElement.outerHTML, url: location.href, title: document.title });
      return true;
    }
    if (msg.type === 'hl_copy_and_toast') {
      copyText(msg.text).then((ok) => {
        showToast(ok ? msg.message : '复制失败，请检查剪贴板权限', !ok);
        sendResponse({ ok });
      });
      return true;
    }
    if (msg.type === 'hl_start_picker') {
      startPicker();
      sendResponse({ ok: true });
      return true;
    }
  });
})();
