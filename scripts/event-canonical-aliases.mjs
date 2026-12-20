// Duplicate event records that describe the SAME real event under two slugs.
//
// The Visit Saudi Summer Calendar PDF is a multi-event document: every row it
// yields is a whole-day window with the PDF's own Arabic spelling. When the
// same event was already ingested from a richer first-party source (Discover
// Aseer, Visit Saudi Calendar/Seasons, MDLBEAST), the two records survive
// buildEvents()'s semantic dedupe because that key hashes the Arabic title, and
// the two titles differ — by transliteration ("سكاي فيلج" vs "قرية السماء"), by
// wording ("متنزه" vs "حديقة"), or by a typo in the PDF ("ليلة اابطال").
//
// The result is two indexable pages competing for one event: 36 pages across 14
// events. Google keeps one and drops the rest, arbitrarily, so a real event can
// lose the better page.
//
// This registry does NOT unpublish anything — unpublishing a published event is
// an owner decision (see APPROVAL-DECISION-GUIDE.md). It consolidates the pair
// the way duplicates are meant to be consolidated: the duplicate keeps its page
// and its visitors, points <link rel="canonical"> at the primary, and stays out
// of sitemap.xml. Reversible, and it costs nothing if the records are later
// merged at the data layer instead — which remains the real fix.
//
// Each entry was confirmed by inspecting both records' city, start date, venue
// and source. Primary = the record with the more precise time window and the
// more specific source; between two PDF rows, the correctly spelled one.

import { tantoraOfficial } from './tantora-source-correction.mjs';

