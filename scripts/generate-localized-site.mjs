import { officialEventTitleReview } from './official-event-title-review.mjs';
import { officialOrganizerName } from './official-organizer-names.mjs';
import { organizerNameRegistry } from './organizer-name-registry.mjs';
import { fixedLineCacheText, translateFixedLine, hasProtectedArabicName, reviewedTitleMap, reviewedFixedValues, reviewedReversePlaces, isReviewedTitleMethod, isMalformedFixedRange } from './fixed-bilingual-lines.mjs';
import { weekendCopy, weekendPage } from './weekend-window.mjs';
import { tantoraEnglish } from './tantora-source-correction.mjs';
import { sceneEnglishEnd, sceneEnglishStart } from './scene-surface.mjs';
import { heldEventSlugs, writeHeldEventRoutes } from './held-event-routes.mjs';
import { loadUrlLedger } from './published-url-ledger.mjs';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { load } from 'cheerio';
import { homeShelfSummary, latinDisplayDigits } from './home-shelf-quality.mjs';
import { parse } from 'acorn';
import { CATEGORY_TAXONOMY, categoryDefinitionByKey } from './category-taxonomy.mjs';
import { cityPlacesBySlug, loadCityPlacesFile } from './city-places-data.mjs';
import { renderCityPlacesJsonLd, renderCityPlacesSection } from './city-places-render.mjs';
import { PLACE_CATEGORIES } from './place-category-taxonomy.mjs';
import { CITY_NAME_REGISTRY } from './city-name-registry.mjs';
import { detectContentLang, loadContentTranslations, normalizeContentText } from './content-translation-cache.mjs';
import { decodeHtmlEntities } from './html-entities.mjs';
import { OWNER_ONLY_PAGES } from './owner-only-pages.mjs';
import { NOINDEX_PUBLIC_PAGES } from './noindex-public-pages.mjs';
import { LEGACY_REDIRECT_PAGES, LEGACY_TOP_LEVEL_REDIRECT_LABELS_EN, legacyRedirectTarget } from './legacy-redirect-pages.mjs';
import { buildTitleQualifiers, eventQualifierKey, withTitleQualifier } from './event-title-qualifier.mjs';
import { englishSeoDescription, englishSeoTitle, withEnglishBrand } from './en-seo-descriptions.mjs';
import { canonicalEventPage, EVENT_ALIAS_PAGES } from './event-canonical-aliases.mjs';
import { getEventRuntime, hasSourcedClock } from './event-kind-utils.mjs';
import { catalogQualityRegistry, PUBLIC_VENUE_UNANNOUNCED } from './public-catalog-quality.mjs';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const enDir = path.join(distDir, 'en');
const siteUrl = 'https://eventme.live';
const changeManifestPath = path.join(root, '.eventlive-cache', 'site-change-manifest.json');
const requestedIncrementalBuild = String(process.env.EVENTLIVE_INCREMENTAL_BUILD || '').toLowerCase() === 'true';
const changeManifest = (() => {
  try {
    return JSON.parse(fs.readFileSync(changeManifestPath, 'utf8'));
  } catch {
    return null;
  }
})();
// Prefer event/venue-specific reviewed names over prose cache entries.
const reviewedVenueEnglish = Object.fromEntries([
  ...catalogQualityRegistry.venues,
  ...catalogQualityRegistry.identities.filter((entry) => entry.action === 'original-venue'),
  PUBLIC_VENUE_UNANNOUNCED
].filter(({ ar, en }) => ar && en).map(({ ar, en }) => [ar, en]));
const reviewedOrganizerEnglish = Object.fromEntries(organizerNameRegistry.map(({ ar, en }) => [ar, en]));
// English pages depend on inputs the Arabic change manifest cannot see:
// ar->en entries change NOTHING on the Arabic source pages, so a run that
// merges fresh machine translations and rebuilds incrementally would ship
// stale English pages forever. Fingerprint the translation inputs and force
// a full localization pass whenever they changed since the last pass.
const translationFingerprint = crypto.createHash('sha1')
  .update(fs.readFileSync(path.join(root, 'locales', 'en-SA-static.json')))
  .update(JSON.stringify(reviewedVenueEnglish))
  .update(JSON.stringify(reviewedOrganizerEnglish))
  .update(fs.existsSync(path.join(root, 'data', 'content_translations.json'))
    ? fs.readFileSync(path.join(root, 'data', 'content_translations.json'))
    : '')
  .digest('hex');
const fingerprintPath = path.join(enDir, '.translation-fingerprint');
const storedFingerprint = (() => {
  try {
    return fs.readFileSync(fingerprintPath, 'utf8').trim();
  } catch {
    return null;
  }
})();
const incrementalBuild = requestedIncrementalBuild
  && changeManifest?.schema === 'eventlive.site-change-manifest.v1'
  && changeManifest.mode === 'incremental'
  && fs.existsSync(enDir)
  && storedFingerprint === translationFingerprint;
const exact = JSON.parse(fs.readFileSync(path.join(root, 'locales', 'en-SA-static.json'), 'utf8'));
Object.assign(exact, reviewedOrganizerEnglish, reviewedVenueEnglish);
exact['اليوم بتوقيت الرياض'] = 'Date in Riyadh';
for (const category of CATEGORY_TAXONOMY) exact[category.label_ar] = category.label_en;
// City-profiles place category chips (data/city_places.json) — same
// registration idiom as CATEGORY_TAXONOMY above, feeding the generic
// translateVisibleText() dictionary as defense-in-depth. The places
// section itself is not translated through this path (see
// applyCityPlacesEnglishOverride below, which fully rebuilds it from
// data/city_places.json's own name_en/description_en fields), but these
// entries keep en-surface-sweep's dictionary-coverage expectation honest
// in case the chip label ever renders outside that override.
for (const category of PLACE_CATEGORIES) exact[category.label_ar] = category.label_en;

// City names come from the registry rather than from hand-copied dictionary
// entries (Gate Governance rule #3). Six Qassim cities had no en-SA-static
// entry, so their English landing pages shipped an Arabic <title> — "فعاليات
// البدائع" — on the page an English searcher reaches for that city. Seeding
// from the registry means a city added there is translated everywhere at once.
for (const city of CITY_NAME_REGISTRY) {
  if (city.ar && city.en && !exact[city.ar]) exact[city.ar] = city.en;
}

