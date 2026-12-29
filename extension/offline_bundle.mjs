// Zero-dependency pure-JS ZIP (STORE + IEEE CRC-32 + UTF-8) bundler for offline Markdown + local images

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[i] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function extractImageUrls(markdown) {
  const urls = [];
  const seen = new Set();
  const re = /!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/g;
  let m;
  while ((m = re.exec(markdown || '')) !== null) {
    const u = m[1];
    if (!seen.has(u)) {
      seen.add(u);
      urls.push(u);
    }
  }
  return urls;
}

export function extractInlineDataImages(markdown) {
  const items = [];
  const seen = new Set();
  const re = /!\[[^\]]*\]\((data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=]+))\)/gi;
  let m;
  while ((m = re.exec(markdown || '')) !== null) {
    const dataUrl = m[1];
    if (!seen.has(dataUrl)) {
      seen.add(dataUrl);
      items.push({ url: dataUrl, mimeType: m[2], base64: m[3] });
    }
  }
  return items;
}

export function guessImageExt(url, mimeType = '') {
  const mt = (mimeType || '').toLowerCase();
  if (mt.includes('svg')) return 'svg';
  if (mt.includes('png')) return 'png';
  if (mt.includes('webp')) return 'webp';
  if (mt.includes('gif')) return 'gif';
  if (mt.includes('jpeg') || mt.includes('jpg')) return 'jpg';
  const wx = (url || '').match(/[?&]wx_fmt=([a-z0-9]+)/i);
  if (wx) {
    const f = wx[1].toLowerCase();
    return f === 'jpeg' ? 'jpg' : f;
  }
  const ext = (url || '').match(/\.([a-z0-9]{2,5})(?:[?#]|$)/i);
  if (ext && /^(?:jpg|jpeg|png|webp|gif|svg|avif)$/i.test(ext[1])) {
    return ext[1].toLowerCase() === 'jpeg' ? 'jpg' : ext[1].toLowerCase();
  }
  return 'jpg';
}

export function base64ToBytes(b64) {
  if (typeof atob === 'function') {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(b64, 'base64'));
}

export function createZip(entries) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const data = entry.data instanceof Uint8Array ? entry.data : encoder.encode(String(entry.data || ''));
    const crc = crc32(data);
    const size = data.length;

    // Local file header (30 bytes + name)
    const lh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true); // signature
    lv.setUint16(4, 20, true);         // version needed
    lv.setUint16(6, 0x0800, true);     // UTF-8 filename flag
    lv.setUint16(8, 0, true);          // method: STORE (0)
    lv.setUint16(10, 0, true);         // mod time
    lv.setUint16(12, 0x5981, true);    // mod date
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    lh.set(nameBytes, 30);

    localParts.push(lh, data);

    // Central directory header (46 bytes + name)
    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5981, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);
    centralParts.push(ch);

    offset += lh.length + data.length;
  }

  let cdSize = 0;
  for (const p of centralParts) cdSize += p.length;

  // End of central directory record (22 bytes)
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + cdSize + 22;
  const zip = new Uint8Array(totalLen);
  let pos = 0;
  for (const p of localParts) { zip.set(p, pos); pos += p.length; }
  for (const p of centralParts) { zip.set(p, pos); pos += p.length; }
  zip.set(eocd, pos);
  return zip;
}

/**
 * Rewrite Markdown image URLs (remote https:// and inline data:image/) to local assets/ paths
 * and assemble a self-contained ZIP bundle.
 * @param {string} slug
 * @param {string} markdown
 * @param {Array<{url: string, bytes?: Uint8Array, base64?: string, mimeType?: string}>} fetchedImages
 */
export function buildOfflineBundleZip(slug, markdown, fetchedImages = []) {
  const safeSlug = (slug || 'article').replace(/[\\/:*?"<>|]/g, '-').slice(0, 60) || 'article';
  const urlToRel = new Map();
  const entries = [];
  let imgIdx = 0;

  const allImages = [
    ...(Array.isArray(fetchedImages) ? fetchedImages : []),
    ...extractInlineDataImages(markdown)
  ];

  for (const img of allImages) {
    if (!img?.url || urlToRel.has(img.url)) continue;
    const data = img.bytes instanceof Uint8Array
      ? img.bytes
      : (img.base64 ? base64ToBytes(img.base64) : null);
    if (!data || data.length === 0) continue;
    imgIdx++;
    const ext = guessImageExt(img.url, img.mimeType);
    const relPath = `assets/img-${String(imgIdx).padStart(2, '0')}.${ext}`;
    urlToRel.set(img.url, relPath);
    entries.push({ name: `${safeSlug}/${relPath}`, data });
  }

  let rewrittenMd = markdown || '';
  for (const [remoteUrl, relPath] of urlToRel.entries()) {
    rewrittenMd = rewrittenMd.split(`(${remoteUrl})`).join(`(${relPath})`);
  }

  entries.unshift({ name: `${safeSlug}/${safeSlug}.md`, data: rewrittenMd });
  const zipBytes = createZip(entries);
  return {
    filename: `${safeSlug}-offline.zip`,
    imageCount: imgIdx,
    markdown: rewrittenMd,
    zipBytes
  };
}
