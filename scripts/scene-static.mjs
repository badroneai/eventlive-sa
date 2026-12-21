// Build-time markup for the scene surfaces. The browser scripts (home.js,
// detail.js) adopt this markup and only update the parts that depend on the clock,
// so the first paint is already the final layout, with or without JavaScript.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { riyadhDateKey } from './riyadh-date-utils.mjs';
import { LIVE_CLAIM_MAX_WINDOW_HOURS, SOURCED_TIME_PRECISION } from './event-kind-utils.mjs';

const text = name => fs.readFileSync(new URL('../assets/scene/' + name, import.meta.url), 'utf8');

// Icons: the single source is the `sym` table in ui.js.
const symbols = new Function('return {' + /const sym=\{([\s\S]*?)\n\s*\}\n/.exec(text('ui.js'))[1] + '}')();
export const icon = (name, size = 20) =>
  `<svg class="ic i-${name}" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${symbols[name]}"/></svg>`;

// The real clock script, run under the same policy the browser receives.
const sandbox = { SceneClockPolicy: { day: riyadhDateKey, hours: LIVE_CLAIM_MAX_WINDOW_HOURS, precision: [...SOURCED_TIME_PRECISION] } };
sandbox.globalThis = sandbox;
vm.runInNewContext(text('clock.js'), sandbox);
export const clock = sandbox.SceneClock;

export const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

const formatter = (en, options) => new Intl.DateTimeFormat(en ? 'en-GB' : 'ar-SA', {
  timeZone: 'Asia/Riyadh', calendar: 'gregory', numberingSystem: 'latn', ...options
});

// Same choice home.js makes on first paint: live now, then the featured season
// program, then the next sessions, then the rest.
export function pickHero(rows, now, en = false) {
  const title = e => (en ? e.titleEn : e.title) || e.title;
  const today = clock.day(now);
  const day = ms => clock.day(ms);
  const pool = rows.map(e => ({ e, s: clock.state(e, now) }))
    .filter(({ s }) => !['ended', 'cancelled', 'postponed'].includes(s.kind));
  const live = pool.filter(x => x.s.live).sort((a, b) => a.s.end - b.s.end);
  const upcoming = pool.filter(x => x.s.next && !x.s.live).sort((a, b) => a.s.next - b.s.next);
  const inSeason = pool.filter(x => x.e.photo && day(Date.parse(x.e.starts_at)) <= today &&
    day(Date.parse(x.e.ends_at)) >= today && !x.s.start).sort((a, b) => title(a.e).length - title(b.e).length);
  const featured = inSeason.find(x => x.e.categoryKey === 'family-entertainment' && title(x.e).length <= 24) || inSeason[0];
  return [...live, featured, ...upcoming, ...pool].filter(Boolean)[0]?.e || null;
}

// The first-screen photo is shown at most ~1200px wide. Serve a resized copy of
// the same published photo (generated into dist at build, never committed); fall
// back to the original if the tool is unavailable.
export function heroImage(e) {
  const m = /^\/assets\/event-images\/([\p{L}\p{N}_.-]+)\.(?:jpe?g|png|webp|avif)$/iu.exec(e?.cover || '');
  if (!m || !e.photo) return e?.cover || '';
  const dist = path.join(process.cwd(), 'dist');
  const out = path.join(dist, 'assets', 'scene', 'hero', m[1] + '.jpg');
  if (!fs.existsSync(out)) {
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const code = 'import sys\nfrom PIL import Image\nim=Image.open(sys.argv[1]).convert("RGB")\nim.thumbnail((1200,1200))\nim.save(sys.argv[2],quality=72,optimize=True,progressive=True)';
    const r = spawnSync('python3', ['-I', '-c', code, path.join(dist, e.cover), out], { timeout: 30000 });
    if (r.status !== 0 || !fs.existsSync(out)) return e.cover;
  }
  return '/assets/scene/hero/' + m[1] + '.jpg';
}

