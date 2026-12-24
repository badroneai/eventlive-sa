// Build-time presentation only. No collection, catalog writes or network calls.
import fs from 'node:fs';
import path from 'node:path';
import { riyadhDateKey } from './riyadh-date-utils.mjs';
import { LIVE_CLAIM_MAX_WINDOW_HOURS, SOURCED_TIME_PRECISION } from './event-kind-utils.mjs';
import { tantoraEnglish } from './tantora-source-correction.mjs';
import { clock, detailShell, heroImage, esc, heroHtml, icon, pickHero, EXTRA_PLACEHOLDER } from './scene-static.mjs';

// Display translations for literal English names in the Arabic feed.
const arabicNames = new Map([
  ['Ithra Art Prize Exhibition','معرض جائزة إثراء للفنون'],
  ['Wind Energy','طاقة الرياح'],
  ['Treasure Hunt','البحث عن الكنز'],
  ['BLVD World at Riyadh Season','بوليفارد وورلد في موسم الرياض'],
  ['Ithra Winter Season 2026','موسم شتاء إثراء 2026'],
  ['Misk x HUMAIN Traineeship Program (Future AI Builders)','برنامج مسك وهيوماين للتدريب (بناة مستقبل الذكاء الاصطناعي)'],
  ['IPO Readiness Program','برنامج الجاهزية للطرح العام الأولي'],
  ['Saudi Flag Day | Saudi Water Authority','يوم العَلَم السعودي | الهيئة السعودية للمياه'],
  ['HRSE KSA (HR Summit & Expo)','قمة ومعرض الموارد البشرية في السعودية']
]);

const art = new Map([
  ['event-منتصف-النهار-في-طنطورة','110'],
  ['event-hayy-arts-made-with-your-magic-jeddah','103'],
  ['event-saudi-falcon-cup','111'],
  ['education-training','study'], ['exhibitions-conferences','forum'],
  ['business-entrepreneurship','forum'], ['culture-arts','arts'],
  ['technology-innovation','orbit'], ['health-regulation','orbit'],
  ['family-entertainment','play'], ['sports-outdoors','outdoors'], ['tourism-experiences','outdoors']
]);

export function installScene(dist) {
  const dir = path.join(dist, 'assets', 'scene');
  const from = new URL('../assets/scene/', import.meta.url);
  fs.mkdirSync(dir, {recursive:true});
  fs.cpSync(from, dir, {recursive:true});
  const policy = `globalThis.SceneClockPolicy={day:${riyadhDateKey.toString()},hours:${LIVE_CLAIM_MAX_WINDOW_HOURS},precision:${JSON.stringify([...SOURCED_TIME_PRECISION])}};\n`;
  fs.writeFileSync(path.join(dir, 'clock.js'), policy + fs.readFileSync(new URL('clock.js', from), 'utf8'));
}

const flags = ['starts_at','ends_at','status','time_precision','public_unsourced_clock','cancelled','canceled',
  'is_cancelled','is_canceled','postponed','is_postponed','estimated_end','end_estimated','inferred'];
function timing(row) {
  return Object.fromEntries(flags.filter(k => row[k] != null).map(k => [k,row[k]]));
}
function sourced(row) {
  try {
    const url = new URL(row.source_url || row.evidence_url);
    return /^https?:$/.test(url.protocol) && !url.username && !url.password;
  } catch { return false; }
}
const arabic = s => /[\u0621-\u064a]/.test(s || '') && !/[A-Za-z]/.test(s) ? s : '';
const english = s => /[A-Za-z]/.test(s || '') && !/[\u0621-\u064a]/.test(s) ? s : '';

