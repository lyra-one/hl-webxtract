#!/usr/bin/env node
import fs from 'node:fs';
import { extract } from '../src/hl_extract.mjs';

const args = process.argv.slice(2);
let format = 'markdown';
let filePath = null;
let url = '';

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '-h' || a === '--help') {
    console.log(
      'Usage: hl-webxtract [file.html] [--format markdown|json|text] [--url https://...]\n' +
      'Reads HTML from a file path or stdin and outputs extracted content.'
    );
    process.exit(0);
  } else if (a === '-f' || a === '--format') {
    format = (args[++i] || 'markdown').toLowerCase();
  } else if (a === '-u' || a === '--url') {
    url = args[++i] || '';
  } else if (!a.startsWith('-')) {
    filePath = a;
  }
}

const html = filePath ? fs.readFileSync(filePath, 'utf8') : fs.readFileSync(0, 'utf8');
const res = extract(html, { url });

if (format === 'json') {
  console.log(JSON.stringify(res, null, 2));
} else if (format === 'text') {
  console.log(res.bodyText);
} else {
  const fm = ['---'];
  if (res.title) fm.push(`title: ${JSON.stringify(res.title)}`);
  if (res.authors && res.authors.length) fm.push(`authors: ${JSON.stringify(res.authors)}`);
  if (res.publishedAt) fm.push(`publishedAt: ${JSON.stringify(res.publishedAt)}`);
  if (url) fm.push(`url: ${JSON.stringify(url)}`);
  fm.push(`isArticle: ${res.isArticle}`);
  fm.push('---', '');
  console.log(fm.join('\n') + (res.markdown || res.bodyText));
}
