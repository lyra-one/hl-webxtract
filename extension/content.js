(() => {
  if (window.__hlClipperLoaded) return;
  window.__hlClipperLoaded = true;

  let lastContextEl = null;
  let pickerActive = false;
  let pickerCleanup = null;

  document.addEventListener('contextmenu', (e) => {
    lastContextEl = e.target;
  }, true);

  // --- AI Chat Platform Adapters (ChatGPT / Claude / Gemini / DeepSeek / Perplexity / Grok) ---
  const AI_PLATFORMS = [
    {
      name: 'ChatGPT',
      match: /(?:^|\.)(?:chatgpt\.com|chat\.openai\.com)$/i,
      userSel: '[data-message-author-role="user"]',
      assistantSel: '[data-message-author-role="assistant"]',
      turnSel: 'article[data-testid^="conversation-turn-"]',
      thinkSel: '[data-testid*="thought"], .result-thinking'
    },
    {
      name: 'Claude',
      match: /(?:^|\.)claude\.ai$/i,
      userSel: '[data-testid="user-message"]',
      assistantSel: '.font-claude-response, [data-testid="assistant-message"], .standard-markdown',
      turnSel: '[data-testid="chat-message-group"], .group',
      thinkSel: '[data-testid="thinking-block"], .thinking-block'
    },
    {
      name: 'Gemini',
      match: /(?:^|\.)gemini\.google\.com$/i,
      userSel: 'user-query, .user-query-container, [data-test-id="user-query"]',
      assistantSel: 'model-response, .model-response-container, message-content',
      turnSel: '.conversation-container, .turn-container',
      thinkSel: 'model-thoughts, .thoughts-container'
    },
    {
      name: 'DeepSeek',
      match: /(?:^|\.)chat\.deepseek\.com$/i,
      userSel: '[class*="user-message"], .fbb737a4',
      assistantSel: '.ds-markdown, [class*="assistant-message"]',
      turnSel: '.ds-message',
      thinkSel: '.ds-think-content, [class*="think-content"]'
    },
    {
      name: 'Perplexity',
      match: /(?:^|\.)perplexity\.ai$/i,
      userSel: '[data-testid="user-query"], h1.group\\/query',
      assistantSel: '.prose, [data-testid="answer-content"]',
      turnSel: '[data-testid="thread-turn"]',
      thinkSel: '[data-testid="thinking-steps"]'
    },
    {
      name: 'Grok',
      match: /(?:^|\.)grok\.com$/i,
      userSel: '[data-testid="user-message"], .message-bubble.user',
      assistantSel: '[data-testid="assistant-message"], .response-content-markdown',
      turnSel: '[data-testid="message-row"]',
      thinkSel: '[data-testid="thinking-container"]'
    }
  ];

  function detectAiPlatform() {
    const host = location.hostname || '';
    for (const p of AI_PLATFORMS) {
      if (p.match.test(host)) return p;
    }
    // Also support Grok on x.com/i/grok
    if (/(?:^|\.)x\.com$/i.test(host) && location.pathname.startsWith('/i/grok')) {
      return AI_PLATFORMS[5];
    }
    return null;
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function isContentSvg(svg) {
    if (!svg || svg.closest('button, [role="toolbar"], nav, header, footer')) return false;
    if (svg.querySelector('text')) return true;
    const r = svg.getBoundingClientRect ? svg.getBoundingClientRect() : { width: 0, height: 0 };
    if (Math.max(r.width, r.height) >= 80 && Math.min(r.width, r.height) >= 50) return true;
    const vb = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
    if (vb.length === 4 && Math.max(vb[2], vb[3]) >= 80 && Math.min(vb[2], vb[3]) >= 50) return true;
    return svg.querySelectorAll('path, rect, circle, polygon, line').length >= 6;
  }

  function serializeSvgToMedia(svg) {
    try {
      const r = svg.getBoundingClientRect ? svg.getBoundingClientRect() : { width: 0, height: 0 };
      const copy = svg.cloneNode(true);
      if (!copy.getAttribute('xmlns')) copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      const vb = (copy.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
      if (!copy.getAttribute('width')) {
        const w = Math.round(r.width) || (vb.length === 4 && vb[2] > 0 ? Math.round(vb[2]) : 800);
        copy.setAttribute('width', String(w));
      }
      if (!copy.getAttribute('height')) {
        const h = Math.round(r.height) || (vb.length === 4 && vb[3] > 0 ? Math.round(vb[3]) : 450);
        copy.setAttribute('height', String(h));
      }
      const xml = new XMLSerializer().serializeToString(copy);
      const label = (
        svg.querySelector('title')?.textContent ||
        svg.getAttribute('aria-label') ||
        svg.querySelector('text')?.textContent ||
        'diagram'
      ).replace(/[\[\]\r\n\s]+/g, ' ').trim().slice(0, 80) || 'diagram';
      return { alt: label, src: `data:image/svg+xml;base64,${utf8ToBase64(xml)}` };
    } catch {
      return null;
    }
  }

  function serializeCanvasToMedia(canvas) {
    try {
      const r = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : { width: canvas.width, height: canvas.height };
      if (Math.max(r.width, canvas.width) < 120 || Math.min(r.height, canvas.height) < 60) return null;
      const src = canvas.toDataURL('image/png');
      if (!src || !src.startsWith('data:image/')) return null;
      const alt = (canvas.getAttribute('aria-label') || 'chart').replace(/[\[\]\r\n\s]+/g, ' ').trim().slice(0, 80) || 'chart';
      return { alt, src };
    } catch {
      return null;
    }
  }

  function serializeBlobImgToMedia(img) {
    try {
      if (!img.complete || img.naturalWidth < 40 || img.naturalHeight < 40) return null;
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      c.getContext('2d').drawImage(img, 0, 0);
      const src = c.toDataURL('image/png');
      if (!src || !src.startsWith('data:image/')) return null;
      const alt = (img.alt || 'image').replace(/[\[\]\r\n\s]+/g, ' ').trim().slice(0, 80) || 'image';
      return { alt, src };
    } catch {
      return null;
    }
  }

  function collectDeepMedia(node, out) {
    if (!node || !node.querySelectorAll) return;
    node.querySelectorAll('svg').forEach((svg) => {
      if (isContentSvg(svg)) {
        const m = serializeSvgToMedia(svg);
        if (m) out.push(m);
      }
    });
    node.querySelectorAll('canvas').forEach((cv) => {
      const m = serializeCanvasToMedia(cv);
      if (m) out.push(m);
    });
    node.querySelectorAll('img').forEach((img) => {
      const s = (img.src || img.getAttribute('data-src') || '').trim();
      if (s.startsWith('blob:')) {
        const m = serializeBlobImgToMedia(img);
        if (m) out.push(m);
      } else if (/^(?:https?:\/\/|data:image\/)/i.test(s) && (img.naturalWidth === 0 || img.naturalWidth >= 48)) {
        out.push({ alt: (img.alt || '').replace(/[\[\]\r\n\s]+/g, ' ').trim(), src: s });
      }
    });
  }

  function queryFrameViaPostMessage(frame, timeoutMs = 400) {
    return new Promise((resolve) => {
      if (!frame?.contentWindow) { resolve([]); return; }
      const reqId = `hlf_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      let settled = false;
      const done = (items) => {
        if (settled) return;
        settled = true;
        window.removeEventListener('message', onMsg);
        clearTimeout(timer);
        resolve(Array.isArray(items) ? items : []);
      };
      const onMsg = (e) => {
        if (e.data?.type === 'hl_extract_frame_resp' && e.data.reqId === reqId) {
          done(e.data.items);
        }
      };
      const timer = setTimeout(() => done([]), timeoutMs);
      window.addEventListener('message', onMsg);
      try {
        frame.contentWindow.postMessage({ type: 'hl_extract_frame', reqId }, '*');
      } catch {
        done([]);
      }
    });
  }

  async function hydrateCrossOriginFramesInPayload(payload) {
    if (!payload?.turns?.length || !payload._frameRefs?.size) return payload;
    const entries = Array.from(payload._frameRefs.entries());
    const results = await Promise.all(
      entries.map(async ([token, frame]) => [token, await queryFrameViaPostMessage(frame)])
    );
    const tokenToHtml = new Map();
    for (const [token, items] of results) {
      if (!items.length) {
        tokenToHtml.set(token, '');
      } else {
        const imgs = items
          .map((it) => {
            const alt = (it.alt || 'diagram').replace(/"/g, '&quot;');
            return `<p><img alt="${alt}" src="${it.src}"></p>`;
          })
          .join('');
        tokenToHtml.set(token, imgs);
      }
    }
    for (const t of payload.turns) {
      if (!t.html) continue;
      for (const [token, repl] of tokenToHtml.entries()) {
        if (t.html.includes(token)) {
          t.html = t.html.replace(new RegExp(`<p>\\s*${token}\\s*</p>`, 'g'), repl).split(token).join(repl);
        }
      }
    }
    return payload;
  }

  function cloneCleanMessage(el, thinkSel, frameRefs = null) {
    // Capture live inline SVG diagrams, Canvas charts, same-origin iframe/Shadow DOM visuals, and blob: images BEFORE cloning
    const tagged = [];
    const replacements = new Map();
    const tagNode = (node, mediaList) => {
      if (!mediaList || !mediaList.length) return;
      const id = String(tagged.length);
      node.setAttribute('data-hl-media-id', id);
      tagged.push(node);
      replacements.set(id, mediaList);
    };

    try {
      el.querySelectorAll('svg').forEach((svg) => {
        if (svg.parentElement?.closest('svg')) return;
        if (isContentSvg(svg)) {
          const m = serializeSvgToMedia(svg);
          if (m) tagNode(svg, [m]);
        }
      });
      el.querySelectorAll('canvas').forEach((cv) => {
        const m = serializeCanvasToMedia(cv);
        if (m) tagNode(cv, [m]);
      });
      el.querySelectorAll('img').forEach((img) => {
        const s = (img.src || '').trim();
        if (s.startsWith('blob:')) {
          const m = serializeBlobImgToMedia(img);
          if (m) tagNode(img, [m]);
        }
      });
      el.querySelectorAll('iframe').forEach((frame) => {
        const items = [];
        try {
          const doc = frame.contentDocument;
          if (doc) collectDeepMedia(doc, items);
        } catch { /* cross-origin or sandboxed iframe */ }
        if (!items.length) {
          const srcdoc = frame.getAttribute('srcdoc');
          if (srcdoc) {
            try {
              const parsed = new DOMParser().parseFromString(srcdoc, 'text/html');
              collectDeepMedia(parsed, items);
            } catch {}
          }
        }
        if (items.length) {
          tagNode(frame, items);
        } else if (frameRefs) {
          const tok = `HLXFRAME_${frameRefs.size}_END`;
          frameRefs.set(tok, frame);
          tagNode(frame, [{ placeholder: tok }]);
        }
      });
      // Traverse open Shadow DOM hosts (e.g., Gemini custom visualization components)
      el.querySelectorAll('*').forEach((host) => {
        if (!host.shadowRoot || host.hasAttribute('data-hl-media-id')) return;
        const items = [];
        collectDeepMedia(host.shadowRoot, items);
        if (items.length) tagNode(host, items);
      });

      const clone = el.cloneNode(true);
      let thinking = '';
      if (thinkSel) {
        const thinkNodes = clone.querySelectorAll(thinkSel);
        const tParts = [];
        thinkNodes.forEach((n) => {
          const t = (n.innerText || n.textContent || '').trim();
          if (t) tParts.push(t);
          n.remove();
        });
        thinking = tParts.join('\n\n');
      }

      // Replace tagged live visuals in the clone with standard <img> placeholders BEFORE stripping UI icons
      clone.querySelectorAll('[data-hl-media-id]').forEach((node) => {
        const id = node.getAttribute('data-hl-media-id');
        const list = replacements.get(id);
        if (!list || !list.length) return;
        const wrap = document.createElement('div');
        for (const item of list) {
          const p = document.createElement('p');
          if (item.placeholder) {
            p.textContent = item.placeholder;
          } else {
            const img = document.createElement('img');
            img.alt = item.alt || 'diagram';
            img.src = item.src;
            p.appendChild(img);
          }
          wrap.appendChild(p);
        }
        node.replaceWith(wrap);
      });

      // Strip remaining UI action toolbars / buttons / sr-only chrome / tiny icon SVGs
      clone.querySelectorAll('button, [role="toolbar"], .sr-only, svg').forEach((n) => {
        if (!n.closest('pre')) n.remove();
      });
      return {
        html: clone.innerHTML,
        text: (clone.innerText || clone.textContent || '').trim(),
        thinking
      };
    } finally {
      tagged.forEach((n) => n.removeAttribute('data-hl-media-id'));
    }
  }

  function collectAiMessages(platform, frameRefs = null) {
    if (!platform) return [];
    const combinedSel = `${platform.userSel}, ${platform.assistantSel}`;
    const rawNodes = Array.from(document.querySelectorAll(combinedSel));
    // Filter out nested duplicates and sidebar/nav elements
    const nodes = rawNodes.filter((el) => {
      if (el.closest('nav, aside, [role="navigation"], form, header')) return false;
      if (rawNodes.some((other) => other !== el && other.contains(el))) return false;
      return (el.innerText || '').trim().length > 0;
    });
    return nodes.map((el) => {
      const role = el.matches(platform.userSel) ? 'user' : 'assistant';
      const cleaned = cloneCleanMessage(el, platform.thinkSel, frameRefs);
      return { role, el, ...cleaned };
    });
  }

  function extractAiChatPayload(scope = 'turn', anchorEl = null, trackFrames = false) {
    const platform = detectAiPlatform();
    if (!platform) return { isAiChat: false };
    const frameRefs = trackFrames ? new Map() : null;
    const msgs = collectAiMessages(platform, frameRefs);
    if (!msgs.length) return { isAiChat: true, platform: platform.name, turns: [], title: document.title, url: location.href };

    let anchorIdx = msgs.length - 1;
    if (anchorEl && anchorEl instanceof Element) {
      const exactIdx = msgs.findIndex((m) => m.el === anchorEl || m.el.contains(anchorEl));
      if (exactIdx !== -1) {
        anchorIdx = exactIdx;
      } else {
        // Find nearest message vertically
        const rect = anchorEl.getBoundingClientRect();
        let bestDist = Infinity;
        msgs.forEach((m, i) => {
          const r = m.el.getBoundingClientRect();
          const dist = Math.abs((r.top + r.bottom) / 2 - (rect.top + rect.bottom) / 2);
          if (dist < bestDist) { bestDist = dist; anchorIdx = i; }
        });
      }
    }

    let selected = [];
    if (scope === 'all') {
      selected = msgs;
    } else if (scope === 'reply') {
      selected = [msgs[anchorIdx]];
    } else {
      // Single Q+A Turn: pair adjacent User + Assistant
      const cur = msgs[anchorIdx];
      if (cur.role === 'assistant') {
        if (anchorIdx > 0 && msgs[anchorIdx - 1].role === 'user') {
          selected = [msgs[anchorIdx - 1], cur];
        } else {
          selected = [cur];
        }
      } else {
        if (anchorIdx + 1 < msgs.length && msgs[anchorIdx + 1].role === 'assistant') {
          selected = [cur, msgs[anchorIdx + 1]];
        } else {
          selected = [cur];
        }
      }
    }

    const cleanTitle = (document.title || `${platform.name} Conversation`)
      .replace(/\s*[-|·]\s*(?:Google\s+)?(?:ChatGPT|Claude|Gemini|DeepSeek|Perplexity|Grok).*$/i, '')
      .trim() || `${platform.name} Conversation`;

    return {
      isAiChat: true,
      platform: platform.name,
      title: cleanTitle,
      url: location.href,
      date: new Date().toISOString().slice(0, 10),
      totalMessages: msgs.length,
      turns: selected.map(({ role, html, text, thinking }) => ({ role, html, text, thinking })),
      _els: selected.map((m) => m.el),
      _frameRefs: frameRefs
    };
  }

  // --- Standard Multi-Item Block Selectors (Zhihu / X / Reddit / Discourse / Articles) ---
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
      borderRadius: '10px',
      background: isErr ? '#991b1b' : '#18181b',
      color: '#ffffff',
      fontSize: '12.5px',
      fontWeight: '600',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif',
      boxShadow: '0 10px 26px rgba(15, 23, 42, 0.24)',
      opacity: '1',
      transition: 'opacity 0.25s ease'
    });
    document.body.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 260); }, 2400);
  }

  function unionRect(els) {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      left = Math.min(left, r.left);
      top = Math.min(top, r.top);
      right = Math.max(right, r.right);
      bottom = Math.max(bottom, r.bottom);
    }
    if (!isFinite(left)) return null;
    return {
      left: Math.max(4, left),
      top: Math.max(4, top),
      width: Math.min(window.innerWidth - 8, right - left),
      height: Math.min(window.innerHeight - 8, bottom - top)
    };
  }

  function stopPicker() {
    if (pickerCleanup) { pickerCleanup(); pickerCleanup = null; }
    pickerActive = false;
  }

  function startPicker() {
    if (pickerActive) { stopPicker(); return; }
    pickerActive = true;

    const aiPlatform = detectAiPlatform();
    const aiScopes = ['turn', 'reply', 'all'];
    const aiScopeLabels = { reply: '单条回复', turn: '本轮问答 Q+A', all: '全部轮次' };
    let aiScopeIdx = 0;

    const overlay = document.createElement('div');
    Object.assign(overlay.style, {
      position: 'fixed',
      pointerEvents: 'none',
      zIndex: '2147483646',
      border: '2px solid #ea580c',
      background: 'rgba(234, 88, 12, 0.09)',
      borderRadius: '8px',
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
      padding: '3px 8px',
      borderRadius: '6px',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif'
    });
    document.body.appendChild(overlay);
    document.body.appendChild(tag);

    let currentTarget = null;
    let currentAiPayload = null;

    function refreshHighlight(targetEl) {
      if (aiPlatform) {
        const scope = aiScopes[aiScopeIdx];
        const payload = extractAiChatPayload(scope, targetEl);
        if (payload?.turns?.length && payload._els?.length) {
          currentAiPayload = payload;
          const r = unionRect(payload._els);
          if (r) {
            overlay.style.left = r.left + 'px';
            overlay.style.top = r.top + 'px';
            overlay.style.width = r.width + 'px';
            overlay.style.height = r.height + 'px';
            tag.textContent = `${aiPlatform.name} · ${aiScopeLabels[scope]} (${payload.turns.length}条) · 按 Tab 切换粒度`;
            tag.style.left = Math.max(8, r.left) + 'px';
            tag.style.top = Math.max(8, r.top - 24) + 'px';
          }
          return;
        }
      }
      const target = findSmartBlock(targetEl);
      if (!target) return;
      currentTarget = target;
      currentAiPayload = null;
      const r = target.getBoundingClientRect();
      overlay.style.left = r.left + 'px';
      overlay.style.top = r.top + 'px';
      overlay.style.width = r.width + 'px';
      overlay.style.height = r.height + 'px';
      const meta = detectBlockMeta(target);
      tag.textContent = `点击剪藏 · ${meta.kind}`;
      tag.style.left = Math.max(8, r.left) + 'px';
      tag.style.top = Math.max(8, r.top - 24) + 'px';
    }

    const onMove = (e) => {
      currentTarget = e.target;
      refreshHighlight(e.target);
    };
    const onClick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const scope = aiScopes[aiScopeIdx];
      const aiPayload = currentAiPayload;
      const block = !aiPayload ? (findSmartBlock(e.target) || currentTarget) : null;
      stopPicker();
      if (aiPayload && aiPayload.turns?.length) {
        const { _els, ...cleanPayload } = aiPayload;
        chrome.runtime.sendMessage({ type: 'hl_picked_ai', scope, payload: cleanPayload });
      } else if (block) {
        chrome.runtime.sendMessage({ type: 'hl_picked_block', html: block.outerHTML, meta: detectBlockMeta(block) });
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        stopPicker();
        showToast('已取消点选');
      } else if (e.key === 'Tab' && aiPlatform) {
        e.preventDefault();
        aiScopeIdx = (aiScopeIdx + 1) % aiScopes.length;
        refreshHighlight(currentTarget || document.body);
      }
    };

    document.addEventListener('mousemove', onMove, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKey, true);
    showToast(aiPlatform
      ? `AI 点选已开启（${aiPlatform.name}）：按 Tab 切换单条/本轮/全部，点击复制`
      : '移动鼠标高亮块，点击剪藏（Esc 取消）');

    pickerCleanup = () => {
      document.removeEventListener('mousemove', onMove, true);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('keydown', onKey, true);
      overlay.remove();
      tag.remove();
    };
  }


  async function fetchImagesInPageContext(urls) {
    const results = [];
    const list = Array.isArray(urls) ? urls.slice(0, 40) : [];
    const toBase64 = (buf) => {
      const bytes = new Uint8Array(buf);
      let bin = '';
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
      }
      return btoa(bin);
    };
    for (const url of list) {
      try {
        let resp = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' }).catch(() => null);
        if (!resp || !resp.ok) resp = await fetch(url, { credentials: 'include', referrer: location.href });
        if (!resp.ok) continue;
        const mimeType = resp.headers.get('content-type') || '';
        const buf = await resp.arrayBuffer();
        if (buf.byteLength > 0 && buf.byteLength <= 15 * 1024 * 1024) {
          results.push({ url, mimeType, base64: toBase64(buf) });
        }
      } catch {
        // Fallback: try capturing already-rendered <img> via canvas if same-origin
        try {
          const img = Array.from(document.images).find(
            (el) => el.complete && el.naturalWidth > 0 && (el.src === url || el.getAttribute('data-src') === url)
          );
          if (img) {
            const c = document.createElement('canvas');
            c.width = img.naturalWidth;
            c.height = img.naturalHeight;
            c.getContext('2d').drawImage(img, 0, 0);
            const dataUrl = c.toDataURL('image/png');
            const b64 = dataUrl.split(',')[1] || '';
            if (b64) results.push({ url, mimeType: 'image/png', base64: b64 });
          }
        } catch { /* ignore cross-origin tainted canvas */ }
      }
    }
    return results;
  }

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg.type === 'hl_get_selection') {
      sendResponse({ html: getSelectionHtml(), url: location.href, title: document.title });
      return true;
    }
    if (msg.type === 'hl_get_ai_chat') {
      const payload = extractAiChatPayload(msg.scope || 'turn', lastContextEl, true);
      hydrateCrossOriginFramesInPayload(payload).then((hydrated) => {
        if (hydrated?._els) delete hydrated._els;
        if (hydrated?._frameRefs) delete hydrated._frameRefs;
        sendResponse(hydrated);
      });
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
    if (msg.type === 'hl_fetch_images') {
      fetchImagesInPageContext(msg.urls).then((images) => sendResponse({ images }));
      return true;
    }
    if (msg.type === 'hl_ping') {
      sendResponse({ ok: true, isAiChat: Boolean(detectAiPlatform()) });
      return true;
    }
  });
})();
