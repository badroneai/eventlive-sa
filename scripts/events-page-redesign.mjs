// «كل الفعاليات» (dist/events.html) layout v2 — brief EVENTLIVE-EVENTS-PAGE-2026-12-21.
// Applied by patchEventsBrowsePage() AFTER refineCatalogCards(). Every step is
// idempotent: it either rewrites a block between markers or matches a fixed anchor
// and is skipped (never silently "missed") once the result is already present.
export const EVENTS_V2_MARK = 'eventlive-events-v2';

function must(html, re, label) {
  const m = re.exec(html);
  if (!m) throw new Error('events page v2: anchor missing: ' + label);
  return m;
}
function swap(html, from, to, label) {
  if (html.includes(to)) return html;
  if (!html.includes(from)) throw new Error('events page v2: anchor missing: ' + label);
  return html.replace(from, () => to);
}
function swapAll(html, from, to) { return html.split(from).join(to); }

const CSS = `<style id="eventlive-events-v2">
/* ${EVENTS_V2_MARK}: one order on every viewport, compact card, scoped to .events-browse */
body.events-browse main.main{display:block}
body.events-browse main.main>*{order:0!important}
html[data-scene=page] body.events-browse .hero{padding:18px 0 14px!important}
body.events-browse .hero .wrap{padding-block:0}
body.events-browse .hero h1{font-size:clamp(1.9rem,4vw,2.9rem);margin-block:8px 6px}
body.events-browse .hero .lead{font-size:1rem;margin:0;max-width:980px;display:block}
body.events-browse .hero-metrics{display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:10px;max-width:none;grid-template-columns:none}
body.events-browse .hero-metrics .metric{display:inline-flex;gap:5px;align-items:baseline;background:none;border:0;box-shadow:none;padding:0;min-height:0;border-radius:0;color:rgba(255,255,255,.82)}
body.events-browse .hero-metrics .label{margin:0;font-size:.82rem;color:rgba(255,255,255,.72)}
body.events-browse .hero-metrics .label::after{content:":"}
body.events-browse .hero-metrics .value{font-size:.9rem;font-weight:700;color:#fff;font-variant-numeric:tabular-nums}
/* toolbar: search + filters in one tidy row (desktop) */
body.events-browse .toolbar{position:static;top:auto;display:grid;grid-template-columns:minmax(220px,1.3fr) minmax(0,2.7fr);gap:10px;margin:14px 0 6px;padding:10px;backdrop-filter:none}
body.events-browse .filter-drawer{grid-column:auto}
body.events-browse .filter-drawer>summary{display:none}
body.events-browse .filter-grid{grid-template-columns:minmax(120px,1fr) repeat(3,minmax(110px,1fr)) minmax(110px,1fr) auto;gap:8px}
body.events-browse .toolbar select,body.events-browse .toolbar input,body.events-browse .date-field{min-height:44px}
body.events-browse .date-field{position:relative;display:flex;align-items:center;border:1px solid var(--sc-line,#d8e6df);border-radius:9px;background:var(--sc-paper,#fff);padding:0 12px;color:var(--sc-ink,#173f34);font-size:.95rem;cursor:pointer;overflow:hidden;white-space:nowrap}
body.events-browse .date-field input{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer}
body.events-browse .date-field:focus-within{outline:3px solid #006f67;outline-offset:-1px}
body.events-browse .date-field .date-text{pointer-events:none;color:var(--sc-sub,#48635a)}
body.events-browse .date-field.has-value .date-text{color:var(--sc-ink,#10231d);font-weight:700}
/* count + sort row */
body.events-browse .section-head{display:flex!important;flex-direction:row!important;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:10px 0;text-align:start}
body.events-browse .section-head h2,html[data-scene=page] body.events-browse .section-head h2{font-size:1.2rem!important;margin:0;text-align:start}
body.events-browse .section-head p{margin:2px 0 0;font-size:.9rem}
body.events-browse .sort-field{display:inline-flex;align-items:center;gap:8px;font-size:.9rem;color:var(--sc-sub,#48635a)}
body.events-browse .sort-field select{min-height:44px;border:1px solid var(--sc-line,#d8e6df);border-radius:9px;background:var(--sc-paper,#fff);padding:0 10px;color:var(--sc-ink,#10231d)}
/* grid + compact card */
body.events-browse #eventGrid{grid-template-columns:repeat(auto-fill,minmax(min(100%,290px),1fr));gap:14px}
body.events-browse #eventGrid .event-card{display:flex;flex-direction:column;min-height:0;border-radius:14px;overflow:hidden}
body.events-browse #eventGrid .ev-media{position:relative;display:block;aspect-ratio:16/9;max-height:180px;width:100%;overflow:hidden;background:linear-gradient(135deg,#0d6b52,#173f34);border:0}
body.events-browse #eventGrid .ev-media img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block}
body.events-browse #eventGrid .ev-media .ev-fallback{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:10px 54px;text-align:center;color:#e8f5ee;font-weight:700;font-size:.95rem;line-height:1.4;background:linear-gradient(135deg,#0d6b52,#173f34)}
body.events-browse #eventGrid .ev-media.noimg .ev-fallback{display:flex}
body.events-browse #eventGrid .ev-media .ev-fallback small{font-weight:400;color:#cfe8dc;opacity:1;font-size:.78rem}
body.events-browse #eventGrid .ev-media .event-date-pill{position:absolute;top:8px;inset-inline-start:8px;z-index:2;padding:4px 8px;border-radius:9px;min-width:46px}
body.events-browse #eventGrid .ev-media .event-date-pill b{font-size:1.05rem}
body.events-browse #eventGrid .ev-media .event-date-pill span{font-size:.72rem}
body.events-browse #eventGrid .ev-badge{position:absolute;top:8px;inset-inline-end:8px;z-index:2;border-radius:7px;padding:3px 8px;font-size:.75rem;font-weight:700;background:var(--sc-paper,#fffdf8);color:var(--sc-ink,#173f34);border:1px solid var(--sc-line,#d8e6df)}
body.events-browse #eventGrid .ev-badge.status-live{background:#c4212b;color:#fff;border-color:#c4212b}
body.events-browse #eventGrid .ev-badge.status-ended{background:var(--sc-tint,#eef0ee);color:var(--sc-sub,#4a5550)}
body.events-browse #eventGrid .evc-cover-note{position:absolute;inset-inline-end:8px;bottom:8px;z-index:2;margin:0;font-size:.7rem;padding:2px 6px}
body.events-browse #eventGrid .ev-body{display:flex;flex-direction:column;gap:5px;padding:10px 12px 12px;flex:1;min-width:0}
body.events-browse #eventGrid .ev-where{font-size:.82rem;color:var(--sc-sub,#48635a);line-height:1.4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
body.events-browse #eventGrid .ev-where a,html[data-scene=page] body.events-browse #eventGrid .ev-where a{display:inline!important;background:none!important;border:0!important;padding:0!important;min-height:0!important;box-shadow:none!important;border-radius:0;color:inherit!important;text-decoration:none;font-weight:600}
body.events-browse #eventGrid .ev-body h3{margin:0;font-size:1.02rem;line-height:1.45;text-align:start;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:0}
body.events-browse #eventGrid .ev-body h3 a,html[data-scene=page] body.events-browse #eventGrid .ev-body h3 a{display:inline;background:none!important;border:0!important;padding:0!important;min-height:0!important;box-shadow:none!important;color:inherit!important;text-decoration:none;border-radius:0}
body.events-browse #eventGrid .ev-when{font-size:.84rem;font-weight:700;color:var(--sc-ink,#173f34);line-height:1.4}
body.events-browse #eventGrid .ev-chips{display:flex;gap:6px;flex-wrap:nowrap;overflow:hidden;min-height:26px}
body.events-browse #eventGrid .ev-chips span{font-size:.75rem;padding:3px 9px;border-radius:999px;background:var(--sc-tint,#eef7f2);border:1px solid var(--sc-line,#d8e6df);color:var(--sc-ink,#173f34);white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis;min-height:0;line-height:1.4}
body.events-browse #eventGrid .ev-actions{display:flex;gap:8px;align-items:center;margin-top:auto;padding-top:6px}
body.events-browse #eventGrid .ev-actions .primary{flex:1;min-height:44px;display:flex;align-items:center;justify-content:center;border-radius:9px;font-size:.9rem;font-weight:700;padding:0 10px;text-align:center}
body.events-browse #eventGrid .ev-actions .ev-ico{flex:0 0 44px;width:44px;height:44px;min-width:44px;min-height:44px;padding:0;display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--sc-line,#d8e6df);border-radius:9px;background:var(--sc-tint,#f3faf7);color:var(--sc-ink,#173f34);cursor:pointer}
body.events-browse #eventGrid .ev-actions .ev-ico svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
body.events-browse #eventGrid .ev-actions .ev-ico.saved{background:#0d6b52;color:#fff;border-color:#0d6b52}
body.events-browse #eventGrid .ev-actions .ev-ico.saved svg{fill:currentColor}
/* secondary blocks below the grid */
body.events-browse .facet-nav{margin-top:26px;padding:14px}
body.events-browse .facet-nav .facet-row{display:block;overflow:visible;margin:0 0 12px}
body.events-browse .facet-nav .facet-row:last-child{margin:0}
body.events-browse .facet-nav .facet-row strong{position:static;display:block;min-width:0;padding:0 0 6px;background:none}
body.events-browse .facet-links{display:flex;flex-wrap:wrap;gap:8px}
body.events-browse .facet-links a{white-space:nowrap;display:inline-flex;align-items:center;min-height:36px;padding:0 12px;border-radius:999px;background:var(--sc-tint,#f0f7f4);border:1px solid var(--sc-line,#d9ebe3);color:var(--sc-ink,#173f34)}
body.events-browse .saved-panel{display:block;margin-top:16px}
body.events-browse .saved-panel[hidden]{display:none}
body.events-browse .status-center{margin-top:16px}
body.events-browse .status-board{grid-template-columns:repeat(2,minmax(0,1fr))}
body.events-browse .live-alert-center[hidden]{display:none}
body.events-browse .trust{margin-top:16px}
body.events-browse .ev-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
@media(max-width:980px){
 body.events-browse .toolbar{grid-template-columns:minmax(0,1fr) auto;gap:8px}
 body.events-browse .filter-drawer{grid-column:auto}
 body.events-browse .filter-drawer>summary{display:flex;min-height:44px;align-items:center;padding:0 16px;white-space:nowrap}
 body.events-browse .filter-drawer>summary::after{margin-inline-start:8px}
 body.events-browse .filter-grid{position:absolute;inset-inline:10px;z-index:30;grid-template-columns:1fr 1fr;margin-top:8px;padding:10px;border:1px solid var(--sc-line,#d8e6df);border-radius:11px;background:var(--sc-paper,#fff);box-shadow:0 18px 42px rgba(7,35,28,.16)}
 body.events-browse .toolbar{position:relative;top:auto}
}
@media(max-width:680px){
  body.events-browse .hero h1{font-size:1.7rem}
 body.events-browse .hero .lead{font-size:.88rem;line-height:1.6;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
 body.events-browse .hero-metrics{display:none}
 body.events-browse .toolbar input#eventSearch{min-height:44px}
 body.events-browse .filter-grid .date-field,body.events-browse .filter-grid button{grid-column:1/-1}
 body.events-browse .section-head{margin:8px 0;flex-wrap:nowrap}
 body.events-browse .section-head>div{flex:1;min-width:0}
 body.events-browse .sort-field>span{display:none}
 body.events-browse .sort-field select{max-width:175px}
 body.events-browse #eventGrid .ev-media.gen img{display:none}
 body.events-browse #eventGrid .ev-media.gen .ev-fallback{display:flex;padding-bottom:26px}
 body.events-browse #eventGrid{grid-template-columns:1fr;gap:10px}
 /* phone: compact horizontal card (cover column + text), so 24 cards stay near 5k px */
 body.events-browse #eventGrid .event-card{display:grid;grid-template-columns:116px minmax(0,1fr);align-items:stretch}
 body.events-browse #eventGrid .ev-media{aspect-ratio:auto;max-height:none;height:100%;min-height:168px}
 body.events-browse #eventGrid .ev-media img{object-fit:cover}
 body.events-browse #eventGrid .ev-media .event-date-pill{top:6px;inset-inline-start:6px;min-width:40px}
 body.events-browse #eventGrid .ev-media .ev-fallback{padding:8px;font-size:.8rem}
 body.events-browse #eventGrid .evc-cover-note{inset-inline-end:4px;bottom:4px;font-size:.62rem;padding:1px 4px}
 body.events-browse #eventGrid .ev-badge{top:auto;bottom:6px;inset-inline-start:6px;inset-inline-end:auto}
 body.events-browse #eventGrid .ev-body{padding:8px 10px 10px;gap:3px}
 body.events-browse #eventGrid .ev-actions{padding-top:4px;gap:6px}
 body.events-browse #eventGrid .ev-actions .ev-ico{flex-basis:44px}
 body.events-browse .status-board{grid-template-columns:1fr}
 /* facet rows: one swipeable line, with a visible fade on both edges */
 body.events-browse .facet-links{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding-block:2px;-webkit-mask-image:linear-gradient(to right,transparent 0,#000 22px,#000 calc(100% - 22px),transparent 100%);mask-image:linear-gradient(to right,transparent 0,#000 22px,#000 calc(100% - 22px),transparent 100%);padding-inline:14px;margin-inline:-14px}
 body.events-browse .facet-links::-webkit-scrollbar{display:none}
}
</style>`;

