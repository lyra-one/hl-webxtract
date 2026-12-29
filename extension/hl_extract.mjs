// HL-Extract (Gen 37) — Zero-Dependency, Zero-Weight Pure JavaScript HTML Extractor
// Built via Heuristic Learning (gradient-free code evolution)
// Outputs: { isArticle, title, authors, publishedAt, bodyText, markdown }

const RAW_SKIP = new Set(['script', 'style', 'noscript', 'textarea']);
const HARD_REMOVE = new Set([
  'script', 'style', 'noscript', 'svg', 'iframe', 'template',
  'nav', 'footer', 'aside', 'button', 'select', 'textarea', 'canvas', 'figcaption'
]);
const VOID_TAGS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr', 'basefont', 'frame', 'keygen'
]);
const P_CLOSE_TAGS = new Set([
  'address', 'article', 'aside', 'blockquote', 'details', 'dialog', 'dd', 'div',
  'dl', 'dt', 'fieldset', 'figcaption', 'figure', 'footer', 'form',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hgroup', 'hr', 'li',
  'main', 'nav', 'ol', 'p', 'pre', 'section', 'table', 'ul'
]);
const INLINE_TAGS = new Set([
  'a', 'span', 'strong', 'b', 'em', 'i', 'u', 'small', 'sub', 'sup',
  'mark', 'code', 'abbr', 'time', 'cite', 'q', 'br', 'font', 'label', 'img'
]);
const SKIP_ATTR_TAGS = new Set([
  'b', 'i', 'em', 'strong', 'u', 'small', 'sub', 'sup', 'mark',
  'code', 'abbr', 'cite', 'q', 'br', 'font', 'img'
]);
const ATOMIC_TAGS = new Set(['pre', 'math']);
const CONTAINER_TAGS = new Set(['article', 'main', 'div', 'section', 'td']);

const COMMENT_RE = /(?:^|[\s_\-])(?:comments?(?:list|box|body|area|section|container|wrap|thread|form)?|disqus|respond|discussion|replies|reply[\-_](?:tweet|box|form|area|input)|forum[\-_]?posts?)(?:$|[\s_\-])/i;
const MODAL_RE = /(?:^|[\s_\-])(cookie|cookies|consent|gdpr|cli[\-_]?modal|cookie[\-_]?(?:bar|banner|notice|popup|modal))(?:$|[\s_\-])/i;
const STRICT_NEG_RE = /related[\-_]?(?:post|article|story|stories|content|news|link|item|box|wrap|title)|recommend(?:ed|ation)|most[\-_]?(?:read|popular|viewed)|trending|outbrain|taboola|newsletter|subscribe|sign[\-_]?up|breadcrumb|pagination|pager|navbar|share[\-_]?(?:bar|box|btn|button|link|tool|icon)|social[\-_]?(?:share|link|icon|btn|button|bar|follow|menu|widget)|promo[\-_]?(?:box|card|banner|block)|ad[\-_]?slot|sponsor(?:ed)?|advert|photo[\-_]?credit|image[\-_]?caption|(?<!wx-img-)caption|author[\-_]?(?:bio|box|card|info)|tag[\-_]?list|copyright|disclaimer|read[\-_]?more|more[\-_]?stories/i;
const SOFT_NEG_RE = /(?:^|[\s_\-])(sidebar|footer|banner|widget|byline|dateline|menu)(?:$|[\s_\-])/i;
const SAFE_MOD_RE = /(?:has|no|with|without|hide|show)[\-_]?(?:sidebar|comment|comments|footer|header|nav|caption|cookie|modal)|elementor[\-_]widget(?:[\-_](?:wrap|container))?/gi;
const POS_RE = /(?:^|[\s_\-])(article|story|entry|post|content|body|main|text|prose|markdown|rich[\-_]text)(?:$|[\s_\-])/i;
const PUNCT_RE = /[,，。.;；:：!?！？]/g;
const PUNCT_TEST_RE = /[,，。.;；:：!?！？]/;
const CJK_RE = /[\u4e00-\u9fff]/;
const INLINE_PROMO_RE = /\b(?:subscribe\s+to\s+(?:our|the)|sign\s+up\s+for\s+(?:our|the)|get\s+our\s+daily\b|if\s+you\s+enjoyed\s+this\s+article|click\s+here\s+to\s+(?:get|subscribe)|all\s+rights\s+reserved|follow\s+us\s+on\s+(?:twitter|facebook|instagram)|image\s+copyright|photo\s+credit:|this\s+slideshow\s+requires\s+javascript)/i;
const EDGE_NOISE_RE = /(?:^\s*(?:updated|published|posted|publicado\s+por|by\s+[A-Z]|copyright|©|tags?:?\s|filed\s+under\b|\d{1,2}[/\-\.]\d{1,2}[/\-\.]\d{2,4}|(?:segunda|terça|quarta|quinta|sexta)[\-\s]feira)|\b(?:newsletter|most\s+popular|related\s+(?:articles|stories|posts)|join\s+\w+\s+for\s+more)\b)/i;
const NOSCRIPT_RE = /<noscript\b[^>]*>([\s\S]*?)<\/noscript>/gi;
const WS_RE = /\s+/g;

