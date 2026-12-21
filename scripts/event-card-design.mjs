import { LIVE_CLAIM_MAX_WINDOW_HOURS, PROGRAM_WINDOW_DAYS } from './event-kind-utils.mjs';

// Human-visible review, 2026-12-09–10: 24 page/quadrant crop bindings were reviewed
// with unrelated pixels on the live catalog. Known live files show other event posters. A known
// bad binding is not an official event photo, even when slot OCR passes.
// Keep source catalog/manifest evidence intact; never substitute an invented
// photo. Suppress only the reviewed event+path pair, not other events/crops.
const reviewedMismatchedCrops = new Map([
  ["event-دخول-مسائي-حصري-إىل-دادان","/assets/event-images/visit-saudi-summer-2026-p039-bottom-right.jpg"],
  ["event-بطولة-الفنون-القتالية","/assets/event-images/visit-saudi-summer-2026-p054-top-left.jpg"],
  ["event-مسار-المشي-بين-معالم-الحِ-جر-الجيولوُجية","/assets/event-images/visit-saudi-summer-2026-p038-top-left.jpg"],
  ["event-من-البلدة-القديمة-إىل-الواحة-تجربة-الكتشاف-التراث","/assets/event-images/visit-saudi-summer-2026-p038-bottom-right.jpg"],
  ["event-سباق-ماراثون-الشرقية-الدولي","/assets/event-images/visit-saudi-summer-2026-p054-top-right.jpg"],
  ["event-سك-عىل-والدك","/assets/event-images/visit-saudi-summer-2026-p007-bottom-left.jpg"],
  ["event-معرض-ثقل-الذكريات","/assets/event-images/visit-saudi-summer-2026-p008-top-right.jpg"],
  ["event-ترايثلون-وادي-عشار","/assets/event-images/visit-saudi-summer-2026-p041-bottom-right.jpg"],
  ["event-معرض-الرياض-الدولي-للكتاب","/assets/event-images/visit-saudi-summer-2026-p007-top-left.jpg"],
  ["event-فعالية-اليوم-العالمي-للغة-العربية","/assets/event-images/visit-saudi-summer-2026-p008-top-left.jpg"],
  ["event-نصف-ماراثون-العال","/assets/event-images/visit-saudi-summer-2026-p041-bottom-left.jpg"],
  ["event-كور-يونيتي-العال","/assets/event-images/visit-saudi-summer-2026-p040-bottom-left.jpg"],
  ["event-الدويتو","/assets/event-images/visit-saudi-summer-2026-p008-bottom-right.jpg"],
  ["event-العمدة","/assets/event-images/visit-saudi-summer-2026-p008-bottom-left.jpg"],
  ["event-منتصف-النهار-يف-طنطورة","/assets/event-images/visit-saudi-summer-2026-p042-top-left.jpg"],
  ["event-احتفالية-طنطورة-بالتعاون-مع-صُ-نع-يف-السعودية","/assets/event-images/visit-saudi-summer-2026-p040-top-right.jpg"],
  ["event-الديفا","/assets/event-images/visit-saudi-summer-2026-p009-bottom-right.jpg"],
  ["event-عىل-خطى-ابن-بطوطة","/assets/event-images/visit-saudi-summer-2026-p041-top-left.jpg"],
  ["event-عىل-موج-الخبر","/assets/event-images/visit-saudi-summer-2026-p053-bottom-left.jpg"],
  ["event-سمار-يف-الرياض","/assets/event-images/visit-saudi-summer-2026-p004-top-left.jpg"],
  ["event-سوالف-الحي","/assets/event-images/visit-saudi-summer-2026-p053-top-right.jpg"],
  ["event-مكونات-البخور","/assets/event-images/visit-saudi-summer-2026-p039-top-left.jpg"],
  ["event-ُجولة-األطفال-يف-البلدة-القديمة","/assets/event-images/visit-saudi-summer-2026-p042-top-right.jpg"],
  ["event-قاعة-عطور-اإلرث","/assets/event-images/visit-saudi-summer-2026-p042-bottom-right.jpg"]
]);
export function isReviewedMismatchedCrop(id, value) {
  const expected=reviewedMismatchedCrops.get(id);
  if(!expected||!value)return false;
  try {const parsed=new URL(value,'https://eventme.live/');
    return parsed.hostname==='eventme.live' && parsed.pathname===expected;
  } catch {return false;}
}


