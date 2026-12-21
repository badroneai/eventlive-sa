// Build-time presentation only. No collection, catalog writes or network calls.
import fs from 'node:fs';
import path from 'node:path';
import { riyadhDateKey } from './riyadh-date-utils.mjs';
import { LIVE_CLAIM_MAX_WINDOW_HOURS, SOURCED_TIME_PRECISION } from './event-kind-utils.mjs';
import { tantoraEnglish } from './tantora-source-correction.mjs';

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

// surface: 'home' (data = all rows), 'detail' (data = one row) or 'page' (shared
// chrome and tokens only, for every other public template; data stays empty).
export function attachScene(html, data, surface = Array.isArray(data) ? 'home' : 'detail') {
  // The tracked home template may have already been decorated by a prior build.
  const clean = html.replace(/<!--scene:start-->[\s\S]*?<!--scene:end-->\s*/g, '');
  if (surface !== 'page' && (!data || (Array.isArray(data) && !data.length))) return clean;
  if (surface === 'page' && !/<\/head>/i.test(clean)) return clean;
  const detail = surface === 'detail';
  // JSON arrays remain parseable by consumers validating inline script syntax.
  // English-only fields travel as an attribute: they are not rendered text, and an
  // Arabic page must not carry an untranslated English string in its script body.
  // The home board only asks the clock a yes/no question per event. Plain
  // attendance windows never answer it, so they are not shipped (the detail
  // page keeps every row: it pairs them with the agenda by index).
  const rows = surface === 'page' ? [] : detail ? [data] : data.map(r => ({
    ...r,
    sessions: (r.sessions || []).filter(x => x.session_type !== 'attendance-window')
      .map(({ sourced: ok, source, ...x }) => (ok ? { ...x, sourced: ok } : x))
  }));
  const enKeys = ['titleEn', 'cityEn', 'venueEn', 'categoryEn'];
  const enAttr = JSON.stringify(rows.map(r => Object.fromEntries(enKeys.filter(k => r[k]).map(k => [k, r[k]]))))
    .replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const plain = rows.map(r => Object.fromEntries(Object.entries(r).filter(([k]) => !enKeys.includes(k))));
  const json = JSON.stringify(plain).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
  const css = name => `<link rel="stylesheet" href="/assets/scene/${name}.css">`;
  const js = name => `<script defer src="/assets/scene/${name}.js"></script>`;
  // The detail template is rebuilt by script. Keep it unpainted until that is done
  // (never longer than 2.5 s, and never without JavaScript) so nothing visible shifts.
  const hold = detail ? `<script>document.documentElement.classList.add('sc-pending');setTimeout(function(){document.documentElement.classList.remove('sc-pending')},2500)</script>` : '';
  const block = `<!--scene:start-->${hold}${css('scene')}${detail ? css('detail') : surface === 'page' ? css('page') : ''}
<script id="sc-data" type="application/json" data-surface="${surface}" data-en="${enAttr}">${json}</script>
${js('clock')}${js('ui')}${surface === 'page' ? '' : js(detail ? 'detail' : 'home')}<!--scene:end-->`;
  return clean.replace(/<\/head>/i, () => block + '\n</head>');
}