// City-profiles destination layer (EVENTME-CITY-PROFILES-BRIEF.md). Loaded
// once; applyCityPlacesEnglishOverride() below looks up each city page's
// slug here and, when an entry exists, fully replaces the AR-generated
// #city-places section and its JSON-LD with the EN variant rendered
// straight from this same data file — see that function's header comment
// for why (not the generic MT/exact-map path other prose uses).
const cityPlacesData = loadCityPlacesFile();
const cityPlacesMap = cityPlacesBySlug(cityPlacesData);
const contentTranslations = loadContentTranslations();
const reviewedValueEn = reviewedFixedValues(contentTranslations.entries, normalizeContentText);
const reviewedLinesEn = new Map();
const reviewedReversePlaceEn = reviewedReversePlaces(contentTranslations.entries, normalizeContentText);
const catalogEnvelope = JSON.parse(fs.readFileSync(path.join(distDir, 'events-catalog.json'), 'utf8'));
const catalogEvents = catalogEnvelope.events || [];
const catalogIdentity = new Set(catalogEvents.flatMap(event =>
  ['venue', 'venue_address', 'city', 'city_label', 'organizer', 'source_label'].map(key => normalizeContentText(event[key]))
).filter(Boolean));
// Keep publisher-written UI/location names. Cache entries need an explicit
// source review to resolve an identity, even when the stale row has no prefix.
// A name the source itself wrote in English, and the Arabic page shows in Arabic, returns to the source's own spelling.
// This reads the event's raw record, never the translation cache, so no automatic text can come back through it.
const sourceEnglish = (() => {
  const arabic = /[\u0621-\u064a]/u;
  const rawById = new Map(['events_catalog.json', 'source_ended_events.json'].flatMap((file) => {
    const target = path.join(root, 'data', file);
    if (!fs.existsSync(target)) return [];
    const parsed = JSON.parse(fs.readFileSync(target, 'utf8'));
    return (parsed.events || parsed.ended_events || []).map((row) => [row.id, row]);
  }).reverse());
  const spellings = new Map();
  for (const event of catalogEvents) {
    const raw = rawById.get(event.id);
    for (const field of ['organizer', 'venue', 'venue_address']) {
      const shown = normalizeContentText(event[field]);
      const written = normalizeContentText(raw?.[field]);
      if (!shown || !written || !arabic.test(shown) || arabic.test(written) || exact[shown]) continue;
      const counts = spellings.get(shown) || spellings.set(shown, new Map()).get(shown);
      counts.set(written, (counts.get(written) || 0) + 1);
    }
  }
  return Object.fromEntries([...spellings].map(([shown, counts]) => [shown, [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0]]));
})();
Object.assign(exact, sourceEnglish);
const officialIdentity = {...exact, ...tantoraEnglish};
function englishIdentity(value, label, showLabel = false) {
  if (!value) return '';
  const original = normalizeContentText(value);
  const reverse = reviewedReversePlaceEn(original, label);
  if (reverse) return showLabel ? label + ': ' + reverse : reverse;
  const fixed = translateFixedLine(value, 'en', body =>
    reviewedValueEn(body, 'en') || officialIdentity[normalizeContentText(body)]);
  const ownPrefix = label + ':';
  if (label && fixed?.startsWith(ownPrefix)) return showLabel ? fixed : fixed.slice(ownPrefix.length).trim();
  const candidate = reviewedValueEn(original, 'en') || officialIdentity[original];
  return candidate || value;
}
// This reads cache entries directly rather than through createContentTranslator(),
// so it must apply the same normalization the translator does — otherwise an
// entry whose text still carries source-fed entities ("the participant &apos;s
// diploma") enters the dictionary escaped, gets escaped again on render, and
// ships "&amp;apos;" into the English <title>.
const withWesternDigits = (value) => value.replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
for (const entry of Object.values(contentTranslations.entries || {})) {
  if (!entry?.source || !entry?.text) continue;
  const source = normalizeContentText(entry.source);
  const text = fixedLineCacheText(source, normalizeContentText(entry.text), entry.target_lang, entry.method);
  if (!source || !text) continue;
  if (!isReviewedTitleMethod(entry.method) &&
      (entry.source_lang === 'en' && entry.target_lang === 'ar' && catalogIdentity.has(normalizeContentText(entry.text)) ||
       entry.source_lang === 'ar' && entry.target_lang === 'en' && catalogIdentity.has(source))) continue;
  if (entry.source_lang === 'ar' && entry.target_lang === 'en' && isReviewedTitleMethod(entry.method)) reviewedLinesEn.set(source, text);
  if (entry.source_lang === 'en' && entry.target_lang === 'ar' && !exact[text]) exact[text] = source;
  else if (entry.source_lang === 'ar' && entry.target_lang === 'en' && !exact[source]) exact[source] = text;
  // The Arabic pages print Western digits ("1448هـ") while the source and the
  // cache key keep Arabic-Indic ones ("١٤٤٨هـ"). Without this alias the visible
  // heading missed the cache and stayed Arabic while <title>, JSON-LD and the
  // meta description (looked up by the raw source) used the English text.
  if (entry.source_lang === 'ar' && entry.target_lang === 'en') {
    const western = withWesternDigits(source);
    if (western !== source && !exact[western]) exact[western] = text;
  }
}
// Single source of truth: scripts/owner-only-pages.mjs (see OWNER_ONLY_PAGES doc
// comment there — do not reintroduce a locally hand-rolled list here).
Object.assign(exact, tantoraEnglish);
const ownerOnly = OWNER_ONLY_PAGES;
const eventByPath = new Map(catalogEvents.map((event) => [String(event.detail_url || '').replace(/^\.\//, ''), event]));
const reviewedTitleEn = reviewedTitleMap(contentTranslations.entries, normalizeContentText);
for (const event of catalogEvents) {
  const original = normalizeContentText(event.title_original || event.title);
  const review = officialEventTitleReview(event, event.official_title_review?.source);
  const officialTitle = review && event.official_title_review?.evidence === review.evidence ? review.title : null;
  event.title_en = officialTitle || tantoraEnglish[original] || reviewedTitleEn.get(original) || original;
  // Curated event-title selection overrides any generic prose/cache alias.
  // The page prints Western digits, so the same title is also set under that spelling (see the alias above).
  for (const title of officialTitle ? [] : [event.title, original]) {
    if (!title) continue;
    const spelling = normalizeContentText(title);
    exact[spelling] = event.title_en;
    exact[withWesternDigits(spelling)] = withWesternDigits(event.title_en);
  }
}
// Same rule, same complete catalog as the Arabic build (see
// event-title-qualifier.mjs): a recurring event must not ship two pages with
// one title on either language surface.
const enTitleQualifiers = buildTitleQualifiers(catalogEvents, 'en-GB', (event) => {
  const city = englishIdentity(event.city, 'City') || event.city_label || 'Saudi Arabia';
  return `${event.title_en || event.title || ''} ${city}`.replace(/\s+/g, ' ').trim();
});
const runtimeScriptCache = new Map();

// Generated covers (scripts/generate-site.mjs's fallbackCover()) bake the
// event title as SVG text, so the same /assets/event-covers/<slug>.svg URL
// showing on both / and /en/ ships Arabic-baked images to English visitors.
// generate-site.mjs writes an English-baked sibling at
// assets/event-covers/en/<slug>.svg for every generated cover whose EN
// title resolved to genuine non-Arabic text (see fallbackCoverEn() there,
// and resolveEventTitleEn() — the same title_en resolution as the `exact`
// map above, duplicated there because that file may not touch this file's
// title_en assignment). rewriteCoverUrlForEnglish() swaps any reference to
// the AR cover URL — absolute, root-relative, or page-relative — to that EN
// variant WHEN it exists on disk (build order: generate-site.mjs always
// runs before this file, so every EN variant it decided to write already
// exists by the time this scan runs). Real photos under
// /assets/event-images/ are language-neutral and never match this pattern,
// so they pass through untouched. Events with no cached EN translation keep
// referencing the Arabic cover on /en/ (an intentional fallback, not a bug —
// see the PM design note in the covers PR).
const coversEnDir = path.join(distDir, 'assets', 'event-covers', 'en');
const enCoverSlugs = new Set(
  fs.existsSync(coversEnDir)
    ? fs.readdirSync(coversEnDir).filter((name) => name.endsWith('.svg')).map((name) => name.slice(0, -4))
    : []
);

function rewriteCoverUrlForEnglish(value) {
  const text = String(value || '');
  const match = text.match(/event-covers\/([^/?#]+)\.svg/);
  if (!match || !enCoverSlugs.has(match[1])) return text;
  return `${text.slice(0, match.index)}event-covers/en/${match[1]}.svg${text.slice(match.index + match[0].length)}`;
}

function writeIfChanged(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  if (fs.existsSync(filePath) && fs.readFileSync(filePath, 'utf8') === value) return false;
  fs.writeFileSync(filePath, value, 'utf8');
  return true;
}

function walkHtmlFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const filePath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...walkHtmlFiles(filePath));
    else if (entry.isFile() && entry.name.endsWith('.html')) files.push(filePath);
  }
  return files;
}

const arabicDigits = new Map([['٠','0'],['١','1'],['٢','2'],['٣','3'],['٤','4'],['٥','5'],['٦','6'],['٧','7'],['٨','8'],['٩','9']]);
const wordReplacements = [
  ['يناير', 'January'], ['فبراير', 'February'], ['مارس', 'March'], ['أبريل', 'April'], ['مايو', 'May'], ['يونيو', 'June'],
  ['يوليو', 'July'], ['أغسطس', 'August'], ['سبتمبر', 'September'], ['أكتوبر', 'October'], ['نوفمبر', 'November'], ['ديسمبر', 'December'],
  ['الأحد', 'Sunday'], ['الاثنين', 'Monday'], ['الثلاثاء', 'Tuesday'], ['الأربعاء', 'Wednesday'], ['الخميس', 'Thursday'], ['الجمعة', 'Friday'], ['السبت', 'Saturday']
];
// WO: a blind text.replaceAll(source, target) corrupts Arabic words that merely
// CONTAIN a month/day substring (e.g. "الممارسات" contains "مارس" -> "المMarchات").
// Precompile word-boundary-guarded patterns so month/day tokens only translate
// when they are not glued to surrounding Arabic letters on either side.
const wordReplacementPatterns = wordReplacements.map(([ar, en]) => [new RegExp(`(?<![ء-ي])${ar}(?![ء-ي])`, 'gu'), en]);

const runtimeLiteralMap = {
  'تعذّر تحميل جدول طنطورة الموثّق. لم يُنزّل التقويم.': 'The verified Tantora schedule could not be loaded. No calendar was downloaded.',
  'لم تُضف لأن المصدر لم ينشر موعدًا مؤكدًا:': 'Not added, because the source has not published a confirmed date:',
  'تصفية وترتيب (': 'Filter and sort (',
  'تعذر تحميل ملف الفعاليات. حاول تحديث الصفحة.': 'Could not load the events file. Refresh the page and try again.',
  '<div class="empty">لم نستطع تحميل كتالوج الفعاليات الآن.<br /><br /></div>': '<div class="empty">The event catalog could not be loaded right now.<br /><br /></div>',
  // Shown when events-catalog.json cannot be fetched. The page keeps its
  // server-rendered rows in that case, so these say "partial", never "empty".
  'تعذّر تحميل الكتالوج الكامل — هذه أقرب الفعاليات القادمة.': 'The full catalog could not be loaded — these are the nearest upcoming events.',
  'تعذّر تحميل الكتالوج الكامل — الأعداد غير متاحة الآن. القائمة أدناه أقرب الفعاليات القادمة.': 'The full catalog could not be loaded — counts are unavailable. The list below shows the nearest upcoming events.',
  'تعذّر تحميل الكتالوج الكامل — تُعرض أقرب الفعاليات القادمة دون فرز أو تصفية.': 'The full catalog could not be loaded — the nearest upcoming events are shown without sorting or filtering.',
  '<div class="empty">لا توجد أولويات حالية.<br /><br /><a href="./">استعراض الفعاليات</a></div>': '<div class="empty">No current priorities.<br /><br /><a href="./">Browse events</a></div>',
  '<div class="empty">لا توجد فعاليات قادمة في الكتالوج الآن.<br /><br /><a href="./">عودة للفعاليات</a></div>': '<div class="empty">No upcoming events in the catalog right now.<br /><br /><a href="./">Back to events</a></div>',
  '<div class="empty">لا توجد فعاليات في هذا العرض.<br /><br /><a href="./">استعراض الفعاليات</a></div>': '<div class="empty">No events in this view.<br /><br /><a href="./">Browse events</a></div>',
  ' يوم ': ' days ',
  ' س': ' hr',
  ' س ': ' hr ',
  ' د': ' min',
  // WO-EN-surface (PR #57 follow-up): scripts/duration-label.mjs's
  // arabicHoursLabel/arabicDaysLabel/arabicMinutesLabel fix Arabic
  // grammatical count-agreement (1 -> واحد(ة), 2 -> dual, 3-10 -> plural,
  // 0/11+ -> singular-with-digit) and are embedded verbatim as browser JS
  // via .toString() into liveRuntimeScript()/activationRuntimeScript()'s
  // remaining() (every facet/activation/event page) and the screen-kiosk
  // formatRemaining()'s day segment. The function BODY still runs
  // client-side after translation — only the Arabic STRING LITERALS inside
  // it need an English counterpart; the count comparisons (n===1, n===2,
  // 3<=n<=10) are untouched by rewriteRuntimeLiterals() and keep selecting
  // the right English form based on the same count. The 0/11+ branches
  // return the SAME literals the old buggy code always used (' ساعة'/
  // ' يوم '-adjacent), already covered above/below — only the new
  // singular-with-واحد(ة) and dual literals, and the new plural suffixes,
  // are net-new here.
  // Home live board countLabel() (mirrors liveCountLabel() in
  // scripts/home-board-live.mjs): the 3-10 plural suffix and the 11+ suffix
  // reached the English page untranslated («3 فعاليات», «14 Event»).
  ' فعاليات': ' events',
  'مباشر الآن · ': 'Live now · ',
  ' فعالية': ' events',
  'ساعة واحدة': 'one hour',
  'ساعتان': 'two hours',
  ' ساعات': ' hours',
  'يوم واحد': 'one day',
  'يومان': 'two days',
  ' أيام': ' days',
  ' يومًا': ' days',
  'دقيقة واحدة': 'one minute',
  'دقيقتان': 'two minutes',
  ' دقائق': ' minutes',
  ' دقيقة': ' minutes',
  'غير مكتملة': 'Incomplete',
  'بانتظار اعتماد الوقت': 'Awaiting time confirmation',
  'تبدأ بعد ': 'Starts in ',
  'نافذة البرنامج مفتوحة وتنتهي بعد ': 'Program window open · ends in ',
  // WO: comma variant of the entry above — a different wording used by the
  // shared liveRuntimeScript() countdown (script-literal fragment; the
  // "،" version is also a translateText() PATTERN for complete DOM text
  // nodes elsewhere, but that pattern layer never runs on <script> content).
  'نافذة البرنامج مفتوحة، ينتهي بعد ': 'Program window open · ends in ',
  'تنتهي بعد ': 'Ends in ',
  'اكتملت الفعالية': 'Event completed',
  'X-WR-CALNAME:EventLive | سجل فعالياتي': 'X-WR-CALNAME:EventLive | My saved events',
  'الجدول الحي جاهز': 'Live schedule ready',
  'الجدول الحي قيد التفعيل': 'Live schedule pending activation',
  'يحدث الآن — ينتهي خلال': 'Live now · ends in',
  '<span class="live-dot"></span>يحدث الآن — ينتهي خلال': '<span class="live-dot"></span>Live now · ends in',
  'أقرب فعالية — تبدأ خلال': 'Next event · starts in',
  'افتح الجدول الحي': 'Open live schedule',
  ' فعالية محفوظة في هذا المتصفح.': ' events saved in this browser.',
  'احفظ الفعاليات المهمة لك للرجوع لها قبل الوصول وأثناء الحضور.': 'Save important events for quick access before arrival and during attendance.',
  '<div class="empty">لم تحفظ أي فعالية بعد. استخدم زر حفظ في بطاقات الفعاليات.</div>': '<div class="empty">No events saved yet. Use the save button on an event card.</div>',
  '">فتح</a><a href="': '">Open</a><a href="',
  '">تقويم</a><button type="button" data-save-event="': '">Calendar</a><button type="button" data-save-event="',
  '">إزالة</button></div>': '">Remove</button></div>',
  // WO-EN-surface: today.html and my-events.html build their event-card
  // action row via client-side string concatenation (see actionsHtml() /
  // the analogous builder in each shell's own <script>, not the shared
  // eventCard() used by server-rendered facet pages) — the fragment
  // boundaries around each escapeHTML(...) call differ slightly per shell,
  // so each concatenation seam is its own AST string Literal that must be
  // mapped individually; the entries above cover events.html's own card
  // builder, these cover the other two.
  '">فتح الآن</a><a href="': '">Open now</a><a href="',
  '">تقويم</a><a href="': '">Calendar</a><a href="',
  '" target="_blank" rel="noopener noreferrer">الاتجاهات</a></div>': '" target="_blank" rel="noopener noreferrer">Directions</a></div>',
  '" target="_blank" rel="noopener noreferrer">الاتجاهات</a><button type="button" data-remove="': '" target="_blank" rel="noopener noreferrer">Directions</a><button type="button" data-remove="',
  '<option value="">كل المدن</option>': '<option value="">All cities</option>',
  '<option value="">كل التصنيفات</option>': '<option value="">All categories</option>',
  '<option value="">كل الفئات</option>': '<option value="">All audiences</option>',
  '</div><a href="./events.html">استعراض الفعاليات</a></article>': '</div><a href="./events.html">Browse events</a></article>',
  'فتح الجدول': 'Open schedule',
  ' فعالية في الكتالوج | ': ' events in catalog | ',
  ' مباشرة الآن | ': ' live now | ',
  ' قادمة | ': ' upcoming | ',
  ' برنامج جارٍ | ': ' ongoing programs | ',
  ' تحتاج تفعيل جدول حي': ' need live schedule activation',
  'الأولوية الآن': 'Priority now',
  'فعالية مباشرة الآن': 'Live event now',
  'أقرب فعالية مفيدة': 'Nearest useful event',
  'لا توجد أولوية حالية': 'No current priority',
  'سيظهر هنا أقرب حدث قابل للتصرف.': 'The nearest actionable event will appear here.',
  'الفعالية القادمة': 'Next event',
  'لا توجد فعالية قادمة في الكتالوج حالياً.': 'No upcoming event is currently available in the catalog.',
  'فرصة تفعيل': 'Activation opportunity',
  'فعالية تحتاج جدولاً حياً': 'Event needs a live schedule',
  'كل الفعاليات القادمة لديها مسار واضح أو انتهت.': 'All upcoming events have a clear path or have ended.',
  'يعرض ': 'Showing ',
  ' من ': ' of ',
  ' نتيجة مطابقة، من أصل ': ' matching results from ',
  ' فعالية في الكتالوج': ' catalog events',
  'عرض المزيد (': 'Show more (',
  '<div class="empty">لا توجد فعاليات مطابقة الآن.<br /><br /><a href="./event.html">شاهد مثالًا</a></div>': '<div class="empty">No matching events right now.<br /><br /><a href="./event.html">See an example</a></div>',
  '">فتح الجدول الحي</a>': '">Open live schedule</a>',
  '">تفاصيل الفعالية</a>': '">Event details</a>',
  '">التفاصيل</a>': '">Details</a>',
  '">تقويم</a>': '">Calendar</a>',
  '" target="_blank" rel="noopener noreferrer">واتساب</a><a href="https://twitter.com/intent/tweet?text=': '" target="_blank" rel="noopener noreferrer">WhatsApp</a><a href="https://twitter.com/intent/tweet?text=',
  '<div class="catalog-note update-note">لديها ': '<div class="catalog-note update-note">Includes ',
  ' تحديثات حية. <a href="./updates.html">فتح مركز التحديثات</a></div>': ' live updates. <a href="./updates.html">Open updates center</a></div>',
  'هجين': 'Hybrid',
  'حضوري': 'In person',
  'غنى ': 'Richness ',
  'عن بعد': 'Remote',
  'مجاني': 'Free',
  'عام': 'General',
  // WO: deliberately in runtimeLiteralMap, NOT the shared `exact` map — this
  // is events.html's richness-badge branch describing an EVENT's recorded
  // source LANGUAGE ("العربية"/"الإنجليزية" as data, e.g. "Language:
  // Arabic"). 'العربية' is also the language-switch link's own hardcoded
  // label (injectLanguageSwitcher(), appended to the DOM before
  // translateVisibleText() runs) — that one must stay untranslated so
  // visitors can identify the Arabic-language link, and it's the sweep
  // test's one INTENTIONAL allowlist entry. rewriteRuntimeLiterals() checks
  // runtimeLiteralMap before falling back to `exact`, so scoping the badge
  // fix here (script-literal-only) translates the data badge without ever
  // touching the switcher's DOM text node.
  'العربية': 'Arabic',
  'الإنجليزية': 'English',
  '" target="_blank" rel="noopener noreferrer">الاتجاهات</a>': '" target="_blank" rel="noopener noreferrer">Directions</a>',
  ' جلسة</span><span>': ' sessions</span><span>',
  ' جلسة</span>': ' sessions</span>',
  ' مسارات</span><span>': ' tracks</span><span>',
  ' قاعات</span><span>': ' rooms</span><span>',
  ' تحديثات</span><span>': ' updates</span><span>',
  'منشور': 'Published',
  '<br />القادمة: ': '<br />Next: ',
  '<div class="meta">المصدر: ': '<div class="meta">Source: ',
  'غير محدد': 'Not specified',
  '">حفظ في سجلي</button></div></div>': '">Save event</button></div></div>',
  '<p class="empty-state">لا توجد فعاليات ضمن النطاق المطلوب حاليا.</p>': '<p class="empty-state">No events are available in this time window.</p>',
  ' ساعة': ' hr',
  'أقل من دقيقة': 'Less than a minute',
  'وقت غير مؤكد': 'Time not confirmed',
  'وقت الجلسة': 'Session time',
  'يبدأ بعد ': 'Starts in ',
  'نافذة البرنامج مفتوحة، ينتهي بعد ': 'Program window open · ends in ',
  'ينتهي بعد ': 'Ends in ',
  'انتهت منذ ': 'Ended ',
  'تصفية وترتيب': 'Filter and sort',
  'التفاصيل والتفعيل': 'Details and activation',
  // WO-7: the multi-day range label built client-side in dist/events.html,
  // dist/today.html, and dist/my-events.html composes "من X إلى Y" from
  // separate literal fragments (the X/Y dates are only known at runtime,
  // so they can't be one translatable text node the way homeEventCard's
  // server-rendered range is). These two fragments are the literal AST
  // nodes rewriteRuntimeLiterals() sees; keep the exact spacing in sync
  // with multiDayRangeLabel() in all three shells.
  'من ': 'From ',
  ' إلى ': ' to ',
  // WO-EN-shell-completion: dist/event.html, dist/screen.html and the
  // shared dist/print.html-dist/share.html-dist/signage.html activation
  // shell (all committed, patched-in-place — never regenerated as HTML
  // template literals) build their live status/progress strings via runtime
  // string CONCATENATION, not one composite literal. Each concatenation
  // seam below is its own AST string Literal, independent of the full-
  // sentence translateText() patterns already covering these same phrases
  // when they appear as a single DOM text node elsewhere.
  'لم يحدد الوقت': 'Time not set',
  // Distinct from the existing 'نافذة البرنامج مفتوحة، ينتهي بعد ' /
  // 'نافذة البرنامج مفتوحة وتنتهي بعد ' entries above: this is the
  // print/share/signage/screen kiosk shell's own wording variant (تنتهي,
  // not ينتهي — a grammatical-gender inconsistency already present in the
  // source, not introduced here).
  'نافذة البرنامج مفتوحة، تنتهي بعد ': 'Program window open · ends in ',
  'لا توجد جلسات تفصيلية منشورة لهذه الفعالية حتى الآن.': 'No detailed sessions have been published for this event yet.',
  'جلسة': 'Session',
  'تجري الآن: ': 'Happening now: ',
  'تنتهي هذه الجلسة عند ': 'This session ends at ',
  '، والقادمة: ': ', and next: ',
  'تقدم الفعالية: ': 'Event progress: ',
  'نافذة الفعالية: ': 'Event window: ',
  'تحقق: ': 'Verified: ',
  'الجاري الآن: ': 'Happening now: ',
  ' | ينتهي عند ': ' | ends at ',
  ' بعد ': ' in ',
  'المتبقي ': 'Remaining ',
  ' جلسة ظاهرة | ': ' sessions shown | ',
  ' محفوظة': ' saved',
  ' دقيقة</div>': ' min</div>',
  '<span>إدارة: ': '<span>Managed by: ',
  '<div class="label">المكان</div>': '<div class="label">Venue</div>',
  '<div class="detail-status"><span>الحالة: ': '<div class="detail-status"><span>Status: ',
  '</span><span>المدة: ': '</span><span>Duration: ',
  ' دقيقة</span></div>': ' min</span></div>',
  '<div class="detail-item"><strong>البداية</strong>': '<div class="detail-item"><strong>Start</strong>',
  '<div class="detail-item"><strong>النهاية</strong>': '<div class="detail-item"><strong>End</strong>',
  '<div class="detail-item"><strong>القاعة</strong>': '<div class="detail-item"><strong>Hall</strong>',
  '<div class="detail-item"><strong>الجمهور</strong>': '<div class="detail-item"><strong>Audience</strong>',
  '<div class="empty">لا توجد عناصر في هذا اليوم.</div>': '<div class="empty">No items on this day.</div>',
  '<div class="empty">لا توجد جلسات مطابقة الآن.</div>': '<div class="empty">No matching sessions right now.</div>',
  // dist/screen.html kiosk-only fragments (distinct runtime script from the
  // print/share/signage activation shell above).
  ' فقرات': ' segments',
  ' فقرات | ': ' segments | ',
  'المكان: ': 'Venue: ',
  '<article class="queue-item"><strong>لا توجد فعاليات قادمة</strong><span>راجع الكتالوج أو أضف فعالية جديدة.</span></article>': '<article class="queue-item"><strong>No upcoming events</strong><span>Check the catalog or add a new event.</span></article>',
  ' فعالية في المنصة | ': ' events on the platform | ',
  ' برامج جارية | ': ' ongoing programs | ',
  'آخر تحديث: ': 'Last updated: ',
  'لم نعثر على الفعالية المطلوبة.': 'Could not find the requested event.',
  // dist/index.html committed homepage shell (live-board carousel + inline
  // search widget) — same "committed shell, patched not regenerated" class.
  'حتى ': 'through ',
  '">لا نتائج مباشرة — افتح البحث الكامل</a>': '">No instant results — open full search</a>',
  // dist/organizer-intake.html mailto: body composition.
  'طلب إضافة فعالية إلى EventLive: ': 'Request to add an event to EventLive: ',
  'مرحباً EventLive،\n\nأرغب في إضافة/تفعيل فعالية وفق البيانات التالية:\n\n': 'Hello EventLive,\n\nI would like to add/activate an event with the following details:\n\n'
};

// WO-EN-shell-completion: a minimal literal-map translation pass for
// <style> block CONTENT, mirroring runtimeLiteralMap/rewriteRuntimeLiterals'
// structure but deliberately NOT parsing CSS (no tokenizer/AST) — the only
// known offender is a handful of `content:"..."` pseudo-element loading
// placeholders, so a plain string substitution over the raw CSS text is
// sufficient and keeps this mechanism auditable. Every entry here must be
// verified (via the sweep's <style> scan, see en-surface-sweep-regression-
// -test.mjs) to be the FULL quoted string a `content:` declaration uses —
// a partial-string substitution inside a CSS value is exactly the kind of
// silent corruption this file's AST-based runtime-literal sibling avoids.
const styleLiteralMap = {
  'جاري تجهيز أقرب الفعاليات...': 'Preparing the nearest events...'
};

function translateStyleBlocks($) {
  $('style').each((_, element) => {
    const css = $(element).html() || '';
    let translated = css;
    for (const [source, target] of Object.entries(styleLiteralMap)) {
      if (!translated.includes(source)) continue;
      translated = translated.split(`"${source}"`).join(`"${target}"`).split(`'${source}'`).join(`'${target}'`);
    }
    if (translated !== css) $(element).html(translated);
  });
}

function latinDigits(value = '') {
  return String(value).replace(/[٠-٩]/g, (digit) => arabicDigits.get(digit));
}

// WO: strip an embedded "الموقع:"/"المنظم:" label off a venue/organizer
// value that leaked it two different ways:
//  1. the raw Arabic text itself starts with the label (venue scraped
//     verbatim as "الموقع: X"); or
//  2. the label is baked into the exact-map's *resolved* value — the
//     reverse (en->ar) content-translation index records "الموقع: X" as the
//     recorded original English source for an Arabic venue string (e.g.
//     "متحف الأطفال" -> "الموقع: Children's Museum"), because the raw
//     source data itself carried a mislabeled bilingual venue before MT
//     ever ran. This is the dominant real-world case — the recurring-debt
//     report's top offenders (event-detail FAQ pages) all hit this path.
// Returns null when no label was found, so callers can fall back to their
// own exact[]/raw value handling for the common (unleaked) case.
function stripEmbeddedLabel(value) {
  const venueMatch = value.match(/^الموقع:\s*(.+)$/u);
  if (venueMatch) return `Venue: ${exact[venueMatch[1]] || venueMatch[1]}`;
  const organizerMatch = value.match(/^المنظم:\s*(.+)$/u);
  if (organizerMatch) return `Organizer: ${exact[organizerMatch[1]] || organizerMatch[1]}`;
  return null;
}

function translateText(value = '', depth = 0) {
  const leading = String(value).match(/^\s*/)?.[0] || '';
  const trailing = String(value).match(/\s*$/)?.[0] || '';
  let text = String(value).trim();
  if (!text) return value;
  // This site's trust marker joins two separate fixed labels in one node.
  if (depth < 3 && / · (?:آخر تحقق|آخر تحديث|آخر مزامنة):/u.test(text)) {
    return leading + text.split(' · ').map(part => translateText(part, depth + 1).trim()).join(' · ') + trailing;
  }
  const exactReview = reviewedLinesEn.get(normalizeContentText(text));
  const fixedLine = translateFixedLine(text, 'en', (body) => reviewedValueEn(body, 'en'));
  if (fixedLine !== null && exactReview && fixedLine === translateFixedLine(text, 'en')) return leading + exactReview + trailing;
  if (fixedLine !== null) return `${leading}${fixedLine}${trailing}`;
  if (isMalformedFixedRange(text, 'en')) {
    return exactReview ? leading + exactReview + trailing : value;
  }
  if (exact[text]) {
    const mapped = exact[text];
    // Content-cache "originals" can themselves be mixed-language (an Arabic
    // label glued to an English value, e.g. "المنظم: King Abdulaziz…").
    // Re-run such results through the pattern layer instead of shipping them.
    if (depth < 3 && mapped !== text && /[ء-ي]/u.test(mapped)) {
      return `${leading}${translateText(mapped, depth + 1).trim()}${trailing}`;
    }
    return `${leading}${mapped}${trailing}`;
  }
  if (hasProtectedArabicName(text)) return value;
  if (depth < 3 && text.startsWith('· ')) return `${leading}· ${translateText(text.slice(2), depth + 1).trim()}${trailing}`;
  if (text.includes('،')) {
    const parts = text.split('،').map((part) => part.trim());
    if (parts.every((part) => exact[part])) return `${leading}${parts.map((part) => exact[part]).join(', ')}${trailing}`;
  }
  text = latinDigits(text).replace(/[\u200e\u200f]/gu, '');
  if (depth < 3 && text.includes(' · ')) text = text.split(' · ').map((part) => translateText(part, depth + 1).trim() || part).join(' · ');
  if (depth < 3 && text.includes(' | ')) text = text.split(' | ').map((part) => translateText(part, depth + 1).trim() || part).join(' | ');
  for (const [pattern, target] of wordReplacementPatterns) text = text.replace(pattern, target);
  text = text
    .replaceAll(' بتوقيت الرياض', ' Riyadh time')
    .replace(/(\d{1,2}:\d{2})\s*ص(?![\u0600-\u06ff])/gu, '$1 AM')
    .replace(/(\d{1,2}:\d{2})\s*م(?![\u0600-\u06ff])/gu, '$1 PM');
  // WO: EN-rendered DATE/TIME strings must never carry an Arabic comma «،».
  // Patterns whose replacement composes a date/time value (durations,
  // "through"/"until"/"from...to" ranges, "last updated/synced" timestamps)
  // RETURN EARLY below and skip the final catch-all at the bottom of this
  // function (which only strips «،» when the WHOLE string has no Arabic
  // letters left — these composites still have Arabic letters in the
  // untranslated chrome half, e.g. "حتى", so the catch-all never runs for
  // them). Mark those entries with a trailing `true` (dateHandler) so the
  // loop below normalizes «،»→"," on just their output — content strings
  // that legitimately keep the Arabic comma (pending-MT prose) are untouched
  // since they don't carry this flag. See b-meta "through 01/08/2026، 6:00
  // PM" (PR #49 fixed the trust-tooltip case; this generalizes the class).
  const patterns = [
    [/^تصفح\s+(\d+)\s+فعالية$/u, 'Browse $1 events'],
    [/^خلال\s+(\d+)\s+أيام$/u, 'Within $1 days'],
    [/^(\d+)\s+فعالية من\s+(\d+)\s+مصدرًا مسجلًا · آخر مزامنة:\s*(.+)$/u, '$1 events from $2 registered sources · Last synced: $3', true],
    // WO-EN-shell-completion: the combined pattern above only ever sees the
    // FULL string when the ' · ' split earlier in this function doesn't
    // apply (depth >= 3) — the common case recurses into each half
    // separately (dist/index.html's homepage counter: "$1 فعالية من $2
    // مصدرًا مسجلًا" · "Last synced: ..."), and the first half alone never
    // matched any standalone pattern, leaking on the homepage. Same fix
    // shape as the "المصدر: ... · آخر تحقق: ..." / "آخر تحقق:" pair above.
    [/^(\d+)\s+فعالية من\s+(\d+)\s+مصدرًا مسجلًا$/u, '$1 events from $2 registered sources'],
    [/^(.+)\s+·\s+حتى\s+(.+)$/u, '$1 · through $2', true],
    [/^يبدأ بعد\s+(.+)$/u, 'Starts in $1'],
    [/^ينتهي بعد\s+(.+)$/u, 'Ends in $1'],
    [/^نافذة البرنامج مفتوحة، ينتهي بعد\s+(.+)$/u, 'Program window is open · ends in $1'],
    [/^(\d+)\s*يوم(?:\s+(\d+)\s*س(?:اعة)?)?$/u, (_, days, hours) => `${days} day${days === '1' ? '' : 's'}${hours ? ` ${hours} hr` : ''}`],
    [/^(\d+)\s*ساعة$/u, '$1 hr'],
    [/^(\d+)\s*دقيقة$/u, '$1 min'],
    [/^(\d+)\s*فعالية$/u, '$1 events'],
    [/^(\d+)\s*فعاليات$/u, '$1 events'],
    [/^عرض الفعالية رقم\s*(\d+)$/u, 'Show event $1'],
    [/^(\d+)\s*جلسة في الجدول$/u, '$1 sessions in the schedule'],
    [/^(\d+)\s*جلسات في الجدول$/u, '$1 sessions in the schedule'],
    [/^·\s*فعالية$/u, '· event'],
    // WO: the trust span title is "المصدر: X · آخر تحقق: DATE". Because the
    // ' · ' split above recurses into each half separately, this combined
    // pattern only ever sees the full string when the split doesn't apply
    // (e.g. depth >= 3); the standalone "آخر تحقق:" pattern right after it
    // is what actually fires for the common case, matching the split-off
    // second half the same way "آخر تحديث:"/"آخر مزامنة:" already do below.
    // Keep both: the combined one is the more specific, correct-in-principle
    // pin, and the standalone one is required for the fix to take effect.
    [/^المصدر:\s*(.+?)\s*·\s*آخر تحقق:\s*(.+)$/u, (_, source, ts) => `Source: ${exact[source] || source} · Last verified: ${ts.replaceAll('،', ',')}`],
    [/^المصدر:\s*(.+)$/u, 'Source: $1'],
    [/^المدينة:\s*(.+)$/u, 'City: $1'],
    [/^آخر تحديث:\s*(.+)$/u, 'Last updated: $1', true],
    [/^آخر مزامنة:\s*(.+)$/u, 'Last synced: $1', true],
    [/^آخر تحقق:\s*(.+)$/u, (_, rest) => `Last verified: ${(exact[rest] || rest).replaceAll('،', ',')}`],
    [/^يعرض\s+(\d+)\s+من\s+(\d+)\s+نتيجة مطابقة، من أصل\s+(\d+)\s+فعالية في الكتالوج$/u, 'Showing $1 of $2 matching results from $3 catalog events'],
    [/^عرض المزيد\s*\((\d+)\)$/u, 'Show more ($1)'],
    [/^مستمرة حتى\s+(.+)$/u, 'Ongoing until $1', true],
    [/^تبدأ\s+(\d{1,2}\s+\w+.*)$/u, 'Starts $1', true],
    [/^من\s+(\d[^ء-ي]*?)\s+إلى\s+(\d[^ء-ي]*)$/u, 'From $1 to $2', true],
    [/^الوقت:\s*(.+)$/u, (_, rest) => `Time: ${translateText(rest).trim()}`],
    [/^الفعالية:\s*(.+)$/u, 'Event: $1'],
    [/^([\d:T+.Z\-]+)\s+إلى\s+([\d:T+.Z\-]+)$/u, '$1 to $2'],
    [/^تبدأ\s+(\d[^ء-ي]*?)\s+إلى\s+(\d[^ء-ي]*?)\s+لمدة\s+(\d+)\s+ساعات$/u, 'Starts $1 to $2, duration $3 hours', true],
    [/^المنظم:\s*(.+)$/u, 'Organizer: $1'],
    [/^الموقع:\s*(.+)$/u, 'Venue: $1'],
    // WO-EN-shell-completion: dist/event.html's operational-update log
    // composes "{date} | {team} | تحقق: {source}" as ONE DOM text node (the
    // ' | ' split above recurses into each half, so this third segment
    // reaches translateText() on its own) — the runtimeLiteralMap 'تحقق: '
    // entry only covers the <script>-literal path (rewriteRuntimeLiterals),
    // never translateText()'s own pattern list, so DOM occurrences of this
    // label needed their own pattern here.
    [/^تحقق:\s*(.+)$/u, 'Verified: $1'],
    [/^المكان:\s*(.+)$/u, 'Venue: $1'],
    [/^التاريخ:\s*(.+)$/u, (_, rest) => `Date: ${translateText(rest).trim()}`],
    [/^النافذة الزمنية:\s*(.+)$/u, (_, rest) => `Time window: ${translateText(rest).trim()}`],
    // WO: distinct chrome label from "النافذة الزمنية:" above (event.html's
    // progress strip) — "X - Y" hyphen range, not "من X إلى Y"; found via the
    // Item A dist/en «،» sweep (b-meta-style leak: "Event window: 10/07/2026،
    // 9:00 AM - 10/07/2026، 2:00 PM"). dateHandler: the captured range still
    // carries Arabic letters at this point only via the prefix, which this
    // pattern replaces, so the bottom-of-function catch-all never runs.
    [/^نافذة الفعالية:\s*(.+)$/u, 'Event window: $1', true],
    [/^(\d{1,2} \w+ \d{4}) في (\d{1,2}:\d{2} [AP]M) إلى (\d{1,2} \w+ \d{4}) في (\d{1,2}:\d{2} [AP]M)$/u, '$1 at $2 to $3 at $4'],
    [/^(\d+)\s*جلسة$/u, '$1 sessions'],
    [/^(\d+)\s*جلسات$/u, '$1 sessions'],
    [/^(\d+)\s*قاعات$/u, '$1 rooms'],
    [/^(\d+)\s*قاعة$/u, '$1 rooms'],
    [/^(\d+)\s*مسارات$/u, '$1 tracks'],
    [/^(\d+)\s*مسار$/u, '$1 tracks'],
    [/^(.+) - EventLive (JSON|ICS)$/u, (_, title, kind) => `${exact[title] || title} - EventLive ${kind}`],
    [/^غلاف EventLive لفعالية\s+(.+)$/u, (_, title) => `EventLive cover for ${exact[title] || title}`],
    [/^متى تبدأ\s+(.+)؟$/u, (_, title) => `When does ${exact[title] || title} start?`],
    [/^أين تقام\s+(.+)؟$/u, (_, title) => `Where does ${exact[title] || title} take place?`],
    // WO: place parts can themselves carry an embedded "الموقع:"/"المنظم:" label
    // that a plain exact[part] || part lookup never catches, leaving Arabic
    // chrome stuck to an otherwise-translated sentence — see
    // stripEmbeddedLabel() above for the two distinct sources of the leak.
    // Same prefix-strip idiom as the standalone "الموقع:"/"المنظم:" patterns
    // above; deliberately not a recursive translateText() call per the WO
    // note against unbounded recursion here — a targeted prefix check on
    // both the raw part and its exact-map resolution is simpler and safe.
    [/^تقام الفعالية في\s+(.+)\.$/u, (_, place) => `The event takes place in ${place.split('، ').map((part) => {
      const fromRaw = stripEmbeddedLabel(part);
      if (fromRaw) return fromRaw;
      const mapped = exact[part];
      if (mapped) return stripEmbeddedLabel(mapped) || mapped;
      return part;
    }).join(', ')}.`],
    [/^تعتمد EventLive على\s+(.+)\s+أو رابط دليل ظاهر في صفحة الفعالية، مع إبقاء رابط المصدر للمراجعة\.$/u, (_, source) => `EventLive relies on ${exact[source] || source} or a directory link visible on the event page, and keeps the source link for review.`],
    [/^فتح\s+(.+)$/u, (_, target) => `Open ${exact[target] || target}`],
    // WO-EN-surface: the facet-page subscription heading is composed at
    // build time as `تابع ${title}` (see renderFacetPage() in
    // generate-site.mjs) — the combined string ("تابع فعاليات اليوم" /
    // "... هذا الأسبوع" / "... هذا الشهر") never appears verbatim in any
    // generator source, so a plain exact-map entry can never match it. A
    // pattern that re-looks-up the already-translated title is required.
    [/^تابع\s+(.+)$/u, (_, target) => `Follow ${exact[target] || target}`],
    // WO-EN-shell-completion: bare "N من N" progress/pagination counters
    // (e.g. dist/event.html's "2 من 4" session-alert index) — a general
    // pattern instead of a one-off exact-map entry since this composition
    // recurs wherever a build-time counter is rendered without its own
    // translatable sentence.
    [/^(\d+)\s+من\s+(\d+)$/u, '$1 of $2']
  ];
  for (const [pattern, replacement, dateHandler] of patterns) {
    if (pattern.test(text)) {
      const replaced = text.replace(pattern, replacement);
      return `${leading}${dateHandler ? replaced.replaceAll('،', ',') : replaced}${trailing}`;
    }
  }
  // Test for Arabic LETTERS, not the whole Arabic block: '،' itself lives in
  // that block, so the old check left "Thursday، 23 July" carrying an Arabic
  // comma forever on otherwise fully translated dates.
  if (!/[\u0621-\u064a]/u.test(text)) text = text.replaceAll('،', ',').replaceAll('؟', '?').replaceAll('؛', ';');
  return `${leading}${text}${trailing}`;
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function englishEventSummary(event = {}, title = '', city = '') {
  const eventTitle = title || event.title_en || event.title || 'this event';
  const eventCity = exact[city] || event.city || city || 'Saudi Arabia';
  return `Official listing for ${eventTitle} in ${eventCity}. View verified timing, venue, directions, attendance details, and source information on EventLive.`;
}

const guideContent = {
  'guide-live-events-saudi.html': {
    title: 'How to use EventLive during an event',
    intro: 'A practical guide to checking what is live now, what starts next, how much time remains, and where to go.',
    sections: [
      ['Before you leave', 'Open the event page, confirm the official start time, venue, directions, and any registration requirement. Save the event for quick access.'],
      ['During attendance', 'Use the live status and agenda to identify the current session, next session, room, and operational updates.'],
      ['After the event', 'The page remains available as a verified historical record with its dates, venue, source, and published agenda.']
    ]
  },
  'guide-event-sources-methodology.html': {
    title: 'Event source and verification methodology',
    intro: 'How EventLive separates discovery leads from evidence and public publication.',
    sections: [
      ['Discovery', 'Marketplaces and aggregators may help identify an event, but they do not automatically qualify it for publication.'],
      ['Verification', 'Official government, organizer, venue, university, or approved partner evidence must confirm the event identity, time, and location.'],
      ['Publication', 'Automated checks validate required fields, prevent duplicates, preserve provenance, and record the latest verification time.']
    ]
  },
  'guide-organizers-live-schedule.html': {
    title: 'Organizer guide to live event schedules',
    intro: 'Turn an approved event program into a visitor-facing live reference.',
    sections: [
      ['Required inputs', 'Event identity, official source, start and end times, venue, rooms, sessions, speakers, and registration links where available.'],
      ['Visitor output', 'A mobile event page, live now-and-next agenda, directions, calendar files, QR access, and printable views.'],
      ['Event-day updates', 'Room changes, delays, entry instructions, and session updates are shown with clear timestamps and source ownership.']
    ]
  },
  'guide-saudi-events-data.html': {
    title: 'Saudi events data guide',
    intro: 'The structured fields EventLive uses to make event information useful, searchable, and verifiable.',
    sections: [
      ['Stable identity', 'Each event has a stable identifier, source identity, organizer, city, venue, and canonical page.'],
      ['Time model', 'All event and session times are stored as explicit timestamps in the Asia/Riyadh operating context.'],
      ['Provenance', 'Source links, confidence, verification status, update time, and publication decisions remain attached to every record.']
    ]
  },
  'guide-riyadh-events-live.html': {
    title: 'Live Riyadh events guide',
    intro: 'Find Riyadh conferences, exhibitions, workshops, training programs, entertainment, and public events by verified time and source.',
    sections: [
      ['Today and soon', 'Start with the Today and This Week views for the most time-sensitive results.'],
      ['Event details', 'Confirm the venue, official timing, directions, registration, and live agenda before traveling.'],
      ['Saved events', 'Save events to build a personal attendance list that remains available on your device.']
    ]
  },
  'guide-online-tech-courses-saudi.html': {
    title: 'Online technology courses in Saudi Arabia',
    intro: 'A source-aware guide to bootcamps, online courses, application windows, and technical training programs.',
    sections: [
      ['Program type', 'EventLive distinguishes a course or application window from a momentary live event.'],
      ['What to verify', 'Check eligibility, registration deadline, delivery mode, provider, duration, and official application link.'],
      ['Trusted providers', 'Official academies, government programs, universities, and verified training providers receive the strongest trust level.']
    ]
  },
  'guide-summer-events-saudi.html': {
    title: 'Saudi summer events guide',
    intro: 'Discover verified seasonal events across Saudi regions without losing the exact city, date, venue, or source.',
    sections: [
      ['Regional discovery', 'Browse by city and region to find festivals, family activities, cultural programs, and summer experiences.'],
      ['Time accuracy', 'Long-running seasons and individual sessions are modeled separately so countdowns remain meaningful.'],
      ['Before attending', 'Confirm operating dates, daily times, ticket requirements, age policies, and directions from the event page.']
    ]
  },
  'guide-ended-events-value.html': {
    title: 'Why EventLive preserves past events',
    intro: 'Past events remain normal event pages rather than being moved into a disconnected archive.',
    sections: [
      ['Visitor value', 'People can confirm when and where an event happened and revisit its published agenda.'],
      ['Search value', 'Stable historical pages build a useful Saudi event record for search engines and AI systems.'],
      ['Organizer value', 'Historical schedules support future planning, attendance analysis, and program comparisons.']
    ]
  }
};

function guideMarkup(config) {
  return `<section class="section"><div class="wrap"><div class="facet-focus facet-primary i18n-content-hero"><span class="eyebrow">EventLive Guide</span><h1>${escapeHtml(config.title)}</h1><p class="lead">${escapeHtml(config.intro)}</p></div><div class="grid">${config.sections.map(([title, body]) => `<article class="card"><div class="card-body"><h2 class="title">${escapeHtml(title)}</h2><p>${escapeHtml(body)}</p></div></article>`).join('')}</div><div class="event-quick-actions"><a class="cta" href="./events.html">Browse all events</a><a class="cta" href="./today-events.html">Today's events</a></div></div></section>`;
}

function organizersMarkup() {
  const sections = [
    ['What we receive', 'An official program file, verified web page, PDF, CSV, or structured schedule with clear source ownership.'],
    ['What visitors receive', 'A mobile live schedule showing what is happening now, what comes next, the room, directions, and important updates.'],
    ['Publication workflow', 'We normalize the data, verify dates and sources, prevent duplicates, generate the event page, and run release gates before publishing.'],
    ['Event-day operations', 'Room changes, delays, entry instructions, and agenda updates can be published with a clear timestamp and responsible source.'],
    ['Trust requirements', 'Public events require official evidence. Discovery listings are never presented as verified organizer information without confirmation.'],
    ['Delivery package', 'Event page, live agenda, QR code, calendar file, sharing link, print view, and structured data for technical teams.']
  ];
  return `<section class="section"><div class="wrap"><div class="facet-focus facet-primary i18n-content-hero"><span class="eyebrow">For organizers</span><h1>Make your event clear at the moment of attendance</h1><p class="lead">EventLive turns an approved event program into a dependable live reference for visitors across mobile devices, venue screens, QR access, and search.</p><div class="event-quick-actions"><a class="cta" href="./organizer-intake.html">Submit event information</a><a class="cta" href="./today.html">View the visitor experience</a></div></div><div class="grid">${sections.map(([title, body]) => `<article class="card"><div class="card-body"><h2 class="title">${title}</h2><p>${body}</p></div></article>`).join('')}</div></div></section>`;
}

function aboutMarkup() {
  const sections = [
    ['What EventLive provides', 'EventLive is not a ticket marketplace or a directory of links. Its core value is attendance truth at the right moment: countdowns, live status, sessions, venue, directions, and the source page.'],
    ['How trust is protected', 'Every public event includes inspectable source evidence. Discovery leads do not automatically become published facts, and unknown details are never presented as confirmed.'],
    ['How information stays fresh', 'An automated cycle runs every six hours to collect changes, prevent duplicates, validate time and city, rebuild Arabic and English pages, and publish only after quality checks pass.'],
    ['Operator and contact', 'EventLive is operated by Elixar. Send official event programs to hello@eventme.live.']
  ];
  return `<nav class="breadcrumbs wrap" aria-label="Breadcrumb"><a href="./">EventLive</a><span>/</span><strong>About</strong></nav><section class="hero"><div class="wrap"><span class="eyebrow"><span class="live-dot"></span>Live attendance reference</span><h1>About EventLive</h1><p class="lead">We are building a Saudi reference that helps visitors before and during an event: when it starts, what is live now, what comes next, where to go, and which source confirms the information.</p></div></section><section class="section"><div class="wrap grid">${sections.map(([title, body]) => `<article class="activation-card"><h2>${title}</h2><p>${body}</p></article>`).join('')}</div></section><section class="section"><div class="wrap"><article class="readiness"><h2>Start with your need</h2><p>Browse events, start from your city, or submit an official event program for a visitor-facing live page and schedule.</p><div class="activation-actions"><a class="cta" href="./events.html">Browse events</a><a class="cta" href="./cities.html">Choose a city</a><a class="cta" href="./organizers.html">For organizers</a><a class="cta" href="./guides.html">Guides</a></div></article></div></section>`;
}

function faqMarkup() {
  const faqs = [
    ['What is EventLive?', 'EventLive is a live reference for events across Saudi Arabia, focused on verified timing, venue, source, directions, and event-day usefulness.'],
    ['Is EventLive a ticket marketplace?', 'No. EventLive may link to an official registration or ticket page, but its primary role is trusted event information and live schedules.'],
    ['Does EventLive publish every listing it discovers?', 'No. Discovery sources create leads. Public publication requires official, organizer, venue, university, government, or approved partner evidence.'],
    ['Why are past events still visible?', 'Past events remain as normal historical records, preserving their dates, location, source, and published agenda.'],
    ['How often is event information refreshed?', 'The automated source pipeline runs every six hours and republishes the site after validation and trust gates pass.']
  ];
  return `<section class="section"><div class="wrap"><div class="facet-focus facet-primary i18n-content-hero"><span class="eyebrow">Quick guide</span><h1>Saudi events FAQ</h1><p class="lead">Straight answers about discovery, verification, live schedules, historical events, and EventLive's role.</p></div><div class="grid">${faqs.map(([question, answer]) => `<article class="card"><div class="card-body"><h2 class="title">${question}</h2><p>${answer}</p></div></article>`).join('')}</div><div class="event-quick-actions"><a class="cta" href="./events.html">Browse all events</a><a class="cta" href="./guide-event-sources-methodology.html">Read the source methodology</a></div></div></section>`;
}

// The Arabic hub owns the ordering and membership of its discovery cards.
// Read that section before generic translation so the authored SEO dictionary
// sees the complete source sentence. Never copy source markup into EN.
function englishGuideDiscovery($) {
  const source = $('main > #seo-intent-pages').first();
  if (!source.length) return { html: '', links: new Set() };

  const links = new Set();
  const cards = [];
  const cleanEnglish = (text) => typeof text === 'string' && text.trim() && !/[\p{Script=Arabic}]/u.test(text);
  source.find('article').each((_, element) => {
    const card = $(element);
    const href = card.find('h3 a').first().attr('href') || '';
    const arTitle = normalizeContentText(card.find('h3 a').first().text());
    const arBody = normalizeContentText(card.find('.card-body > p').first().text());
    if (!/^\.\/[a-z0-9]+(?:-[a-z0-9]+)*\.html$/u.test(href) || links.has(href) || ownerOnly.has(href.slice(2))) return;
    const title = englishSeoTitle(arTitle, translateMetaText) || exact[arTitle];
    const body = englishSeoDescription(arBody, translateMetaText) || exact[arBody];
    if (!cleanEnglish(title) || !cleanEnglish(body)) {
      console.warn(`English guide discovery copy requires review: ${href}`);
      return;
    }
    links.add(href);
    cards.push(`<article class="event-card"><div class="card-body"><h3><a href="${escapeHtml(href)}">${escapeHtml(title)}</a></h3><p>${escapeHtml(body)}</p><div class="card-foot"><a class="btn-sm primary" href="${escapeHtml(href)}" aria-label="Open ${escapeHtml(title)}">Open page</a></div></div></article>`);
  });
  const html = cards.length
    ? `<section class="section" id="seo-intent-pages"><div class="wrap"><h2>Find events quickly</h2><p class="lead">Browse event lists by date, city, or category.</p><div class="grid">${cards.join('')}</div></div></section>`
    : '';
  return { html, links };
}

function guidesIndexMarkup(discovery) {
  const guides = [
    ['guide-live-events-saudi.html', 'Using EventLive during an event', 'A visitor-first walkthrough of live status, countdowns, agendas, venues, and directions.'],
    ['guide-event-sources-methodology.html', 'Source and verification methodology', 'How discovery, official evidence, trust gates, deduplication, and publication work.'],
    ['guide-organizers-live-schedule.html', 'Live schedules for organizers', 'The inputs, visitor outputs, and event-day update workflow for a dependable live program.'],
    ['guide-saudi-events-data.html', 'Saudi events data guide', 'The identity, time, place, provenance, and trust fields behind every EventLive record.'],
    ['guide-riyadh-events-live.html', 'Live Riyadh events', 'How to find relevant Riyadh events by verified time, venue, category, and source.'],
    ['guide-online-tech-courses-saudi.html', 'Online technology courses', 'Find application windows, bootcamps, courses, eligibility, and official registration links.'],
    ['guide-summer-events-saudi.html', 'Saudi summer events', 'Browse seasonal activity by region while preserving exact dates, city, venue, and source.'],
    ['guide-ended-events-value.html', 'The value of past events', 'Why completed events remain normal, useful pages for visitors, organizers, search, and analysis.'],
    ['saudi-events-faq.html', 'Saudi events FAQ', 'Clear answers about EventLive, verification, tickets, historical records, and update frequency.']
  ];
  const primary = guides.filter(([href]) => !discovery.links.has(`./${href}`));
  return `<section class="section"><div class="wrap"><div class="facet-focus facet-primary i18n-content-hero"><span class="eyebrow">EventLive Knowledge Center</span><h1>Practical guides for Saudi events</h1><p class="lead">Use these guides to make a faster attendance decision, understand how event information is verified, and turn an organizer program into a useful live visitor experience.</p></div><div class="grid">${primary.map(([href, title, body]) => `<article class="card"><div class="card-body"><h2 class="title">${title}</h2><p>${body}</p><a class="cta" href="./${href}">Read guide</a></div></article>`).join('')}</div><div class="event-quick-actions"><a class="cta" href="./events.html">Browse all events</a><a class="cta" href="./today.html">Attendance view</a><a class="cta" href="./organizers.html">For organizers</a></div></div></section>${discovery.html}`;
}

function insightsMarkup() {
  const insightsPath = path.join(distDir, 'saudi-events-insights.json');
  if (!fs.existsSync(insightsPath)) return '';
  const insights = JSON.parse(fs.readFileSync(insightsPath, 'utf8'));
  const metrics = [
    ['Active events', insights.totals.active_events],
    ['Starting within 7 days', insights.totals.starts_next_7_days],
    ['Active cities', insights.totals.active_cities],
    ['Live schedules', insights.totals.live_ready]
  ];
  const completeness = [
    ['Linked source evidence', insights.completeness.source_evidence],
    ['Source image', insights.completeness.source_images],
    ['Detailed description', insights.completeness.long_descriptions],
    ['Verifiable place', insights.completeness.verified_places],
    ['Live schedule', insights.completeness.live_schedules]
  ];
  const table = (headers, rows) => `<div class="table-wrap"><table><thead><tr>${headers.map((header) => `<th>${header}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
  return `<section class="hero"><div class="wrap"><span class="eyebrow"><span class="live-dot"></span>Updated with every release</span><h1>Saudi events pulse</h1><p class="lead">A measurable view of what is available now: how many events are active, where they are concentrated, and how much attendance-ready information each public record contains.</p><p class="muted">Last updated: ${escapeHtml(insights.generated_at)} · Asia/Riyadh</p></div></section>
  <section class="section"><div class="wrap"><div class="insight-metrics">${metrics.map(([label, value]) => `<div class="insight-metric"><span>${label}</span><b>${value}</b></div>`).join('')}</div></div></section>
  <section class="section"><div class="wrap insight-split"><div><h2>Most active cities</h2>${table(['City', 'Active events', 'Live schedules'], insights.top_cities.map((row) => `<tr><td><a href="${escapeHtml(row.url)}">${escapeHtml(exact[row.label] || row.label)}</a></td><td>${row.count}</td><td>${row.live_ready}</td></tr>`))}</div><div><h2>Most active categories</h2>${table(['Category', 'Active events', 'Live schedules'], insights.top_categories.map((row) => `<tr><td><a href="${escapeHtml(row.url)}">${escapeHtml(exact[row.label] || row.label)}</a></td><td>${row.count}</td><td>${row.live_ready}</td></tr>`))}</div></div></section>
  <section class="section"><div class="wrap"><h2>What visitors find in active records</h2><p class="lead">These are descriptive percentages calculated from fields that are actually public. They are not marketing scores and no missing value is inferred.</p>${table(['Information', 'Coverage', 'Active records'], completeness.map(([label, value]) => `<tr><td>${label}</td><td><strong>${value.percent}%</strong><div class="meter" aria-label="${label}: ${value.percent}%"><span style="width:${value.percent}%"></span></div></td><td>${value.count} of ${insights.totals.active_events}</td></tr>`))}</div></section>
  <section class="section"><div class="wrap"><div class="insight-note"><h2>How these numbers are calculated</h2><p>Counts come directly from EventLive public pages at build time. Active includes upcoming, ongoing, and live records. Completed events remain normal historical pages with their original dates. Internal candidates and blocked records are excluded.</p><p><a href="/saudi-events-insights.json">Open the JSON dataset</a> · <a href="./events.html">Browse all events</a></p></div></div></section>`;
}

function localizedEndIsUnknown(event) {
  return event.end_precision === 'unknown' || event.date_precision === 'explicit-start-only' || event.time_precision === 'exact-start-unknown-end';
}

function formatEnglishEventDate(event, value = event.starts_at) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Riyadh', day: '2-digit', month: '2-digit', year: 'numeric',
    ...((hasSourcedClock(event) || (value === event.starts_at && event.time_precision === 'exact-start-unknown-end')) ? { hour: 'numeric', minute: '2-digit', hour12: true } : {})
  }).format(date);
}

// The event FAQ is template chrome with embedded content (title, dates,
// venue, source). The generic text-node dictionary can never match these
// composites, so rebuild them deterministically from catalog data — the
// title itself stays whatever the autonomous content pipeline has produced.
function englishEventFaq(event) {
  const title = event.title_en || event.title || 'this event';
  const city = englishIdentity(event.city, 'City') || event.city_label || 'Saudi Arabia';
  // WO: this is the actual site of the recurring "الموقع:"/"المنظم:" chrome
  // leak (see stripEmbeddedLabel() doc comment) — this FAQ block is rebuilt
  // deterministically from catalog data AFTER the generic translateText()
  // pass runs, so a fix scoped only to the "تقام الفعالية في" pattern above
  // never reaches these pages; the venue value must be repaired here too.
  const venue = englishIdentity(event.venue, 'Venue', true);
  const sourceLabel = englishIdentity(event.source_label, 'Source') || englishIdentity(event.organizer, 'Organizer') || 'the official source';
  const online = event.attendance_mode === 'online';
  return [
    {
      question: `When does ${title} start?`,
      answer: localizedEndIsUnknown(event)
        ? `${title} starts on ${formatEnglishEventDate(event, event.starts_at)}, Saudi time. The end time has not been announced.`
        : `${title} starts on ${formatEnglishEventDate(event, event.starts_at)} and ends on ${formatEnglishEventDate(event, event.ends_at)}, Saudi time.`
    },
    {
      question: `Where does ${title} take place?`,
      answer: event.attendance_mode === 'unknown' && !venue ? 'The venue and attendance method have not been announced. Check the official source.' : online
        ? 'This is an online event or one joined through an attendance/registration link; EventLive shows the source link when available.'
        : venue === PUBLIC_VENUE_UNANNOUNCED.en
          ? 'The venue has not been announced.'
          : `The event takes place in ${city}${venue && venue !== city ? `, ${venue}` : ''}.`
    },
    {
      question: 'Is this information verified?',
      answer: `EventLive relies on ${sourceLabel} or a directory link visible on the event page, and keeps the source link for review.`
    },
    {
      question: 'Is a live schedule available?',
      answer: event.live_schedule_ready
        ? (Number(event.official_sessions_count) === 1
          ? 'This is a single session. Its published time is shown on this page.'
          : 'Yes. This page shows a live schedule or sessions you can follow in real time.')
        : 'This page shows the main attendance window. A detailed agenda is added when the official source provides one.'
    }
  ];
}

function rebuildEnglishEventFaq($, event) {
  const items = englishEventFaq(event);
  $('.event-faq .program-check').each((index, block) => {
    const item = items[index];
    if (!item) return;
    $(block).find('b').first().text(item.question);
    $(block).find('p').first().text(item.answer);
  });
  $('script[type="application/ld+json"]').each((_, element) => {
    try {
      const value = JSON.parse($(element).html() || '{}');
      if (value?.['@type'] !== 'FAQPage') return;
      value.mainEntity = items.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer }
      }));
      value.inLanguage = 'en-SA';
      $(element).html(JSON.stringify(value));
    } catch {
      // translateJsonLd owns malformed JSON-LD handling.
    }
  });
}