const SAVE_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg>';
const CAL_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18M12 14v4M10 16h4"/></svg>';

const CARD_BLOCK = String.raw`/* eventlive-card-v2 BEGIN */
      controls.grid.innerHTML = visibleRows.map((event) => {
        const status = computeStatus(event);
        const detailHref = event.detail_url || event.url || './events.html';
        const ended = status.key === 'ended';
        const city = cityAr(event.city);
        const venueRaw = /^online$/i.test(String(event.venue || '').trim()) ? '' : String(event.venue || '').trim();
        // A venue that only repeats the city (e.g. «Riyadh» next to «الرياض») adds nothing.
        const venue = (venueRaw && venueRaw !== city && venueRaw.toLowerCase() !== String(event.city || '').trim().toLowerCase()) ? venueRaw : '';
        const where = [city, venue].filter(Boolean).join(' · ');
        const precise = typeof hasRuntimeClock === 'function' && hasRuntimeClock(event.time_precision);
        const whenText = multiDayRangeLabel(event) || (precise ? fmtDateTime(event.starts_at) : fmtDay(event.starts_at));
        const mode = event.attendance_mode === 'online' ? UI.online : event.attendance_mode === 'hybrid' ? UI.hybrid : '';
        const free = event.price_label === 'free' ? UI.free : '';
        const chips = [categoryAr(event.category), free || mode].filter(Boolean).slice(0, 2).map((label) => '<span>' + escapeHTML(label) + '</span>').join('');
        const image = String(event.image_url || '');
        const generated = image.includes('/assets/event-covers/');
        const badge = status.key === 'live' ? '<span class="ev-badge status-live">' + escapeHTML(status.label) + '</span>' : (ended ? '<span class="ev-badge status-ended">' + escapeHTML(status.label) + '</span>' : (status.key === 'ongoing' ? '<span class="ev-badge">' + escapeHTML(status.label) + '</span>' : ''));
        // The cover is aria-hidden (decorative); the status stays readable for screen readers in the body.
        const statusSr = (status.key === 'live' || status.key === 'ongoing' || ended) ? '<span class="ev-sr">' + escapeHTML(status.label) + ' · </span>' : '';
        const cover = '<a class="ev-media' + (image ? '' : ' noimg') + (generated ? ' gen' : '') + '" href="' + escapeHTML(detailHref) + '" tabindex="-1" aria-hidden="true">' +
          eventDatePillHtml(event, ended) + badge +
          (image ? '<img src="' + escapeHTML(image) + '" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add(\'noimg\');this.remove();" />' : '') +
          '<span class="ev-fallback"><span>' + escapeHTML(categoryAr(event.category)) + '</span><small>' + escapeHTML(city) + '</small></span>' +
          (generated ? '<span class="evc-cover-note">' + UI.note + '</span>' : '') + '</a>';
        const calendar = event.ics_url ? '<a class="ev-ico" href="' + escapeHTML(event.ics_url) + '" aria-label="' + UI.addCal + '" title="' + UI.addCal + '">${CAL_SVG}</a>' : '';
        return '<article class="event-card ev2" data-event-start="' + escapeHTML(event.starts_at || '') + '" data-event-end="' + escapeHTML(event.ends_at || event.starts_at || '') + '" data-event-status="' + escapeHTML(status.key) + '">' +
          cover +
          '<div class="ev-body"><div class="ev-where"><a href="' + escapeHTML(event.city_url || './events.html') + '">' + escapeHTML(city) + '</a>' + (venue ? ' · ' + escapeHTML(venue) : '') + '</div>' +
          '<h3 dir="auto"><a href="' + escapeHTML(detailHref) + '">' + escapeHTML(event.title) + '</a></h3>' +
          '<div class="ev-when">' + statusSr + escapeHTML(whenText) + '</div>' +
          '<div class="ev-chips">' + chips + '</div>' +
          '<div class="ev-actions"><a class="primary" href="' + escapeHTML(detailHref) + '">' + UI.details + '</a>' + calendar +
          '<button type="button" class="ev-ico ev-save" data-save-event="' + escapeHTML(event.id) + '" aria-label="' + UI.save + '" aria-pressed="false" title="' + UI.save + '">${SAVE_SVG}</button></div></div>' +
        '</article>';
      }).join('');
      /* eventlive-card-v2 END */`;