// EventLive discovery cards: product tokens only; scoped to event records.
// Preserve dates, actions, existing headings, images and linked evidence.
export function coverIllustrationNote(image) {
  return String(image || '').includes('/assets/event-covers/')
    ? '<span class="evc-cover-note">غلاف توضيحي</span>' : '';
}

export const eventCardDesignCss = `<style id="eventlive-card-design">
/* Exact official WOFF2 assets ship with the build; don't rely on a Google Fonts fetch or OS install. */
@font-face{font-family:"EventLive Plex Arabic";src:url("/assets/fonts/eventlive/IBMPlexSansArabic-Regular.woff2") format("woff2");font-weight:400;font-style:normal;font-display:swap}
@font-face{font-family:"EventLive Plex Arabic";src:url("/assets/fonts/eventlive/IBMPlexSansArabic-Bold.woff2") format("woff2");font-weight:700;font-style:normal;font-display:swap}
@font-face{font-family:"EventLive Plex";src:url("/assets/fonts/eventlive/IBMPlexSans-Regular.woff2") format("woff2");font-weight:400;font-style:normal;font-display:swap}
@font-face{font-family:"EventLive Plex";src:url("/assets/fonts/eventlive/IBMPlexSans-Bold.woff2") format("woff2");font-weight:700;font-style:normal;font-display:swap}
article.card[data-event-start],.events-browse #eventGrid .event-card{
  font-family:"EventLive Plex Arabic","IBM Plex Sans Arabic",Tahoma,Arial,sans-serif;--evc-ink:#10231d;--evc-muted:#48635a;--evc-line:#d8e6df;--evc-surface:#fffdf8;--evc-soft:#eef7f2;--evc-green:#006f67;
  min-width:0;border:1px solid var(--evc-line);border-radius:16px;background:var(--evc-surface);overflow:hidden;box-shadow:0 3px 10px rgba(7,35,28,.035);
}
html[lang^="en"] article.card[data-event-start],html[lang^="en"] .events-browse #eventGrid .event-card{font-family:"EventLive Plex","EventLive Plex Arabic","IBM Plex Sans",Arial,sans-serif}
article.card[data-event-start] button,.events-browse #eventGrid .event-card button{font-family:inherit}
article.card[data-event-start] .evc-cover-note,.events-browse #eventGrid .evc-cover-note{display:inline-flex;align-items:center;align-self:flex-start;width:max-content;max-width:100%;border-radius:6px;background:#f6efcf;color:#55400b;font-size:12px;font-weight:700;line-height:1.4;padding:3px 7px;white-space:normal}
article.card[data-event-start] .card-meta .evc-cover-note,.events-browse #eventGrid .meta .evc-cover-note{margin-inline-start:6px}
article.card[data-event-start]:hover,.events-browse #eventGrid .event-card:hover{box-shadow:0 12px 26px rgba(7,35,28,.09);transform:none}
article.card[data-event-start] > .cover,.events-browse #eventGrid .event-thumb-wrap{
  position:relative;display:block;aspect-ratio:16/9;overflow:hidden;background:linear-gradient(135deg,#edf4ef,#dce9e1);border-block-end:1px solid #d8e6df
}
/* Photos, source posters, logos and generated SVGs are not crop-equivalent. */
article.card[data-event-start] > a.cover img,.events-browse #eventGrid .event-thumb-wrap .event-thumb{
  display:block;position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:center
}
.events-browse #eventGrid .event-thumb-wrap::after{background:linear-gradient(180deg,rgba(7,35,28,0) 68%,rgba(7,35,28,.07))}
article.card[data-event-start] > .cover.noimg{background:linear-gradient(135deg,#0d6b52,#173f34)}
article.card[data-event-start] .cover .date-tab,.events-browse #eventGrid .event-date-pill{
  color:#10231d;background:#fffdf8;border:1px solid #d8e6df;border-radius:10px;padding:7px 10px;box-shadow:0 3px 12px rgba(7,35,28,.13);line-height:1.15
}
article.card[data-event-start] .cover .date-tab b{font-size:18px;font-variant-numeric:tabular-nums}
article.card[data-event-start] .cover .date-tab span,.events-browse #eventGrid .event-date-pill span{font-size:12px;color:#48635a}
article.card[data-event-start] .cover .date-tab-range .date-tab-part b,.events-browse #eventGrid .event-date-pill.date-tab-range .date-tab-part b{font-size:15px}
article.card[data-event-start] .cover .date-tab-range .date-tab-part span,.events-browse #eventGrid .event-date-pill.date-tab-range .date-tab-part span{font-size:12px}
article.card[data-event-start] .cover-cat{background:#173f34;color:#fff;border-radius:7px;font-size:12px;font-weight:700;max-width:calc(100% - 24px);overflow-wrap:anywhere;white-space:normal}
article.card[data-event-start] .chip-free{background:#73550b;color:#fff}
article.card[data-event-start] .card-body{padding:16px 16px 14px;gap:9px;min-width:0}
article.card[data-event-start] .card-meta{color:var(--evc-muted);font-size:13px;line-height:1.5;overflow-wrap:anywhere}
article.card[data-event-start] h3{font-size:19px;line-height:1.5;font-weight:700;text-align:center;overflow-wrap:anywhere;min-height:0;-webkit-line-clamp:3}
article.card[data-event-start] .card-when{font-size:13px;line-height:1.55;color:var(--evc-muted);font-weight:700;background:var(--evc-soft);padding:7px 10px;border-radius:8px;overflow-wrap:anywhere}
article.card[data-event-start] .card-foot{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;margin-top:auto;align-items:stretch;padding-top:4px}
article.card[data-event-start] .card-foot>a{display:flex;align-items:center;justify-content:center;text-align:center;min-height:44px;font-size:13px;padding:7px 9px;line-height:1.35;border-radius:9px;overflow-wrap:anywhere}
article.card[data-event-start] .card-foot>.trust{grid-column:1/-1;margin:0;padding-top:9px;border-top:1px solid var(--evc-line);color:var(--evc-muted)!important;font-size:12px;line-height:1.5;white-space:normal;overflow-wrap:anywhere;display:flex;align-items:center;gap:7px}
article.card[data-event-start] .trust::before{background:#0d6b52;opacity:1;flex:0 0 6px}
article.card[data-event-start] > img.cover{object-fit:contain;aspect-ratio:16/9;background:#edf4ef}
.facet-page article.card[data-event-start] .card-body .title{font-size:18px;line-height:1.5;overflow-wrap:anywhere}
.facet-page article.card[data-event-start] .card-body p{font-size:13px;color:#48635a;line-height:1.6}
.facet-page article.card[data-event-start] .card-body .cta{min-height:44px;display:flex;align-items:center;justify-content:center;text-align:center;margin-top:auto}
.events-browse #eventGrid{grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr));align-items:stretch}
.events-browse #eventGrid .event-card{display:flex;flex-direction:column}
.events-browse #eventGrid .event-card-body{display:flex;flex-direction:column;align-items:stretch;padding:15px 16px 16px;gap:9px;flex:1;min-width:0}
.events-browse #eventGrid .event-top{display:flex;align-items:start;gap:8px;min-width:0}
.events-browse #eventGrid .event-top>div{min-width:0;flex:1}
.events-browse #eventGrid .event-top h3{font-size:19px;line-height:1.45;min-height:0;-webkit-line-clamp:3;overflow-wrap:anywhere;text-align:start;margin-block-start:4px}
.events-browse #eventGrid .status{font-size:12px;line-height:1.4;padding:6px 9px;white-space:normal;flex:0 0 auto;max-width:42%;text-align:center}
.events-browse #eventGrid .status-ongoing{color:#173f34;background:#e3f0e9;border:1px solid #c8dfd2}
.events-browse #eventGrid .event-org{font-size:13px;line-height:1.55;color:#34463f;overflow-wrap:anywhere}
.events-browse #eventGrid .meta{font-size:13px;color:#48635a;line-height:1.55;overflow-wrap:anywhere}
.events-browse #eventGrid .stats{display:flex;flex-wrap:wrap;gap:6px;max-height:none;overflow:visible}
.events-browse #eventGrid .stats span,.events-browse #eventGrid .stats a{font-size:12px;padding:5px 9px;line-height:1.35;min-height:30px;white-space:normal;overflow-wrap:anywhere;background:#eef7f2;border-color:#d8e6df;color:#173f34;text-align:center}
.events-browse #eventGrid .stats a{min-height:44px}
.events-browse #eventGrid .catalog-note:not(.update-note){font-size:13px;line-height:1.6;padding:8px 10px;-webkit-line-clamp:2;background:#f2f7f3;border:1px solid #d8e6df;border-radius:8px;color:#34463f}
.events-browse #eventGrid .actions{display:flex;flex-wrap:wrap;align-items:stretch;gap:7px;margin-top:auto;padding-top:6px;border-top:1px solid #d8e6df}
.events-browse #eventGrid .actions>a,.events-browse #eventGrid .actions>button{min-height:44px;border-radius:9px;font-size:13px;line-height:1.35;padding:8px 10px;flex:1 1 0;min-width:70px;white-space:normal;overflow-wrap:anywhere;text-align:center}
.events-browse #eventGrid .actions>a.primary{flex:1.35 1 0;min-width:94px}
.events-browse #eventGrid .actions>button{flex:1 1 100%;min-width:0}
article.card[data-event-start] a:focus-visible,.events-browse #eventGrid .event-card a:focus-visible,.events-browse #eventGrid .event-card button:focus-visible{outline:3px solid #006f67;outline-offset:-3px}
@media(max-width:920px){.card-row{align-items:flex-start}.card-row article.card[data-event-start]{flex:0 0 min(82vw,320px);min-width:0;scroll-snap-align:start}}
@media(max-width:420px){
 article.card[data-event-start] > .cover,.events-browse #eventGrid .event-thumb-wrap{aspect-ratio:16/8.5}
 article.card[data-event-start] .card-body,.events-browse #eventGrid .event-card-body{padding:12px;gap:8px}
 article.card[data-event-start] h3,.events-browse #eventGrid .event-top h3{font-size:clamp(17px,4.65vw,18px)}
 .events-browse #eventGrid .event-top{flex-wrap:wrap}
 .events-browse #eventGrid .event-top>div{flex-basis:100%}
 .events-browse #eventGrid .status{max-width:100%}
 article.card[data-event-start] .cover .date-tab-range .date-tab-part b,.events-browse #eventGrid .event-date-pill.date-tab-range .date-tab-part b{font-size:14px}
 article.card[data-event-start] .cover .date-tab-range .date-tab-part span,.events-browse #eventGrid .event-date-pill.date-tab-range .date-tab-part span{font-size:12px}
}
/* Narrow phones: keep complete action words on a two-column grid. */
@media(max-width:360px){
 .events-browse #eventGrid .actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
 .events-browse #eventGrid .actions>a,.events-browse #eventGrid .actions>button{min-width:0;word-break:normal;overflow-wrap:normal;white-space:normal}
 .events-browse #eventGrid .actions>a.primary,.events-browse #eventGrid .actions>button{grid-column:1/-1}
}
@media(prefers-reduced-motion:reduce){article.card[data-event-start],.events-browse #eventGrid .event-card{transition:none}}
</style>`;