function localizeEnglishWeekend($) {
  const copy = weekendCopy.en;
  const faq = $('.event-faq');
  faq.find('.readiness > span').first().text(copy.faqIntro);
  faq.find('h2').first().text(copy.faqTitle);
  faq.find('.program-check').each((index, element) => {
    const [question, answer] = copy.faq[index];
    $(element).find('b').text(question);
    $(element).find('p').text(answer);
  });
  $('script[type="application/ld+json"]').each((_, element) => {
    const payload = JSON.parse($(element).html());
    if (payload['@type'] !== 'FAQPage') return;
    payload.inLanguage = 'en-SA';
    payload.mainEntity = copy.faq.map(([name, text]) => ({
      '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text }
    }));
    $(element).html(JSON.stringify(payload));
  });
  $('[data-weekend-range] > span').text(copy.range);
  $('[data-weekend-card-label]').text(copy.cardDays);
  $('[data-weekend-results-title]').text(copy.results);
  $('[data-weekend-filter-label]').text(copy.city);
  $('[data-weekend-empty]').text(copy.none);
  $('[data-weekend-stale]').text(copy.stale);
  $('[data-weekend-noscript]').text(copy.noScript);
  $('#weekend-city option[value=""]').text(copy.all);
}

function applyEnglishContentOverrides($, relativePath, guideDiscovery) {
  if (relativePath === 'organizers.html') $('main').html(organizersMarkup());
  else if (relativePath === 'about.html') $('main').html(aboutMarkup());
  else if (relativePath === 'saudi-events-faq.html') $('main').html(faqMarkup());
  else if (relativePath === 'guides.html') $('main').html(guidesIndexMarkup(guideDiscovery));
  else if (relativePath === 'saudi-events-insights.html') $('main').html(insightsMarkup());
  else if (guideContent[relativePath]) $('main').html(guideMarkup(guideContent[relativePath]));

  const event = eventByPath.get(relativePath);
  if (event) {
    // `content_translated` means the Arabic page is the translated one. Otherwise the source wrote in Arabic, and the
    // English page is the translation when the dictionary holds that text in English.
    const fromArabic = !event.content_translated && [event.description, event.summary, event.title]
      .some((value) => value && detectContentLang(value) === 'ar' && exact[normalizeContentText(value)]);
    $('[data-mt-note]').remove();
    if (fromArabic) {
      $('[data-section="source"] .readiness > p').last()
        .after('<p class="muted" data-mt-note>Machine translation: this page’s content is translated automatically from the source language and may contain errors — the original text is available via the official source link.</p>');
    }
    const summary = englishEventSummary(event);
    $('.hero .lead').first().text(summary);
    $('.card-body p, .readiness > p').filter((_, element) => /[\u0600-\u06ff]/.test($(element).text()) && $(element).text().trim().length > 90).text(summary);
    rebuildEnglishEventFaq($, event);
  }

  $('.card').each((_, card) => {
    const title = $(card).find('h2,h3,.title').first().text().trim();
    const href = String($(card).find('a[href*="events/"]').first().attr('href') || '')
      .replace(/^(?:\.\.\/)+|^\.\//, '')
      .split(/[?#]/)[0];
    const cardEvent = eventByPath.get(href);
    const city = cardEvent?.city_label
      || (cardEvent?.city ? String(cardEvent.city) : '')
      || $(card).find('a[href*="cities/"]').first().text().split(/[|·]/)[0].trim();
    $(card).find('p').filter((__, paragraph) => /[\u0600-\u06ff]/.test($(paragraph).text()) && $(paragraph).text().trim().length > 90).first().text(englishEventSummary({}, title, city));
  });
}

// City-profiles EN lane (EVENTME-CITY-PROFILES-BRIEF.md). translateVisibleText()
// already ran by the time this is called (see prepareEnglish below) and had
// no way to tell that #city-places' Arabic text is real bilingual content
// (data/city_places.json's own name_en/description_en/intro_en), not
// template chrome — it will have left it Arabic (no dictionary entry) or,
// worse, partially mistranslated it via pattern matching. Rather than patch
// individual text nodes after the fact, this fully REPLACES the section
// (and its JSON-LD) with the EN variant rendered straight from the same
// data file — the same "regenerate wholesale from source data" idiom
// applyEnglishContentOverrides() already uses for event hero/FAQ text
// (rebuildEnglishEventFaq()). That guarantees zero leftover Arabic in the
// section regardless of what translateVisibleText did to it, and ships
// genuinely bilingual-authored copy instead of a machine translation —
// per the task brief, this content is intentionally NOT routed through the
// MT queue/CONTENT_PROSE_FIELDS registry that event prose uses.
//
// Identification is structural, not text-based (Gate Governance rule #2):
// the city slug comes from the file path, and the JSON-LD blocks to replace
// are found by their `@id` suffix (#tourist-destination / #places-itemlist-),
// which survives translateJsonLd()'s pass untouched (it's a URL, not
// translatable prose).
function applyCityPlacesEnglishOverride($, relativePath) {
  // City slugs mirror the event catalog's city slugs, which include Arabic
  // filenames (the live site has cities/الافلاج.html) — the pattern must
  // cover that space or those EN pages silently keep their Arabic section.
  const match = relativePath.match(/^cities\/([a-z0-9؀-ۿ-]+)\.html$/u);
  if (!match) return;
  const cityEntry = cityPlacesMap.get(match[1]);
  const section = $('#city-places');
  if (!cityEntry) {
    // Data file has no entry for this city — the AR build never emitted a
    // section for it either (renderCityPlacesSection returns ''), so there
    // is nothing here to replace. Guard anyway: a stale/incremental EN
    // build must not carry forward a section that no longer has data.
    section.remove();
    return;
  }
  const enCanonical = `${siteUrl}/en/${relativePath}`;
  const sectionHtml = renderCityPlacesSection(cityEntry, { lang: 'en' });
  if (section.length) section.replaceWith(sectionHtml);

  const jsonLdHtml = renderCityPlacesJsonLd(cityEntry, { lang: 'en', canonical: enCanonical });
  const innerDoc = load(jsonLdHtml, { decodeEntities: false });
  const newBlocks = innerDoc('script[type="application/ld+json"]').map((_, el) => innerDoc.html(el)).get();
  $('script[type="application/ld+json"]').each((_, element) => {
    let value;
    try {
      value = JSON.parse($(element).html() || '{}');
    } catch {
      return;
    }
    const id = String(value?.['@id'] || '');
    if (id.includes('#tourist-destination') || id.includes('#places-itemlist-')) $(element).remove();
  });
  if (newBlocks.length) $('head').append(newBlocks.join(''));
}

function localizeEnglishFooter($) {
  const footer = $('.footer').first();
  if (!footer.length) return;
  const container = footer.children('.wrap').first();
  if (!container.length) {
    footer.children('span').each((_, element) => {
      if (/[\u0600-\u06ff]/u.test($(element).text())) {
        $(element).text('eventme.live | A venue screen for entrances, reception desks, and halls');
      }
    });
    return;
  }
  const links = container.find('.footer-links').first().clone();
  container.empty().append('EventLive keeps eventme.live as its official domain and links every public event to its source whenever available.');
  if (links.length) container.append(links);
}

function publicPathsFromSitemap() {
  const xml = fs.readFileSync(path.join(distDir, 'sitemap.xml'), 'utf8');
  const paths = [];
  for (const match of xml.matchAll(/<loc>https:\/\/eventme\.live\/?([^<]*)<\/loc>/g)) {
    const relative = (decodeURIComponent(match[1] || 'index.html').replace(/^\/+/, '') || 'index.html').normalize('NFC');
    if (relative.endsWith('.html') && !relative.startsWith('en/') && !ownerOnly.has(relative)) paths.push(relative);
  }
  // Pages that exist but are deliberately not submitted for indexing still need
  // an English surface — the sitemap decides what is SUBMITTED, not what exists.
  // Without this, /en/categories/gaming-esports.html 404s while its Arabic twin
  // redirects fine, which is exactly what Search Console reported.
  //
  //  - duplicate event records (they canonicalise to their primary)
  //  - retired category slugs (redirect stubs)
  //  - renamed event slugs (redirect stubs, from the published-URL ledger)
  //  - public pages held out of the sitemap for noindex (venue display screen)
  for (const relative of [...NOINDEX_PUBLIC_PAGES, ...EVENT_ALIAS_PAGES, ...LEGACY_REDIRECT_PAGES, ...movedEventPages.keys()]) {
    if (resolveUnicodePath(relative)) paths.push(relative);
  }
  // A genuine hold has a dedicated noindex surface in both languages. Its
  // historical alias key must not re-introduce it through the fallback routes.
  const holds = new Set(heldEventSlugs(loadUrlLedger()).map(slug => `events/${slug}.html`));
  return [...new Set(paths)].filter(relativePath => !holds.has(relativePath));
}

function resolveUnicodePath(relativePath) {
  const direct = path.join(distDir, relativePath);
  if (fs.existsSync(direct)) return direct;
  const directory = path.dirname(direct);
  if (!fs.existsSync(directory)) return null;
  const target = path.basename(relativePath).normalize('NFC');
  const match = fs.readdirSync(directory).find((name) => name.normalize('NFC') === target);
  return match ? path.join(directory, match) : null;
}

function languageCss() {
  return `<style id="eventlive-i18n-css">
.language-switch{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:7px 11px;border:1px solid var(--line,#dfe6df);border-radius:8px;background:#fff;color:var(--ink,#10231d);font-weight:700;font-size:.86rem;text-decoration:none;white-space:nowrap}
.i18n-content-hero{margin-block-end:24px;padding:clamp(24px,5vw,52px)!important;border-radius:8px;background:#0b4738!important;color:#fff!important}
.i18n-content-hero h1,.i18n-content-hero .lead{color:#fff!important}.i18n-content-hero .eyebrow{color:#bfe8da!important}
html[lang^="en"] body{font-family:"IBM Plex Sans","IBM Plex Sans Arabic",Arial,sans-serif;letter-spacing:0}
html[lang^="en"] [lang="ar"]{font-family:"IBM Plex Sans Arabic",Tahoma,Arial,sans-serif}
@media(max-width:760px){.language-switch{min-width:44px;padding-inline:9px}.site-head .language-switch{order:1;width:44px;padding:0;font-size:0}.site-head .language-switch::after{content:attr(data-short-label);font-size:12px;font-weight:800;letter-spacing:0}}
</style>`;
}

function languageRuntime(locale) {
  return `<script id="eventlive-language-runtime">
(() => {
  const locale = ${JSON.stringify(locale)};
  const switcher = document.querySelector('.language-switch');
  if (switcher) {
    const target = new URL(switcher.getAttribute('href'), location.origin);
    target.search = location.search;
    target.hash = location.hash;
    switcher.href = target.pathname + target.search + target.hash;
    switcher.addEventListener('click', () => localStorage.setItem('eventlive-locale', switcher.hreflang || (locale === 'ar-SA' ? 'en-SA' : 'ar-SA')));
  }
  localStorage.setItem('eventlive-locale', locale);
})();
</script>`;
}

function alternateLinks(relativePath) {
  const arUrl = `${siteUrl}/${relativePath === 'index.html' ? '' : relativePath}`;
  const enUrl = `${siteUrl}/en/${relativePath === 'index.html' ? '' : relativePath}`;
  return { arUrl, enUrl };
}

// Every page whose slug was renamed while the event stayed published. Read from
// the ledger the Arabic build just wrote, so the two surfaces redirect to the
// same target without a second source of truth.
function movedEventStubPages() {
  const moved = new Map();
  try {
    const ledger = JSON.parse(fs.readFileSync(path.join(root, 'data', 'published_url_ledger.json'), 'utf8'));
    for (const [slug, entry] of Object.entries(ledger.events || {})) {
      if (entry?.moved_to) moved.set(`events/${slug}.html`.normalize('NFC'), `events/${entry.moved_to}.html`.normalize('NFC'));
    }
  } catch {
    // No ledger yet (fresh clone, first build): nothing has been renamed, so
    // there is nothing to mirror. Never fail localization over it.
  }
  return moved;
}

const movedEventPages = movedEventStubPages();

// A redirect stub canonicalises to another page, and Google ignores hreflang on
// a page that is not its own canonical. Declaring alternates between two stubs
// is noise at best; keep them as bare as enhanceSeoHead() writes them.
function isRedirectStubPath(relativePath) {
  const normalized = String(relativePath).normalize('NFC');
  return LEGACY_REDIRECT_PAGES.has(normalized) || movedEventPages.has(normalized);
}

// Both redirect stubs and duplicate records point to the canonical page
// in their own locale. The language switch still takes visitors to the
// exact translated route, even when its head omits hreflang.
function canonicalUrls(relativePath) {
  const normalized = String(relativePath).normalize('NFC');
  const target = canonicalEventPage(normalized)
    || movedEventPages.get(normalized)
    || legacyRedirectTarget(normalized);
  return alternateLinks(target || relativePath);
}

function injectLanguageSwitcher($, href, label, ariaLabel) {
  $('.language-switch').remove();
  const shortLabel = href.startsWith('/en') ? 'EN' : 'AR';
  const link = `<a class="language-switch" href="${href}" hreflang="${href.startsWith('/en') ? 'en-SA' : 'ar-SA'}" lang="${href.startsWith('/en') ? 'en' : 'ar'}" data-short-label="${shortLabel}" aria-label="${ariaLabel}">${label}</a>`;
  const target = $('.site-head .head-in, .topbar .nav, header .nav').first();
  if (target.length) target.append(link);
  else $('body').prepend(link);
}

function updateSeo($, relativePath, locale) {
  const { arUrl, enUrl } = alternateLinks(relativePath);
  const canonicalPair = canonicalUrls(relativePath);
  const canonical = locale === 'en-SA' ? canonicalPair.enUrl : canonicalPair.arUrl;
  $('link[rel="canonical"]').attr('href', canonical);
  $('link[rel="alternate"][hreflang]').remove();
  const isSelfCanonical = canonicalPair.arUrl === arUrl && canonicalPair.enUrl === enUrl;
  if (isSelfCanonical && !isRedirectStubPath(relativePath)) {
    $('head').append(`<link rel="alternate" hreflang="ar-SA" href="${arUrl}" />`);
    $('head').append(`<link rel="alternate" hreflang="en-SA" href="${enUrl}" />`);
    $('head').append(`<link rel="alternate" hreflang="x-default" href="${arUrl}" />`);
  }
  $('meta[property="og:url"]').attr('content', canonical);
  $('meta[property="og:locale"]').remove();
  $('head').append(`<meta property="og:locale" content="${locale === 'en-SA' ? 'en_SA' : 'ar_SA'}" />`);
  $('meta[property="og:locale:alternate"]').remove();
  $('head').append(`<meta property="og:locale:alternate" content="${locale === 'en-SA' ? 'ar_SA' : 'en_SA'}" />`);
}

function rootRelativeAsset(value, relativePath) {
  if (!value || /^(?:https?:|data:|#|\/)/i.test(value)) return value;
  const match = String(value).match(/^([^?#]*)([?#][\s\S]*)?$/);
  if (!match) return value;
  const pathname = path.posix.normalize(path.posix.join(path.posix.dirname(`/${relativePath}`), match[1]));
  return `${pathname}${match[2] || ''}`;
}

function rewriteEnglishAssetUrls($, relativePath) {
  $('link[rel="manifest"]').attr('href', '/en/manifest.webmanifest');
  $('[src],[href]').each((_, element) => {
    const attr = $(element).attr('src') ? 'src' : 'href';
    const value = $(element).attr(attr) || '';
    if (!value || /^(?:https?:|data:|#|\/)/i.test(value)) return;
    const clean = value.replace(/^(?:\.\.\/)+|^\.\//, '');
    if (/\.(?:ics|json|xml|txt|csv|pdf)(?:$|[#?])/i.test(value)) {
      $(element).attr(attr, rootRelativeAsset(value, relativePath));
      return;
    }
    if (attr === 'href' && ownerOnly.has(path.posix.basename(clean))) {
      $(element).attr(attr, rootRelativeAsset(value, relativePath));
      return;
    }
    if (/\.(?:css|js|png|jpe?g|webp|svg|ico|woff2?|webmanifest)$/i.test(clean) || clean.startsWith('assets/')) {
      $(element).attr(attr, rewriteCoverUrlForEnglish(`/${clean}`));
    }
  });
}

function translateAttributes($) {
  $('[placeholder],[aria-label],[title],[alt]').each((_, element) => {
    for (const attr of ['placeholder', 'aria-label', 'title', 'alt']) {
      const value = $(element).attr(attr);
      if (value && /[\u0600-\u06ff]/.test(value)) $(element).attr(attr, translateText(value));
    }
  });
}

function translateVisibleText($) {
  $('script,style,noscript').removeAttr('lang');
  $('body').find('*').addBack('body').contents().filter((_, node) => node.type === 'text').each((_, node) => {
    if ($(node).parent().is('script,style,noscript,.language-switch')) return; // keep the target-language endonym despite cache entries
    const source = $(node).text();
    if (!/[\u0600-\u06ff]/.test(source)) return;
    const translated = translateText(source);
    $(node).replaceWith(translated);
    if (/[\u0600-\u06ff]/.test(translated.trim())) {
      const parent = $(node.parent);
      if (parent.length && !parent.is('html,body,script,style')) parent.attr({ lang: 'ar', dir: 'auto' });
    }
  });
}

function rewriteRuntimeLiterals(source, relativePath) {
  let ast;
  try {
    ast = parse(source, { ecmaVersion: 'latest', sourceType: 'script', allowHashBang: true });
  } catch {
    return source;
  }
  const edits = [];
  const visit = (node) => {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'Literal' && typeof node.value === 'string' && /[\u0600-\u06ff]/u.test(node.value)) {
      const looksLikeRoute = /^(?:https?:|\.\.?\/)|\.(?:html|json|ics)(?:$|[#?])/i.test(node.value);
      if (looksLikeRoute && !/^https?:/i.test(node.value) && !/events-catalog\.json(?:$|[?#])/i.test(node.value) && /\.(?:ics|json|xml|txt|csv|pdf)(?:$|[#?])/i.test(node.value)) {
        const translated = rootRelativeAsset(node.value, relativePath);
        if (translated !== node.value) edits.push({ start: node.start, end: node.end, value: JSON.stringify(translated) });
      } else if (!looksLikeRoute) {
        const translated = runtimeLiteralMap[node.value] || exact[node.value] || translateText(node.value);
        if (translated !== node.value) edits.push({ start: node.start, end: node.end, value: JSON.stringify(translated) });
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (key === 'start' || key === 'end') continue;
      if (Array.isArray(value)) value.forEach(visit);
      else if (value && typeof value === 'object') visit(value);
    }
  };
  visit(ast);
  return edits.sort((a, b) => b.start - a.start).reduce((result, edit) => `${result.slice(0, edit.start)}${edit.value}${result.slice(edit.end)}`, source);
}

function translateRuntimeScripts($, relativePath) {
  // The English page shows the English fields. Drop the Arabic twin wherever an
  // English value exists so no Arabic template text rides along in the data block.
  $('script#sc-data').each((_, element) => {
    try {
      const extras = JSON.parse($(element).attr('data-en') || '[]');
      const rows = JSON.parse($(element).html() || '[]');
      rows.forEach((row, i) => {
        const en = extras[i] || {};
        // An unannounced venue has no English twin in the data: say so in English instead of shipping the Arabic placeholder.
        if (row.venue === PUBLIC_VENUE_UNANNOUNCED.ar) row.venue = PUBLIC_VENUE_UNANNOUNCED.en;
        for (const [ar, key] of [['city', 'cityEn'], ['category', 'categoryEn'], ['venue', 'venueEn']]) if (en[key]) row[ar] = '';
      });
      $(element).html(JSON.stringify(rows).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026'));
    } catch {}
  });
  $('script:not(#sc-data):not([src]):not([type="application/ld+json"])').each((_, element) => {
    let script = $(element).html() || '';
    const cacheKey = `${path.posix.dirname(relativePath)}\u0000${script}`;
    if (runtimeScriptCache.has(cacheKey)) {
      $(element).html(runtimeScriptCache.get(cacheKey));
      return;
    }
    const replaceAssignedJson = (pattern, transform) => {
      script = script.replace(pattern, (match, prefix, json, suffix) => {
        try {
          return `${prefix}${JSON.stringify(transform(JSON.parse(json)))}${suffix}`;
        } catch {
          return match;
        }
      });
    };
    replaceAssignedJson(/(var homeSearchCities\s*=\s*)(\[[^\n]*\])(;)/, (rows) => rows.map(([key, city]) => [key, exact[city] || city]));
    replaceAssignedJson(/(var ticker\s*=\s*)(\[[\s\S]*?\])(;)/, (rows) => rows.map((row) => ({ ...row, c: exact[row.c] || row.c })));
    replaceAssignedJson(/(const CITY_AR\s*=\s*)(\{[\s\S]*?\})(;)/, (cities) => {
      const localized = Object.fromEntries(Object.keys(cities).map((key) => [key, exact[cities[key]] || exact[key] || key]));
      const canonicalValues = new Set([...Object.keys(localized), ...Object.values(localized)]);
      for (const [source, target] of Object.entries(exact)) if (canonicalValues.has(target)) localized[source] = target;
      return localized;
    });
    replaceAssignedJson(/(const CATEGORY_AR\s*=\s*)(\{[\s\S]*?\})(;)/, (categories) => Object.fromEntries(Object.entries(categories).map(([key, value]) => [key, exact[value] || value])));
    // WO-EN-shell-completion: dist/screen.html's committed kiosk shell bakes
    // a build-time snapshot of today.json (see patchScreenPage() in
    // generate-site.mjs) directly into `const fallbackToday = {...}` as an
    // offline-first render fallback — the exact same "raw Arabic feed
    // shipped verbatim into an English page" root cause PR #58 already
    // fixed for the top-level today.json/today-events.json/etc. copies via
    // translateFeedNode() (see copyTopLevelFeeds() below), just baked into
    // an HTML shell instead of a standalone JSON file. Reuse the identical
    // field-aware translator (still exact[]-only for free-form prose,
    // pattern-layer only for the small controlled-vocabulary fields) so the
    // "المنظم:"/"الموقع:" embedded-label leak class is repaired here too.
    replaceAssignedJson(/(const fallbackToday\s*=\s*)(\{[\s\S]*?\})(;\s*\n\s*const controls\s*=)/, (data) => translateFeedNode(data, null));
    script = rewriteRuntimeLiterals(script, relativePath)
      .replaceAll("'ar-SA'", "'en-SA'")
      .replaceAll('"ar-SA"', '"en-SA"')
      .replaceAll("navigator.serviceWorker.register('./sw.js')", "navigator.serviceWorker.register('/sw.js', { scope: '/' })");
    runtimeScriptCache.set(cacheKey, script);
    $(element).html(script);
  });
}

function translateMetaText(value = '') {
  // WO: an exact-map hit can itself carry an embedded "الموقع:"/"المنظم:"
  // label (see stripEmbeddedLabel() doc comment) — an unconditional early
  // return here ships it raw into meta descriptions/keywords, bypassing the
  // pattern layer entirely. This is the same class of leak as fix #3, just
  // reached through the exact-map fast path instead of the pattern loop.
  if (exact[value]) return stripEmbeddedLabel(exact[value]) || exact[value];
  let translated = translateText(latinDigits(value));
  for (const [pattern, target] of wordReplacementPatterns) translated = translated.replace(pattern, target);
  return translated;
}

function englishUrl(value = '') {
  if (!String(value).startsWith(`${siteUrl}/`)) return value;
  try {
    const url = new URL(String(value));
    if (url.pathname === '/' || url.pathname.endsWith('.html')) {
      url.pathname = `/en${url.pathname}`.replace(/\/+/g, '/');
      return url.toString();
    }
  } catch {
    return value;
  }
  return value;
}

function localizeJsonLdValue(value, key = '') {
  if (Array.isArray(value)) return value.map((item) => localizeJsonLdValue(item));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([childKey, childValue]) => [childKey, localizeJsonLdValue(childValue, childKey)]));
  }
  if (typeof value !== 'string') return value;
  if (key === 'inLanguage') return 'en-SA';
  if (key === '@id' && /\/#(?:website|organization)$/.test(value)) return value;
  // Event.image (and any other JSON-LD field) can carry an absolute
  // generated-cover URL (see schemaImage in generate-site.mjs); swap it to
  // the EN variant before the generic englishUrl() pass below, which only
  // rewrites .html/root paths and would otherwise leave the AR-baked cover
  // URL untouched on English structured data.
  if (value.includes('assets/event-covers/')) return rewriteCoverUrlForEnglish(value);
  if (value.startsWith(`${siteUrl}/`)) return englishUrl(value);
  // WO: same leak class as translateMetaText() above — an exact-map hit for
  // a structured-data field (e.g. Event.location.name) can itself carry an
  // embedded "الموقع:"/"المنظم:" label; repair it before shipping.
  if (exact[value]) return stripEmbeddedLabel(exact[value]) || exact[value];
  if (key === 'url' || key === 'target' || key === '@id') return englishUrl(value);
  if (key === 'description') {
    const translated = translateMetaText(value);
    return /[\u0600-\u06ff]/u.test(translated)
      ? 'Verified event timing, venue, directions, live schedule, and official source information on EventLive Saudi Arabia.'
      : translated;
  }
  if (key === 'keywords') return value.split(', ').map((part) => translateMetaText(part)).join(', ');
  if (['name', 'headline', 'alternateName'].includes(key)) return translateMetaText(value);
  return value;
}

function translateJsonLd($) {
  $('script[type="application/ld+json"]').each((_, element) => {
    try {
      const value = JSON.parse($(element).html() || '{}');
      const localized = localizeJsonLdValue(value);
      if (localized?.['@type'] === 'WebSite') {
        localized['@id'] = `${siteUrl}/#website`;
        localized.url = `${siteUrl}/`;
        localized.inLanguage = ['ar-SA', 'en-SA'];
      }
      if (localized?.['@type'] === 'Organization') {
        localized['@id'] = `${siteUrl}/#organization`;
        localized.url = `${siteUrl}/`;
      }
      if (localized && typeof localized === 'object' && !Array.isArray(localized) && !localized.inLanguage) localized.inLanguage = 'en-SA';
      $(element).html(JSON.stringify(localized));
    } catch {
      // Existing validation owns malformed source JSON-LD; localization must not rewrite it blindly.
    }
  });
}

// Mirrors isNonPlaceCityLabel()/arabicPlacePhrase() in generate-site.mjs: the
// city slot sometimes holds a delivery mode, and "{title} in Online" is the
// English half of the same defect as "{title} \u0641\u064a \u0639\u0646 \u0628\u0639\u062f".
const NON_PLACE_CITY_LABELS_EN = /^(?:online|virtual|remote|\u0639\u0646 \u0628\u0639\u062f|\u0639\u0646 \u0628\u064f\u0639\u062f|\u0623\u0648\u0646\u0644\u0627\u064a\u0646|\u0627\u0648\u0646\u0644\u0627\u064a\u0646|\u0627\u0641\u062a\u0631\u0627\u0636\u064a|\u0627\u0641\u062a\u0631\u0627\u0636\u064a\u0629)$/i;

function englishPlacePhrase(city = '') {
  const label = String(city).trim();
  if (!label) return '';
  return NON_PLACE_CITY_LABELS_EN.test(label) ? 'online' : `in ${label}`;
}

// English counterpart of the Arabic event description built in
// renderEventDetail() (generate-site.mjs). Before this existed every one of
// the ~1,470 English event pages shipped the same boilerplate sentence, which
// is a duplicate-content signal on half the site and leaves Google nothing
// event-specific to use as a snippet.
function englishEventDescription(event, ended = eventHasEnded(event)) {
  // Match the visible heading's second-pass normalization of mixed-language
  // reverse-cache titles (e.g. an Arabic source label before an English name).
  const title = normalizeContentText(event.title_en || event.title);
  const city = englishIdentity(event.city, 'City') || event.city_label || 'Saudi Arabia';
  const venue = englishIdentity(event.venue, 'Venue');
  const starts = formatEnglishEventDate(event, event.starts_at);
  const ends = localizedEndIsUnknown(event) ? '' : formatEnglishEventDate(event, event.ends_at);
  const when = starts && ends ? ` from ${starts} to ${ends}` : (starts ? ` on ${starts}` : '');
  const where = venue === PUBLIC_VENUE_UNANNOUNCED.en
    ? ' The venue has not been announced.'
    : venue && venue !== city ? ` Venue: ${venue}.` : '';
  // Mirrors the Arabic side: a page about an event that already happened must
  // say so in the snippet. 72% of event pages are archives and none of them
  // admitted it (measured 2026-09-03).
  const lead = ended ? 'Past event. ' : '';
  const tail = ended
    ? 'Archived from the official source on EventLive.'
    : 'Check the official source and live schedule on EventLive.';
  return `${lead}${title} ${englishPlacePhrase(city)}${when}.${where} ${tail}`
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * True when the event has actually finished — its own window OR its last session,
 * whichever is later. Mirrors effectiveEventEnd() in generate-site.mjs.
 *
 * ends_at alone is not enough: 30 events carry a parent window months behind
 * their own schedule (chess-hub closes 2026-08-25 while 13 sessions run to
 * 2026-12-29), and reading it alone made the English title announce a live
 * recurring event as finished while the Arabic twin, already fixed, did not.
 * event.status is likewise derived from the stale window, so a future session
 * outranks it.
 */
export function eventHasEnded(event = {}, now = Date.now()) {
  const own = new Date(event?.ends_at || event?.starts_at || '').getTime();
  let latest = Number.isFinite(own) ? own : -Infinity;
  for (const session of Array.isArray(event?.sessions) ? event.sessions : []) {
    const at = new Date(session?.ends_at || session?.starts_at || '').getTime();
    if (Number.isFinite(at) && at > latest) latest = at;
  }
  if (!Number.isFinite(latest)) return false;
  // Match the runtime's precision verdict: unknown/defaulted end clocks stay
  // ongoing through the last Riyadh day; sourced clocks retain exact expiry.
  return getEventRuntime({ ...event, ends_at: new Date(latest).toISOString() }, now).status.key === 'ended';
}

/**
 * "December 2025" — the edition an archived page is about, so an English
 * searcher can tell which year's event this is without opening the page.
 */
function englishArchiveMonth(value) {
  const date = new Date(value || '');
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'Asia/Riyadh' }).format(date);
  } catch {
    return '';
  }
}

/**
 * Append the archive marker to an English event title. The Arabic title already
 * carries "— منتهية <شهر سنة>", but that composite has no dictionary entry, so
 * the English twin shipped a title that reads as a live event.
 */
export function englishEventTitle(rawTitle, event, arabicTitle = '') {
  // Derived from the ARABIC title, not re-decided here. The Arabic side already
  // resolves "has this finished?" against the event's own window AND its last
  // session (effectiveEventEnd in generate-site.mjs); the localiser's catalog view
  // has no sessions, so a second copy of the rule got 30 recurring events wrong —
  // announcing an event as finished in English while its Arabic twin, correctly,
  // did not. One source of truth, translated.
  const arabicMarker = String(arabicTitle || rawTitle || '').match(/—\s*منتهية\s*([^|]*)/u);
  const base = String(rawTitle || '')
    .replace(/—\s*منتهية[^|]*/u, '')
    .replace(/\s*\|\s*EventLive( Saudi Arabia)?\s*$/u, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!arabicMarker) return `${base} | EventLive Saudi Arabia`;
  const month = englishArchiveMonth(event?.ends_at || event?.starts_at);
  const marker = month ? `— Ended ${month}` : '— Ended';
  return `${base} ${marker} | EventLive Saudi Arabia`;
}

// A category redirect stub's Arabic title is "{label_ar} — EventLive", built by
// writeLegacyCategoryRedirectPages() from the taxonomy. No dictionary entry can
// match that composite, so rebuild it from the same taxonomy in English rather
// than shipping an Arabic <title> on an English URL.
function englishRedirectStubMeta(relativePath) {
  const normalized = String(relativePath).normalize('NFC');
  // A renamed event page: its Arabic stub says "انتقلت صفحة الفعالية".
  if (movedEventPages.has(normalized)) {
    return {
      title: 'This event page has moved — EventLive Saudi Arabia',
      description: 'The link for this event changed on EventLive. Its current page carries the same event with the same time, venue, and source.'
    };
  }
  const target = legacyRedirectTarget(normalized);
  const match = target.match(/^categories\/(.+)\.html$/u);
  if (match) {
    const category = categoryDefinitionByKey(match[1]);
    if (!category?.label_en) return null;
    return {
      title: `${category.label_en} — EventLive Saudi Arabia`,
      description: `This category was merged into ${category.label_en} on EventLive. Follow the current page for ${category.label_en} events across Saudi Arabia.`
    };
  }
  // A dist-root redirect stub (LEGACY_TOP_LEVEL_REDIRECTS): same reasoning —
  // the Arabic stub's body text has no dictionary entry, so author the EN
  // <title>/<meta> directly instead of leaving the translator's fallback.
  const label = LEGACY_TOP_LEVEL_REDIRECT_LABELS_EN.get(normalized);
  if (!label) return null;
  return {
    title: `${label} — EventLive Saudi Arabia`,
    description: `This page now lives at its live, continuously updated version on EventLive Saudi Arabia.`
  };
}

function englishMeta($, relativePath) {
  const originalTitle = $('title').text().trim();
  const originalDescription = $('meta[name="description"]').attr('content') || '';

  const stubMeta = englishRedirectStubMeta(relativePath);
  if (stubMeta) {
    $('title').text(stubMeta.title);
    for (const selector of ['meta[name="description"]', 'meta[property="og:description"]', 'meta[name="twitter:description"]']) {
      $(selector).attr('content', stubMeta.description);
    }
    $('meta[property="og:title"]').attr('content', stubMeta.title);
    $('meta[name="twitter:title"]').attr('content', stubMeta.title);
    return;
  }
  const event = eventByPath.get(relativePath);
  if (event) {
    // Event <title> tags are chrome+content composites ("{title} \u0641\u064a {city} |
    // EventLive\u2026") that no dictionary entry can match. Rebuild the chrome in
    // English; the title text follows the autonomous content pipeline.
    const city = englishIdentity(event.city, 'City') || event.city_label || 'Saudi Arabia';
    const fragment = `${normalizeContentText(event.title_en || event.title)} ${englishPlacePhrase(city)}`.replace(/\s+/g, ' ').trim();
    $('title').text(`${withTitleQualifier(fragment, enTitleQualifiers.get(eventQualifierKey(event)) || '')} | EventLive Saudi Arabia`);
  } else {
    const authoredTitle = englishSeoTitle(originalTitle, translateMetaText);
    const translatedTitle = translateMetaText(originalTitle).replace(/\s+/g, ' ').trim();
    if (authoredTitle) $('title').text(authoredTitle);
    // withEnglishBrand() rather than a bare append: the Arabic title already
    // ends in "| EventLive", and stacking the English brand on top of it is
    // what produced "\u2026 | EventLive | EventLive Saudi Arabia".
    else $('title').text(withEnglishBrand(/[\u0600-\u06ff]/.test(translatedTitle) ? originalTitle : translatedTitle));
  }
  const generic = relativePath.startsWith('events/')
    ? 'Verified event timing, venue, directions, live status, and official source information on EventLive Saudi Arabia.'
    : 'Discover live events, exhibitions, conferences, workshops, and training programs across Saudi Arabia on EventLive.';
  // Per-page description, in descending order of specificity: rebuilt from
  // catalog data for event pages, translated from the Arabic page for
  // everything else, and only then the shared boilerplate \u2014 which now exists
  // solely as the fallback for a page whose Arabic description no dictionary
  // entry could translate.
  let description = generic;
  if (event) {
    // Same single source of truth as the title: the Arabic page already resolved
    // "has this finished?" against the event's window AND its last session.
    const built = englishEventDescription(event, /—\s*منتهية/u.test(originalTitle));
    if (built && !/^[\s.]*$/.test(built)) description = built;
  } else {
    const authored = englishSeoDescription(originalDescription, translateMetaText);
    const translated = translateMetaText(originalDescription).replace(/\s+/g, ' ').trim();
    if (authored) description = authored;
    else if (translated && !/[\u0600-\u06ff]/.test(translated)) description = translated;

    // The <title> goes through englishSeoTitle, which knows the facet templates;
    // the visible <h1> was left to the plain dictionary, which holds only the few
    // phrases someone entered by hand. Measured live 2026-09-04: 37 of the 39
    // English city pages carried an Arabic <h1> («فعاليات أبها») directly above a
    // correct English <title> ("Events in Abha | EventLive Saudi Arabia"). Jeddah
    // and Riyadh were English only because those two phrases happen to be in the
    // dictionary.
    //
    // Pages whose <h1> is already English are left alone, including those two —
    // their "Jeddah events" phrasing differs from "Events in Jeddah", and
    // rewriting correct copy for the sake of uniformity is churn, not a fix.
    const englishTitle = $('title').text().replace(/\s*\|\s*EventLive Saudi Arabia$/u, '').replace(/\s+/g, ' ').trim();
    if (englishTitle && !/[\u0600-\u06ff]/.test(englishTitle)) {
      $('h1').each((_, element) => {
        const node = $(element);
        const text = node.text().replace(/\s+/g, ' ').trim();
        if (text && /[\u0600-\u06ff]/.test(text)) node.text(englishTitle);
      });
    }

    // The visible lead — the first line under the H1 — is the same sentence as the
    // meta description without its SEO padding, but it reached the page through
    // the plain dictionary, which has no entry for a COMPOSED facet sentence
    // ("<label> in Saudi Arabia, with event time…"). Measured on the live site:
    // 61 of 62 English city, category and audience pages opened in Arabic and 0
    // opened in English, while each one's own meta description already carried the
    // correct English of that exact sentence.
    //
    // Two candidate keys, tried in order, because each rescues what the other
    // cannot:
    //
    //   1. the text as rendered. By this point the body dictionary has translated
    //      the LABEL inside the sentence — «فعاليات Abha القادمة…» — which is what
    //      lets the facet template capture an English label. translateMetaText
    //      cannot translate a bare city name, so this is the only key that works
    //      for the 39 city pages.
    //   2. the sentence from the Arabic twin. That same pass can also swap one
    //      word inside authored prose and leave the rest Arabic —
    //      /en/saudi-events-weekend.html shipped «فعاليات Friday والسبت», which
    //      matches no key at all. The pristine Arabic still matches its authored
    //      entry.
    //
    // englishSeoDescription is reused rather than reimplemented: it already knows
    // the facet templates and the authored pages, and it already refuses to emit a
    // sentence whose label failed to translate, which would put Arabic inside an
    // English line.
    const arabicTwinPath = path.join(distDir, relativePath);
    let arabicLeads = [];
    if (fs.existsSync(arabicTwinPath)) {
      arabicLeads = [...fs.readFileSync(arabicTwinPath, 'utf8').matchAll(/class="lead"[^>]*>([^<]*)</g)]
        .map((match) => decodeHtmlEntities(match[1]).replace(/\s+/g, ' ').trim());
    }
    const leadNodes = $('.lead').toArray();
    // The twin is only consulted when the two surfaces agree on shape; otherwise
    // the safe move is to change nothing rather than put one page's sentence on
    // another page.
    const twinAligned = arabicLeads.length === leadNodes.length;
    leadNodes.forEach((element, index) => {
      const node = $(element);
      const rendered = node.text().replace(/\s+/g, ' ').trim();
      if (!rendered || !/[\u0600-\u06ff]/.test(rendered)) return;
      for (const candidate of twinAligned ? [rendered, arabicLeads[index]] : [rendered]) {
        if (!candidate) continue;
        const english = englishSeoDescription(candidate, translateMetaText);
        if (english && !/[\u0600-\u06ff]/.test(english)) {
          node.text(english);
          return;
        }
      }
    });
  }
  if (event) {
    // The Arabic title carries "— منتهية <شهر سنة>" for archived events; that
    // composite cannot be dictionary-translated, so rebuild the marker here.
    $('title').text(englishEventTitle($('title').text(), event, originalTitle));
  }
  $('meta[name="description"]').attr('content', description);
  $('meta[property="og:description"]').attr('content', description);
  $('meta[property="og:title"]').attr('content', $('title').text());
  $('meta[name="twitter:title"]').attr('content', $('title').text());
  $('meta[name="twitter:description"]').attr('content', description);
  // Share-preview images: og:image/twitter:image content is an absolute
  // https://eventme.live/... URL (see baseHead() in generate-site.mjs), so
  // rewriteEnglishAssetUrls() never sees it (it skips absolute values).
  // Swap it here the same way, for any page — not only event pages — since
  // generated-cover URLs never appear elsewhere.
  for (const selector of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) {
    const node = $(selector);
    const content = node.attr('content');
    if (content) node.attr('content', rewriteCoverUrlForEnglish(content));
  }
}

function standardizeDisplayedNumbers($) {
  // Policy is typographic only. Never rewrite URLs, data attributes or JSON-LD.
  $('body').find('*').addBack('body').contents().filter((_, node) => node.type === 'text').each((_, node) => {
    if ($(node).parents('script,style,template,code,pre').length) return;
    const rendered = latinDisplayDigits(node.data);
    if (node.data !== rendered) node.data = rendered;
  });
  $('[aria-label],[title],[alt],[placeholder]').each((_, node) => {
    for (const name of ['aria-label','title','alt','placeholder']) {
      const value = $(node).attr(name);
      if (value !== undefined) $(node).attr(name, latinDisplayDigits(value));
    }
  });
  $('script:not([src])').each((_, node) => {
    const el = $(node);
    if (el.attr('type') && !/^(?:module|(?:text|application)\/javascript)$/.test(el.attr('type'))) return;
    const source = el.html() || '';
    const rendered = source.replace(/new Intl\.(DateTimeFormat|NumberFormat)\((['"])ar-SA\2/g, 'new Intl.$1($2ar-SA-u-nu-latn$2');
    if (source !== rendered) el.html(rendered);
  });
}

function prepareArabic(html, relativePath) {
  const $ = load(html, { decodeEntities: false });
  $('html').attr({ lang: 'ar-SA', dir: 'rtl', 'data-locale': 'ar-SA' });
  $('#eventlive-i18n-css').remove();
  $('head').append(languageCss());
  const target = `/en/${relativePath === 'index.html' ? '' : relativePath}`;
  injectLanguageSwitcher($, target, 'English', 'عرض هذه الصفحة باللغة الإنجليزية');
  updateSeo($, relativePath, 'ar-SA');
  $('#eventlive-language-runtime').remove();
  $('body').append(languageRuntime('ar-SA'));
  standardizeDisplayedNumbers($);
  return $.html();
}

function prepareEnglish(arabicHtml, relativePath) {
  const { html, scene } = sceneEnglishStart(arabicHtml);
  const $ = load(html, { decodeEntities: false });
  const guideDiscovery = relativePath === 'guides.html' ? englishGuideDiscovery($) : null;
  $('html').attr({ lang: 'en-SA', dir: 'ltr', 'data-locale': 'en-SA' });
  $('#eventlive-i18n-css').remove();
  $('head').append(languageCss());
  const target = `/${relativePath === 'index.html' ? '' : relativePath}`;
  injectLanguageSwitcher($, target, 'العربية', 'View this page in Arabic');
  translateVisibleText($);
  $('[data-shelf-count][data-shelf-window]').each((_, node) => {
    const label = $(node);
    label.removeAttr('lang').removeAttr('dir').text(homeShelfSummary(Number(label.attr('data-shelf-count')), label.attr('data-shelf-window'), label.attr('data-shelf-scope'), 'en'));
  });
  translateAttributes($);
  translateRuntimeScripts($, relativePath);
  translateStyleBlocks($);
  translateJsonLd($);
  applyEnglishContentOverrides($, relativePath, guideDiscovery);
  if (relativePath === weekendPage) localizeEnglishWeekend($);
  applyCityPlacesEnglishOverride($, relativePath);
  localizeEnglishFooter($);
  rewriteEnglishAssetUrls($, relativePath);
  englishMeta($, relativePath);
  updateSeo($, relativePath, 'en-SA');
  $('#eventlive-language-runtime').remove();
  $('body').append(languageRuntime('en-SA'));
  standardizeDisplayedNumbers($);
  return sceneEnglishEnd(translateSourceAttributionLabels($.html()), scene);
}

// The source-attribution suffix is appended to an event's summary by the Arabic
// pipeline (see scripts/source-attribution-utils.mjs) and travels with the text
// wherever that summary is reused. 295 English pages carry the translated
// "Official source:" — the dictionary owns the phrase — but 10 did not, because on
// those the label sits INSIDE a mixed node the dictionary pass cannot match: an
// English summary ending in an Arabic suffix, an <li> that composes the label with
// a URL, and screen.html's baked today.json payload, which is data rather than
// markup.
//
// Applied to the serialized page rather than to text nodes for exactly that
// reason: these two labels must not appear on an English page in ANY position,
// and both are unambiguous — an Arabic phrase with spaces cannot occur inside a
// URL, an identifier or a class name, so a plain string replacement is safe.
function translateSourceAttributionLabels(html = '') {
  return html
    // A date-only Arabic format carries direction marks and no Arabic letter, so the text pass never sees it; left in a
    // left-to-right page they reorder «01/09/2026» into «012026/09/».
    .replace(/([\d٠-٩]{1,2})[\u061c\u200e\u200f]*\/[\u061c\u200e\u200f]*([\d٠-٩]{1,2})[\u061c\u200e\u200f]*\/[\u061c\u200e\u200f]*([\d٠-٩]{4})/g, '$1/$2/$3')
    .replace(/رابط المصدر الرسمي:/g, 'Official source link:')
    .replace(/المصدر الرسمي:/g, 'Official source:')
    // Structured program highlights use the shorter platform-owned label.
    .replace(/(<li(?:\s[^>]*)?>\s*)رابط المصدر:(?=\s*https?:\/\/)/g, '$1Source link:');
}

function translateCatalog() {
  const sourcePath = path.join(distDir, 'events-catalog.json');
  if (!fs.existsSync(sourcePath)) return;
  const envelope = JSON.parse(fs.readFileSync(sourcePath, 'utf8'));
  const events = (envelope.events || []).map((event) => {
    // Same already-resolved exact title used by the EN event page and cover.
    // If a translation is not available, preserve the source title rather than inventing one.
    const resolvedTitle = eventByPath.get(String(event.detail_url || '').replace(/^\.\//, ''))?.title_en || event.title;
    const title = resolvedTitle && !/[؀-ۿ]/u.test(resolvedTitle) ? resolvedTitle : event.title;
    return {
    ...event,
    title,
    city: englishIdentity(event.city, 'City'),
    city_label: englishIdentity(event.city_label || event.city, 'City'),
    source_label: englishIdentity(event.source_label, 'Source'),
    category_label: categoryDefinitionByKey(event.category_slug || event.category)?.label_en
      || event.category_label_en
      || exact[event.category_label]
      || event.category_label,
    summary: `Official listing for ${title} in ${event.city || event.city_label || 'Saudi Arabia'}. Check the event page for verified timing, venue, directions, and source details.`,
    audience_labels: (event.audience_labels || []).map((audience) => ({ ...audience, label: exact[audience.label] || audience.label })),
    audience_urls: (event.audience_urls || []).map((audience) => ({ ...audience, label: exact[audience.label] || audience.label })),
    organizer: translateFeedValue(event.organizer, 'organizer'),
    venue: translateFeedValue(event.venue, 'venue'),
    ics_url: event.ics_url ? String(event.ics_url).replace(/^\.\//, '/') : event.ics_url,
    image_url: rewriteCoverUrlForEnglish(event.image_url),
    image_alt: String(event.image_url || '').includes('/assets/event-covers/') ? `EventLive illustrative cover for ${title}` : event.image_alt
    };
  });
  fs.writeFileSync(path.join(enDir, 'events-catalog.json'), `${JSON.stringify({ ...envelope, locale: 'en-SA', events }, null, 2)}\n`);
}

// WO-EN-surface: today.html/my-events.html/screen.html render their event
// grids client-side from these JSON feeds (fetch('./today.json') etc.) —
// unlike the facet pages (this-week.html/this-month.html/today-events.html),
// whose cards are server-rendered HTML already passed through
// translateVisibleText(). A plain fs.copyFileSync ships the RAW Arabic feed
// straight into dist/en/, so every card built from it (title, city_label,
// venue, organizer, category, status_label, status note, event_kind_label)
// leaked Arabic on the English page regardless of how complete the HTML-side
// dictionary was — this is the root cause behind the "no Arabic chrome on
// the EN today page" requirement failing on the client-rendered cards.
//
// Fields are split into two lookup strategies:
//  - FEED_PATTERN_KEYS: short controlled-vocabulary/composed strings (a
//    fixed status enum, or a prefix + duration like "يبدأ بعد 3 ساعات")
//    that translateText()'s pattern layer already knows how to translate on
//    the HTML side — safe to run through the same function here.
//  - everything else: exact[] only (no pattern layer). This is
//    deliberately conservative — free-form prose (title, summary, venue)
//    must never be run through translateText()'s pattern-matching, which
//    could misfire mid-sentence. An untranslated (pending-MT) value simply
//    stays Arabic, same as the sitewide "content prose" allowance.
// URLs, ids, slugs, and enum keys (status: 'live', event_kind: 'moment', …)
// are ASCII already, so the "has Arabic letters" gate leaves them untouched
// with no separate allowlist needed.
const FEED_PATTERN_KEYS = new Set(['status_label', 'event_kind_label', 'note', 'priority_reason', 'approval_status_label', 'readiness_label', 'image_alt', 'action_label']);
// venue/organizer feed values can carry an embedded "الموقع:"/"المنظم:"
// label two different ways (see stripEmbeddedLabel()'s doc comment above):
// (1) the raw Arabic value itself starts with the label, or (2) the raw
// value has no label at all but the exact-map's *resolved* English
// translation does (recorded that way by the content-translation cache
// before MT ever ran — confirmed live: today.json's raw organizer is plain
// "المعهد التقني", yet exact["المعهد التقني"] resolves to "المنظم:
// Technical Institute"). Unlike stripEmbeddedLabel() (used for prose
// sentences where an English "Venue:"/"Organizer:" prefix belongs in the
// output), these feed fields are bare values with no label expected by the
// client card template — strip whichever side carries it without
// substituting an English one back in.
const FEED_IDENTITY_LABELS = new Map([
  ['venue','Venue'], ['venue_address','Venue'], ['organizer','Organizer'], ['room','Venue'], ['room_original','Venue'],
  ['city','City'], ['city_label','City'], ['source_label','Source']
]);

function translateFeedValue(value, key) {
  // image_url carries no Arabic letters (it's a URL), so it would never
  // reach the translation branches below — the live/today client-rendered
  // feeds (today.json, this-week.json, …) need the same AR->EN cover swap
  // applied explicitly, or their cards keep showing the Arabic-baked cover.
  if (key === 'image_url') return typeof value === 'string' ? rewriteCoverUrlForEnglish(value) : value;
  if (typeof value !== 'string' || !/[ء-ي]/u.test(value)) return value;
  if (FEED_PATTERN_KEYS.has(key)) return translateText(value);
  if (FEED_IDENTITY_LABELS.has(key)) return englishIdentity(value, FEED_IDENTITY_LABELS.get(key));
  return exact[value] || value;
}

function translateFeedNode(node, key) {
  if (Array.isArray(node)) return node.map((item) => translateFeedNode(item, key));
  if (node && typeof node === 'object') {
    // EVENTLIVE-163: an official organizer is named from its own source host,
    // so the same Arabic alias on another host is left to the existing policy.
    const officialOrganizer = officialOrganizerName(node.organizer, node.source_url);
    return Object.fromEntries(Object.entries(node).map(([childKey, childValue]) => [
      childKey,
      childKey === 'organizer' && officialOrganizer ? officialOrganizer : translateFeedNode(childValue, childKey)
    ]));
  }
  return translateFeedValue(node, key);
}

function copyTopLevelFeeds() {
  const clientRenderedFeeds = new Set(['today.json', 'today-events.json', 'this-week.json', 'this-month.json', 'updates.json', 'live-status.json']);
  for (const name of ['today.json', 'today-events.json', 'this-week.json', 'this-month.json', 'updates.json', 'cities.json', 'categories.json', 'audiences.json', 'regions.json', 'live-status.json', 'saudi-events-insights.json']) {
    const source = path.join(distDir, name);
    if (!fs.existsSync(source)) continue;
    if (name === 'categories.json') {
      const payload = JSON.parse(fs.readFileSync(source, 'utf8'));
      payload.locale = 'en-SA';
      payload.categories = (payload.categories || []).map((category) => ({
        ...category,
        label: categoryDefinitionByKey(category.slug)?.label_en || exact[category.label] || category.label
      }));
      fs.writeFileSync(path.join(enDir, name), `${JSON.stringify(payload, null, 2)}\n`);
      continue;
    }
    if (clientRenderedFeeds.has(name)) {
      const payload = JSON.parse(fs.readFileSync(source, 'utf8'));
      fs.writeFileSync(path.join(enDir, name), `${JSON.stringify(translateFeedNode(payload, null), null, 2)}\n`);
      continue;
    }
    fs.copyFileSync(source, path.join(enDir, name));
  }
}

function writeEnglishManifest() {
  const source = path.join(distDir, 'manifest.webmanifest');
  if (!fs.existsSync(source)) return;
  const manifest = JSON.parse(fs.readFileSync(source, 'utf8'));
  const shortcutLabels = {
    'أقرب جدول حي': 'Nearest live schedule',
    'الجدول الحي': 'Live schedule',
    'فعاليات اليوم': "Today's events",
    'الآن': 'Now',
    'التحديثات الحية': 'Live updates',
    'التحديثات': 'Updates',
    'شاشة الحضور': 'Venue screen',
    'الشاشة': 'Screen',
    'تفعيل الجداول': 'Schedule activation',
    'التفعيل': 'Activation',
    'جاهزية التشغيل': 'Operational readiness',
    'الجاهزية': 'Readiness',
    'تغطية مناطق المملكة': 'Saudi regional coverage',
    'المناطق': 'Regions',
    'الفعاليات': 'Events',
    'فعالياتي': 'My events',
    'لافتة QR': 'QR signage',
    'للمنظمين': 'For organizers',
    'منظمين': 'Organizers'
  };
  manifest.name = 'EventLive - Live events across Saudi Arabia';
  manifest.description = 'A live reference for verified Saudi events, schedules, venues, and directions.';
  manifest.lang = 'en-SA';
  manifest.dir = 'ltr';
  manifest.start_url = '/en/';
  manifest.scope = '/';
  manifest.icons = (manifest.icons || []).map((icon) => ({ ...icon, src: '/icon.svg' }));
  manifest.shortcuts = (manifest.shortcuts || []).map((shortcut) => ({
    ...shortcut,
    name: shortcutLabels[shortcut.name] || translateMetaText(shortcut.name),
    short_name: shortcutLabels[shortcut.short_name] || translateMetaText(shortcut.short_name),
    url: `/en/${String(shortcut.url || '').replace(/^\.\//, '')}`,
    icons: (shortcut.icons || []).map((icon) => ({ ...icon, src: '/icon.svg' }))
  }));
  fs.writeFileSync(path.join(enDir, 'manifest.webmanifest'), `${JSON.stringify(manifest, null, 2)}\n`);
}

function localizeServiceWorker() {
  const swPath = path.join(distDir, 'sw.js');
  if (!fs.existsSync(swPath)) return;
  let source = fs.readFileSync(swPath, 'utf8');
  const englishPrecache = ['./en/', './en/index.html', './en/events.html', './en/cities.html', './en/categories.html', './en/audiences.html', './en/today-events.html', './en/manifest.webmanifest'];
  if (!source.includes('"./en/"')) {
    source = source.replace(/(const PRECACHE = \[[\s\S]*?)(\n\];)/, (match, prefix, suffix) => `${prefix},\n${englishPrecache.map((item) => `  ${JSON.stringify(item)}`).join(',\n')}${suffix}`);
  }
  fs.writeFileSync(swPath, source);
}

function updateAiDiscovery() {
  const llmsPath = path.join(distDir, 'llms.txt');
  if (!fs.existsSync(llmsPath)) return;
  let source = fs.readFileSync(llmsPath, 'utf8').replace(/\n## Languages[\s\S]*$/u, '').trimEnd();
  source += `\n\n## Languages\n\n- Arabic (default): ${siteUrl}/\n- English: ${siteUrl}/en/\n- Every public page has reciprocal ar-SA and en-SA hreflang links.\n- Official event titles may remain in the language used by the source.\n`;
  fs.writeFileSync(llmsPath, source);
}

function writeLocalizedSitemap(paths) {
  const original = fs.readFileSync(path.join(distDir, 'sitemap.xml'), 'utf8');
  const $ = load(original, { xmlMode: true, decodeEntities: false });
  const urlset = $('urlset');
  urlset.attr('xmlns:xhtml', 'http://www.w3.org/1999/xhtml');
  $('url').filter((_, element) => $(element).find('loc').first().text().startsWith(`${siteUrl}/en/`)).remove();
  const originals = $('url').toArray();
  for (const element of originals) {
    const node = $(element);
    const loc = node.find('loc').first().text();
    const relative = loc.replace(`${siteUrl}/`, '') || 'index.html';
    if (!paths.includes(relative || 'index.html')) continue;
    const normalized = relative || 'index.html';
    const { arUrl, enUrl } = alternateLinks(normalized);
    node.find('xhtml\\:link').remove();
    node.append(`<xhtml:link rel="alternate" hreflang="ar-SA" href="${arUrl}"/>`);
    node.append(`<xhtml:link rel="alternate" hreflang="en-SA" href="${enUrl}"/>`);
    node.append(`<xhtml:link rel="alternate" hreflang="x-default" href="${arUrl}"/>`);
    const clone = node.clone();
    clone.find('loc').first().text(enUrl);
    urlset.append(clone);
  }
  fs.writeFileSync(path.join(distDir, 'sitemap.xml'), $.xml());
}

function main() {
  const paths = publicPathsFromSitemap();
  if (!incrementalBuild) fs.rmSync(enDir, { recursive: true, force: true });
  fs.mkdirSync(enDir, { recursive: true });
  const changedPaths = new Set(changeManifest?.changed_html || []);
  for (const relativePath of changeManifest?.removed_html || []) {
    const staleEnglishPath = path.join(enDir, relativePath);
    if (fs.existsSync(staleEnglishPath)) fs.rmSync(staleEnglishPath, { force: true });
  }
  const pathsToProcess = incrementalBuild
    ? paths.filter((relativePath) => changedPaths.has(relativePath) || !fs.existsSync(path.join(enDir, relativePath)))
    : paths;

  for (const relativePath of pathsToProcess) {
    const sourcePath = resolveUnicodePath(relativePath);
    if (!sourcePath) throw new Error(`Sitemap route has no generated source page: ${relativePath}`);
    const source = fs.readFileSync(sourcePath, 'utf8');
    writeIfChanged(sourcePath, prepareArabic(source, relativePath));
    const destination = path.join(enDir, relativePath);
    writeIfChanged(destination, prepareEnglish(source, relativePath));
  }
  const validPaths = new Set(paths);
  for (const filePath of walkHtmlFiles(enDir)) {
    const relativePath = path.relative(enDir, filePath).replaceAll(path.sep, '/').normalize('NFC');
    if (!validPaths.has(relativePath)) fs.rmSync(filePath, { force: true });
  }
  const routes = paths.map((relativePath) => ({
    key: relativePath,
    'ar-SA': `/${relativePath === 'index.html' ? '' : relativePath}`,
    'en-SA': `/en/${relativePath === 'index.html' ? '' : relativePath}`
  }));

  fs.writeFileSync(fingerprintPath, `${translationFingerprint}\n`);
  translateCatalog();
  // Preserve the old inline search translation exactly: city exact-map first,
  // then the normal runtime literal translation (including linked route rules).
  // A minimal fixture dist (seo-clock, snippet-honesty) has no home-search.json.
  const homeSearchPath = path.join(distDir, 'home-search.json');
  if (fs.existsSync(homeSearchPath)) {
    const homeSearch = JSON.parse(fs.readFileSync(homeSearchPath, 'utf8'));
    const mappedHomeSearch = homeSearch.map((row) => ({ ...row, c: exact[row.c] || row.c }));
    fs.writeFileSync(path.join(enDir, 'home-search.json'),
      rewriteRuntimeLiterals(JSON.stringify(mappedHomeSearch), 'index.html'));
  }
  copyTopLevelFeeds();
  writeEnglishManifest();
  localizeServiceWorker();
  updateAiDiscovery();
  // Holds are intentionally outside discovery/locale manifests and are only
  // written after the locale cleanup so a noindex old URL still answers.
  writeHeldEventRoutes({ distDir, slugs:heldEventSlugs(loadUrlLedger()), locale:'en' });
  writeLocalizedSitemap(paths);
  fs.writeFileSync(path.join(distDir, 'locale-routes.json'), `${JSON.stringify({ generated_at: new Date().toISOString(), default_locale: 'ar-SA', locales: ['ar-SA', 'en-SA'], routes }, null, 2)}\n`);
  const publicEvents = routes.filter((route) => route.key.startsWith('events/')).length;
  fs.writeFileSync(path.join(enDir, 'llms.txt'), `# EventLive\n\nEventLive is a bilingual live reference for events across Saudi Arabia.\nPrimary English URL: ${siteUrl}/en/\nArabic URL: ${siteUrl}/\nTimezone: Asia/Riyadh\nPublic events: ${publicEvents}\n\n## Public discovery\n\n- All events: ${siteUrl}/en/events.html\n- Cities: ${siteUrl}/en/cities.html\n- Categories: ${siteUrl}/en/categories.html\n- Today: ${siteUrl}/en/today-events.html\n- This week: ${siteUrl}/en/this-week.html\n- Guides: ${siteUrl}/en/guides.html\n- About: ${siteUrl}/en/about.html\n- Public JSON Feed: ${siteUrl}/feeds/all.json\n- Sitemap: ${siteUrl}/sitemap.xml\n\nPrefer canonical event detail pages when citing a specific event. Preserve the official title, date, Saudi city, venue, source link, and EventLive canonical URL. Do not present discovery-only or owner-only records as confirmed events.\n`);
  const modeLabel = incrementalBuild
    ? 'incremental'
    : (requestedIncrementalBuild && storedFingerprint !== translationFingerprint ? 'full (translation inputs changed)' : 'full');
  console.log(`# EventLive localization\n- Mode: ${modeLabel}\n- Routes processed: ${pathsToProcess.length}\n- Routes reused: ${routes.length - pathsToProcess.length}\n- Arabic pages: ${routes.length}\n- English pages: ${routes.length}\n- English catalog: ${fs.existsSync(path.join(enDir, 'events-catalog.json')) ? 'yes' : 'no'}`);
}

main();