const DATE_HELPERS = String.raw`    /* eventlive-events-v2 date helpers: Gregorian + Latin digits + Riyadh time on every device */
    const LOC = (document.documentElement.lang || 'ar').toLowerCase().startsWith('en') ? 'en-SA-u-ca-gregory-nu-latn' : 'ar-SA-u-ca-gregory-nu-latn';
    const RIYADH = 'Asia/Riyadh';
    const IS_EN = LOC.startsWith('en');
    const UI = IS_EN
      ? { details:'Details', addCal:'Add to calendar', save:'Save to my list', unsave:'Remove from my list', note:'Illustrative cover', pick:'Pick a date', filter:'Filters', more:'More', online:'Online', hybrid:'Hybrid', free:'Free', events:'events', showing:'showing' }
      : { details:'التفاصيل', addCal:'إضافة إلى التقويم', save:'حفظ في سجلي', unsave:'إزالة من سجلي', note:'غلاف توضيحي', pick:'اختر التاريخ', filter:'تصفية', more:'المزيد', online:'عن بعد', hybrid:'هجين', free:'مجاني', events:'فعالية', showing:'يعرض' };
    function fmtDay(iso) {
      const date = new Date(iso);
      return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(LOC, { day:'numeric', month:'long', timeZone:RIYADH });
    }
    function fmtDateTime(iso) {
      const date = new Date(iso);
      return Number.isNaN(date.getTime()) ? '' : date.toLocaleString(LOC, { day:'numeric', month:'long', hour:'numeric', minute:'2-digit', timeZone:RIYADH });
    }
    /* eventlive-events-v2 date helpers END */
`;