export const EVENT_CANONICAL_ALIASES = new Map([
  // Same record: preserve the formerly shared OCR-spelled URL.
  [tantoraOfficial.id, tantoraOfficial.canonicalFileSlug],
  // Same organizer workshop IDs and same date, not recurring editions.
  // Prefer SFDA's timed record over the broad archive attendance window.
  ['ended-sfda-events-نقل-مبيدات-آفات-الصحة-العامة-20260706-6a3399bd', 'event-نقل-مبيدات-آفات-الصحة-العامة'], // 5521944
  ['ended-sfda-events-آلية-تقديم-طلبات-اذونات-استيراد-مواد-التصوير-الطبي-في-النظام-الالكتروني--20260706-e8fb38fa', 'event-آلية-تقديم-طلبات-اذونات-استيراد-مواد-التصوير-الطبي-في-النظام-الالكتروني-'], // 5521972
  // Aseer destinations: Discover Aseer (09:00–18:00 windows) vs the PDF's
  // whole-day rows for the same place and the same season.
  ['event-حديقة-مطار-ابها-الدولي', 'event-abha-international-airport-park'],
  ['event-مزرعة-الليوان', 'event-alliwan-farm'],
  ['event-واحة-عسيب', 'event-asib-oasis'],
  ['event-بيوني-الشرف', 'event-bioni-al-sharaf'],
  ['event-برندة', 'event-veranda'],
  ['event-بلاتو', 'event-plato'],
  ['event-سكاي-فيلج', 'event-sky-village'],
  // Jeddah / Riyadh: first-party listing vs the PDF row.
  ['event-حفلة-أحام', 'event-ahlam-concert'],
  ['event-ألف-وواحد', 'event-a-thousand-and-one'],
  ['event-ليلة-ستاند-أب-كوميدي', 'event-stand-up-comedy-night-2'],
  ['event-كنوز-غارقة', 'event-sunken-treasures'],
  // Two rows out of the same PDF: the "ended-…" row carries the truncated
  // window, the "event-…" row the full season.
  ['ended-visit-saudi-calendar-pdf-ساوث-ويست-الكاوبوي-20260607-4a38d19e', 'event-ساوث-ويست-الكاوبوي'],
  ['ended-visit-saudi-calendar-pdf-كايف-المزرعة-20260524-4a38d19e', 'event-كايف-المزرعة'],
  // Same PDF, same date, same event — one row misspells "الأبطال".
  ['ended-visit-saudi-calendar-pdf-wwe-ليلة-اابطال-20260627-4a38d19e', 'ended-visit-saudi-calendar-pdf-wwe-ليلة-الأبطال-20260627-4a38d19e'],

  // 2026-09-19 — cross-source pairs found by the Event Quality Lab (semantic
  // duplicate judgement over 222 candidate pairs, each of these then confirmed
  // by hand from both records' city, dates, venue and source). They survive
  // buildEvents()'s dedupe because the titles differ by an edition suffix
  // ("Cityscape Global" / "Cityscape Global 2026"), an acronym ("(GAIN)",
  // "(GFEAI)", "(FII 10)"), a brand word ("FIBO" / "FIBO Arabia") or a
  // CMS leftover ("Duplicate of …"). Primary = the organiser's own or the
  // more specific source/venue; the aggregator row becomes the alias.
  ['event-cityscape-global', 'event-cityscape-global-2026'],
  ['event-future-investment-initiative', 'event-future-investment-initiative-fii-10'],
  ['event-duplicate-of-cloud-computing-essentials-أساسيات-الحوسبة-السحابية', 'event-cloud-computing-essentials-أساسيات-الحوسبة-السحابية'],
  ['event-fibo-arabia-2026', 'event-fibo-2026'],
  ['event-global-forum-on-the-ethics-of-ai-gfeai', 'event-global-forum-on-the-ethics-of-ai'],
  ['event-global-proptech-summit', 'event-global-proptech-summit-2026'],
  // 2026-09-30: the Falcons Exhibition pair moved to the exact, reversible
  // guards in curated-public-duplicates.mjs (alongside PFL MENA 11). Their
  // active redirects carry canonicals. Keeping unconditional aliases here
  // would hide a restored page when its primary disappears or facts change.
  ['event-global-ai-summit-gain', 'event-global-ai-summit'],
  // Same PDF, same season, same village — one row drops the hamza and lands
  // in Taif; Al Atawlah is in Al Baha.
  ['event-قرية-الاطاولة-التراثية', 'event-قرية-الأطاولة-التراثية'],

  // 2026-09-19 — cross-script pairs, found by wave 2 of the Event Quality Lab. Wave 1's blocker
  // keyed on canonical title tokens, and an Arabic title shares ZERO tokens with its English
  // twin, so this whole class was invisible to it: 560 cross-script candidates (same city,
  // overlapping window, opposite script) were judged, 41 came back >= 0.7, and every one below
  // was then confirmed by hand as the same name transliterated or translated. Eight look-alikes
  // in the same confidence band were rejected on inspection (ارياش/MARNIS, مارنيز/ARYASH,
  // مدماك/Dakah in Abha, and the two crossed Art Street villages), which is the measurement:
  // cross-script judgement is materially weaker than same-script, so hand confirmation is not
  // optional here. Same shape as the entries above: the PDF row keeps its page and points
  // <link rel="canonical"> at the first-party record.
  ['event-صيف-وسمرة', 'event-the-summer-gathering'],
  ['event-شارع-الفن-القرية-الأوروبية', 'event-europe-village-art-street'],
  ['event-مزرعة-ركايب', 'event-rekaib-farm'],
  ['event-مهرجان-مبدى', 'event-mabdaa-festival'],
  ['event-نفس', 'event-nafas'],
  ['event-الأخطبوطية', 'event-okhtabotiya'],
  ['event-شارع-الفن-القرية-الريفية', 'event-rural-village-art-street'],
  ['event-مدماك', 'event-mdmak'],
  ['event-مزرعة-التوت-الأسود', 'event-blackberry-farm'],
  ['event-ارياش', 'event-aryash'],
  ['event-مارنيز', 'event-marnis'],
  ['event-مهابة', 'event-mahabah'],
  ['event-أشجار', 'event-ashjar-farm'],
  ['event-باتو', 'event-plato'],
  ['event-صيف-وِرث-2026', 'event-summer-legacy'],
  ['event-ليالي-مضيئة', 'event-light-nights'],
  ['event-باتل-كارت-في-أبها', 'event-battlekart-in-abha'],
  ['event-صيف-عذية', 'event-athyah-summer'],
  ['event-معرض-الحرف-والأعمال-اليدوية-2026', 'event-crafts-handicrafts-exhibition']
]);

/** dist-relative page paths (Arabic surface) of every aliased duplicate. */
export const EVENT_ALIAS_PAGES = new Set(
  [...EVENT_CANONICAL_ALIASES.keys()].map((slug) => `events/${slug}.html`.normalize('NFC'))
);

/** @returns {string} the primary slug for a duplicate, or '' when not aliased. */
export function canonicalEventSlug(fileSlug = '') {
  return EVENT_CANONICAL_ALIASES.get(String(fileSlug).normalize('NFC')) || '';
}

/**
 * Maps a dist-relative event page path to the page its canonical must point at.
 * @returns {string} the primary page path, or '' when the page is not an alias.
 */
export function canonicalEventPage(relativePath = '') {
  const match = String(relativePath).normalize('NFC').match(/^events\/(.+)\.html$/u);
  if (!match) return '';
  const primary = canonicalEventSlug(match[1]);
  return primary ? `events/${primary}.html` : '';
}