const META_TAG_RE = /<meta\b([^>]{4,600})>/gi;
const TITLE_TAG_RE = /<title\b[^>]*>([\s\S]{1,400}?)<\/title>/i;
const LD_JSON_RE = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
const ATTR_KV_RE = /([a-zA-Z0-9_:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
const AUTHOR_CLS_RE = /(?:^|[\s_\-])(author(?:[\-_]?name)?|byline(?:[\-_]?name)?|writer)(?:$|[\s_\-])/i;
const TITLE_CLS_RE = /(?:^|[\s_\-])(?:entry|article|post|story|page|main)[\-_]?title|headline(?:[\-_]?title)?(?:$|[\s_\-])/i;
const LOGO_CLS_RE = /(?:^|[\s_\-])(?:logo|brand|site[\-_]?(?:name|title|logo|brand)|masthead|navbar[\-_]?brand)(?:$|[\s_\-])/i;
const SHOP_SIGNAL_RE = /\b(?:add\s+to\s+cart|add\s+to\s+bag|buy\s+now|in\s+stock|out\s+of\s+stock|free\s+shipping|select\s+size|sku:|quantity)\b/gi;
const PRICE_RE = /(?:\$|€|£|¥)\s?\d{1,5}(?:[.,]\d{2})?/g;

const MONTHS = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12
};

const ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  mdash: '—', ndash: '–', hellip: '…', lsquo: '‘', rsquo: '’',
  ldquo: '“', rdquo: '”', copy: '©', reg: '®', trade: '™',
  times: '×', middot: '·', bull: '•', laquo: '«', raquo: '»',
  ensp: ' ', emsp: ' ', thinsp: ' '
};
const ENT_RE = /&(#x[0-9a-f]+|#\d+|[a-z]+);/gi;

function decodeEntitiesOnce(s) {
  return s.replace(ENT_RE, (m, code) => {
    if (code.charCodeAt(0) === 35) {
      const c1 = code.charCodeAt(1);
      const cp = (c1 === 120 || c1 === 88) ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      if (cp > 0 && cp <= 0x10ffff) {
        try { return String.fromCodePoint(cp); } catch { return m; }
      }
      return m;
    }
    const v = ENTITIES[code.toLowerCase()];
    return v !== undefined ? v : m;
  });
}
function decodeEntities(s) {
  if (!s || s.indexOf('&') === -1) return s || '';
  const r = decodeEntitiesOnce(s);
  return r.indexOf('&') !== -1 && r !== s ? decodeEntitiesOnce(r) : r;
}

function norm(s) {
  if (!s) return '';
  const t = s.trim();
  return t ? t.replace(WS_RE, ' ') : '';
}

function countPunct(s) {
  if (!s) return 0;
  let n = 0;
  PUNCT_RE.lastIndex = 0;
  while (PUNCT_RE.exec(s) !== null) n++;
  return n;
}

function pad2(n) { return n < 10 ? '0' + n : String(n); }

function normalizeDate(raw) {
  if (!raw) return null;
  const s = String(raw).trim();
  if (!s || s.length > 80) return null;
  // ISO YYYY-MM-DD or YYYY/MM/DD
  let m = s.match(/(?<!\d)((?:19|20)\d{2})[-/.年](\d{1,2})[-/.月](\d{1,2})(?!\d)/);
  if (m) {
    const y = +m[1], mo = +m[2], d = +m[3];
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return `${y}-${pad2(mo)}-${pad2(d)}`;
  }
  // Month DD, YYYY
  m = s.match(/\b([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+((?:19|20)\d{2})\b/i);
  if (m) {
    const mo = MONTHS[m[1].toLowerCase()];
    const d = +m[2], y = +m[3];
    if (mo && d >= 1 && d <= 31) return `${y}-${pad2(mo)}-${pad2(d)}`;
  }
  // DD Month YYYY
  m = s.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?,?\s+((?:19|20)\d{2})\b/i);
  if (m) {
    const mo = MONTHS[m[2].toLowerCase()];
    const d = +m[1], y = +m[3];
    if (mo && d >= 1 && d <= 31) return `${y}-${pad2(mo)}-${pad2(d)}`;
  }
  return null;
}

function cleanAuthorList(rawList) {
  const out = [];
  const seen = new Set();
  for (const item of rawList) {
    if (!item) continue;
    let s = norm(decodeEntities(String(item)));
    if (!s || s.startsWith('http://') || s.startsWith('https://') || s.includes('@')) continue;
    s = s.replace(/^(?:by|written\s+by|posted\s+by|author\s*:|作者[:：]?)\s+/i, '').trim();
    const parts = s.split(/\s*(?:,|;|\band\b|&|、)\s*/i);
    for (let p of parts) {
      p = p.replace(/^by\s+/i, '').replace(/\s*\|.*$/, '').trim();
      if (p.length < 2 || p.length > 48) continue;
      if (/\d{4}|subscribe|newsletter|comments|min\s+read|updated/i.test(p)) continue;
      const key = p.toLowerCase();
      if (!seen.has(key)) { seen.add(key); out.push(p); }
    }
  }
  return out.slice(0, 5);
}

function extractHeadMeta(rawHtml, url = '') {
  const meta = {};
  // Scan first 65KB (head + top of body) for meta tags and title
  const headSlice = rawHtml.slice(0, Math.min(rawHtml.length, 131072));
  META_TAG_RE.lastIndex = 0;
  let m;
  while ((m = META_TAG_RE.exec(headSlice)) !== null) {
    const kv = {};
    ATTR_KV_RE.lastIndex = 0;
    let a;
    while ((a = ATTR_KV_RE.exec(m[1])) !== null) {
      kv[a[1].toLowerCase()] = a[2] ?? a[3] ?? a[4] ?? '';
    }
    const k = (kv.property || kv.name || kv.itemprop || '').toLowerCase();
    const v = kv.content;
    if (k && v && !meta[k]) meta[k] = decodeEntities(norm(v));
  }
  const tm = TITLE_TAG_RE.exec(headSlice);
  const htmlTitle = tm ? norm(decodeEntities(tm[1])) : '';

  // Parse JSON-LD blocks anywhere in page
  const ldTypes = new Set();
  let ldArtHeadline = '';
  let ldPageHeadline = '';
  let ldFallbackHeadline = '';
  let ldSiteName = '';
  const ldAuthors = [];
  let ldDate = null;
  let ldProductDesc = '';

  if (rawHtml.indexOf('ld+json') !== -1) {
    LD_JSON_RE.lastIndex = 0;
    while ((m = LD_JSON_RE.exec(rawHtml)) !== null) {
      try {
        const parsed = JSON.parse(m[1].trim());
        const queue = Array.isArray(parsed) ? [...parsed] : [parsed];
        while (queue.length) {
          const obj = queue.shift();
          if (!obj || typeof obj !== 'object') continue;
          if (Array.isArray(obj['@graph'])) queue.push(...obj['@graph']);
          if (obj.mainEntity && typeof obj.mainEntity === 'object') queue.push(obj.mainEntity);
          const t = obj['@type'];
          const types = (Array.isArray(t) ? t : (t ? [t] : [])).map(tp => String(tp).replace(/^https?:\/\/schema\.org\//i, ''));
          for (const tp of types) ldTypes.add(tp);
          const isOrgOrSite = types.some(tp => /organization|website|person|breadcrumblist|listitem|imageobject|videoobject/i.test(tp));
          const isStrictArt = !isOrgOrSite && types.some(tp => /^(?:News|Tech|Scholarly|Opinion|Analysis|Background|Live|Reportage|Satirical|AdvertiserContent|SocialMedia)?(?:Article|BlogPosting|Report|Posting|ReviewNewsArticle|Blog)$/i.test(tp));
          const isWebPage = !isOrgOrSite && types.some(tp => /webpage$/i.test(tp));
          const isProdNode = types.some(tp => /^product$/i.test(tp));

          if (isOrgOrSite && !ldSiteName && obj.name && typeof obj.name === 'string' && types.some(tp => /organization|website/i.test(tp))) {
            ldSiteName = norm(decodeEntities(obj.name));
          }
          if (obj.publisher && typeof obj.publisher === 'object' && obj.publisher.name && !ldSiteName) {
            ldSiteName = norm(decodeEntities(String(obj.publisher.name)));
          }
          if (isStrictArt && !ldArtHeadline && (obj.headline || obj.name)) {
            ldArtHeadline = norm(decodeEntities(String(obj.headline || obj.name)));
          } else if (isWebPage && !ldPageHeadline && (obj.headline || obj.name)) {
            ldPageHeadline = norm(decodeEntities(String(obj.headline || obj.name)));
          } else if (!isOrgOrSite && !ldFallbackHeadline && obj.headline) {
            ldFallbackHeadline = norm(decodeEntities(String(obj.headline)));
          }
          if (!ldDate && (obj.datePublished || obj.dateCreated || obj.uploadDate)) {
            ldDate = normalizeDate(obj.datePublished || obj.dateCreated || obj.uploadDate);
          }
          if (obj.author && (!types.length || isStrictArt || isWebPage)) {
            const arr = Array.isArray(obj.author) ? obj.author : [obj.author];
            for (const au of arr) {
              if (typeof au === 'string') ldAuthors.push(au);
              else if (au && typeof au === 'object' && au.name) ldAuthors.push(au.name);
            }
          }
          if (isProdNode && !ldProductDesc && obj.description) {
            ldProductDesc = norm(decodeEntities(String(obj.description)));
          }
        }
      } catch { /* ignore malformed JSON-LD */ }
    }
  }

  if (!ldDate) {
    const dm = rawHtml.match(/"(?:datePublished|publishedAt|publishDate|pubDate|article_date)"\s*:\s*"([^"]{8,40})"/i);
    if (dm) ldDate = normalizeDate(dm[1]);
  }
  if (!ldDate) {
    const dm2 = rawHtml.match(/['"]?(?:create_time|publish_time|published_at)['"]?\s*[:=]\s*['"](\d{4}[-/]\d{1,2}[-/]\d{1,2}(?:[ T]\d{1,2}:\d{2}(?::\d{2})?)?)['"]/i);
    if (dm2) ldDate = normalizeDate(dm2[1]);
  }
  let urlDate = null;
  if (url) urlDate = normalizeDate(url);

  return { meta, htmlTitle, ldTypes, ldArtHeadline, ldPageHeadline, ldFallbackHeadline, ldSiteName, ldAuthors, ldDate, ldProductDesc, urlDate };
}

class Node {
  constructor(tag, parent, id) {
    this.tag = tag;
    this.parent = parent;
    this.id = id;
    this.cls = '';
    this.eid = '';
    this.role = '';
    this.href = '';
    this.itemprop = '';
    this.rel = '';
    this.datetime = '';
    this.src = '';
    this.alt = '';
    this.text = '';
    this.tail = '';
    this.children = [];
    this.prose = 0;
    this.tlen = 0;
    this.llen = 0;
    this.pcnt = 0;
    this.hasArt = false;
    this.longP = 0;
    this.hasQt = false;
    this.nSubArt = 0;
    this.skip = false;
    this.hardSkip = false;
  }
}

function parseAttrs(raw, node) {
  const n = raw.length;
  let i = 0;
  while (i < n) {
    while (i < n && raw.charCodeAt(i) <= 32) i++;
    if (i >= n) break;
    const ns = i;
    while (i < n) {
      const c = raw.charCodeAt(i);
      if (c <= 32 || c === 61 || c === 47) break;
      i++;
    }
    if (i === ns) { i++; continue; }
    const name = raw.slice(ns, i).toLowerCase();
    while (i < n && raw.charCodeAt(i) <= 32) i++;
    let val = '';
    if (i < n && raw.charCodeAt(i) === 61) {
      i++;
      while (i < n && raw.charCodeAt(i) <= 32) i++;
      if (i < n) {
        const q = raw.charCodeAt(i);
        if (q === 34 || q === 39) {
          i++;
          const vs = i;
          const ve = raw.indexOf(q === 34 ? '"' : "'", i);
          if (ve === -1) { val = raw.slice(vs); i = n; }
          else { val = raw.slice(vs, ve); i = ve + 1; }
        } else {
          const vs = i;
          while (i < n && raw.charCodeAt(i) > 32) i++;
          val = raw.slice(vs, i);
        }
      }
    }
    if (name === 'class') node.cls = val;
    else if (name === 'id') node.eid = val;
    else if (name === 'role') node.role = val;
    else if (name === 'href') node.href = val;
    else if (name === 'itemprop') node.itemprop = val;
    else if (name === 'rel') node.rel = val;
    else if (name === 'datetime') node.datetime = val;
    else if (name === 'src' && !node.src) node.src = val;
    else if ((name === 'data-src' || name === 'data-original' || name === 'data-lazy-src' || name === 'data-actualsrc') && val) node.src = val;
    else if (name === 'alt') node.alt = val;
  }
}

function parseHTML(html) {
  let nextId = 1;
  const root = new Node('document', null, nextId++);
  let body = null;
  const stack = [root];
  const n = html.length;
  let pos = 0;
  let skipTag = null;
  let skipDepth = 0;

  function appendText(rawTxt) {
    if (!rawTxt) return;
    const decoded = decodeEntities(rawTxt);
    const top = stack[stack.length - 1];
    const ch = top.children;
    if (ch.length === 0) top.text += decoded;
    else ch[ch.length - 1].tail += decoded;
  }

  while (pos < n) {
    const lt = html.indexOf('<', pos);
    if (lt === -1) { if (!skipTag) appendText(html.slice(pos)); break; }
    if (lt > pos && !skipTag) appendText(html.slice(pos, lt));
    if (lt + 1 >= n) break;
    const c1 = html.charCodeAt(lt + 1);

    if (c1 === 33) {
      if (html.startsWith('<!--', lt)) {
        const end = html.indexOf('-->', lt + 4);
        pos = end === -1 ? n : end + 3;
      } else {
        const end = html.indexOf('>', lt + 2);
        pos = end === -1 ? n : end + 1;
      }
      continue;
    }
    if (c1 === 63) {
      const end = html.indexOf('>', lt + 2);
      pos = end === -1 ? n : end + 1;
      continue;
    }
    if (c1 === 47) {
      const gt = html.indexOf('>', lt + 2);
      if (gt === -1) break;
      let ts = lt + 2;
      while (ts < gt && html.charCodeAt(ts) <= 32) ts++;
      let te = ts;
      while (te < gt && html.charCodeAt(te) > 32) te++;
      const tag = html.slice(ts, te).toLowerCase();
      pos = gt + 1;
      if (skipTag) {
        if (tag === skipTag) { skipDepth--; if (skipDepth <= 0) { skipTag = null; skipDepth = 0; } }
        continue;
      }
      for (let k = stack.length - 1; k >= 1; k--) {
        if (stack[k].tag === tag) { stack.length = k; break; }
        if (stack[k].tag === 'body' && tag !== 'html') break;
      }
      continue;
    }
    if (!((c1 >= 65 && c1 <= 90) || (c1 >= 97 && c1 <= 122))) {
      if (!skipTag) appendText('<');
      pos = lt + 1;
      continue;
    }

    let te = lt + 1;
    while (te < n) {
      const cc = html.charCodeAt(te);
      if (cc <= 32 || cc === 62 || cc === 47) break;
      te++;
    }
    const tag = html.slice(lt + 1, te).toLowerCase();

    let i = te;
    let quote = 0;
    const maxTagEnd = Math.min(n, te + 4096);
    while (i < maxTagEnd) {
      const cc = html.charCodeAt(i);
      if (quote) { if (cc === quote) quote = 0; }
      else { if (cc === 34 || cc === 39) quote = cc; else if (cc === 62) break; }
      i++;
    }
    if (i >= maxTagEnd || html.charCodeAt(i) !== 62) {
      const fallbackGt = html.indexOf('>', te);
      i = fallbackGt === -1 ? n : fallbackGt;
    }
    if (i >= n) break;
    const selfClosing = html.charCodeAt(i - 1) === 47;
    const attrEnd = selfClosing ? i - 1 : i;
    pos = i + 1;

    if (skipTag) {
      if (skipTag === 'head' && tag === 'body') { skipTag = null; skipDepth = 0; }
      else { if (tag === skipTag && !selfClosing) skipDepth++; continue; }
    }
    if (RAW_SKIP.has(tag)) {
      if (!selfClosing) {
        const closeNeedle = '</' + tag;
        let scan = pos;
        while (scan < n) {
          const idx = html.indexOf('<', scan);
          if (idx === -1) break;
          if (html.charCodeAt(idx + 1) === 47) {
            const cand = html.slice(idx, idx + closeNeedle.length).toLowerCase();
            if (cand === closeNeedle) {
              const nextC = html.charCodeAt(idx + closeNeedle.length);
              if (nextC === 62 || nextC <= 32) {
                const cgt = html.indexOf('>', idx + closeNeedle.length);
                if (cgt !== -1) pos = cgt + 1;
                break;
              }
            }
          }
          scan = idx + 1;
        }
      }
      continue;
    }
    if (tag === 'head') {
      if (!selfClosing) { skipTag = 'head'; skipDepth = 1; }
      continue;
    }

    const topTag = stack[stack.length - 1].tag;
    if (topTag === 'p' && P_CLOSE_TAGS.has(tag)) stack.pop();
    else if (tag === 'li' && topTag === 'li') stack.pop();
    else if ((tag === 'dt' || tag === 'dd') && (topTag === 'dt' || topTag === 'dd')) stack.pop();
    else if ((tag === 'td' || tag === 'th') && (topTag === 'td' || topTag === 'th')) stack.pop();
    else if (tag === 'tr') {
      while (stack.length > 1 && (stack[stack.length - 1].tag === 'td' || stack[stack.length - 1].tag === 'th' || stack[stack.length - 1].tag === 'tr')) stack.pop();
    }

    const parent = stack[stack.length - 1];
    if (tag === 'br') {
      const node = new Node('br', parent, nextId++);
      node.tail = ' ';
      parent.children.push(node);
      continue;
    }
    if (VOID_TAGS.has(tag)) {
      if (tag === 'img') {
        const imgNode = new Node('img', parent, nextId++);
        if (attrEnd > te) parseAttrs(html.slice(te, attrEnd), imgNode);
        parent.children.push(imgNode);
      }
      continue;
    }

    const node = new Node(tag, parent, nextId++);
    if (attrEnd > te && !SKIP_ATTR_TAGS.has(tag)) parseAttrs(html.slice(te, attrEnd), node);
    parent.children.push(node);
    if (tag === 'body' && !body) body = node;
    if (!selfClosing) stack.push(node);
  }
  return body || root;
}

function textContent(el) {
  if (el.children.length === 0) return el.text;
  let out = el.text;
  const ch = el.children;
  for (let i = 0; i < ch.length; i++) {
    const c = ch[i];
    out += textContent(c);
    if (c.tail) out += c.tail;
  }
  return out;
}

function linkLen(el) {
  let tot = 0;
  const stack = [el];
  while (stack.length) {
    const cur = stack.pop();
    if (cur.tag === 'a') {
      if (!cur.href.startsWith('#')) {
        const t = norm(textContent(cur));
        if (t) tot += t.length;
      }
      continue;
    }
    const ch = cur.children;
    for (let i = ch.length - 1; i >= 0; i--) stack.push(ch[i]);
  }
  return tot;
}

function hasBlockChildren(el) {
  const ch = el.children;
  for (let i = 0; i < ch.length; i++) if (!INLINE_TAGS.has(ch[i].tag)) return true;
  return false;
}

function extractWindowedBlocks(root) {
  let pTotal = 0;
  {
    const st = [root];
    while (st.length) {
      const cur = st.pop();
      if (cur.skip) continue;
      if (cur.tag === 'p') pTotal += norm(textContent(cur)).length;
      const ch = cur.children;
      for (let i = ch.length - 1; i >= 0; i--) st.push(ch[i]);
    }
  }
  const rootTotal = Math.max(1, norm(textContent(root)).length);
  const pDominant = (pTotal / rootTotal) >= 0.55 && pTotal >= 300;

  const blocks = [];
  const seen = new Set();

  const seenImgs = new Set();
  function emit(kind, txt, llen, pid, mdPrefix = '') {
    const tlen = txt.length;
    if (tlen < (CJK_RE.test(txt) && llen === 0 ? 2 : 6)) return;
    if (kind !== 'pre' && txt.charCodeAt(0) === 60 && txt.slice(0, 60).indexOf('>') !== -1) return;
    if ((txt.startsWith('http://') || txt.startsWith('https://')) && txt.indexOf(' ') === -1) return;
    if (tlen < 55) {
      const atIdx = txt.indexOf('@');
      if (atIdx !== -1 && !PUNCT_TEST_RE.test(txt) && txt.indexOf(' ', atIdx + 1) === -1) return;
    }
    if (tlen < 260 && INLINE_PROMO_RE.test(txt)) return;
    if (tlen >= 100 && seen.has(txt)) return;
    seen.add(txt);
    blocks.push([kind, txt, tlen, llen / tlen, countPunct(txt), pid, mdPrefix]);
  }

  function walk(el) {
    if (el.skip) return;
    const tag = el.tag;
    const pid = el.parent ? el.parent.id : 0;

    if (tag === 'h2' || tag === 'h3' || tag === 'h4') {
      const txt = norm(textContent(el));
      if (txt.length >= 6 && txt.length <= 180) {
        const ll = linkLen(el);
        if (ll / txt.length < 0.35) emit('h', txt, ll, pid, '#'.repeat(+tag[1]) + ' ');
      }
      return;
    }
    if (tag === 'pre') {
      const raw = textContent(el).trim();
      const txt = norm(raw);
      if (txt.length >= 8) emit('pre', txt, 0, pid, '```');
      return;
    }
    const emitImgs = (node, pId) => {
      const st = [node];
      while (st.length) {
        const cur = st.pop();
        if (cur.skip) continue;
        if (cur.tag === 'img' && cur.src) {
          const s = cur.src.trim();
          if (/^https?:\/\//i.test(s) && !seenImgs.has(s) && !/(?:emoji|avatar|icon|logo|badge|spacer|pixel|1x1|qrcode)/i.test(s + ' ' + cur.cls)) {
            seenImgs.add(s);
            const alt = norm(cur.alt || '').replace(/[\[\]]/g, '');
            blocks.push(['img', '', 0, 0, 0, pId, '![' + alt + '](' + s + ')']);
          }
        } else if (cur.children.length) {
          for (let k = cur.children.length - 1; k >= 0; k--) st.push(cur.children[k]);
        }
      }
    };
    if (tag === 'img') {
      emitImgs(el, pid);
      return;
    }
    if (tag === 'p' || tag === 'blockquote') {
      emitImgs(el, pid);
      const txt = norm(textContent(el));
      const tlen = txt.length;
      const isCjk = CJK_RE.test(txt);
      const minP = (isCjk && linkLen(el) === 0) ? 2 : 8;
      if (tlen >= minP) {
        const ll = linkLen(el);
        const ld = ll / tlen;
        if (ld < 0.45 || (ld < 0.72 && (tlen - ll) >= 18)) emit('p', txt, ll, pid, tag === 'blockquote' ? '> ' : '');
      }
      return;
    }
    if (tag === 'tr') {
      const cells = [];
      const ch = el.children;
      for (let i = 0; i < ch.length; i++) {
        const c = ch[i];
        if (c.tag === 'td' || c.tag === 'th') {
          const ct = norm(textContent(c));
          if (ct) cells.push(ct);
        }
      }
      if (cells.length >= 2) {
        const row = cells.join(' ');
        if (row.length >= 10 && (linkLen(el) / row.length) < 0.30) emit('p', row, 0, pid, '| ' + cells.join(' | ') + ' |');
      }
      return;
    }
    if ((tag === 'div' || tag === 'section' || tag === 'li' || tag === 'td') && !hasBlockChildren(el)) {
      emitImgs(el, pid);
      const txt = norm(textContent(el));
      if (!txt) return;
      const isCjk = CJK_RE.test(txt);
      const ll = linkLen(el);
      const isCjkSecHead = isCjk && tag === 'section' && ll === 0 && txt.length >= 2 && txt.length <= 24 && !/[。；;]/.test(txt);
      const minLen = (pDominant && (tag === 'div' || tag === 'section')) ? (isCjk ? 12 : 38) : (isCjk ? 8 : 14);
      if (isCjkSecHead) {
        emit('h', txt, 0, pid, '## ');
      } else if (txt.length >= minLen) {
        const ld = ll / txt.length;
        if ((ld < 0.45 || (tag === 'li' && ld < 0.72 && (txt.length - ll) >= 18)) &&
            (txt.length >= 25 || isCjk || PUNCT_TEST_RE.test(txt) || tag === 'li' || tag === 'td')) {
          emit((tag === 'li' || tag === 'td') ? 'p' : 'd', txt, ll, pid, tag === 'li' ? '- ' : '');
        }
      }
      return;
    }
    if (tag === 'div' || tag === 'section' || tag === 'article' || tag === 'main' || tag === 'body' || tag === 'form' || tag === 'document') {
      let buf = el.text || '';
      const curPid = el.id;
      const minD = pDominant ? 35 : 18;
      const flush = () => {
        if (!buf) return;
        const t = norm(buf);
        if (t && t.length >= (CJK_RE.test(t) ? 12 : minD)) emit('d', t, 0, curPid, '');
        buf = '';
      };
      const ch = el.children;
      for (let i = 0; i < ch.length; i++) {
        const c = ch[i];
        if (c.skip) { if (c.tail) buf += c.tail; continue; }
        if (INLINE_TAGS.has(c.tag)) {
          if (c.tag === 'br') flush();
          else if (c.tag === 'img') { flush(); emitImgs(c, curPid); }
          else { if (c.children.length) emitImgs(c, curPid); buf += textContent(c); }
          if (c.tail) buf += c.tail;
        } else {
          flush();
          walk(c);
          if (c.tail) buf += c.tail;
        }
      }
      flush();
    } else {
      const ch = el.children;
      for (let i = 0; i < ch.length; i++) walk(ch[i]);
    }
  }

  walk(root);
  if (blocks.length === 0) return [];

  const n = blocks.length;
  if (n >= 2) {
    const pidMass = new Map();
    if (n >= 5) {
      for (let i = 0; i < n; i++) {
        const [kind, , tlen, ld, , pid] = blocks[i];
        if ((kind === 'p' || kind === 'pre') && tlen >= 40 && ld < 0.35) {
          pidMass.set(pid, (pidMass.get(pid) || 0) + tlen);
        }
      }
    }
    let maxMass = 0;
    for (const v of pidMass.values()) if (v > maxMass) maxMass = v;

    let l = 0, r = n - 1;
    while (l < r) {
      const [, txt, tlen, ld, pcnt, pid] = blocks[l];
      if ((tlen < 140 && EDGE_NOISE_RE.test(txt)) ||
          (n >= 5 && maxMass >= 500 && !pidMass.has(pid) && tlen < 95 && (ld > 0.25 || pcnt === 0))) l++;
      else break;
    }
    while (r > l) {
      const [kind, txt, tlen, ld, pcnt, pid] = blocks[r];
      if (kind === 'h' || (tlen < 240 && EDGE_NOISE_RE.test(txt)) ||
          (n >= 5 && maxMass >= 500 && !pidMass.has(pid) && tlen < 120 && (ld > 0.25 || pcnt === 0))) r--;
      else break;
    }
    blocks.splice(r + 1);
    if (l > 0) blocks.splice(0, l);
  }
  while (blocks.length && blocks[blocks.length - 1][0] === 'h') blocks.pop();
  return blocks;
}

function extractCore(rawHtml, allowComments = false) {
  const body = parseHTML(rawHtml);

  // Harvest DOM metadata cues (ranked h1 candidates, rel="author", <time datetime>) BEFORE stripping header/nav
  const h1Cands = [];
  const domAuthors = [];
  let domDate = null;
  {
    const st = [[body, false, false, false]];
    let visited = 0;
    while (st.length && visited < 6000) {
      const [cur, inNav, inHeader, inContent] = st.pop();
      visited++;
      const tag = cur.tag;
      const attr = cur.cls + ' ' + cur.eid;
      const nowNav = inNav || tag === 'nav' || tag === 'footer' || tag === 'aside' || (attr.length > 1 && LOGO_CLS_RE.test(attr));
      const nowContent = inContent || tag === 'article' || tag === 'main';
      const nowHeader = inHeader || (tag === 'header' && !nowContent);

      if (tag === 'h1' && h1Cands.length < 12) {
        const t = norm(textContent(cur));
        if (t.length >= 4 && t.length <= 260) {
          const isLogo = (attr.length > 1 && LOGO_CLS_RE.test(attr)) ||
            (cur.children.length === 1 && cur.children[0].tag === 'a' &&
             (/^\/?$|^https?:\/\/[^/]+\/?$/.test(cur.children[0].href) || LOGO_CLS_RE.test(cur.children[0].cls)));
          const isHlAttr = cur.itemprop.toLowerCase() === 'headline' || (attr.length > 1 && TITLE_CLS_RE.test(attr));
          let sc = 0;
          if (isLogo) sc -= 100;
          if (nowNav) sc -= 60;
          if (nowHeader && !isHlAttr) sc -= 25;
          if (isHlAttr) sc += 50;
          if (nowContent) sc += 30;
          if (t.length >= 15 && t.length <= 160) sc += 10;
          h1Cands.push([sc, t]);
        }
      } else if ((tag === 'time' || cur.eid === 'publish_time') && !domDate) {
        domDate = normalizeDate(cur.datetime) || normalizeDate(norm(textContent(cur)));
      }
      if (cur.rel.toLowerCase() === 'author' || cur.itemprop.toLowerCase() === 'author' ||
          (cur.cls && AUTHOR_CLS_RE.test(cur.cls) && cur.children.length <= 4)) {
        const at = norm(textContent(cur));
        if (at.length >= 2 && at.length <= 80) domAuthors.push(at);
      }
      const ch = cur.children;
      for (let i = ch.length - 1; i >= 0; i--) st.push([ch[i], nowNav, nowHeader, nowContent]);
    }
  }
  h1Cands.sort((a, b) => b[0] - a[0]);
  const domH1List = h1Cands.filter(x => x[0] > -50).map(x => x[1]).slice(0, 5);
  const domH1 = domH1List[0] || (h1Cands[0] ? h1Cands[0][1] : '');

  // Strip HARD_REMOVE subtrees cleanly
  {
    const st = [body];
    while (st.length) {
      const cur = st.pop();
      const ch = cur.children;
      if (!ch.length) continue;
      let hasRm = false;
      for (let i = 0; i < ch.length; i++) if (HARD_REMOVE.has(ch[i].tag)) { hasRm = true; break; }
      if (hasRm) {
        const kept = [];
        for (let i = 0; i < ch.length; i++) {
          const c = ch[i];
          if (HARD_REMOVE.has(c.tag)) {
            if (c.tail) {
              if (kept.length) kept[kept.length - 1].tail += c.tail;
              else cur.text += c.tail;
            }
          } else { kept.push(c); st.push(c); }
        }
        cur.children = kept;
      } else {
        for (let i = 0; i < ch.length; i++) st.push(ch[i]);
      }
    }
  }

  const postorder = [];
  const stack = [[body, false]];
  while (stack.length) {
    const item = stack.pop();
    const node = item[0];
    if (item[1]) postorder.push(node);
    else {
      stack.push([node, true]);
      if (!ATOMIC_TAGS.has(node.tag)) {
        const ch = node.children;
        for (let i = ch.length - 1; i >= 0; i--) stack.push([ch[i], false]);
      }
    }
  }

  let hasHardSkip = false;
  const attrCache = new Map();

  for (let i = 0; i < postorder.length; i++) {
    const el = postorder[i];
    const tag = el.tag;
    if (ATOMIC_TAGS.has(tag)) {
      const txt = norm(textContent(el));
      const tlen = txt.length;
      el.prose = tlen >= 25 ? tlen : 0;
      el.tlen = tlen;
      el.pcnt = countPunct(txt);
      el.hasQt = tag === 'pre';
      continue;
    }

    const skipAttr = SKIP_ATTR_TAGS.has(tag);
    let flags = 0;
    const role = el.role;
    if (!skipAttr && (el.cls || el.eid || role)) {
      const key = el.cls + ' ' + el.eid + ' ' + role;
      flags = attrCache.get(key);
      if (flags === undefined) {
        const cleaned = key.replace(SAFE_MOD_RE, ' ');
        flags = 0;
        if (COMMENT_RE.test(cleaned)) flags |= 1;
        if (MODAL_RE.test(cleaned)) flags |= 2;
        if (STRICT_NEG_RE.test(cleaned)) flags |= 4;
        if (SOFT_NEG_RE.test(cleaned)) flags |= 8;
        if (POS_RE.test(cleaned)) flags |= 16;
        attrCache.set(key, flags);
      }
    }

    const isComment = (!allowComments) && (el !== body) && Boolean(flags & 1);
    const tTxt = norm(el.text);
    let tlen = tTxt.length;
    const isExtA = (tag === 'a') && !el.href.startsWith('#');
    let llen = isExtA ? tlen : 0;
    let pcnt = countPunct(tTxt);
    let hasArt = (!isComment) && (
      tag === 'article' || tag === 'main' || (!skipAttr && el.itemprop.toLowerCase() === 'articlebody')
    );
    let hasQt = tag === 'blockquote' || tag === 'table' || tag === 'pre';
    let longP = 0, hasBlk = false, proseCh = 0, ownLen = tlen, nSubArt = 0;

    const ch = el.children;
    for (let j = 0; j < ch.length; j++) {
      const c = ch[j];
      if (!INLINE_TAGS.has(c.tag)) hasBlk = true;
      proseCh += c.prose;
      tlen += c.tlen;
      llen += isExtA ? c.tlen : c.llen;
      pcnt += c.pcnt;
      if (c.hasArt) hasArt = true;
      if (c.hasQt) hasQt = true;
      longP += c.longP;
      nSubArt += c.nSubArt + ((c.tag === 'article' && !c.skip) ? 1 : 0);
      if (c.tail) {
        const tlTxt = norm(c.tail);
        if (tlTxt) {
          const tl = tlTxt.length;
          tlen += tl; ownLen += tl;
          if (isExtA) llen += tl;
          pcnt += countPunct(tlTxt);
        }
      }
    }
    if (tag === 'p' && tlen >= 80 && (llen / tlen) < 0.25) longP++;

    let isNoise = false;
    if (!skipAttr && !hasArt && el !== body) {
      if (isComment) { isNoise = true; el.hardSkip = true; hasHardSkip = true; }
      else if (role === 'group' && longP === 0 && tlen < 120) isNoise = true;
      else if (tag === 'figure' && !hasQt) isNoise = true;
      else if (tag === 'header' || tag === 'form') { if (longP < 3) isNoise = true; }
      else if (flags) {
        if (flags & 2) { isNoise = true; el.hardSkip = true; hasHardSkip = true; }
        else if ((flags & 4) && longP < 3) isNoise = true;
        else if ((flags & 8) && !(flags & 16) && longP < 3 && !(proseCh >= 240 && tlen > 0 && (llen / tlen) < 0.25)) isNoise = true;
      }
    }
    if (isNoise) { el.skip = true; continue; }

    if (tag === 'p' || ((tag === 'div' || tag === 'section' || tag === 'blockquote' || tag === 'li' || tag === 'td') && !hasBlk)) {
      const ld = tlen > 0 ? (llen / tlen) : 1.0;
      el.prose = (tlen >= 25 && ld < 0.45) ? tlen : 0;
    } else {
      el.prose = proseCh + ((ownLen >= 40 && (tag === 'div' || tag === 'section' || tag === 'article' || tag === 'main')) ? ownLen : 0);
    }
    el.tlen = tlen; el.llen = llen; el.pcnt = pcnt;
    el.hasArt = hasArt; el.longP = longP; el.hasQt = hasQt; el.nSubArt = nSubArt;
  }

  if (hasHardSkip) {
    const dfs = [[body, false]];
    while (dfs.length) {
      const item = dfs.pop();
      const node = item[0];
      const curHard = item[1] || node.hardSkip;
      if (curHard) node.skip = true;
      if (!ATOMIC_TAGS.has(node.tag)) {
        const ch = node.children;
        for (let i = 0; i < ch.length; i++) dfs.push([ch[i], curHard]);
      }
    }
  }

  const nNodes = Math.max(1, postorder.length);
  let bestEl = body;
  let bestScore = -1.0;
  for (let idx = 0; idx < postorder.length; idx++) {
    const el = postorder[idx];
    if (el.skip || !CONTAINER_TAGS.has(el.tag)) continue;
    const prose = el.prose, tlen = el.tlen;
    if (prose < 100 || tlen === 0) continue;
    const ld = Math.min(1.0, el.llen / tlen);
    if (ld > 0.45) continue;
    const purity = prose / tlen;
    let bonus = el.itemprop.toLowerCase() === 'articlebody' ? 1.60 : ((el.tag === 'article' || el.tag === 'main') ? 1.25 : 1.0);
    if (el.cls || el.eid || el.role) {
      const fl = attrCache.get(el.cls + ' ' + el.eid + ' ' + el.role) || 0;
      if (fl & 16) bonus *= 1.15;
    }
    if (el.nSubArt >= 3 && ld >= 0.18) bonus *= 0.25;
    const punctFactor = 1.0 + Math.min(0.5, (el.pcnt / Math.max(10.0, prose / 40.0)) * 0.2);
    const posPrior = 1.0 - 0.12 * (idx / nNodes);
    const sc = prose * Math.pow(1.0 - ld, 1.5) * (0.4 + 0.6 * purity) * bonus * punctFactor * posPrior;
    if (sc > bestScore) { bestScore = sc; bestEl = el; }
  }

  let changed = true;
  while (changed) {
    changed = false;
    const bProse = bestEl.prose;
    const bPurity = bProse / Math.max(1, bestEl.tlen);
    const ch = bestEl.children;
    for (let i = 0; i < ch.length; i++) {
      const c = ch[i];
      if (!c.skip && CONTAINER_TAGS.has(c.tag)) {
        const cPurity = c.prose / Math.max(1, c.tlen);
        if (c.prose >= 0.94 * bProse && cPurity >= bPurity) { bestEl = c; changed = true; break; }
      }
    }
  }

  let blocks = extractWindowedBlocks(bestEl);
  if (blocks.length === 0) blocks = extractWindowedBlocks(body);
  return {
    blocks,
    text: blocks.filter(b => b[0] !== 'img').map(b => b[1]).join('\n\n'),
    hasHardSkip,
    bestLongP: bestEl.longP,
    bestProse: bestEl.prose,
    bestTlen: bestEl.tlen,
    domH1,
    domH1List,
    domAuthors,
    domDate
  };
}

function cleanTitle(raw, siteName, allowGenericSplit = true) {
  if (!raw) return '';
  let t = norm(raw);
  if (siteName && siteName.length >= 2) {
    const esc = siteName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    t = t.replace(new RegExp(`\\s*[|\\-–—:»·]+\\s*${esc}\\s*$`, 'i'), '').trim();
    t = t.replace(new RegExp(`^${esc}\\s*[|\\-–—:»·]+\\s*`, 'i'), '').trim();
  }
  if (allowGenericSplit) {
    let m = t.match(/^(.{14,}?)\s+(?:\||—|–|::|»|·)\s+([^|—–»·]{2,42})$/);
    if (m && m[1].length >= 10) t = m[1].trim();
    m = t.match(/^(.{16,}?)\s+-\s+([^-]{2,36})$/);
    if (m && m[1].length >= 12 && m[2].trim().split(/\s+/).length <= 5) {
      t = m[1].trim();
    }
  }
  return t;
}

function titleWords(s) {
  return (s || '').toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, ' ').trim().split(/\s+/).filter(Boolean);
}

function titleSim(a, b) {
  const wa = titleWords(a), wb = titleWords(b);
  if (!wa.length || !wb.length) return 0;
  const sa = wa.join(' '), sb = wb.join(' ');
  if (sa === sb || sa.includes(sb) || sb.includes(sa)) return 1;
  const setA = new Set(wa), setB = new Set(wb);
  let inter = 0;
  for (const w of setA) if (setB.has(w)) inter++;
  return inter / Math.min(setA.size, setB.size);
}

function buildMarkdown(title, blocks) {
  const out = [];
  if (title) out.push('# ' + title);
  for (const [kind, txt, , , , , mdPrefix] of blocks) {
    if (kind === 'img') out.push(mdPrefix);
    else if (kind === 'pre') out.push('```\n' + txt + '\n```');
    else if (mdPrefix && mdPrefix.startsWith('| ')) out.push(mdPrefix);
    else if (mdPrefix) out.push(mdPrefix + txt);
    else out.push(txt);
  }
  return out.join('\n\n');
}

export function extract(rawHtml, opts = {}) {
  if (!rawHtml) return { isArticle: false, title: null, authors: [], publishedAt: null, bodyText: '', markdown: '' };
  const url = opts?.url || '';
  const head = extractHeadMeta(rawHtml, url);
  let core = extractCore(rawHtml, false);

  if (core.text.length < 120 && rawHtml.toLowerCase().indexOf('<noscript') !== -1) {
    const nsParts = [];
    NOSCRIPT_RE.lastIndex = 0;
    let m;
    while ((m = NOSCRIPT_RE.exec(rawHtml)) !== null) {
      if (m[1].length >= 400 && m[1].indexOf('<') !== -1) nsParts.push(m[1]);
    }
    if (nsParts.length) {
      const ns = extractCore('<html><body>' + nsParts.join('\n') + '</body></html>', true);
      if (ns.text.length > core.text.length) core = { ...core, blocks: ns.blocks, text: ns.text, bestLongP: ns.bestLongP, bestProse: ns.bestProse, bestTlen: ns.bestTlen };
    }
  }
  if (core.text.length < 350 && core.hasHardSkip) {
    const alt = extractCore(rawHtml, true);
    if (alt.text.length > Math.max(core.text.length + 120, core.text.length * 2.5)) {
      core = { ...core, blocks: alt.blocks, text: alt.text, bestLongP: alt.bestLongP, bestProse: alt.bestProse, bestTlen: alt.bestTlen };
    }
  }

  // 1. Title resolution (consensus across article <h1>, JSON-LD Article.headline, og:title, <title>)
  const siteName = head.meta['og:site_name'] || head.meta['application-name'] || head.ldSiteName || '';
  const ogRaw = head.meta['og:title'] || head.meta['twitter:title'] || head.meta['sailthru.title'] || head.meta['parsely-title'] || head.meta['dc.title'] || '';
  const ogTitle = cleanTitle(ogRaw, siteName, true);
  const ldTitle = cleanTitle(head.ldArtHeadline || head.ldFallbackHeadline, siteName, false);
  const ldPageTitle = cleanTitle(head.ldPageHeadline, siteName, true);
  const tagTitle = cleanTitle(head.htmlTitle, siteName, true);
  const h1List = (core.domH1List || []).map(h => cleanTitle(h, siteName, false)).filter(Boolean);
  const bestH1 = h1List[0] || cleanTitle(core.domH1, siteName, false);

  let title = null;
  for (const h of h1List) {
    if (h.length < 8) continue;
    const refMatch = (ogTitle && titleSim(h, ogTitle) >= 0.65) ||
      (ldTitle && titleSim(h, ldTitle) >= 0.65) ||
      (tagTitle && titleSim(h, tagTitle) >= 0.65);
    if (refMatch) { title = h; break; }
  }
  if (!title) {
    if (ldTitle && ogTitle && titleSim(ldTitle, ogTitle) >= 0.65) {
      title = ldTitle.length <= ogTitle.length + 12 ? ldTitle : ogTitle;
    } else if (ogTitle && tagTitle && titleSim(ogTitle, tagTitle) >= 0.60) {
      title = ogTitle;
    } else {
      title = ldTitle || ogTitle || bestH1 || tagTitle || ldPageTitle || null;
    }
  }

  // 2. Authors resolution
  const metaAuthors = [
    head.meta['author'], head.meta['article:author'], head.meta['byl'],
    head.meta['dc.creator'], head.meta['parsely-author'], head.meta['twitter:creator']
  ].filter(Boolean);
  let authors = cleanAuthorList(head.ldAuthors);
  if (!authors.length) authors = cleanAuthorList(metaAuthors);
  if (!authors.length) authors = cleanAuthorList(core.domAuthors);

  // 3. Published Date resolution
  const metaDate = normalizeDate(
    head.meta['article:published_time'] || head.meta['og:published_time'] ||
    head.meta['datepublished'] || head.meta['parsely-pub-date'] ||
    head.meta['pubdate'] || head.meta['publishdate'] || head.meta['dc.date.issued'] || head.meta['date']
  );
  const publishedAt = head.ldDate || metaDate || core.domDate || head.urlDate || null;

  // 4. Zero-weight isArticle classifier
  const hasArtSchema = [...head.ldTypes].some(t => /^(?:News|Tech|Scholarly)?Article$|^BlogPosting$|^Report$/i.test(t));
  const hasNonArtSchema = [...head.ldTypes].some(t => /^(?:Product|Offer|ItemList|CollectionPage|SearchResultsPage|FAQPage|Store|LocalBusiness)$/i.test(t));
  const ogType = (head.meta['og:type'] || '').toLowerCase();
  const shopHits = (core.text.match(SHOP_SIGNAL_RE) || []).length;
  const priceHits = (core.text.match(PRICE_RE) || []).length;
  let isArticle = false;
  if (hasNonArtSchema && !hasArtSchema) {
    isArticle = false;
  } else if (ogType.startsWith('product')) {
    isArticle = false;
  } else if ((hasArtSchema || ogType === 'article') && core.text.length >= 220) {
    isArticle = true;
  } else if (shopHits >= 2 && core.bestLongP < 3) {
    isArticle = false;
  } else if (priceHits >= 5 && core.bestLongP < 4) {
    isArticle = false;
  } else {
    isArticle = core.text.length >= 350 && core.bestLongP >= 2;
  }

  return {
    isArticle,
    title,
    authors,
    publishedAt,
    bodyText: core.text,
    markdown: buildMarkdown(title, core.blocks)
  };
}