// Reduce visitor-facing technical noise, retaining source fields in the feed.
export function refineCatalogCards(html, clockHelpers) {
  const beforeRich = "          event.language ? (event.language === 'ar' ? 'العربية' : event.language === 'en' ? 'الإنجليزية' : event.language) : '',\n          event.richness_score ? 'غنى ' + event.richness_score + '/10' : ''";
  const afterRich = "          event.language ? (event.language === 'ar' ? 'العربية' : event.language === 'en' ? 'الإنجليزية' : event.language) : ''";
  const beforeMetrics = " + '<span>' + event.sessions_count + ' جلسة</span><span>' + event.tracks_count + ' مسارات</span><span>' + event.rooms_count + ' قاعات</span><span>' + event.live_updates_count + ' تحديثات</span><span>' + escapeHTML(event.approval_status_label || 'منشور') + '</span></div>'";
  const afterMetrics = " + (Number(event.official_sessions_count || 0) > 0 ? '<span>' + Number(event.official_sessions_count) + ' جلسة</span>' : '') + '</div>'";
  function replaceOnce(input, oldText, newText, label) {
    if (!input.includes(oldText)) {
      if (input.includes(newText)) return input;
      throw new Error('EventLive catalog card shell changed: ' + label);
    }
    if (input.indexOf(oldText)!==input.lastIndexOf(oldText)) throw new Error('Duplicate catalog card shell: ' + label);
    return input.replace(oldText,newText);
  }
  // The v2 events page replaces this whole card template (scripts/events-page-redesign.mjs);
  // once it is in place there is no legacy shell left to refine.
  const cardV2 = html.includes('eventlive-card-v2 BEGIN');
  let next = cardV2 ? html : replaceOnce(replaceOnce(html,beforeRich,afterRich,'visitor badges'),beforeMetrics,afterMetrics,'visitor metrics');
  const beforeCover = "<div class=\"meta\">' + escapeHTML(cityAr(event.city)) + ' | ' + cardDateHtml + '</div>";
  const afterCover = "<div class=\"meta\">' + escapeHTML(cityAr(event.city)) + ' | ' + cardDateHtml + (String(event.image_url || '').includes('/assets/event-covers/') ? '<span class=\"evc-cover-note\">' + 'غلاف توضيحي' + '</span>' : '') + '</div>";
  if (!cardV2) next = replaceOnce(next,beforeCover,afterCover,'illustrative cover disclosure');
  const beforeOrganizer = "(event.venue ? '<br /><span class=\"meta\">' + escapeHTML(event.venue) + '</span>' : '')";
  const afterOrganizer = "(event.venue && String(event.venue).trim() !== String(event.organizer || event.source_label || '').trim() ? '<br /><span class=\"meta\">' + escapeHTML(event.venue) + '</span>' : '')";
  if (!cardV2) next = replaceOnce(next,beforeOrganizer,afterOrganizer,'duplicate organizer venue');
  if (!clockHelpers) return next;
  // The browse shell previously called a fallback collector clock "live".
  // Use the same published-clock helpers and 24 h bound as the site runtime.
  const statusCode = catalogStatusSource(clockHelpers);
  const generated = /[ \t]*\/\* eventlive-card-status-v1 BEGIN \*\/[\s\S]*[ \t]*\/\* eventlive-card-status-v1 END \*\//;
  if (generated.test(next)) {
    const span = generated.exec(next)[0];
    if (span.includes('</script>')) throw new Error('Catalog clock markers crossed script boundaries');
    return next.replace(generated, () => statusCode);
  }
  const original = /    function computeStatus\(event\) \{[\s\S]*?\n    \}/;
  const match = original.exec(next);
  if (!match || !match[0].includes("label:'مباشرة الآن'") || !match[0].includes("formatRemaining")) throw new Error('Unexpected catalog clock implementation');
  return next.replace(original, () => statusCode);

}