export function sceneRecord(e, titleEn, translated = {}) {
  const theme = art.get(e.file_slug) || art.get(e.category_slug) || 'evening';
  const fallback = '/assets/scene/covers/' + theme + '.svg';
  const photo = !e.generated_image && /^\/assets\/event-images\/[\p{L}\p{N}_.-]+\.(?:avif|jpe?g|webp|png)$/iu.test(e.image_url);
  return {
    id:e.id, slug:e.file_slug, title:arabicNames.get(e.title) || e.title,
    titleEn:english(tantoraEnglish[e.title] || titleEn || e.title_original || e.title),
    city:arabic(e.city_label) || arabic(e.city), cityEn:english(e.city) || english(translated[e.city_label]),
    venue:arabic(e.venue), venueEn:english(translated[e.venue]) || english(e.venue),
    categoryKey:e.category_slug, category:e.category_label, categoryEn:e.category_label_en || translated[e.category_label],
    photo, cover:photo ? e.image_url : fallback, fallback,
    ...timing(e), event_kind:e.event_kind, live_schedule_ready:e.live_schedule_ready,
    official_sessions_count:e.official_sessions_count,
    sessions:(e.sessions || []).filter(Boolean).map(s => ({
      ...timing(s), session_type:s.session_type, sourced:sourced(s),
      source:s.source === 'event-start-end' ? s.source : undefined
    }))
  };
}

// Head resources that make the first paint final: the hero image (hero only) and
// the self-hosted faces the page text uses. Wrapped in markers so the English
// pass can swap them.
export function preloadHtml(cover, en) {
  const font = f => `<link rel="preload" as="font" type="font/woff2" href="/assets/scene/${f}.woff2" crossorigin>`;
  return '<!--sc:preload-->' + (cover ? `<link rel="preload" as="image" href="${cover}" fetchpriority="high">` : '') +
    font('manrope-latin') + '<!--/sc:preload-->';
}

// Keep only what the clock can still use after the build instant: sessions that
// have not ended, plus (at most) one ended session when dropping it would change
// the verdict between "upcoming" and "between sessions".
function prune(row, now) {
  const all = row.sessions || [];
  const future = all.filter(x => !(Date.parse(x.ends_at) <= now));
  if (future.length === all.length) return row;
  const ended = all.filter(x => Date.parse(x.ends_at) <= now).sort((a, b) => Date.parse(b.ends_at) - Date.parse(a.ends_at));
  const kind = sessions => clock.state({ ...row, sessions }, now).kind;
  const want = kind(all);
  const keep = [[], ...ended.map(x => [x])].find(extra => kind([...future, ...extra]) === want);
  return { ...row, sessions: [...(keep || ended), ...future] };
}

