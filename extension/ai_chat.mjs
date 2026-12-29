import { extract } from './hl_extract.mjs';

const UI_NOISE_LINE_RE = /^(?:copy code|copied!?|复制代码|已复制|regenerate|重新生成|edit|share|good response|bad response|read aloud|thought for \d+.*|已深度思考.*)$/i;
const ICON_URL_RE = /(?:emoji|avatar|icon|logo|badge|spacer|pixel|1x1)/i;

function cleanMarkdownBody(md) {
  if (!md) return '';
  const lines = md.split('\n');
  const out = [];
  let inFence = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('```')) {
      inFence = !inFence;
      out.push(line);
      continue;
    }
    if (!inFence && UI_NOISE_LINE_RE.test(trimmed)) continue;
    out.push(line);
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function getAttr(tagAttrs, name) {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const m = (tagAttrs || '').match(re);
  return m ? (m[1] ?? m[2] ?? m[3] ?? '') : '';
}

function htmlFragmentToMarkdown(html, fallbackText = '') {
  if (!html) return cleanMarkdownBody(fallbackText);

  // 1. Preserve fenced code blocks with language hints before passing to hl_extract
  const codeBlocks = [];
  let withPlaceholders = html.replace(
    /<pre\b[^>]*>\s*(?:<div[^>]*>[\s\S]*?<\/div>\s*)?<code\b([^>]*)>([\s\S]*?)<\/code>\s*<\/pre>/gi,
    (_m, attrs, codeInner) => {
      const langMatch = (attrs || '').match(/language-([a-z0-9_+#.-]+)/i);
      const lang = langMatch ? langMatch[1] : '';
      const decoded = codeInner
        .replace(/<[^>]+>/g, '')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .trimEnd();
      const idx = codeBlocks.length;
      codeBlocks.push('```' + lang + '\n' + decoded + '\n```');
      return `<p>HLCODEBLOCKTOKEN${idx}END</p>`;
    }
  );

  // 2. Preserve content images (including inline SVG/Canvas data:image/ URLs and remote https:// images)
  const mediaBlocks = [];
  withPlaceholders = withPlaceholders.replace(/<img\b([^>]*)>/gi, (full, attrs) => {
    const src = (
      getAttr(attrs, 'src') ||
      getAttr(attrs, 'data-src') ||
      getAttr(attrs, 'data-original') ||
      ''
    ).trim();
    if (!src) return full;
    const isDataImg = /^data:image\/(?:svg\+xml|png|jpeg|jpg|webp|gif);base64,/i.test(src);
    const isHttpImg = /^https?:\/\//i.test(src);
    if (!isDataImg && !isHttpImg) return full;
    if (isHttpImg && ICON_URL_RE.test(src + ' ' + getAttr(attrs, 'class'))) return '';
    const alt = getAttr(attrs, 'alt').replace(/[\[\]\r\n]+/g, ' ').trim();
    const idx = mediaBlocks.length;
    mediaBlocks.push(`![${alt}](${src})`);
    return `<p>HLMEDIATOKEN${idx}END</p>`;
  });

  const wrapped = `<!doctype html><html><body><article>${withPlaceholders}</article></body></html>`;
  const res = extract(wrapped, {});
  let md = (res.markdown || res.bodyText || '').trim();
  if (!md && fallbackText) md = fallbackText.trim();
  md = md.replace(/HLCODEBLOCKTOKEN(\d+)END/g, (_m, i) => codeBlocks[Number(i)] || '');
  md = md.replace(/HLMEDIATOKEN(\d+)END/g, (_m, i) => mediaBlocks[Number(i)] || '');
  return cleanMarkdownBody(md);
}

function formatThinkingCallout(thinkingText) {
  const clean = (thinkingText || '').trim();
  if (!clean) return '';
  const quoted = clean.split('\n').map(l => `> ${l}`).join('\n');
  return `> [!note]- Thinking\n${quoted}`;
}

/**
 * Format structured AI chat turns into clean Markdown with YAML frontmatter.
 * @param {object} payload
 * @param {string} payload.platform - ChatGPT | Claude | Gemini | DeepSeek | Perplexity | Grok
 * @param {string} [payload.title]
 * @param {string} [payload.url]
 * @param {string} [payload.date]
 * @param {'reply'|'turn'|'all'} [payload.scope='turn']
 * @param {boolean} [payload.includeThinking=false]
 * @param {Array<{role: 'user'|'assistant', html?: string, text?: string, thinking?: string}>} payload.turns
 */
export function formatAiChatMarkdown(payload) {
  const platform = payload?.platform || 'AI Chat';
  const scope = payload?.scope || 'turn';
  const includeThinking = Boolean(payload?.includeThinking);
  const turns = Array.isArray(payload?.turns) ? payload.turns : [];
  const title = (payload?.title || `${platform} Conversation`).replace(/\s+/g, ' ').trim();
  const date = payload?.date || new Date().toISOString().slice(0, 10);
  const url = payload?.url || '';

  const scopeLabel = scope === 'reply' ? 'single-reply' : (scope === 'all' ? 'all-turns' : 'single-turn');
  const fm = [
    '---',
    `title: "${title.replace(/"/g, '\\"')}"`,
    `platform: "${platform}"`,
    `scope: "${scopeLabel}"`,
    `turns: ${turns.length}`,
    `date: ${date}`
  ];
  if (url) fm.push(`source: ${url}`);
  fm.push('---');

  const sections = [];
  if (scope === 'reply' && turns.length === 1) {
    const t = turns[0];
    if (includeThinking && t.thinking) sections.push(formatThinkingCallout(t.thinking));
    sections.push(htmlFragmentToMarkdown(t.html, t.text));
  } else {
    let round = 0;
    for (const t of turns) {
      const isUser = t.role === 'user';
      if (isUser) round++;
      const roleHeading = isUser
        ? (scope === 'all' ? `## Turn ${round} · User` : '## User')
        : `## ${platform}`;
      const parts = [roleHeading];
      if (!isUser && includeThinking && t.thinking) {
        parts.push(formatThinkingCallout(t.thinking));
      }
      const body = htmlFragmentToMarkdown(t.html, t.text);
      if (body) parts.push(body);
      sections.push(parts.join('\n\n'));
    }
  }

  const bodyMd = sections.filter(Boolean).join('\n\n---\n\n');
  const markdown = fm.join('\n') + '\n\n' + bodyMd;
  const plainText = bodyMd.replace(/^#{1,6}\s+/gm, '').replace(/^>\s?/gm, '').trim();

  return {
    title,
    platform,
    scope: scopeLabel,
    turnCount: turns.length,
    markdown,
    bodyText: plainText
  };
}