export function catalogStatusSource(clockHelpers) {
  return `    /* eventlive-card-status-v1 BEGIN */
  ${clockHelpers}
    function computeStatus(event) {
      const now = Date.now();
      const start = new Date(event.starts_at || '').getTime();
      const end = new Date(event.ends_at || event.starts_at || '').getTime();
      if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return { key:'draft', label:'وقت غير مؤكد', note:'وقت غير مؤكد' };
      const kind = event.event_kind === 'program' || (!event.event_kind && end-start > ${PROGRAM_WINDOW_DAYS}*86400000) ? 'program' : 'moment';
      if (!hasRuntimeClock(event.time_precision)) {
        var today = riyadhDateKey(now), firstDay = riyadhDateKey(start), lastDay = riyadhDateKey(end);
        if (today < firstDay) return { key:'upcoming', label:'قادمة', note: (firstDay === lastDay ? 'تبدأ في ' + runtimeDate(start) : 'من ' + runtimeDate(start) + ' إلى ' + runtimeDate(end)) + ' · وقت غير مؤكد' };
        if (today > lastDay) return { key:'ended', label:'منتهية', note:'انتهت في ' + runtimeDate(end) + ' · وقت غير مؤكد' };
        return { key:'ongoing', label: kind === 'program' ? 'برنامج جارٍ' : 'مستمرة هذه الأيام', note:'ضمن أيام الفعالية حتى ' + runtimeDate(end) + ' · وقت غير مؤكد' };
      }
      if (now < start) return { key:'upcoming', label:'قادمة', note:'تبدأ بعد ' + formatRemaining(start - now) };
      if (now <= end) {
        if (kind === 'program') return { key:'ongoing', label:'برنامج جارٍ', note:'نافذة البرنامج مفتوحة وتنتهي بعد ' + formatRemaining(end - now) };
        if (end-start > ${LIVE_CLAIM_MAX_WINDOW_HOURS} * 3600000) return { key:'ongoing', label:'مستمرة هذه الأيام', note:'مستمرة حتى ' + runtimeDate(end) };
        return { key:'live', label:'مباشرة الآن', note:'تنتهي بعد ' + formatRemaining(end - now) };
      }
      return { key:'ended', label:'منتهية', note:'اكتملت الفعالية' };
    }
    /* eventlive-card-status-v1 END */`;
}