export function heroHtml(e, en) {
  if (!e) return '';
  const prefix = en ? '/en/' : '/';
  const title = (en ? e.titleEn : e.title) || e.title;
  const city = (en ? e.cityEn : e.city) || '';
  const short = formatter(en, { day: 'numeric', month: 'short' });
  const from = Date.parse(e.starts_at), to = Date.parse(e.ends_at);
  const span = clock.day(from) === clock.day(to) ? short.format(from) : short.format(from) + ' – ' + short.format(to);
  const label = (en ? 'Save ' : 'حفظ ') + title;
  const url = prefix + 'events/' + encodeURIComponent(e.slug) + '.html';
  return `<div class="sc-lens sc-lens-static" data-sc-hero="${esc(e.slug)}"><div class="sc-reel">` +
    `<img src="${esc(heroImage(e))}" data-backup="${esc(e.fallback)}" width="960" height="540" alt="" decoding="async" fetchpriority="high">` +
    `<div class="sc-copy"><div class="sc-state" data-live="false" role="status"></div>` +
    `<h2 dir="auto" class="${title.length > 22 ? 'sc-long' : ''}">${esc(title)}</h2>` +
    `<div class="sc-facts"><span>${icon('date', 16)}${span}</span>${city ? `<span>${icon('pin', 16)}${esc(city)}</span>` : ''}</div>` +
    `<div class="sc-actions"><a class="sc-go" href="${url}">${en ? 'Explore event' : 'اكتشف الفعالية'}${icon('next', 18)}</a>` +
    `<button type="button" class="sc-fav" aria-label="${esc(label)}" aria-pressed="false">${icon('heart')}</button></div></div></div></div>` +
    `<div class="sc-ph sc-ph-filters" aria-hidden="true"></div><div class="sc-ph sc-ph-drawer" aria-hidden="true"></div>`;
}

export const EXTRA_PLACEHOLDER = '<section class="sc-extra h-section sc-ph sc-ph-extra" aria-hidden="true"></section>';

const labels = {
  calendar: ['أضف للتقويم', 'Add to calendar'], source: ['المصدر', 'Source'],
  share: ['مشاركة', 'Share'], map: ['الاتجاهات', 'Directions']
};

// The detail page's date block, venue line and one action row, exactly as
// detail.js used to build them after load.
export function detailShell(e, en, links) {
  const t = (ar, eng) => en ? eng : ar;
  const range = formatter(en, { day: 'numeric', month: 'long', year: 'numeric' });
  const start = Date.parse(e.starts_at), end = Date.parse(e.ends_at);
  let dates = '';
  if (Number.isFinite(start) && end >= start) {
    const r = range.formatRange(start, end);
    dates = `<strong class="scd-range">${esc(en ? r : r.replace(/\s*–\s*/g, ' إلى '))}</strong>`;
  }
  const city = (en ? e.cityEn : e.city) || '';
  const venue = (en ? e.venueEn : e.venue) || '';
  const place = venue && (en || !/[a-z]/i.test(venue)) ? venue : '';
  const location = place && place.includes(city) ? place : [city, place].filter(Boolean).join(' · ');
  const info = `<div class="scd-info"><span class="scd-icon">${icon('date')}</span><div class="scd-when">` +
    `<div class="scd-calendar">${dates}<time class="scd-time"></time></div>` +
    `<div class="scd-status" role="status" aria-atomic="true"><strong class="scd-state"></strong><span class="scd-slot"></span></div></div></div>` +
    (location ? `<div class="scd-location"><span class="scd-icon">${icon('pin')}</span><span>${esc(location)}</span></div>` : '');
  const tools = [['date', 'calendar', links.calendar], ['ext', 'source', links.source], ['share', 'share', links.share], ['map', 'map', links.map]]
    .filter(([, , href]) => href)
    .map(([sym, key, href]) => `<a class="scd-action scd-${key === 'calendar' ? 'date' : key}" href="${esc(href)}"><span class="scd-icon">${icon(sym)}</span><span>${labels[key][en ? 1 : 0]}</span></a>`);
  const bar = tools.length ? `<nav class="scd-bar" aria-label="${t('أدوات الفعالية', 'Event tools')}"><div class="scd-tools">${tools.join('')}</div></nav>` : '';
  return { info, bar };
}