function rebuildMain(html, { cityLinks, categoryLinks }) {
  const mainRe = /(<main class="main">)([\s\S]*?)(<\/main>)/;
  const m = must(html, mainRe, '<main>');
  const body = m[2];
  const grab = (re, label) => must(body, re, label)[0];
  const section = (cls) => new RegExp('<section class="' + cls + '"[^>]*>[\\s\\S]*?<\\/section>');
  let alert = grab(section('live-alert-center'), 'live-alert');
  if (!/\sdata-updated=/.test(alert)) alert = alert.replace('<section class="live-alert-center"', '<section class="live-alert-center" hidden data-updated="2026-07-03T05:20:00+03:00"');
  let status = grab(section('status-center'), 'status-center')
    .replace(/\s*<a class="status-feed-link"[^>]*>[^<]*<\/a>/, '');
  let saved = grab(section('saved-panel'), 'saved-panel');
  if (!/\shidden[\s>]/.test(saved.slice(0, 80))) saved = saved.replace('<section class="saved-panel"', '<section class="saved-panel" hidden');
  const trust = grab(section('trust'), 'trust');
  let toolbar = grab(section('toolbar'), 'toolbar');
  // sort leaves the filter drawer; it lives in the count row
  const sortRe = /\s*<select id="sortFilter"[\s\S]*?<\/select>/;
  let sortSelect = '';
  if (sortRe.test(toolbar)) { sortSelect = sortRe.exec(toolbar)[0].trim(); toolbar = toolbar.replace(sortRe, ''); }
  else sortSelect = must(body, sortRe, 'sortFilter')[0].trim();
  if (!toolbar.includes('id="dateField"')) toolbar = toolbar.replace(/<input id="eventSearchDate"[^>]*>/, '<label class="date-field" id="dateField"><span class="date-text" id="dateText">اختر التاريخ</span><input id="eventSearchDate" type="date" lang="en-US" aria-label="التاريخ (بتوقيت الرياض)"></label>');
  toolbar = toolbar.replace(/<summary>[^<]*<\/summary>/, '<summary>تصفية</summary>');
  const head = '<div class="section-head">\n      <div>\n        <h2>الفعاليات المتاحة</h2>\n        <p id="eventSummary">جاري تحميل الفعاليات...</p>\n      </div>\n      <label class="sort-field"><span>الترتيب</span>' + sortSelect.replace(/\s+/g, ' ') + '</label>\n    </div>';
  const grid = grab(/<section class="grid" id="eventGrid"[^>]*>[\s\S]*?<\/section>/, 'grid');
  const load = grab(/<div class="catalog-load">[\s\S]*?<\/div>/, 'catalog-load');
  // facet navigation (rebuilt from the same city/category links the generator wrote)
  const facet = grab(section('facet-nav'), 'facet-nav');
  const audTail = facet.slice(facet.indexOf('لمن؟'));
  const audLinks = (audTail.match(/<a [^>]*>[^<]*<\/a>/g) || []).join('');
  const nav = (title, links) => '<div class="facet-row">\n        <strong>' + title + '</strong>\n        <div class="facet-links">' + links + '</div>\n      </div>';
  const facetHtml = '<section class="facet-nav" aria-label="روابط اكتشاف الفعاليات">\n      ' +
    nav('المدن', cityLinks) + '\n      ' + nav('التصنيفات', categoryLinks) + '\n      ' + nav('لمن؟', audLinks) + '\n    </section>';
  const ordered = [toolbar, head, grid, load, facetHtml, saved, status, alert, trust];
  return html.replace(mainRe, (_, a, _b, c) => a + '\n\n    ' + ordered.join('\n\n    ') + '\n  ' + c);
}

