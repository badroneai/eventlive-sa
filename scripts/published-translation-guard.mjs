import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { load } from 'cheerio';
import { decodeHtmlEntities } from './html-entities.mjs';

// Seed only unambiguous target-language terms; don't blacklist substrings,
// ordinary words (e.g. "ass"), or people's names. CJK is not space-delimited:
// use full insult expressions, never a single character or a generic verb.
const EN_INSULT = /(?<![\p{Script=Latin}\p{M}\p{N}_])(?:fuck(?:s|ed|ing|er|ers)?|mother[\s\p{Pd}]*fuck(?:er|ers|ing|ed)?|bullshit|shit(?:head|heads)?|asshole(?:s)?|bitch(?:es)?|cunt(?:s)?)(?![\p{Script=Latin}\p{M}\p{N}_])/iu;
const ZH_INSULT = /(?:狗娘養的|狗娘养的|你他媽的|你他妈的|王八蛋|傻[\p{P}\p{Z}]*逼|臭婊子|狗雜種|狗杂种)/u;
const URL_LIKE = /\b(?:https?:\/\/|www\.)[^\s<>"'、。]+|\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/giu;
const PROSE_KEYS = new Set([
  'title', 'headline', 'summary', 'rich_summary', 'description', 'alternateName', 'name',
  'text', 'content', 'content_text', 'content_html', 'official_description', 'duration_text',
  'answer', 'question', 'message', 'label', 'venue', 'venue_address', 'organizer', 'source_label',
  'speaker', 'track', 'room', 'city_label', 'image_alt', 'price_label', 'highlights', 'goals',
  'features', 'requirements', 'addressLocality', 'streetAddress', 'addressRegion'
]);
const PAIRED_SOURCES = {
  title: ['title_ar', 'title_original'], summary: ['summary_ar', 'summary_original'],
  description: ['description_ar', 'description_original']
};
const FLOW_BLOCKS = new Set(['article', 'aside', 'blockquote', 'br', 'dd', 'div', 'dl', 'dt',
  'figcaption', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header',
  'hr', 'li', 'main', 'nav', 'ol', 'option', 'p', 'section', 'summary', 'table', 'td', 'th', 'ul']);
const HTML_ATTRS = ['alt', 'title', 'aria-label', 'aria-description', 'placeholder'];
const NON_PROSE = 'script, style, code, pre, kbd, samp, template';

function fragmentText(html) {
  const $ = load(html);
  $(NON_PROSE).remove();
  return $('body').text();
}

function normalize(value) {
  let decoded = String(value ?? '');
  try {
    decoded = decodeHtmlEntities(decodeHtmlEntities(decoded));
  } catch {
    // Malformed numeric entities must not abort inspection of other text.
  }
  return decoded.normalize('NFKC').replace(/\p{Cf}/gu, '').replace(URL_LIKE, ' ').trim();
}

function words(value) {
  return normalize(value).toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim();
}

function arWords(value) {
  return words(normalize(value).replace(/[\u0610-\u061a\u064b-\u065f\u0670\u0640]/gu, '').replace(/[أإ]/gu, 'ا'));
}

function literalWordSpan(text, span) {
  return Boolean(span) && ` ${text} `.includes(` ${span} `);
}

function protectedNameOccurs(sourceWords, name) {
  return ['', 'و', 'ف', 'ب', 'ك', 'ل'].some(prefix => literalWordSpan(sourceWords, prefix + name));
}

export function guardedLocale(value) {
  const lang = String(value || '').toLowerCase();
  if (/^en(?:[-_][a-z0-9-]+)?$/.test(lang)) return 'en';
  if (/^zh(?:[-_][a-z0-9-]+)?$/.test(lang)) return 'zh';
  return null;
}

export function protectedNameRules(glossary) {
  return Object.entries(glossary)
    .filter(([source, target]) => typeof target === 'string' && /^(?:ابن|ابو|آل)\s+\S/.test(arWords(source)))
    .map(([source, target]) => ({ original: source, source: arWords(source), canonical: words(target) }))
    .filter(rule => Boolean(rule.canonical));
}

export function translationFlags(value, locale, { source, protectedNames = [] } = {}) {
  if (!guardedLocale(locale) || typeof value !== 'string') return [];
  const text = normalize(value);
  const issues = [];
  if (EN_INSULT.test(text)) issues.push('target-insult-en');
  if (guardedLocale(locale) === 'zh' && ZH_INSULT.test(text)) issues.push('target-insult-zh');
  // mt_glossary.json is AR→EN. Do not require a Latin gloss in ZH before
  // an independently approved AR→ZH name glossary exists.
  if (typeof source === 'string' && guardedLocale(locale) === 'en') {
    const sourceWords = arWords(source);
    const targetWords = words(text);
    for (const rule of protectedNames) {
      if (protectedNameOccurs(sourceWords, rule.source) && !literalWordSpan(targetWords, rule.canonical)) {
        issues.push(`protected-name:${rule.original}`);
      }
    }
  }
  return issues;
}

function auditText(value, locale, location, out, source, options) {
  for (const code of translationFlags(value, locale, { ...options, source })) out.push({ code, location });
}

export function auditStructured(value, locale, file, options, out = []) {
  const visit = (node, key, route, parent) => {
    if (typeof node === 'string' && PROSE_KEYS.has(key)) {
      const source = (PAIRED_SOURCES[key] || []).map(field => parent?.[field]).find(text => typeof text === 'string' && /\p{Script=Arabic}/u.test(text));
      const humanText = key === 'content_html' ? fragmentText(node) : node;
      auditText(humanText, locale, route, out, source, options);
    } else if (Array.isArray(node)) {
      node.forEach((item, index) => visit(item, key, `${route}[${index}]`, parent));
    } else if (node && typeof node === 'object') {
      for (const [childKey, child] of Object.entries(node)) visit(child, childKey, `${route}.${childKey}`, node);
    }
  };
  visit(value, '', file, null);
  return out;
}

export function auditHtml(html, locale, file, options, out = []) {
  const $ = load(html);
  const scan = (value, locus) => auditText(value, locale, `${file}:${locus}`, out, null, options);
  $('head title').each((_, element) => scan($(element).text(), 'title'));
  $('meta[content]').each((_, element) => {
    const meta = $(element);
    const name = (meta.attr('name') || meta.attr('property') || meta.attr('itemprop') || '').toLowerCase();
    if (/^(?:(?:og|twitter):)?(?:title|description|image:alt)$/.test(name)) scan(meta.attr('content'), `meta:${name}`);
  });
  $('script[type="application/ld+json"],script[type="application/json"]').each((index, script) => {
    const data = $(script).html();
    if (data?.trim()) auditStructured(JSON.parse(data), locale, `${file}:structured[${index}]`, options, out);
  });
  // Unlike prose, script, style, code examples and template source are not
  // translations. Consecutive inline text is read together, while boundaries
  // between distinct blocks cannot invent an insult by concatenation.
  $(NON_PROSE).remove();
  for (const attr of HTML_ATTRS) {
    $(`body [${attr}]`).each((index, element) => scan($(element).attr(attr), `${attr}[${index}]`));
  }
  let chunk = '';
  let index = 0;
  function flush() {
    if (chunk.trim()) scan(chunk, `visible[${index++}]`);
    chunk = '';
  }
  function walk(node) {
    if (node.type === 'text') { chunk += node.data; return; }
    const boundary = FLOW_BLOCKS.has(node.name);
    if (boundary) flush();
    for (const child of node.children || []) walk(child);
    if (boundary) flush();
  }
  for (const child of $('body').get(0)?.children || []) walk(child);
  flush();
  return out;
}

function auditXml(xml, locale, file, options, out) {
  const $ = load(xml, { xmlMode: true });
  $('title, description, summary, content, content\\:encoded, subtitle').each((index, node) => {
    auditText(fragmentText($(node).text()), locale, `${file}:feed[${index}]`, out, null, options);
  });
}

export function auditCacheNames(cache, options) {
  const issues = [];
  let reviewed = 0;
  for (const [key, entry] of Object.entries(cache.entries || {})) {
    if (guardedLocale(entry.target_lang) !== 'en' || entry.source_lang !== 'ar') continue;
    const sourceWords = arWords(entry.source);
    const matches = options.protectedNames.filter(rule => protectedNameOccurs(sourceWords, rule.source));
    if (!matches.length) continue;
    reviewed++;
    auditText(entry.text, entry.target_lang, `cache:${key}`, issues, entry.source, { protectedNames: matches });
  }
  return { issues, reviewed };
}

export function auditDist(dist, options) {
  const counts = { en: { html: 0, json: 0, xml: 0 }, zh: { html: 0, json: 0, xml: 0 } };
  const issues = [];
  function add(file, locale, extension, text) {
    counts[locale][extension]++;
    const label = path.relative(dist, file);
    if (extension === 'html') auditHtml(text, locale, label, options, issues);
    else if (extension === 'json') auditStructured(JSON.parse(text), locale, label, options, issues);
    else auditXml(text, locale, label, options, issues);
  }
  function walk(dir, routeLocale) {
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, item.name);
      if (item.isDirectory()) {
        if (item.name !== 'assets' && item.name !== 'node_modules') walk(file, routeLocale || guardedLocale(item.name));
      } else if (item.isFile()) {
        const extension = path.extname(item.name).slice(1);
        if (!['html', 'json', 'xml'].includes(extension) || (!routeLocale && extension !== 'html')) continue;
        const text = fs.readFileSync(file, 'utf8');
        const declaredLocale = extension === 'html'
          ? guardedLocale(text.slice(0, 4096).match(/<html\b[^>]*\blang\s*=\s*["']([^"']+)["']/i)?.[1]) : null;
        const locale = routeLocale || declaredLocale;
        if (locale) add(file, locale, extension, text);
      }
    }
  }
  walk(dist, null);
  return { counts, issues };
}