// surface: 'home' (data = all rows), 'detail' (data = one row) or 'page' (shared
// chrome and tokens only, for every other public template; data stays empty).
// opts.now is the build instant (ms); opts.links are the detail page's own
// calendar / source / share / directions destinations.
export function attachScene(html, data, surface = Array.isArray(data) ? 'home' : 'detail', opts = {}) {
  // The tracked home template may have already been decorated by a prior build.
  const clean = html.replace(/<!--scene:start-->[\s\S]*?<!--scene:end-->\s*/g, '')
    .replace(/<!--sc:(hero|extra|info|bar)-->[\s\S]*?<!--\/sc:\1-->/g, '');
  if (surface !== 'page' && (!data || (Array.isArray(data) && !data.length))) return clean;
  if (surface === 'page' && !/<\/head>/i.test(clean)) return clean;
  const detail = surface === 'detail';
  const now = opts.now ?? Date.now();
  // JSON arrays remain parseable by consumers validating inline script syntax.
  // English-only fields travel as an attribute: they are not rendered text, and an
  // Arabic page must not carry an untranslated English string in its script body.
  // The home board only asks the clock a yes/no question per event, so it ships
  // the sessions the clock can still use (the detail page keeps every row: it
  // pairs them with the agenda by index).
  const rows = surface === 'page' ? [] : detail ? [data] : data.map(r => prune({
    ...r,
    sessions: (r.sessions || []).filter(x => x.session_type !== 'attendance-window')
      .map(({ sourced: ok, source, ...x }) => (ok ? { ...x, sourced: ok } : x))
  }, now));
  const enKeys = ['titleEn', 'cityEn', 'venueEn', 'categoryEn'];
  const enAttr = JSON.stringify(rows.map(r => Object.fromEntries(enKeys.filter(k => r[k]).map(k => [k, r[k]]))))
    .replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const plain = rows.map(r => Object.fromEntries(Object.entries(r).filter(([k]) => !enKeys.includes(k))));
  const json = JSON.stringify(plain).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
  const css = name => `<link rel="stylesheet" href="/assets/scene/${name}.css">`;
  const js = name => `<script defer src="/assets/scene/${name}.js"></script>`;
  // The first paint already uses the scene tokens and the saved theme (dark by default).
  const theme = `<script>try{if(localStorage.getItem('eventlive-scene-theme')==='light')document.documentElement.dataset.theme='light'}catch(e){}</script>`;
  let page = clean.replace(/<html\b([^>]*)>/i, (m, attrs) => /\sdata-scene=/.test(attrs) ? m :
    `<html${attrs} data-scene="${surface}" data-theme="dark"${detail ? ' class="scd-ready"' : ''}>`);
  // Third-party webfont import blocks rendering; the same family is self-hosted.
  page = page.replace(/@import url\('https:\/\/fonts\.googleapis\.com\/css2\?family=IBM\+Plex\+Sans\+Arabic[^']*'\);\s*/g, '');
  let cover = '';
  if (surface === 'home') {
    const first = pickHero(data, now, false);
    cover = heroImage(first);
    page = page.replace(/<section class="hero">/, m => m + '<!--sc:hero-->' + heroHtml(first, false) + '<!--/sc:hero-->')
      .replace(/<main class="wrap">/, m => m + '<!--sc:extra-->' + EXTRA_PLACEHOLDER + '<!--/sc:extra-->');
  } else if (detail) {
    cover = data.cover || '';
    page = detailPage(page, data, false, now);
  }
  const block = `<!--scene:start-->${preloadHtml(cover, false)}${theme}${css('scene')}${detail ? css('detail') : surface === 'page' ? css('page') : ''}
<script id="sc-data" type="application/json" data-surface="${surface}" data-built="${now}" data-en="${enAttr}">${json}</script>
${js('clock')}${js('ui')}${surface === 'page' ? '' : js(detail ? 'detail' : 'home')}<!--scene:end-->`;
  return page.replace(/<\/head>/i, () => block + '\n</head>');
}

// Anchors the detail page already generated; the action row reuses them.
function detailLinks(page) {
  // The page holds escaped attribute values; the bar escapes them again, so read them back first.
  const plain = v => v.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  const actions = section => section ? [...section.matchAll(/<a\b[^>]*\bhref="([^"]+)"[^>]*>([^<]*)<\/a>/g)].map(m => ({ href: plain(m[1]), text: m[2].trim() })) : [];
  const group = /<nav class="event-quick-actions"[\s\S]*?<\/nav>/.exec(page)?.[0];
  const list = actions(group);
  const ok = h => h && !h.startsWith('#') && /^(?:https?:|\.{0,2}\/|[^:]+$)/.test(h);
  const pick = test => list.find(a => ok(a.href) && test(a))?.href;
  const source = /data-section="source"[\s\S]*?<div class="meta"><a [^>]*href="([^"]+)"/.exec(page)?.[1];
  return {
    calendar: pick(a => /\.ics(?:[?#]|$)/.test(a.href)),
    source: ok(source) ? plain(source) : undefined,
    share: pick(a => /\/share\.html(?:[?#]|$)/.test(a.href)),
    map: pick(a => /^(الاتجاهات|Directions)$/i.test(a.text))
  };
}

export function detailPage(page, row, en, now = Date.now()) {
  const { info, bar } = detailShell(row, en, detailLinks(page));
  const title = (en ? row.titleEn : row.title) || '';
  // Heading, photo and save button end up where the old script put them.
  if (!en && title) page = page.replace(/<h1\b[^>]*>[^<]*<\/h1>/, () => `<h1 dir="auto"${title.length > 55 ? ' class="scd-long"' : ''}>${esc(title)}</h1>`);
  // The photo keeps the generator's own alt text (translated per language); only
  // its source, size and priority are set here, as the script used to do.
  page = page.replace(/<div class="event-hero-media"><img class="cover" ([^>]*?)>/, (m, attrs) => {
    const alt = /\balt="[^"]*"/.exec(attrs)?.[0] || 'alt=""';
    // An unrecognised source stays exactly as the generator wrote it (inert text).
    const own = /\bsrc="(?:\.\.?)?\/?(?:\.\.\/)?assets\/(?:event-covers|scene\/covers)\//.test(attrs) || /\bsrc="\/assets\/(?:scene\/covers|event-covers)\//.test(attrs);
    if (!row.photo && !own) return m;
    return `<div class="event-hero-media"><img class="cover" src="${esc(row.cover)}" ${alt} width="960" height="540" fetchpriority="high" data-backup="${esc(row.fallback)}">`;
  });
  if (!/class="scd-save"/.test(page)) {
    let save = '';
    page = page.replace(/<button class="cta hero-cta-secondary"([^>]*data-attendance-save[^>]*)>([^<]*)<\/button>/, (m, a, label) => {
      save = `<div class="scd-save"><button class="cta hero-cta-secondary"${a}>${label}</button><span class="scd-icon">${icon('heart')}</span></div>`;
      return '';
    });
    if (save) page = page.replace(/(<div class="event-hero-media">[\s\S]*?<img [^>]*>)/, m => m + save);
  }
  page = page.replace(/(<\/h1>)/, m => m + '<!--sc:info-->' + info + '<!--/sc:info-->');
  if (bar) page = page.replace(/<\/body>/i, m => '<!--sc:bar-->' + bar + '<!--/sc:bar-->' + m);
  void now;
  return page;
}

// English pages are derived from the Arabic output. The static scene markup
// carries Arabic text, so it is set aside before translation and rebuilt from the
// row data (English fields) afterwards.
const regions = ['hero', 'info', 'bar'];
export function sceneEnglishStart(html) {
  const tag = /<script id="sc-data" type="application\/json" data-surface="(home|detail)" data-built="(\d+)" data-en="([^"]*)">([\s\S]*?)<\/script>/.exec(html);
  if (!tag) return { html, scene: null };
  let rows = [];
  try {
    const extra = JSON.parse(tag[3].replace(/&lt;/g, '<').replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
    rows = JSON.parse(tag[4].replace(/\\u003c/g, '<').replace(/\\u003e/g, '>').replace(/\\u0026/g, '&')).map((r, i) => ({ ...r, ...(extra[i] || {}) }));
  } catch { return { html, scene: null }; }
  const stripped = html.replace(new RegExp(`<!--sc:(${regions.join('|')})-->[\\s\\S]*?<!--/sc:\\1-->`, 'g'), '<!--sc:$1--><!--/sc:$1-->');
  return { html: stripped, scene: { surface: tag[1], now: Number(tag[2]), rows } };
}

export function sceneEnglishEnd(html, scene) {
  if (!scene) return html;
  const put = (name, value) => html.includes(`<!--sc:${name}--><!--/sc:${name}-->`)
    ? html.replace(`<!--sc:${name}--><!--/sc:${name}-->`, () => `<!--sc:${name}-->${value}<!--/sc:${name}-->`) : html;
  if (scene.surface === 'home') {
    const first = pickHero(scene.rows, scene.now, true);
    html = put('hero', heroHtml(first, true));
    return html.replace(/<!--sc:preload-->[\s\S]*?<!--\/sc:preload-->/, () => preloadHtml(heroImage(first), true));
  }
  const row = scene.rows[0];
  if (!row) return html;
  // Same shell as the Arabic page, built from this (translated) page's own links.
  const links = detailLinks(html);
  const { info, bar } = detailShell(row, true, links);
  html = put('info', info);
  html = put('bar', bar);
  const name = row.titleEn || '';
  if (name) {
    html = html.replace(/<h1\b[^>]*>[^<]*<\/h1>/, () => `<h1 dir="auto"${name.length > 55 ? ' class="scd-long"' : ''}>${esc(name)}</h1>`);
  }
  return html;
}