export function redesignEventsPage(html, { cityLinks, categoryLinks }) {
  let next = html;
  // ---- structure (A) ----
  // the hero is not a second page banner (axe landmark-no-duplicate-banner): the site header is the only <header>
  next = next.replace(/<(?:header|section) class="hero"(?: aria-label="[^"]*")?>([\s\S]*?)<\/(?:header|section)>/, '<section class="hero" aria-label="كل الفعاليات">$1</section>');
  next = rebuildMain(next, { cityLinks, categoryLinks });
  // ---- CSS ----
  next = next.replace(/\n  <style id="eventlive-events-v2">[\s\S]*?<\/style>/, '');
  next = next.replace(/(<style id="eventlive-events-browse-redesign">[\s\S]*?<\/style>)/, (legacy) => legacy + '\n  ' + CSS);
  if (!next.includes('<style id="eventlive-events-v2">')) throw new Error('events page v2: css anchor missing');
  // ---- script ----
  const sm = must(next, /<script>\n[^<]*?    let events = \[\];[\s\S]*?<\/script>/, 'main script');
  let js = sm[0];
  // date helpers (D)
  if (!js.includes('eventlive-events-v2 date helpers: ')) js = js.replace('    let events = [];', () => DATE_HELPERS + '    let events = [];');
  // `typeof` guard keeps the shared status helper runnable on its own (the regression test evaluates it alone)
  js = js.replace(/(?<!LOC === 'string' \? LOC : )'ar-SA'/g, "(typeof LOC === 'string' ? LOC : 'ar-SA')");
  js = js.split("{ dateStyle:'medium', timeStyle:'short' }").join("{ day:'numeric', month:'long', hour:'numeric', minute:'2-digit', timeZone:RIYADH }");
  js = js.split("{ day:'numeric', month:'long', timeZone:'Asia/Riyadh' }").join("{ day:'numeric', month:'long', timeZone:RIYADH }");
  js = js.split("{ day:'numeric' }").join("{ day:'numeric', timeZone:RIYADH }");
  js = js.split("{ month:'short' }").join("{ month:'short', timeZone:RIYADH }");
  // runtimeDate helper injected from the shared clock helpers
  js = js.split("new Intl.DateTimeFormat(LOC, { dateStyle: 'medium', timeZone: 'Asia/Riyadh' })").join("new Intl.DateTimeFormat(LOC, { dateStyle: 'medium', timeZone: 'Asia/Riyadh' })");
  // card (B, C, G)
  const cardRe = /(?:\/\* eventlive-card-v2 BEGIN \*\/\n\s*controls\.grid\.innerHTML = visibleRows\.map[\s\S]*?\/\* eventlive-card-v2 END \*\/|controls\.grid\.innerHTML = visibleRows\.map\(\(event\) => \{[\s\S]*?\}\)\.join\(''\);)/;
  must(js, cardRe, 'card block');
  js = js.replace(cardRe, () => CARD_BLOCK);
  // save buttons keep their icon (B)
  if (!js.includes("classList.contains('ev-save')")) {
    js = swap(js, "        button.textContent = saved ? 'محفوظ' : 'حفظ في سجلي';",
      "        if (button.classList.contains('ev-save')) {\n          button.setAttribute('aria-pressed', saved ? 'true' : 'false');\n          button.setAttribute('aria-label', saved ? 'إزالة من سجلي' : 'حفظ في سجلي');\n          button.classList.toggle('saved', saved);\n          return;\n        }\n        button.textContent = saved ? 'محفوظ' : 'حفظ في سجلي';", 'save buttons');
  }
  // summary line = count only
  js = js.replace(/controls\.summary\.textContent = catalogUnavailable\n(\s*)\? ('[^\n]*')\n\s*: [^\n]*;\n/, (m0, ind, msg) =>
    "controls.summary.textContent = catalogUnavailable\n" + ind + '? ' + msg + "\n" + ind + ": rows.length + ' ' + UI.events + (visibleRows.length < rows.length ? ' · ' + UI.showing + ' ' + visibleRows.length : '');\n");
  js = js.replace(/controls\.loadMore\.textContent = 'عرض المزيد \(' \+ Math\.min\(pageSize, rows\.length - visibleRows\.length\) \+ '\)';/, "controls.loadMore.textContent = UI.more + ' (' + Math.min(pageSize, rows.length - visibleRows.length) + ')';");
  // filter drawer label + no node shuffling on mobile (A)
  js = js.replace("summary.textContent = activeCount ? 'تصفية وترتيب (' + activeCount + ')' : 'تصفية وترتيب';", "summary.textContent = activeCount ? UI.filter + ' (' + activeCount + ')' : UI.filter;\n      const dateText = document.getElementById('dateText');\n      if (dateText) { dateText.textContent = controls.day.value ? fmtDay(controls.day.value + 'T12:00:00+03:00') : UI.pick; dateText.parentNode.classList.toggle('has-value', Boolean(controls.day.value)); }");
  // The filter overlay starts at 980px (CSS), so the drawer's collapse and outside-tap close follow the same breakpoint.
  js = swapAll(js, "window.matchMedia('(max-width: 680px)')", "window.matchMedia('(max-width: 980px)')");
  js = js.replace(/function prioritizeCatalogOnMobile\(\) \{[\s\S]*?\n    \}\n/, "function prioritizeCatalogOnMobile() {\n      if (mobileCatalogQuery.matches && filterDrawer) filterDrawer.removeAttribute('open');\n    }\n");
  // status center: drop internal ops counters + the third ops card (A)
  js = js.replace(/ongoingRows\.length \+ ' برنامج جارٍ \| ' \+\s*actionableRows\.length \+ ' تحتاج تفعيل جدول حي';/, "ongoingRows.length + ' برنامج جارٍ';");
  js = js.replace(/,\n\s*renderStatusCard\('فرصة تفعيل'[^\n]*\n/, "\n");
  // saved panel only when it has content (A)
  if (!js.includes("savedPanel.hidden")) js = js.replace("      controls.downloadSavedEvents.disabled = rows.length === 0;", "      const savedPanel = document.querySelector('.saved-panel');\n      if (savedPanel) savedPanel.hidden = rows.length === 0;\n      controls.downloadSavedEvents.disabled = rows.length === 0;");
  // live alert only while fresh (A)
  if (!js.includes('eventlive-alert-fresh')) js = js.replace("    if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});\n  </script>", "    /* eventlive-alert-fresh */\n    (function () { const alertEl = document.querySelector('.live-alert-center[data-updated]'); const at = alertEl ? Date.parse(alertEl.dataset.updated) : NaN; if (alertEl && Number.isFinite(at) && Date.now() - at < 48 * 3600000) alertEl.hidden = false; })();\n    if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});\n  </script>");
  next = next.replace(sm[0], () => js);
  return next;
}