function report(issues) {
  if (!issues.length) return;
  // Locations and codes are enough to reproduce; never repeat the insult in CI logs.
  for (const { code, location } of issues.slice(0, 40)) console.error(`TRANSLATION_GUARD ${code} ${location}`);
  throw new Error(`Publication blocked: ${issues.length} translation findings (${Math.min(issues.length, 40)} shown)`);
}

function main(args) {
  const root = process.cwd();
  const glossary = JSON.parse(fs.readFileSync(path.join(root, 'data/mt_glossary.json'), 'utf8'));
  const options = { protectedNames: protectedNameRules(glossary) };
  if (args[0] === '--file') {
    if (!args[1] || !guardedLocale(args[2])) throw new Error('Use --file <HTML file> <en|zh>');
    report(auditHtml(fs.readFileSync(args[1], 'utf8'), args[2], args[1], options));
    console.log('TRANSLATION_GUARD_OK local artifact');
    return;
  }
  if (args.length) throw new Error('Unexpected translation guard arguments');
  const dist = path.join(root, 'dist');
  for (const relative of ['en/index.html', 'en/events-catalog.json']) {
    if (!fs.existsSync(path.join(dist, relative))) throw new Error(`Missing built English artifact: ${relative}`);
  }
  if (!options.protectedNames.length) throw new Error('Protected Arabic glossary rules empty');
  const cache = JSON.parse(fs.readFileSync(path.join(root, 'data/content_translations.json'), 'utf8'));
  const input = auditCacheNames(cache, options);
  const { counts, issues } = auditDist(dist, options);
  console.log(`TRANSLATION_GUARD_COVERAGE ${JSON.stringify(counts)} protected-cache-rows=${input.reviewed} Chinese=${counts.zh.html || counts.zh.json || counts.zh.xml ? 'scanned' : 'not enabled / no live corpus'}`);
  report([...input.issues, ...issues]);
  console.log('TRANSLATION_GUARD_OK audited-term and protected-name scope only');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main(process.argv.slice(2));
