import { officialEventTitleReview } from './official-event-title-review.mjs';
import { fixedLineCacheText, reviewedTitleMap, isReviewedTitleMethod, reviewedReversePlaces } from './fixed-bilingual-lines.mjs';
import { attachScene, installScene, sceneRecord } from './scene-surface.mjs';
import { correctLegacyTantora, embedTantoraSavedSchedule, tantoraOfficial, tantoraRecurrence } from './tantora-source-correction.mjs';
import { dropStaleDateText } from './stale-date-text.mjs';
import { syncPublicSourceSnapshots } from './public-source-snapshots.mjs';
import { applyReviewedEventEvidenceCorrection, suppressSourceAttendanceConflict, suppressDefaultedScheduleClock } from './reviewed-event-evidence-corrections.mjs';
import crypto from 'node:crypto';
import { renderNeutralCover } from './neutral-event-cover.mjs';
import { sessionCalendarInfo, writeSessionCalendarFolder } from './session-calendar-pilot.mjs';
import fs from 'node:fs';
import path from 'node:path';
import QRCode from 'qrcode';
import { normalizeArabicSearch } from './arabic-normalize.mjs';
import { AUDIENCE_TAXONOMY, audienceObjects, classifyAudiences } from './audience-utils.mjs';
import {
  CATEGORY_TAXONOMY,
  canonicalCategorySlug,
  categoryDefinition,
  categoryDefinitionByKey,
  normalizeEventCategory,
  normalizeEventCategoryMetadata,
  normalizeEventCategoryWithFallback
} from './category-taxonomy.mjs';

const categoryFallbackAlerts = [];
const contentTranslator = createContentTranslator();
const contentProseStats = { events: 0, translated: 0, leaks: 0, eventsWithLeaks: 0 };
const coverEnStats = { generated: 0, written: 0, arFallback: 0 };
import { normalizeSaudiCity } from './city-utils.mjs';
import { publicEventDirections } from './public-event-directions.mjs';
import { latestOfficialSessionEnd } from './event-session-window.mjs';
import { CITY_NAME_REGISTRY, cityNameBySlug } from './city-name-registry.mjs';
import { cityPlacesBySlug, loadCityPlacesFile } from './city-places-data.mjs';
import { renderCityPlacesJsonLd, renderCityPlacesSection } from './city-places-render.mjs';
import { LEGACY_CATEGORY_REDIRECTS, LEGACY_REDIRECT_PAGES, LEGACY_TOP_LEVEL_REDIRECTS } from './legacy-redirect-pages.mjs';
import { createContentTranslator, normalizeContentText } from './content-translation-cache.mjs';
import { ARABIC_DAYS_LABEL_JS, DURATION_LABEL_RUNTIME_JS } from './duration-label.mjs';
import { eventDateRangeLabel, isMultiDayEvent } from './event-date-range.mjs';
import { canonicalEventSlug, EVENT_ALIAS_PAGES } from './event-canonical-aliases.mjs';
import { collapseCuratedPublicDuplicates } from './curated-public-duplicates.mjs';
import { eventIdentityKey, eventLedgerSlug, loadUrlLedger, reconcileUrlLedger, saveUrlLedger } from './published-url-ledger.mjs';
import { buildTitleQualifiers, eventQualifierKey, withTitleQualifier } from './event-title-qualifier.mjs';
import { canClaimLiveNow, canClaimLiveNowFor, classifyEventKind, eventKindLabel, getEventRuntime, LIVE_CLAIM_MAX_WINDOW_HOURS } from './event-kind-utils.mjs';
import { decodeHtmlEntities } from './html-entities.mjs';
import { compareAttendancePriority, isLiveMoment } from './event-priority.mjs';
import { homeBoardLiveSection } from './home-board-live.mjs';
import { eventProseSource, eventSourceHref } from './event-prose-source.mjs';
import { homeDayCatalogIds, homeShelfSummary, orderHomeShelf, selectFeaturedHomeShelves, sourceImageIndex } from './home-shelf-quality.mjs';
import { ANALYTICS, TRACKED_EVENTS, analyticsDashboardStatus } from './analytics-config.mjs';
import { homeCalendarStrip, remainingMonthDays, riyadhMonthEndExclusive } from './home-month-calendar.mjs';
import {
  eventAccessIsFree,
  eventOfferJsonLd,
  eventOrganizerJsonLd,
  eventPerformerJsonLd
} from './event-structured-data-utils.mjs';
import { isLikelyImageAssetUrl, isRejectedImageAssetUrl, isSourcePageLikeImageUrl } from './image-asset-utils.mjs';
import { OWNER_ONLY_PAGES, ownerOnlyLinkRegex } from './owner-only-pages.mjs';
import { NOINDEX_PUBLIC_PAGES } from './noindex-public-pages.mjs';
import { riyadhDateKey } from './riyadh-date-utils.mjs';
import { activateWeekendFilter, nearestRiyadhWeekend, weekendCopy, weekendOccurrenceDays, weekendPage } from './weekend-window.mjs';
import { hasSourcedClock, SOURCED_TIME_PRECISION } from './event-kind-utils.mjs';
import { buildIndexNowDelta, mergeIndexNowBatchUrls, reconcileSeoPageState, reconcileStaticPageState } from './seo-discovery-utils.mjs';
import { applyFreshnessClaims, maskFreshnessClaims } from './freshness-claim-utils.mjs';
import { coordinatesQuery, resolveVenueLocation } from './venue-location-utils.mjs';
import { clearExpiredHeldRoutePages, isHeldEventRoute, reconcileHeldEventRoutes, reviewedHeldAliases, writeHeldEventRoutes } from './held-event-routes.mjs';
import { applyOfficialVenueDisplay, projectPublicCatalogQuality, publicOccurrenceKey } from './public-catalog-quality.mjs';
import { applyVerifiedCityProjection } from './verified-city-projection.mjs';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const reportsDir = path.join(root, 'reports');
const eventsDir = path.join(distDir, 'events');
const citiesDir = path.join(distDir, 'cities');
const categoriesDir = path.join(distDir, 'categories');
const audiencesDir = path.join(distDir, 'for');
const feedsDir = path.join(distDir, 'feeds');
const coversDir = path.join(distDir, 'assets', 'event-covers');
// Subdirectory, not a filename suffix: event slugs are free-form
// (source/title-derived) strings and could legitimately end in "-en"
// (e.g. slugify("... Web En") -> "...-web-en"), which a suffix scheme like
// "<slug>-en.svg" could collide with. Slugs never contain "/" (slugify
// strips it), so "event-covers/en/<slug>.svg" can never collide with any
// "event-covers/<slug>.svg" AR cover, and the existing incremental-build /
// stale-ref-patch regexes below key off path.basename() or a "no slash"
// capture group, so the subdirectory is naturally invisible to them.
const coversEnDir = path.join(coversDir, 'en');
const platformName = 'EventLive';
const platformDomain = 'eventme.live';
const siteUrl = `https://${platformDomain}`;
const buildAt = new Date().toISOString();
// One clock per build: statuses use the same instant that stamps generated_at.
const buildNowMs = Date.parse(buildAt);
// Source cancellations can be overwritten by the computed catalog status.
// Keep the override private to the visual projection.
const sceneWithdrawals = new Map();
const incrementalBuild = String(process.env.EVENTLIVE_INCREMENTAL_BUILD || '').toLowerCase() === 'true';
const forceSeoRefresh = String(process.env.EVENTLIVE_FORCE_SEO_REFRESH || '').toLowerCase() === 'true';
const includeDemoEvent = process.env.EVENTLIVE_INCLUDE_DEMO === '1';
const googleSiteVerificationPath = path.join(root, 'data', 'google-site-verification.txt');
const googleSiteVerification = fs.existsSync(googleSiteVerificationPath)
  ? fs.readFileSync(googleSiteVerificationPath, 'utf8').trim()
  : '';
const searchVisibilityState = readJson('data/search_visibility_state.json', {});
const searchVisibilityBaseline = readJson('data/search_visibility_baseline.json', {});
const imageCacheManifest = readJson('data/event_image_cache_manifest.json', { images: {} });
const registeredSources = readJson('data/source_registry.json', { sources: [] }).sources || [];
const venueRegistry = readJson('data/venue_registry.json', { venues: [] }).venues || [];
const registeredSourcesByName = new Map();
for (const source of registeredSources) {
  const aliases = [
    source.name,
    source.owner,
    source.id,
    ...String(source.owner || '').split(/\s*\/\s*/)
  ];
  for (const value of aliases.filter(Boolean)) {
    const key = normalizeArabicSearch(value);
    if (!registeredSourcesByName.has(key)) registeredSourcesByName.set(key, source);
  }
}

function registeredOrganizerSource(event = {}) {
  for (const value of [event.organizer, event.source_owner, event.source_label].filter(Boolean)) {
    const source = registeredSourcesByName.get(normalizeArabicSearch(value));
    if (source) return source;
  }
  return null;
}

function organizerJsonLdForEvent(event = {}) {
  return eventOrganizerJsonLd(event, registeredOrganizerSource(event));
}

fs.mkdirSync(distDir, { recursive: true });
// Copy the exact, licensed source fonts to the public tree on every build, including incremental ones.
const cardFontNames = ['IBMPlexSansArabic-Regular.woff2','IBMPlexSansArabic-Bold.woff2','IBMPlexSans-Regular.woff2','IBMPlexSans-Bold.woff2','OFL-Arabic.txt'];
const cardFontOutput = path.join(distDir, 'assets', 'fonts', 'eventlive');
fs.mkdirSync(cardFontOutput, { recursive: true });
for (const name of cardFontNames) fs.copyFileSync(new URL(`../assets/fonts/eventlive/${name}`, import.meta.url),path.join(cardFontOutput,name));
fs.mkdirSync(reportsDir, { recursive: true });
const initialArabicHtmlHashes = snapshotArabicHtmlHashes();
const resetGeneratedDirs = incrementalBuild
  ? [citiesDir, categoriesDir, audiencesDir, feedsDir]
  : [eventsDir, citiesDir, categoriesDir, audiencesDir, feedsDir, coversDir];
for (const generatedDir of resetGeneratedDirs) {
  if (fs.existsSync(generatedDir)) fs.rmSync(generatedDir, { recursive: true, force: true });
}
fs.mkdirSync(eventsDir, { recursive: true });
fs.mkdirSync(citiesDir, { recursive: true });
fs.mkdirSync(categoriesDir, { recursive: true });
fs.mkdirSync(audiencesDir, { recursive: true });
fs.mkdirSync(feedsDir, { recursive: true });
fs.mkdirSync(coversDir, { recursive: true });

// City-profiles destination layer (EVENTME-CITY-PROFILES-BRIEF.md). Loaded
// once here; writeFacetPages() looks up each city page's slug in this map
// and only calls renderCityPlacesSection()/renderCityPlacesJsonLd() when an
// entry exists — cities absent from the file render exactly as before (no
// empty section, no extra JSON-LD). scripts/validate-city-places.mjs owns
// schema conformance for this file; this build step trusts it (npm run
// validate runs first in every chain that also builds).
const cityPlacesData = loadCityPlacesFile();
const cityPlacesMap = cityPlacesBySlug(cityPlacesData);

const { redesignEventsPage } = await import('./events-page-redesign.mjs');
const { eventCardDesignCss, refineCatalogCards, isReviewedMismatchedCrop, coverIllustrationNote } = await import('./event-card-design.mjs');
const brandVisual = '<span class="brand-word" aria-label="EventLive"><span class="brand-sr">EventLive</span><span aria-hidden="true">EventL<span class="live-i">ı</span>ve</span></span>';
const brandCss = `<style id="eventlive-brand-pulse">
@keyframes eventliveLiveDotPulse {
  0%, 100% { opacity: .92; transform: translateX(-50%) scale(1); box-shadow: 0 0 0 0 rgba(229, 72, 77, .2); }
  58% { opacity: .7; transform: translateX(-50%) scale(.94); box-shadow: 0 0 0 5px rgba(229, 72, 77, 0); }
  82% { opacity: .9; transform: translateX(-50%) scale(1.01); box-shadow: 0 0 0 1px rgba(229, 72, 77, .08); }
}
.brand-word { display: inline-flex; align-items: baseline; white-space: nowrap; letter-spacing: 0; }
.brand-word .live-i { position: relative; display: inline-block; font-style: normal; line-height: .95; min-width: .18em; margin-inline: .01em; }
.brand-word .live-i::after { content: ""; position: absolute; width: .24em; height: .24em; border-radius: 999px; background: #c4212b; top: -.16em; left: 50%; transform: translateX(-50%); animation: eventliveLiveDotPulse 5.6s ease-in-out infinite; }
.live-dot { width: 6px; height: 6px; box-shadow: none; flex: none; }
.brand-sr { position: absolute !important; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; clip-path: inset(50%); }
.footer-links { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 10px; font-weight: 700; }
.footer-links a { color: #0d6b52; }
.footer { color: #566960 !important; }
.trust { color: #48635a !important; }
.primary, .btn.primary, .status-card.primary a { background: #006f67 !important; color: #fff !important; }
.status-card.primary .label, .status-card.primary .meta { color: rgba(255,255,255,.92) !important; }
.card h3 { text-align: center; -webkit-line-clamp: 3; min-height: auto; }
.card h3 a { unicode-bidi: plaintext; }
/* WO-7b: the cross-month multi-day date-tab badge (homeEventCard,
   scripts/generate-site.mjs). Lives here — brandCss, injected into every
   page by decorateBrandHtml() — rather than hand-edited into a dist
   shell's own <style> block, so every current AND future page that ever
   renders a .date-tab (today: index.html, weekend.html) gets it
   automatically. This is the only place this rule needs to exist. */
.date-tab.date-tab-range { display: flex; align-items: center; gap: 4px; padding: 5px 8px 4px; white-space: nowrap; }
.date-tab.date-tab-range .date-tab-part { display: flex; flex-direction: column; align-items: center; line-height: 1.05; }
.date-tab.date-tab-range .date-tab-part b { font-size: 13px; }
.date-tab.date-tab-range .date-tab-part span { font-size: 8.5px; }
.date-tab.date-tab-range .date-tab-sep { font-size: 11px; color: var(--muted); font-style: normal; padding: 0 1px; }
.breadcrumbs { display: flex; align-items: center; gap: 8px; padding: 18px 0 0; color: #66756f; font-size: .92rem; font-weight: 700; }
.breadcrumbs a { color: #0d6b52; }
.breadcrumbs strong { color: #10231d; font-weight: 800; max-width: 46ch; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.session { scroll-margin-top: 88px; }
.attendance-summary h2 { margin: 4px 0 2px; font-size: 1.45rem; }
.attendance-summary > p { margin: 0; color: var(--muted); }
.attendance-kicker { color: var(--green); font-size: .82rem; font-weight: 700; }
.attendance-facts { display:grid; grid-template-columns:1fr 1fr; gap:0 20px; margin:16px 0 4px; border-top:1px solid var(--line); }
.attendance-fact { min-width:0; padding:11px 0; border-bottom:1px solid var(--line); }
.attendance-fact dt { color:var(--muted); font-size:.78rem; }
.attendance-fact dd { margin:2px 0 0; color:var(--ink); font-weight:700; overflow-wrap:anywhere; }
/* WO-mobile-first-section-budget: the "home first-section <=700px @360px"
   mobile-browsing assertion is catalog-state-sensitive when the live board
   nav renders one 44x44 dot button per live event (measured: 16 live
   events -> 3 wrapped dot rows -> board chrome grows -> assertion goes
   red). The compact "N/total" counter (scripts/home-board-live.mjs) is a
   fixed-width substitute for the dots row; the media query below swaps to
   it under 640px so board chrome height stays constant regardless of live
   count. Hidden by default (desktop keeps the dots). */
.site-head + .hero .board-live-count { display:none; }
@media (prefers-reduced-motion: reduce) {
  .brand-word .live-i::after { animation: none; opacity: 1; box-shadow: 0 0 0 3px rgba(229, 72, 77, .18); }
}
@media (max-width: 760px) {
  .breadcrumbs strong { max-width: 24ch; }
  .event-detail .attendance-summary h2 { font-size:1.25rem; }
  .event-detail .attendance-facts { grid-template-columns:1fr; margin-top:12px; }
  .event-detail .attendance-fact { padding:9px 0; }
  details.more > summary, .cta-now, .card-foot a, .card-foot button { min-height: 44px; }
  .more-panel a { min-height: 44px; display:flex; align-items:center; }
  .site-head { padding-top:env(safe-area-inset-top); }
  .site-head .head-in { min-height:58px; gap:8px; }
  .site-head .brand { gap:8px; margin-inline-end:auto; min-width:0; }
  .site-head .brand .mark { width:34px; height:34px; border-radius:9px; flex:0 0 34px; }
  .site-head .brand b { font-size:18px; line-height:1; }
  .site-head .brand small { display:none; }
  .site-head .cta-now {
    display:none;
  }
  .site-head .cta-now .dot { background:var(--live); animation-duration:5.6s; }
  .site-head .burger { order:2; margin-inline-start:0; }
  .site-head .burger > summary {
    display:grid;
    place-items:center;
    width:44px;
    height:44px;
    min-height:44px;
    padding:0;
    border:1px solid var(--line);
    border-radius:8px;
    background:#fff;
    font-size:18px;
  }
  .site-head .more-panel { top:calc(58px + env(safe-area-inset-top)); }
  .site-head + .hero::before { opacity:.035; }
  .site-head + .hero .hero-in { gap:12px; padding:14px 0 18px; }
  .site-head + .hero .eyebrow { display:none; }
  .site-head + .hero h1 { margin-bottom:6px; font-size:24px; line-height:1.3; }
  .site-head + .hero .lead {
    margin-bottom:10px;
    font-size:13px;
    line-height:1.6;
    display:-webkit-box;
    -webkit-line-clamp:2;
    -webkit-box-orient:vertical;
    overflow:hidden;
  }
  .site-head + .hero .search-box input { min-height:46px; border-radius:10px; }
  .site-head + .hero .hero-ctas { gap:8px; margin-top:8px; }
  .site-head + .hero .hero-ctas .ghost { flex:1; min-height:44px; padding:7px 8px; text-align:center; font-size:12.5px; }
  .site-head + .hero .board { padding:12px; border-radius:12px; }
  .site-head + .hero .board-label { margin-bottom:4px; font-size:11.5px; }
  .site-head + .hero .board h2 { margin-bottom:2px; font-size:17px; line-height:1.35; }
  .site-head + .hero .board .b-meta { margin-bottom:8px; font-size:12px; }
  .site-head + .hero .countdown { gap:5px; margin-bottom:8px; }
  .site-head + .hero .cd-cell { padding:5px 3px 4px; border-radius:8px; }
  .site-head + .hero .cd-cell b { font-size:18px; }
  .site-head + .hero .cd-cell span { font-size:9.5px; }
  .site-head + .hero .board-actions { gap:6px; }
  .site-head + .hero .board-actions .primary,
  .site-head + .hero .board-actions .plain { flex:1; display:inline-flex; align-items:center; justify-content:center; min-height:44px; padding:7px 8px; border-radius:9px; text-align:center; font-size:12.5px; }
  .site-head + .hero .board-actions .plain { border:1px solid rgba(255,255,255,.18); }
  .site-head + .hero .board-stats { display:none; }
  .site-head + .hero .board-live-track { min-height:100px; }
  .site-head + .hero .board-live-card h2 { font-size:16px; line-height:1.3; margin-bottom:2px; max-height:2.6em; }
  .site-head + .hero .board-live-nav { gap:6px; margin-top:8px; padding-top:8px; }
  .site-head + .hero .board-live-arrow { font-size:16px; }
  .site-head + .hero .board-live-dots { gap:1px; }
  .card-row {
    scroll-padding-inline:16px;
    overscroll-behavior-inline:contain;
    -webkit-overflow-scrolling:touch;
  }
  .card-row .card {
    flex:0 0 min(82vw,320px);
    min-width:0;
    scroll-snap-align:start;
  }
  .card-row:focus-visible {
    outline:3px solid rgba(13,107,82,.35);
    outline-offset:4px;
  }
  .h-section-head { align-items:flex-start; }
  .h-section-head .more-link { display:inline-flex; align-items:center; min-height:44px; }
  /* WO-7b: tighten the cross-month date-tab-range badge at narrow widths
     (audited at 360-390px) so two day+month pairs plus the separator
     never overflow the card's cover-image corner. */
  .date-tab.date-tab-range { padding:4px 6px 3px; gap:2px; }
  .date-tab.date-tab-range .date-tab-part b { font-size:11.5px; }
  .date-tab.date-tab-range .date-tab-part span { font-size:7.5px; }
}
/* WO-mobile-first-section-budget: state-proof mobile board nav. Below
   640px, replace the per-event dot row with the fixed-width counter so
   .board-live-nav height never grows with live-event count (class ban:
   nav chrome must be constant regardless of catalog state). Desktop (and
   640-760px) keeps the dots — only this narrower band swaps. */
@media (max-width: 640px) {
  .site-head + .hero .board-live-nav {
    display:flex;
    flex-direction:row;
    align-items:center;
    justify-content:center;
    flex-wrap:nowrap;
    gap:8px;
  }
  .site-head + .hero .board-live-dots { display:none; }
  .site-head + .hero .board-live-count {
    display:inline-flex;
    align-items:center;
    gap:3px;
    min-height:44px;
    padding:0 2px;
    color:#fff;
    font-size:13px;
    font-weight:700;
    white-space:nowrap;
  }
  .site-head + .hero .board-live-count-sep { opacity:.6; }
}
</style>`;

const pageCss = `<style>
@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;700&display=swap');
:root{--bg:#f7f5ef;--ink:#10231d;--muted:#66756f;--line:#dfe6df;--card:#fffdf8;--green:#0d6b52;--green-dark:#07231c;--live:#c4212b;--gold:#b88a2a}
*{box-sizing:border-box}body{margin:0;font-family:"IBM Plex Sans Arabic",Tahoma,Arial,sans-serif;background:var(--bg);color:var(--ink);line-height:1.75}a{color:inherit;text-decoration:none}.wrap{width:min(1120px,calc(100% - 32px));margin:auto}.topbar{position:sticky;top:0;z-index:20;background:rgba(247,245,239,.92);backdrop-filter:blur(16px);border-bottom:1px solid var(--line)}.nav{height:72px;display:flex;align-items:center;justify-content:space-between;gap:18px}.brand{display:flex;align-items:center;gap:10px;font-weight:700}.brand-mark{display:grid;place-items:center;width:36px;height:36px;border-radius:8px;background:var(--green-dark);color:#fff;font-weight:700}.nav-links{display:flex;gap:18px;color:var(--muted);font-weight:700;font-size:.94rem}.mobile-site-menu{display:none;position:relative}.mobile-site-menu>summary{list-style:none;display:grid;place-items:center;width:44px;height:44px;border:1px solid var(--line);border-radius:8px;background:#fff;color:var(--ink);font-size:1.25rem;cursor:pointer}.mobile-site-menu>summary::-webkit-details-marker{display:none}.mobile-site-menu nav{position:fixed;top:64px;inset-inline:11px;z-index:40;display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:10px;border:1px solid var(--line);border-radius:10px;background:#fff;box-shadow:0 18px 40px rgba(16,35,29,.16)}.mobile-site-menu nav a{display:flex;align-items:center;min-height:44px;padding:8px 10px;border-radius:8px;background:#f7f5ef;font-weight:700}.cta{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;border:0;border-radius:8px;background:var(--green);color:#fff;padding:10px 14px;font:inherit;font-weight:700;cursor:pointer}.cta.is-saved{background:var(--green-dark)}.cta-status{flex-basis:100%;margin:0;color:var(--muted);font-size:.88rem}.hero{padding:54px 0 30px;background:linear-gradient(135deg,var(--green-dark),#0d6b52);color:#fff}.eyebrow{display:inline-flex;gap:8px;align-items:center;color:#f7df9a;font-weight:700}.live-dot{width:9px;height:9px;border-radius:999px;background:var(--live);box-shadow:0 0 0 4px rgba(229,72,77,.18)}h1{font-size:clamp(2rem,5vw,4.4rem);line-height:1.12;margin:14px 0 12px;letter-spacing:0}.lead{font-size:1.08rem;max-width:760px;color:rgba(255,255,255,.82)}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:16px}.section{padding:32px 0}.card,.activation-card{background:var(--card);border:1px solid var(--line);border-radius:8px;overflow:hidden;box-shadow:0 18px 40px rgba(16,35,29,.06)}.activation-card{padding:18px}.activation-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}.card-body{padding:18px}.cover{aspect-ratio:16/9;width:100%;object-fit:cover;background:#dfe6df}.meta{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0;color:var(--muted);font-size:.9rem}.chip{display:inline-flex;align-items:center;border:1px solid var(--line);border-radius:999px;padding:4px 9px;background:#fff}.chip-live{background:var(--live);border-color:var(--live);color:#fff}.title{font-size:1.18rem;font-weight:700;margin:0 0 8px}.signal-strip{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-top:18px}.signal{background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.18);border-radius:8px;padding:12px}.signal b{display:block;font-size:1.35rem}.facet-focus,.readiness{background:#fff;border:1px solid var(--line);border-radius:8px;padding:18px;margin:18px 0}.facet-primary{border-color:rgba(13,107,82,.35);box-shadow:0 16px 36px rgba(13,107,82,.09)}.signals{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px}.signal-check,.program-check{border:1px solid var(--line);border-radius:8px;padding:12px;background:#fff}.signal-check.good,.program-check{border-color:rgba(13,107,82,.35)}.signal-check.warn{border-color:rgba(229,72,77,.25)}.decision-score{font-size:2rem;font-weight:700;color:var(--green)}.timeline{display:grid;gap:10px;margin-top:14px}.session{border:1px solid var(--line);border-radius:8px;padding:12px;background:#fff}.footer{padding:28px 0;border-top:1px solid var(--line);color:var(--muted)}.footer-links{display:flex;flex-wrap:wrap;gap:12px;margin-top:10px;font-weight:700}.footer-links a{color:var(--green)}.event-quick-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}.event-quick-actions a{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:9px 14px;border:1px solid rgba(255,255,255,.28);border-radius:8px;background:rgba(255,255,255,.1);color:#fff;font-weight:700}@media(max-width:760px){html{scroll-padding-top:68px}.nav-links{display:none}.mobile-site-menu{display:block;margin-inline-start:auto}.nav{height:auto;min-height:64px;gap:8px}.brand{min-width:0}.brand b{font-size:.95rem}.brand-mark{flex:0 0 36px}.topbar .cta{padding-inline:10px;font-size:.82rem;white-space:nowrap}.hero{padding:26px 0 22px}.wrap{width:min(100% - 22px,1120px)}.facet-page .hero h1{font-size:1.8rem;margin-block:10px}.facet-page .hero .lead{font-size:.9rem;line-height:1.7;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.facet-page .hero .signal-strip{grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin-top:13px}.facet-page .hero .signal{padding:8px}.facet-page .hero .signal b{font-size:1.05rem}.facet-page .section{padding:18px 0}.facet-page .facet-focus{margin:0 0 14px;padding:14px}.facet-page .facet-focus h2{font-size:1.25rem;line-height:1.5;margin-block:6px}.facet-page .facet-focus p{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.facet-page .card-body>p{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.facet-page .card-body .meta{max-height:78px;overflow:hidden}.facet-page .card-body .meta .chip:nth-child(n+4){display:none}.facet-page .card-body .cta{min-height:44px}.event-detail .breadcrumbs{padding-top:10px;white-space:nowrap;overflow:hidden}.event-detail .breadcrumbs strong{display:none}.event-detail .hero h1{font-size:1.7rem;line-height:1.3;margin-block:10px}.event-detail .hero .lead{font-size:.92rem;line-height:1.75;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}.event-detail .hero .signal-strip{grid-template-columns:1fr 1fr;gap:8px;margin-top:14px}.event-detail .hero .signal{padding:9px}.event-detail .hero .signal b{font-size:.92rem;line-height:1.5}.event-detail .section{padding:20px 0}.event-detail .readiness{margin:0;padding:14px}.event-detail .signals{grid-template-columns:1fr 1fr;gap:8px}.event-detail .signal-check{padding:9px;font-size:.82rem}.event-detail .readiness>.meta{display:grid;grid-template-columns:1fr 1fr;gap:8px}.event-detail .readiness>.meta .cta{width:100%;min-height:44px}.event-detail .cta-status{grid-column:1/-1}.event-detail .event-quick-actions a{flex:1 1 calc(50% - 4px);padding-inline:8px}.event-detail .program-check{padding:11px}.event-detail .session{padding:11px}.event-detail .session-top{gap:6px}.event-detail .footer-links a{min-height:44px;display:inline-flex;align-items:center}}
/* The full detail/catalog header overflows translated labels before the
   760px phone breakpoint. Re-use its accessible compact menu on tablets. */
@media (min-width:761px) and (max-width:960px) {
  .topbar .nav-links { display:none }
  .topbar .mobile-site-menu { display:block; margin-inline-start:auto }
}

.day-groups{padding-top:8px}.day-group{margin-top:26px;scroll-margin-top:80px}.day-group:first-of-type{margin-top:14px}.day-group h3{font-size:1.1rem;margin:0 0 12px}
.city-places .city-places-intro{max-width:760px;color:var(--muted)}.city-places .place-category-group{margin-top:26px}.city-places .place-category-group:first-of-type{margin-top:18px}.city-places .place-category-heading{font-size:1.1rem;margin:0 0 12px}.city-places .osm-attribution{margin-top:22px;color:var(--muted);font-size:.86rem}.city-places .osm-attribution a{color:var(--green);font-weight:700}.city-places .place-media img{width:100%;aspect-ratio:4/3;object-fit:cover;display:block}.city-places .place-photo-credit{margin:6px 12px 0;color:var(--muted);font-size:.78rem}.city-places .place-photo-credit a{color:var(--green);font-weight:700}
</style>`;

const agendaCss = `<style>
.agenda-head{display:flex;align-items:end;justify-content:space-between;gap:16px}.agenda-head p{margin:0;color:#5f6e68}.agenda-head .eyebrow{color:#72530a}
.agenda-live-summary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:16px 0}.agenda-live-item{border:1px solid var(--line);border-radius:8px;padding:12px;background:#fff}.agenda-live-item span{display:block;color:var(--muted);font-size:.86rem}.agenda-live-item b{display:block;margin-top:4px}
.agenda-toolbar{display:grid;grid-template-columns:minmax(240px,1fr) minmax(190px,.45fr);gap:10px;margin:14px 0}.agenda-search,.agenda-room{width:100%;min-height:46px;border:1px solid var(--line);border-radius:8px;background:#fff;color:var(--ink);padding:10px 12px;font:inherit}
.agenda-toolbar-single{grid-template-columns:1fr}
.agenda-days{display:flex;gap:8px;overflow-x:auto;padding:2px 0 8px;scroll-snap-type:x proximity}.agenda-day{flex:0 0 auto;min-height:42px;border:1px solid var(--line);border-radius:8px;background:#fff;color:var(--ink);padding:8px 12px;font:inherit;font-weight:700;cursor:pointer;scroll-snap-align:start}.agenda-day[aria-pressed="true"]{background:var(--green-dark);border-color:var(--green-dark);color:#fff}.agenda-count{color:#5f6e68;font-weight:700}
.session[hidden]{display:none}.session.is-live{border-color:var(--live);box-shadow:inset 4px 0 0 var(--live)}.session.is-ended{background:#f3f4f1;border-color:#d7dfd9}.session.is-ended .session-status{color:#566960;font-weight:700}.session-top{display:flex;align-items:flex-start;justify-content:space-between;gap:14px}.session-time{white-space:nowrap;color:var(--green);font-weight:700}.session b{unicode-bidi:plaintext}.session-speaker{margin:6px 0 0;color:var(--muted);font-size:.92rem}.session-source{color:var(--green);font-size:.88rem;font-weight:700}.session-status{color:var(--muted);font-size:.84rem}
@media(max-width:760px){.agenda-toolbar,.agenda-live-summary{grid-template-columns:1fr}.agenda-head,.session-top{align-items:flex-start;flex-direction:column}.session-time{white-space:normal}}
</style>`;

// WO-6: event detail page reorganization — decisive hero (cover image as a
// side column on wide screens, above the content on mobile), the "الآن"
// strip, the merged practical-info facts, and the mobile-only sticky CTA
// bar. Scoped to .event-detail so no other page is affected.
const eventDetailCss = `<style>
.event-detail .event-hero-in{display:flex;flex-wrap:wrap;gap:26px;align-items:center}
.event-detail .event-hero-main{flex:1 1 320px;min-width:0}
.event-detail .event-hero-line{margin:10px 0 0;color:rgba(255,255,255,.85);font-weight:700}
.event-detail .event-hero-media{flex:1 1 280px;max-width:420px}
.event-detail .event-hero-media .cover{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:10px;box-shadow:0 18px 40px rgba(0,0,0,.22)}
.event-detail .event-hero-ctas{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}
.event-detail .event-hero-ctas .hero-cta-primary{background:#fff;color:var(--green-dark)}
.event-detail .event-hero-ctas .hero-cta-secondary{background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.32);color:#fff}
.event-detail .event-hero-ctas .hero-cta-secondary.is-saved{background:rgba(255,255,255,.32)}
.event-detail .event-hero-main .cta-status{flex-basis:100%;margin:8px 0 0;color:rgba(255,255,255,.78);font-size:.86rem}
.event-detail .event-now-strip{padding-top:0}
.event-detail .event-now{padding:14px 18px}
.event-detail .event-now-value{margin:2px 0 0;font-size:1.15rem;font-weight:700}
.event-detail .practical-facts{border-top:0;margin-top:4px}
.event-detail .practical-fact{border-bottom:1px solid var(--line)}
.event-detail .mobile-sticky-cta{display:none}
@media(max-width:760px){
  .event-detail .event-hero-in{flex-direction:column}
  .event-detail .event-hero-media{order:-1;max-width:none;flex:none}
  .event-detail .event-hero-media .cover{aspect-ratio:16/9;max-height:170px}
  .event-detail .event-hero-ctas{margin-top:12px}
  .event-detail main{padding-bottom:82px}
  .event-detail .mobile-sticky-cta{
    display:flex;
    gap:8px;
    position:fixed;
    inset-inline:0;
    bottom:0;
    z-index:30;
    padding:10px 14px calc(10px + env(safe-area-inset-bottom));
    background:rgba(255,253,248,.98);
    backdrop-filter:blur(10px);
    border-top:1px solid var(--line);
    box-shadow:0 -12px 30px rgba(16,35,29,.14);
    visibility:hidden;
    opacity:0;
    transform:translateY(8px);
    transition:opacity .2s ease,transform .2s ease,visibility .2s;
  }
  .event-detail .mobile-sticky-cta.is-visible{visibility:visible;opacity:1;transform:translateY(0)}
  .event-detail .mobile-sticky-cta .cta{flex:1;min-width:0;min-height:44px;padding-inline:8px;font-size:.86rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
}
@media(prefers-reduced-motion:reduce){.event-detail .mobile-sticky-cta{transition:none}}
</style>`;

function readJson(relativePath, fallback = {}) {
  const fullPath = path.join(root, relativePath);
  if (!fs.existsSync(fullPath)) return fallback;
  return JSON.parse(fs.readFileSync(fullPath, 'utf8'));
}

function writeJson(relativePath, value) {
  writeText(path.join(distDir, relativePath), `${JSON.stringify(value, null, 2)}\n`);
}

// Build evidence is kept with operator reports, never under the deployable tree.
function writePrivateQualityReport(name, value) {
  writeText(path.join(reportsDir, name), `${JSON.stringify(value, null, 2)}\n`);
  fs.rmSync(path.join(distDir, 'reports', name), { force: true });
}

// Both stamping passes must agree on where the state lives, including the
// EVENTLIVE_SEO_STATE_PATH override the regression tests rely on to avoid
// rewriting the corpus they measure.
function seoStatePath() {
  return process.env.EVENTLIVE_SEO_STATE_PATH
    ? path.resolve(root, process.env.EVENTLIVE_SEO_STATE_PATH)
    : path.join(root, 'data', 'seo_page_state.json');
}

function prepareSeoDiscovery(events) {
  // The canonical state — one row per page, {fingerprint, modified_at} — is what
  // gives every sitemap URL its <lastmod>. It is overridable so a REGRESSION TEST
  // can rebuild the site without writing to it.
  //
  // Four tests spawn a full build with EVENTLIVE_FORCE_SEO_REFRESH=true, in the
  // real working directory, to get a deterministic result; two of them
  // (test:i18n-contract, test:event-page-reorg) sit in the blocking Regression
  // checks block, which runs AFTER the publish build and BEFORE the persist step.
  // Force-refresh discards the previous state and stamps every row with that
  // instant, and the result was then committed as the new truth. A test may not
  // rewrite the state of the corpus it is measuring.
  const statePath = seoStatePath();
  const previousState = !forceSeoRefresh && fs.existsSync(statePath)
    ? JSON.parse(fs.readFileSync(statePath, 'utf8'))
    : { version: 1, pages: {} };
  const reconciled = reconcileSeoPageState(events, previousState, buildAt);
  // An overridden path may point somewhere that does not exist yet on a fresh
  // checkout — the cache directory is created further down, too late for this.
  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  // Carry static_pages through. This pass owns `pages` (event records) and runs
  // early; stampPageFreshness owns `static_pages` and runs at the very end,
  // after the decoration pass. Writing reconciled.state verbatim here wiped the
  // static map on every build, so every static page looked new to the pass that
  // was supposed to prove it was not.
  // Read from the FILE, not from previousState: under EVENTLIVE_FORCE_SEO_REFRESH
  // previousState is deliberately empty, and carrying that emptiness through wiped
  // the output fingerprints too. The two maps answer different questions —
  // `pages` is "did the event RECORD change" (what to re-render, what to send to
  // IndexNow), `static_pages` is "did the page's OUTPUT change" (what to claim as
  // its modification date) — and a force refresh has no business discarding the
  // second. Measured before this line was fixed: a forced refresh restamped all
  // 1,699 pages, which is exactly the false claim this mechanism exists to end.
  let carriedStaticPages = {};
  try {
    if (fs.existsSync(statePath)) {
      const onDisk = JSON.parse(fs.readFileSync(statePath, 'utf8'));
      if (onDisk?.static_pages && typeof onDisk.static_pages === 'object') carriedStaticPages = onDisk.static_pages;
    }
  } catch {
    carriedStaticPages = {};
  }
  fs.writeFileSync(statePath, `${JSON.stringify({ ...reconciled.state, static_pages: carriedStaticPages }, null, 2)}\n`, 'utf8');

  const currentUrls = buildIndexNowDelta({
    changedEvents: reconciled.changedEvents,
    removedSlugs: reconciled.removedSlugs,
    siteUrl
  });
  const cacheDir = path.join(root, '.eventlive-cache');
  fs.mkdirSync(cacheDir, { recursive: true });
  const deltaPath = path.join(cacheDir, 'indexnow-delta.json');
  const batchId = String(process.env.EVENTLIVE_INDEXNOW_BATCH_ID || process.env.GITHUB_RUN_ID || '').trim();
  let previousDelta = {};
  try {
    if (fs.existsSync(deltaPath)) previousDelta = JSON.parse(fs.readFileSync(deltaPath, 'utf8'));
  } catch {
    previousDelta = {};
  }
  const urls = mergeIndexNowBatchUrls({ currentUrls, previousDelta, batchId });
  fs.writeFileSync(deltaPath, `${JSON.stringify({
    generated_at: buildAt,
    batch_id: batchId || null,
    changed_events: reconciled.changedEvents.length,
    unchanged_events: reconciled.unchangedEvents.length,
    removed_events: reconciled.removedSlugs.length,
    current_urls: currentUrls.length,
    urls
  }, null, 2)}\n`, 'utf8');

  return {
    changed_events: reconciled.changedEvents.length,
    unchanged_events: reconciled.unchangedEvents.length,
    removed_events: reconciled.removedSlugs.length,
    indexnow_urls: urls.length,
    indexnow_key: fs.readFileSync(path.join(root, 'data', 'indexnow-key.txt'), 'utf8').trim(),
    changed_event_slugs: reconciled.changedEvents.map((event) => event.file_slug),
    removed_event_slugs: reconciled.removedSlugs
  };
}

function writeText(fullPath, value) {
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  if (fs.existsSync(fullPath) && fs.readFileSync(fullPath, 'utf8') === value) return false;
  fs.writeFileSync(fullPath, value, 'utf8');
  return true;
}

function snapshotArabicHtmlHashes() {
  if (!fs.existsSync(distDir)) return new Map();
  const rows = new Map();
  for (const filePath of walkFiles(distDir)) {
    if (path.extname(filePath).toLowerCase() !== '.html') continue;
    const relativePath = path.relative(distDir, filePath).replaceAll(path.sep, '/').normalize('NFC');
    if (relativePath.startsWith('en/')) continue;
    rows.set(relativePath, crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex'));
  }
  return rows;
}

// Every static page carried THREE claims about its own freshness, and all three
// said "modified at this build instant":
//   1. <meta property="og:updated_time">
//   2. JSON-LD "dateModified" — the one Google actually reads
//   3. its <lastmod> row in sitemap.xml
// Measured by building twice with no input change: those timestamps were the
// ONLY difference between the two renderings of every static page. The site was
// telling crawlers that 105 pages change several times a day, every day, when
// nothing about them had changed at all. <lastmod> is a claim Google acts on
// only "if it's consistently and verifiably accurate"
// (developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap);
// a page that cries freshness daily teaches a crawler to discount the field —
// including on the pages that genuinely did change.
//
// Event pages are already honest: they carry event.seo_modified_at, stamped from
// a fingerprint of the event record. This pass gives every OTHER page the same
// treatment, fingerprinting what it actually has: its own rendered output.
//
// The three timestamps are masked out before hashing. Without that the hash
// would be self-referential — the field feeds the hash, the hash sets the field,
// and nothing ever converges.
//
// Runs after the decoration pass (that pass is what makes a page final) and
// before the change manifest, so the manifest sees the true final bytes.
//
// Deliberately NOT reset by EVENTLIVE_FORCE_SEO_REFRESH: force-refresh exists to
// re-render everything, and discarding these hashes would destroy the only
// evidence of which pages the re-render actually changed. A template change that
// alters a page's output moves its date through the hash comparison by itself.
function stampPageFreshness() {
  const sitemapPath = path.join(distDir, 'sitemap.xml');
  if (!fs.existsSync(sitemapPath)) return { stamped: 0, unchanged: 0 };

  const statePath = seoStatePath();
  let state = { version: 1, pages: {} };
  try {
    if (fs.existsSync(statePath)) state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
  } catch {
    state = { version: 1, pages: {} };
  }

  const xml = fs.readFileSync(sitemapPath, 'utf8');
  // The sitemap decides eligibility, so this cannot drift from what writeSitemap
  // decided: owner-only pages, redirect stubs, alias pages and noindex pages are
  // already absent from it.
  const relativeForLoc = (loc) => {
    const clean = decodeURIComponent(String(loc).replace(`${siteUrl}/`, '')).normalize('NFC');
    return clean === '' ? 'index.html' : clean;
  };

  const sources = new Map();
  const hashes = new Map();
  for (const match of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const relative = relativeForLoc(match[1]);
    // Event pages are included too. Their DATA fingerprint decides what gets
    // re-rendered and what IndexNow is told, which is right for those jobs, but it
    // cannot answer "did this page's output change" — and a template change makes
    // run-smart-build discard the data fingerprints entirely, so every event page
    // was restamped on almost every deploy. Measured on the live sitemap the day
    // this was written: 3,188 event URLs carrying one single <lastmod>. The output
    // hash answers the question directly and needs no build-mode signal at all.
    //
    // en/ is excluded because the localiser clones each Arabic <url> node, lastmod
    // included, and generates the English page from the Arabic one.
    if (relative.startsWith('en/')) continue;
    const filePath = path.join(distDir, relative);
    if (!fs.existsSync(filePath)) continue;
    const html = fs.readFileSync(filePath, 'utf8');
    sources.set(relative, { filePath, html });
    hashes.set(relative, crypto.createHash('sha256').update(maskFreshnessClaims(html)).digest('hex'));
  }

  const reconciled = reconcileStaticPageState(hashes, state, buildAt);

  for (const [relative, { filePath, html }] of sources) {
    const row = reconciled.staticPages[relative];
    if (!row) continue;
    const next = applyFreshnessClaims(html, row.modified_at, escapeHtml(formatDate(row.modified_at)));
    if (next !== html) fs.writeFileSync(filePath, next, 'utf8');
  }

  const nextXml = xml.replace(
    /<loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>/g,
    (whole, loc) => {
      const row = reconciled.staticPages[relativeForLoc(loc)];
      return row ? `<loc>${loc}</loc><lastmod>${row.modified_at.slice(0, 10)}</lastmod>` : whole;
    }
  );
  if (nextXml !== xml) fs.writeFileSync(sitemapPath, nextXml, 'utf8');

  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  fs.writeFileSync(statePath, `${JSON.stringify({ ...state, static_pages: reconciled.staticPages }, null, 2)}\n`, 'utf8');

  return { stamped: reconciled.changedPaths.length, unchanged: hashes.size - reconciled.changedPaths.length };
}

function writeHtmlChangeManifest(before, metadata = {}, after = snapshotArabicHtmlHashes()) {
  const changed = [...after]
    .filter(([relativePath, hash]) => before.get(relativePath) !== hash)
    .map(([relativePath]) => relativePath)
    .sort();
  const removed = [...before.keys()].filter((relativePath) => !after.has(relativePath)).sort();
  const cacheDir = path.join(root, '.eventlive-cache');
  fs.mkdirSync(cacheDir, { recursive: true });
  const manifest = {
    schema: 'eventlive.site-change-manifest.v1',
    generated_at: buildAt,
    mode: incrementalBuild ? 'incremental' : 'full',
    changed_html: changed,
    removed_html: removed,
    ...metadata
  };
  fs.writeFileSync(path.join(cacheDir, 'site-change-manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  return manifest;
}

function stripTrailingWhitespace(value = '') {
  return String(value).replace(/[ \t]+$/gm, '');
}

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Inverse of escapeHtml() — see scripts/html-entities.mjs for why any pass
// that reads a value back out of rendered markup must decode before re-emitting
// it. Aliased here so call sites read as the local pair escapeHtml/unescapeHtml.
const unescapeHtml = decodeHtmlEntities;

function safeHref(value = '') {
  try {
    const url = new URL(String(value || '').trim());
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '#';
  } catch {
    return '#';
  }
}

function slugify(value = 'event') {
  const slug = String(value || 'event')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 110);
  return slug || 'event';
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function dateValue(value) {
  const date = new Date(value || '');
  return Number.isNaN(date.getTime()) ? null : date;
}

function sortEventsByStart(events = []) {
  return [...events].sort((a, b) => {
    const aStart = dateValue(a.starts_at)?.getTime();
    const bStart = dateValue(b.starts_at)?.getTime();
    const aKey = Number.isFinite(aStart) ? aStart : Number.POSITIVE_INFINITY;
    const bKey = Number.isFinite(bStart) ? bStart : Number.POSITIVE_INFINITY;
    if (aKey !== bKey) return aKey - bKey;
    return a.title.localeCompare(b.title, 'ar');
  });
}

function isInActiveWindow(event, nowMs, windowMs, includeActive = true) {
  const start = dateValue(event.starts_at)?.getTime();
  if (!Number.isFinite(start)) return false;
  if (event.status === 'ended') return false;

  const end = dateValue(event.ends_at || event.starts_at)?.getTime();
  const windowSpanMs = Number.isFinite(windowMs) && Number.isFinite(nowMs) ? Math.max(0, windowMs - nowMs) : 0;
  if (includeActive && start <= nowMs && start >= (nowMs - windowSpanMs) && (!Number.isFinite(end) || end >= nowMs)) return true;
  return start >= nowMs && start <= windowMs;
}

function eventsForWindow(events = [], referenceMs, hours) {
  const now = referenceMs || Date.now();
  const limitMs = now + (hours * 60 * 60 * 1000);
  return sortEventsByStart(events.filter((event) => isInActiveWindow(event, now, limitMs, true)));
}

function formatDate(value) {
  const date = dateValue(value);
  if (!date) return 'لم يحدد الوقت';
  return new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Riyadh'
  }).format(date);
}

function formatEventDate(event, value = event.starts_at) {
  if (hasSourcedClock(event) || (value === event.starts_at && event.time_precision === 'exact-start-unknown-end')) return formatDate(value);
  const date = dateValue(value);
  if (!date) return 'لم يحدد الوقت';
  return new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { dateStyle: 'medium', timeZone: 'Asia/Riyadh' }).format(date);
}

function absoluteUrl(relativePath = '') {
  return `${siteUrl}/${String(relativePath).replace(/^\.\//, '')}`;
}

function publicAssetUrl(value = '') {
  if (!value) return '';
  const text = String(value);
  if (/^https?:\/\//i.test(text)) return text;
  return absoluteUrl(text.replace(/^\//, ''));
}

function isOnlineEvent(event = {}) {
  const text = [
    event.city,
    event.city_label,
    event.venue,
    event.venue_address,
    event.training_delivery,
    event.delivery_mode,
    event.attendance_mode
  ].filter(Boolean).join(' ');
  return /\bOnline\b|عن بعد|افتراضي|افتراضية|تفاعلية مباشرة|أونلاين|اونلاين/i.test(text);
}

// Sourced from scripts/city-name-registry.mjs (single source of truth for
// Saudi city display names) — see that file's header comment.
const cityLabelMap = new Map(CITY_NAME_REGISTRY.map((city) => [city.en, city.ar]));

// Sourced from scripts/city-name-registry.mjs — see cityLabelMap above.
const citySlugMap = new Map(CITY_NAME_REGISTRY.filter((city) => city.slug).map((city) => [city.en, city.slug]));

function cityLabel(city) {
  return cityLabelMap.get(city) || city;
}

// Some events carry a delivery mode where a city name belongs ("عن بعد",
// "Online"). Those labels are fine on their own but break the moment a
// template puts a preposition in front of them: "{title} في {city}" renders
// "... في عن بعد" in Arabic and "... in Online" in English, and that reads
// back to the visitor straight out of the SERP title. Callers that build such
// a phrase must ask first.
const NON_PLACE_CITY_LABELS = /^(?:عن بعد|عن بُعد|أونلاين|اونلاين|افتراضي|افتراضية|online|virtual|remote)$/i;

function isNonPlaceCityLabel(city = '') {
  return NON_PLACE_CITY_LABELS.test(String(city).trim());
}

// Arabic "where" fragment for SEO titles/descriptions: a real city takes "في",
// a delivery mode stands alone.
function arabicPlacePhrase(city = '') {
  const label = String(city).trim();
  if (!label) return '';
  return isNonPlaceCityLabel(label) ? 'عن بعد' : `في ${label}`;
}

function citySlug(city) {
  return citySlugMap.get(city) || slugify(city);
}

function categorySlug(category = '', event = {}) {
  const definition = categoryDefinition(category, event) || categoryDefinitionByKey(category);
  if (!definition) {
    throw new Error(`Unknown category "${category}" for event ${event.id || '(missing id)'}`);
  }
  return definition.key;
}

function categoryLabel(slug, original = '') {
  const definition = categoryDefinitionByKey(canonicalCategorySlug(slug)) || categoryDefinition(original);
  if (!definition) throw new Error(`Unknown category label for "${slug || original}"`);
  return definition.label_ar;
}

const strategicCoverageCities = [
  'Riyadh',
  'Jeddah',
  'Makkah',
  'Madinah',
  'Dammam',
  'Khobar',
  'Dhahran',
  'AlUla',
  'Abha',
  'Aseer',
  'Khamis Mushait',
  'Buraydah',
  'Taif',
  'Tabuk',
  'Hail',
  'Jazan',
  'Najran',
  'Yanbu',
  'Al Ahsa',
  'Thuwal',
  'Qatif',
  'Diriyah',
  'Jubail',
  'Online',
  'Nationwide'
];

const strategicCoverageCategories = CATEGORY_TAXONOMY.map((category) => [category.key, category.label_ar]);

const saudiRegions = [
  ['al-baha-region', 'منطقة الباحة', ['Al Baha']],
  ['al-jawf-region', 'منطقة الجوف', ['Sakaka', 'Dumat Al Jandal']],
  ['northern-borders-region', 'منطقة الحدود الشمالية', ['Arar', 'Rafha', 'Turaif']],
  ['tabuk-region', 'منطقة تبوك', ['Tabuk', 'NEOM']],
  ['hail-region', 'منطقة حائل', ['Hail']],
  ['najran-region', 'منطقة نجران', ['Najran']],
  ['madinah-region', 'منطقة المدينة المنورة', ['Madinah', 'Yanbu', 'AlUla']],
  ['jazan-region', 'منطقة جازان', ['Jazan']],
  ['qassim-region', 'منطقة القصيم', ['Buraydah', 'Unaizah', 'Rass']],
  ['riyadh-region', 'منطقة الرياض', ['Riyadh', 'Diriyah', 'Al Kharj', 'Dawadmi', 'Majmaah', 'Shaqra']],
  ['eastern-region', 'المنطقة الشرقية', ['Dammam', 'Khobar', 'Dhahran', 'Jubail', 'Qatif', 'Al Ahsa', 'Hafar Al Batin']],
  ['makkah-region', 'منطقة مكة المكرمة', ['Jeddah', 'Makkah', 'Taif', 'Thuwal', 'Rabigh']],
  ['aseer-region', 'منطقة عسير', ['Aseer', 'Abha', 'Khamis Mushait']]
];

function eventIdentity(event) {
  return `${normalizeArabicSearch(event.title || '')}|${event.starts_at || ''}|${normalizeSaudiCity(event.city || event.venue || '', 'Saudi Arabia')}`;
}

function coverContentSignature(event) {
  return crypto.createHash('sha1').update(`${event.title || ''}|${event.city || ''}`).digest('hex').slice(0, 16);
}

// EN cover title resolution mirrors generate-localized-site.mjs's
// through reviewedTitleMap, so a generated EN cover does not push unreviewed title text.
// The separate map below still translates generic scene metadata.
let cachedEnTitleExactMap = null;
function enTitleExactMap() {
  if (cachedEnTitleExactMap) return cachedEnTitleExactMap;
  // Defensive: some test fixtures (e.g. url-attribute-xss-regression-test.mjs)
  // run this script against a minimal temp copy of the repo that only
  // includes data/, not locales/ — this file is otherwise unused by this
  // module, so a missing/unreadable copy must degrade to "no static
  // dictionary hits" rather than crash the build.
  const staticLocalePath = path.join(root, 'locales', 'en-SA-static.json');
  const map = fs.existsSync(staticLocalePath) ? { ...JSON.parse(fs.readFileSync(staticLocalePath, 'utf8')) } : {};
  for (const category of CATEGORY_TAXONOMY) map[category.label_ar] = category.label_en;
  for (const entry of Object.values(contentTranslator.cache.entries || {})) {
    if (!entry?.source || !entry?.text || !isReviewedTitleMethod(entry.method)) continue;
    const source = normalizeContentText(entry.source);
    const translated = fixedLineCacheText(source, normalizeContentText(entry.text), entry.target_lang, entry.method);
    if (!source || !translated) continue;
    if (entry.source_lang === 'en' && entry.target_lang === 'ar' && !map[translated]) map[translated] = source;
    else if (entry.source_lang === 'ar' && entry.target_lang === 'en' && !map[source]) map[source] = translated;
  }
  cachedEnTitleExactMap = map;
  return map;
}

// Must run AFTER contentTranslator.localizeEventProse(event, 'ar', ...) has
// settled event.title/event.title_original for this build (same ordering
// requirement as fallbackCover() above — see buildEvents()).
let cachedReviewedTitleEn;
function resolveEventTitleEn(event) {
  const original = normalizeContentText(event.title_original || event.title);
  cachedReviewedTitleEn ??= reviewedTitleMap(contentTranslator.cache.entries, normalizeContentText);
  const reviewed = officialEventTitleReview(event, event.source_url);
  if (reviewed) return reviewed.title;
  return original === tantoraOfficial.title ? tantoraOfficial.titleEn : (cachedReviewedTitleEn.get(original) || original);
}

function coverContentSignatureEn(titleEn, city) {
  return crypto.createHash('sha1').update(`en|${titleEn || ''}|${city || ''}`).digest('hex').slice(0, 16);
}

// Writes the English-baked variant of a generated cover, reusing the exact
// visual layout as fallbackCover() (see that function for why the SVG looks
// the way it does) but baking titleEn instead of event.title, and the plain
// English city key (event.city, e.g. "Riyadh") instead of the Arabic
// cityLabel() display name. Only called when resolveEventTitleEn() resolved
// to genuine, non-Arabic text — see buildEvents() for the AR-fallback branch
// taken when no EN title is available.
function fallbackCoverEn(event, titleEn) {
  const file = `${event.file_slug || event.id}.svg`;
  const fullPath = path.join(coversEnDir, file);
  const cityEn = event.city || 'Saudi Arabia';
  const svg = renderNeutralCover({
    title: titleEn, city: cityEn, categoryKey: event.category_slug,
    locale: 'en', signature: coverContentSignatureEn(titleEn, cityEn)
  });
  writeText(fullPath, svg);
  return `/assets/event-covers/en/${file}`;
}

function fallbackCover(event) {
  const file = `${event.file_slug || event.id}.svg`;
  const fullPath = path.join(coversDir, file);
  const svg = renderNeutralCover({
    title: event.title, city: cityLabel(event.city || 'Saudi Arabia'),
    categoryKey: event.category_slug, locale: 'ar', signature: coverContentSignature(event)
  });
  writeText(fullPath, svg);
  return `/assets/event-covers/${file}`;
}

function localImagePathExists(publicPath = '') {
  if (!String(publicPath || '').startsWith('/')) return false;
  return fs.existsSync(path.join(distDir, publicPath.replace(/^\//, '')));
}

function localizeEventImage(imageUrl = '') {
  const value = String(imageUrl || '').trim();
  if (!value) return '';
  if (isRejectedImageAssetUrl(value)) return '';
  if (value.startsWith('/assets/event-images/')) return localImagePathExists(value) ? value : '';
  if (value.startsWith('/assets/event-covers/')) return localImagePathExists(value) ? value : '';
  if (!/^https?:\/\//i.test(value)) return value;
  let normalizedUrl = value;
  try {
    normalizedUrl = new URL(value).href;
  } catch {
    normalizedUrl = value;
  }
  const record = imageCacheManifest.images?.[value] || imageCacheManifest.images?.[normalizedUrl];
  if (!record?.public_path || !record.file) return '';
  return fs.existsSync(path.join(root, record.file)) ? record.public_path : '';
}

function remoteImageCandidate(...values) {
  for (const value of values.map((item) => String(item || '').trim())) {
    if (!/^https?:\/\//i.test(value)) continue;
    try {
      const url = new URL(value);
      if (!isLikelyImageAssetUrl(url.href)) continue;
      return url.href;
    } catch {
      continue;
    }
  }
  return '';
}

function loadPreviousEvents() {
  const previous = readJson('dist/events.json', { events: [] });
  const byId = new Map();
  const byIdentity = new Map();
  for (const event of previous.events || []) {
    if (event.id) byId.set(event.id, event);
    byIdentity.set(eventIdentity(event), event);
  }
  return { byId, byIdentity };
}

function makeDemoEvent(demo) {
  if (!demo.program) return null;
  const sessions = (demo.sessions || []).map((session) => ({
    id: session.id,
    title: session.session_title,
    starts_at: session.start_at,
    ends_at: session.end_at,
    session_type: session.session_type,
    track: session.track,
    speaker: session.speaker,
    moderator: session.moderator,
    room: session.room
  }));
  return {
    id: 'demo-event',
    slug: 'demo-event',
    title: demo.program.program_title,
    organizer: demo.program.organizer_display_name || demo.program.organizer_name,
    city: demo.program.city,
    venue: demo.program.venue,
    venue_address: demo.program.venue_address,
    category: 'technology training',
    summary: 'نموذج فعالية حي يوضح تجربة EventLive عند وصول الزائر: الجلسة الحالية، التالية، القاعة، ومعلومات الوصول.',
    starts_at: demo.program.event_start,
    ends_at: demo.program.event_end,
    updated_at: demo.program.updated_at,
    sessions,
    live_updates: Array.isArray(demo.live_updates) ? demo.live_updates : [],
    sessions_count: sessions.length,
    tracks_count: unique(sessions.map((session) => session.track)).length,
    rooms_count: unique(sessions.map((session) => session.room)).length,
    live_updates_count: (demo.live_updates || []).length,
    linked_live_updates_count: (demo.live_updates || []).length,
    source_label: demo.program.source_label,
    source_url: siteUrl,
    evidence_url: siteUrl,
    source_confidence: 'approved-source',
    approval_status: 'published',
    published_by: 'EventLive Operations',
    live_schedule_ready: true,
    audiences: ['tech', 'professionals', 'general'],
    tags: ['live-schedule', 'technology', 'government'],
    maps_url: demo.program.maps_url,
    directions_url: demo.program.directions_url,
    parking_note: demo.program.parking_note,
    gate_label: demo.program.gate_label,
    check_in_note: demo.program.check_in_note,
    arrival_note: demo.program.arrival_note,
    public_transport_note: demo.program.public_transport_note,
    richness_score: 8
  };
}

function enrichEventSummary(summary, event) {
  const clean = String(summary || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length >= 120) return clean;
  const parts = [
    clean,
    `${event.title} ضمن ${event.category_label || 'فعاليات السعودية'} في ${event.city_label || cityLabel(event.city)}.`,
    eventEndIsUnknown(event) ? `تبدأ الفعالية ${formatEventDate(event, event.starts_at)} ولم يُعلن وقت الانتهاء.` : `تبدأ الفعالية ${formatEventDate(event, event.starts_at)} وتنتهي ${formatEventDate(event, event.ends_at)} حسب البيانات المتاحة.`,
    event.live_schedule_ready
      ? 'تتوفر لها صفحة جدول حي تساعد الزائر على متابعة الحالة والوقت أثناء الحضور.'
      : 'تعرض الصفحة وقت الفعالية وموقعها ومصدرها وروابط التقويم والاتجاهات عند توفرها.',
    event.source_label ? `المصدر: ${event.source_label}.` : ''
  ].filter(Boolean);
  return unique(parts).join(' ').slice(0, 520);
}

function hasValidDateRange(startsAt, endsAt) {
  const start = Date.parse(startsAt || '');
  const end = Date.parse(endsAt || '');
  return Number.isFinite(start) && Number.isFinite(end) && end >= start;
}

function attendanceWindowForEvent(event = {}) {
  if (!hasValidDateRange(event.starts_at, event.ends_at)) return null;
  return {
    title: 'نافذة الحضور',
    starts_at: event.starts_at,
    ends_at: event.ends_at,
    room: event.venue || event.venue_address || event.city_label || cityLabel(event.city),
    track: event.event_kind === 'program' ? 'برنامج ممتد' : 'الفعالية الرئيسية',
    session_type: 'attendance-window',
    inferred: true,
    source: 'event-start-end'
  };
}

function isInferredAttendanceWindow(session = {}) {
  return ['attendance-window', 'opening-hours'].includes(session.session_type)
    || session.source === 'event-start-end'
    || session.inferred === true;
}

function detailedSessionsFrom(value) {
  return Array.isArray(value) ? value.filter((session) => !isInferredAttendanceWindow(session)) : [];
}

function sourceTrustProfile(raw = {}, previous = {}) {
  const sourceLabel = raw.source_label || raw.source_owner || previous.source_label || '';
  const registered = registeredSourcesByName.get(normalizeArabicSearch(sourceLabel));
  const confidence = String(raw.source_confidence || raw.confidence || previous.source_confidence || '').toLowerCase();
  const sourceTrust = registered?.trust_level || '';
  let tier = 'corroborated';
  let label = 'مؤكد بأدلة متعددة';
  if (/organizer-confirmed/.test(confidence)) {
    tier = 'organizer-confirmed';
    label = 'مؤكد من المنظم';
  } else if (sourceTrust === 'official') {
    tier = 'official';
    label = 'مصدر رسمي';
  } else if (sourceTrust === 'venue-official') {
    tier = 'official-venue';
    label = 'مصدر المكان الرسمي';
  } else if (sourceTrust === 'official-marketplace') {
    tier = 'official-marketplace';
    label = 'منصة حجز رسمية';
  } else if (sourceTrust === 'partner' || /partner/.test(confidence)) {
    tier = 'partner';
    label = 'مصدر شريك';
  } else if (/approved|official/.test(confidence)) {
    tier = 'approved-source';
    label = 'مصدر معتمد';
  }
  const verifiedAt = raw.verified_at || raw.updated_at || raw.collected_at || previous.verified_at || previous.updated_at || buildAt;
  const verifiedMs = Date.parse(verifiedAt);
  const freshnessHours = Number.isFinite(verifiedMs) ? Math.max(0, Math.floor((Date.parse(buildAt) - verifiedMs) / 3600000)) : null;
  return {
    trust_tier: tier,
    trust_label: label,
    verified_at: verifiedAt,
    verification_method: raw.verification_method || previous.verification_method || (registered ? `registered-${sourceTrust}` : 'approved-source-evidence'),
    freshness_hours: freshnessHours
  };
}

// Prose fields that reach a <title>, a meta description or visible copy. Source
// feeds hand these over still HTML-escaped ("... &quot; هاي سينيما &quot; ...",
// "the participant &apos;s diploma"), and an entity that survives ingestion is
// escaped a second time on render and ships as "&amp;quot;" into the Google
// snippet. URL-bearing fields are deliberately absent: their escaping is the
// renderer's business, not the catalog's.
const DECODED_EVENT_TEXT_FIELDS = [
  'title', 'title_original', 'title_en',
  'summary', 'summary_original', 'summary_en',
  'description', 'description_original',
  'venue', 'venue_address', 'organizer', 'source_label', 'image_alt'
];

function decodeEventText(raw = {}) {
  const decoded = { ...raw };
  for (const field of DECODED_EVENT_TEXT_FIELDS) {
    if (typeof decoded[field] === 'string') decoded[field] = decodeHtmlEntities(decoded[field]);
  }
  return decoded;
}

// A newly sourced correction is authoritative, not a patch to stale generated
// output. In particular, absent booking links mean not confirmed, and an old
// translated original can reintroduce a superseded date in the English page.
// Leave ordinary feeds' existing previous-output fallback untouched.
function previousForReviewedEvent(raw, previous) {
  const method = raw?.program_outline?.source_method;
  if (raw?.public_unsourced_clock) {
    const safePrevious = { ...previous };
    for (const key of ['sessions','sessions_count','tracks_count','rooms_count','official_sessions_count','live_schedule_ready','agenda_ready','schedule_quality','schedule_depth']) delete safePrevious[key];
    return safePrevious;
  }
  if (!['primary-source-review', 'primary-source-date-and-venue-review', 'primary-source-reschedule-review', 'primary-source-duplicate-identity-review', 'primary-source-factual-review'].includes(method)) return previous;
  const revised = { ...previous };
  // A reviewed PDF alias has no independently sourced agenda. Its earlier
  // normalized compatibility projection must never become fresh source evidence.
  // If raw later provides its own agenda, normalizeEvent still uses those raw rows.
  if (method === 'primary-source-duplicate-identity-review') {
    for (const key of ['sessions','sessions_count','tracks_count','rooms_count',
      'official_sessions_count','live_schedule_ready','agenda_ready','schedule_quality','schedule_depth']) delete revised[key];
  }
  for (const key of Object.keys(revised)) {
    if (key.endsWith('_original')) delete revised[key];
  }
  for (const key of ['registration_url', 'ticket_url', 'registration_deadline',
    'maps_url', 'directions_url', 'summary', 'description', 'rich_summary',
    'highlights', 'price_label']) {
    if (!Object.hasOwn(raw, key)) delete revised[key];
  }
  return revised;
}

// Preserve an already public Riyadh day, without reclassifying archived source
// review state. An official source label alone does not establish the day.
function publishedCalendarStartDate(raw, event, sourceGroup) {
  if (!['unknown', 'date-only-defaulted'].includes(raw.time_precision || 'unknown')
      || /^(?:cancell?ed|postponed)$/i.test(raw.status || '')
      || !/^https?:\/\//i.test(raw.source_url || '') || !/^https?:\/\//i.test(raw.evidence_url || '')) return '';
  const value = String(raw.starts_at || '');
  const date = value.match(/^(\d{4}-\d{2}-\d{2})(?:$|T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$)/)?.[1];
  if (!date || !dateValue(value) || dateValue(date)?.toISOString().slice(0, 10) !== date) return '';
  if (sourceGroup === 'catalog') {
    if (raw.date_precision || raw.approval_status !== 'published'
        || !['approved-source', 'corroborated-source', 'organizer-confirmed'].includes(raw.source_confidence)) return '';
  } else if (sourceGroup === 'ended') {
    // Do not infer a day from month/partial/conflicting date precision. A
    // retained historic URL must match exactly: canonical slug, title, city
    // and date in the prior publication ledger; never a fuzzy match or new row.
    if (raw.confidence !== 'official'
        || (raw.date_precision && !['official-text', 'weekday-verified-poster-ocr'].includes(raw.date_precision))
        || !riyadhDateKey(value) || riyadhDateKey(value) !== date
        || previousUrlLedger.events[eventLedgerSlug(event)]?.identity !== eventIdentityKey(event)) return '';
  } else return '';
  return riyadhDateKey(value) || '';
}

function normalizeEvent(raw, sourceGroup, previousLookup) {
  raw = applyVerifiedCityProjection(decodeEventText(raw));
  const reviewed = applyReviewedEventEvidenceCorrection(suppressDefaultedScheduleClock(suppressSourceAttendanceConflict(raw)));
  // Do not reintroduce discarded source claims from a previous generated build.
  const previous = reviewed !== raw ? {} : previousForReviewedEvent(raw, previousLookup.byId.get(raw.id) || previousLookup.byIdentity.get(eventIdentity(raw)) || {});
  raw = reviewed;
  raw = normalizeEventCategoryMetadata(normalizeEventCategoryWithFallback({
    ...raw,
    id: raw.id || previous.id,
    category: raw.category || previous.category,
    raw_category: raw.raw_category ?? raw.category ?? previous.raw_category ?? previous.category
  }, categoryFallbackAlerts));
  const sourceCity = raw.city || previous.city || raw.venue || raw.venue_address || 'Saudi Arabia';
  const normalizedCity = normalizeSaudiCity(sourceCity, sourceCity || 'Saudi Arabia');
  const unknownMode = raw.attendance_mode === 'unknown';
  const slug = String(raw.slug || previous.slug || slugify(raw.title || raw.id)).normalize('NFC');
  const fileSlug = String(raw.file_slug || raw.id || previous.file_slug || slug).normalize('NFC');
  const normalizedCategory = normalizeEventCategory({
    ...raw,
    id: raw.id || previous.id || fileSlug,
    category: raw.category || previous.category,
    raw_category: raw.raw_category ?? raw.category ?? previous.raw_category ?? previous.category
  });
  const category = normalizedCategory.category;
  const rawCategory = normalizedCategory.raw_category;
  const categoryDefinitionRecord = categoryDefinitionByKey(category);
  const catSlug = categorySlug(category, normalizedCategory);
  const kind = classifyEventKind({ ...raw, event_kind: raw.event_kind || previous.event_kind });
  // 2026-09-19: the card-level status must not contradict the row's own official sessions. The
  // detail page already judged "ended" session-aware (effectiveEventEnd, chess-hub fix) while
  // every card, listing and JSON-LD eventStatus read ends_at alone — 33 live programmes showed
  // «منتهية» with sessions still ahead (#120). The write path now keeps ends_at in step; this is
  // the belt for any row that reaches the build with a stale window.
  const latestSessionEnd = latestOfficialSessionEnd(raw);
  const statusEndsAt = latestSessionEnd && latestSessionEnd.at > new Date(raw.ends_at).getTime()
    ? latestSessionEnd.value
    : raw.ends_at;
  if (/^(?:cancell?ed|postponed)$/i.test(raw.status || '')) {
    sceneWithdrawals.set(raw.id || previous.id || fileSlug, raw.status);
  }
  const status = sourceGroup === 'ended'
    ? { key: 'ended', label: 'منتهية' }
    : getEventRuntime({ ...raw, starts_at: raw.starts_at || previous.starts_at, ends_at: statusEndsAt || previous.ends_at, event_kind: kind }, buildNowMs).status;
  const audiences = classifyAudiences({ ...previous, ...raw });
  const rawSessions = detailedSessionsFrom(raw.sessions);
  const previousSessions = detailedSessionsFrom(previous.sessions);
  const sessions = rawSessions.length ? rawSessions : previousSessions;
  const trustProfile = sourceTrustProfile(raw, previous);
  const venueLocation = resolveVenueLocation({
    ...previous,
    ...raw,
    city: normalizedCity,
    venue: unknownMode ? raw.venue || '' : raw.venue || previous.venue || normalizedCity,
    venue_address: raw.venue_address || previous.venue_address || raw.venue || normalizedCity
  }, venueRegistry);
  const venueCoordinates = tantoraRecurrence(raw) ? null : coordinatesQuery(venueLocation);
  const detailUrl = `./events/${fileSlug}.html`;
  const imageCandidate = raw.cached_image_url || previous.cached_image_url || raw.image_url || raw.image || previous.image_url || '';
  const suppressReviewedCrop = isReviewedMismatchedCrop(raw.id || previous.id, imageCandidate);
  const originalImage = suppressReviewedCrop ? '' : remoteImageCandidate(raw.original_image_url, raw.image_url, raw.image, previous.original_image_url, previous.image_url);
  const imageUrl = suppressReviewedCrop ? '' : localizeEventImage(imageCandidate);
  const event = {
    ...previous,
    ...raw,
    id: raw.id || previous.id || fileSlug,
    file_slug: fileSlug,
    slug,
    title: raw.title || previous.title || 'فعالية بدون عنوان',
    organizer: raw.organizer || raw.source_owner || previous.organizer || 'جهة منظمة',
    city: normalizedCity,
    city_label: cityLabel(normalizedCity),
    venue: unknownMode ? raw.venue || '' : raw.venue || previous.venue || normalizedCity,
    venue_address: unknownMode ? raw.venue_address || '' : raw.venue_address || previous.venue_address || raw.venue || normalizedCity,
    category,
    raw_category: rawCategory,
    category_slug: catSlug,
    category_label: categoryLabel(catSlug, category),
    category_label_en: categoryDefinitionRecord.label_en,
    summary: raw.summary || previous.summary || 'تفاصيل الفعالية محفوظة من مصدرها المعتمد ليستخدمها الزائر قبل وأثناء وبعد وقت الفعالية.',
    starts_at: raw.starts_at || previous.starts_at,
    ends_at: statusEndsAt || previous.ends_at,
    time_precision: raw.time_precision || 'unknown',
    updated_at: raw.updated_at || raw.collected_at || previous.updated_at || buildAt,
    sessions,
    sessions_count: Math.max(Number(raw.sessions_count ?? previous.sessions_count ?? 0), sessions.length),
    tracks_count: Math.max(Number(raw.tracks_count ?? previous.tracks_count ?? 0), unique(sessions.map((session) => session.track).filter(Boolean)).length),
    rooms_count: Math.max(Number(raw.rooms_count ?? previous.rooms_count ?? 0), unique(sessions.map((session) => session.room).filter(Boolean)).length),
    live_updates_count: Number(raw.live_updates_count ?? previous.live_updates_count ?? 0),
    linked_live_updates_count: Number(raw.linked_live_updates_count ?? previous.linked_live_updates_count ?? raw.live_updates_count ?? 0),
    source_label: raw.source_label || raw.source_owner || previous.source_label || 'مصدر موثوق',
    source_url: raw.source_url || previous.source_url || '',
    evidence_url: raw.evidence_url || raw.source_url || previous.evidence_url || previous.source_url || '',
    source_confidence: raw.source_confidence || raw.confidence || previous.source_confidence || 'approved-source',
    ...trustProfile,
    approval_status: raw.approval_status || previous.approval_status || (sourceGroup === 'ended' ? 'reviewed' : 'published'),
    approval_status_label: raw.approval_status_label || previous.approval_status_label || (sourceGroup === 'ended' ? 'تمت المراجعة' : 'منشورة'),
    published_by: raw.published_by || previous.published_by || 'EventLive Auto Publisher',
    live_schedule_ready: sessions.length > 0,
    event_kind: kind,
    event_kind_label: eventKindLabel(kind),
    status: status.key,
    status_label: status.label,
    image_url: imageUrl,
    image_alt: raw.image_alt || previous.image_alt || raw.title || previous.title || '',
    image_source_url: raw.image_source_url || raw.source_url || previous.image_source_url || previous.source_url || '',
    original_image_url: originalImage,
    tags: unique([...(Array.isArray(raw.tags) ? raw.tags : []), ...(sourceGroup === 'ended' ? ['ended-event'] : [])]),
    audiences,
    audience_labels: audienceObjects(audiences),
    audience_urls: audiences.map((audience) => `./for/${audience}.html`),
    detail_url: detailUrl,
    url: detailUrl,
    share_url: detailUrl,
    print_url: `./print.html?event=${encodeURIComponent(fileSlug)}`,
    ics_url: `./events/${fileSlug}.ics`,
    city_url: `./cities/${citySlug(normalizedCity)}.html`,
    category_url: `./categories/${catSlug}.html`,
    latitude: venueLocation?.latitude,
    longitude: venueLocation?.longitude,
    location_precision: venueLocation?.precision || '',
    location_verification_method: venueLocation?.verification_method || '',
    location_verified_at: venueLocation?.verified_at || '',
    location_evidence_url: venueLocation?.evidence_url || '',
    location_registry_id: venueLocation?.registry_id || '',
    ...(unknownMode ? { maps_url: '', directions_url: '' } : publicEventDirections({
      city: normalizedCity, cityLabel: cityLabel(normalizedCity),
      venue: raw.venue || previous.venue,
      venueAddress: raw.venue_address || previous.venue_address,
      coordinates: venueCoordinates,
      map: raw.maps_url || previous.maps_url,
      directions: raw.directions_url || previous.directions_url
    })),
    catalog_group: sourceGroup,
    richness_score: Number(raw.richness_score ?? previous.richness_score ?? 3)
  };
  if (suppressReviewedCrop) {
    // The generated cover is a card illustration, not a source photograph.
    delete event.cached_image_url;
    event.image_source_url = event.source_url || '';
  }
  if (isOnlineEvent(event)) {
    event.city = 'Online';
    event.city_label = cityLabel('Online');
    event.venue = event.venue || 'عن بعد';
    event.venue_address = event.venue_address || event.venue;
    event.maps_url = '';
    event.directions_url = '';
    event.city_url = `./cities/${citySlug('Online')}.html`;
  }
  const hasDetailedSessions = Array.isArray(event.sessions) && event.sessions.length > 0;
  const attendanceWindow = eventEndIsUnknown(event) ? null : attendanceWindowForEvent(event);
  event.attendance_window = attendanceWindow;
  event.attendance_window_ready = Boolean(attendanceWindow);
  event.schedule_quality = hasDetailedSessions
    ? 'detailed'
    : attendanceWindow ? 'basic-window' : 'missing';
  if (!hasDetailedSessions && attendanceWindow) {
    event.sessions = [attendanceWindow];
    event.sessions_count = 1;
    event.tracks_count = 1;
    event.rooms_count = attendanceWindow.room ? 1 : 0;
  }
  event.official_sessions_count = hasDetailedSessions ? event.sessions.length : 0;
  event.agenda_ready = event.official_sessions_count >= 2;
  event.schedule_depth = event.agenda_ready
    ? 'multi-session-agenda'
    : event.official_sessions_count === 1
      ? 'official-single-session'
      : attendanceWindow
        ? 'attendance-window'
        : 'missing';
  event.live_schedule_ready = event.official_sessions_count > 0;
  event.summary = enrichEventSummary(event.summary, event);
  // Cover generation must not run here: content translation (localizeEventProse,
  // applied later in buildEvents() after normalizeEvent returns) can still
  // rewrite event.title in place. Baking the cover now would freeze the
  // pre-translation title into the SVG forever — every later build would keep
  // reusing this same generated-cover path and regenerate from the same stale
  // untranslated raw.title, so the drift never self-heals. Defer the actual
  // fallbackCover() call to buildEvents(), after translation has settled.
  event.public_calendar_start_date = publishedCalendarStartDate(raw, event, sourceGroup);
  event.needs_generated_cover = !event.image_url || String(event.image_url).startsWith('/assets/event-covers/');
  event.generated_image = event.needs_generated_cover;
  return event;
}

function isPublicLaunchRecord(raw, sourceGroup) {
  if (sourceGroup === 'demo') return includeDemoEvent;
  if (sourceGroup === 'ended') return true;
  const label = String(raw.source_label || raw.source_owner || '');
  const confidence = String(raw.source_confidence || raw.confidence || '');
  if (/EventLive التجريبي/.test(label)) return false;
  if (/sample-record|needs-source-evidence|needs-organizer-confirmation/.test(confidence)) return false;
  return true;
}

function buildEvents() {
  const previousLookup = loadPreviousEvents();
  const catalog = readJson('data/events_catalog.json', { events: [] }).events || [];
  const ended = readJson('data/source_ended_events.json', { ended_events: [] }).ended_events || [];
  const demoEvent = includeDemoEvent ? makeDemoEvent(readJson('data/demo_program.json', {})) : null;
  const quality = projectPublicCatalogQuality([
    ...catalog.map((event) => [dropStaleDateText(correctLegacyTantora(event)), 'catalog']),
    ...ended.map((event) => [event, 'ended']),
    ...(demoEvent ? [[demoEvent, 'demo']] : [])
  ]);
  const rawEvents = quality.records;
  const seenIds = new Set();
  const seenSemantic = new Set();
  const seenSourceIdentity = new Set();
  // key -> id of the record that claimed it, so a collapse can name its primary.
  const keptByKey = new Map();
  const events = [];
  let excludedDraftLikeRecords = 0;
  const excludedPublicSlugs = includeDemoEvent ? [] : ['demo-event'];
  // Every record this loop drops, and why. The dedupe below used to `continue`
  // in silence, so a record could be present in the catalog, absent from
  // dist/events.json, and nothing anywhere said which one or why. That silence
  // is what made SOURCE_HEALTH_FAIL undiagnosable: the gate could say a
  // published event had not survived the build, but neither it nor the build
  // could name the event.
  const recordExclusions = [...quality.holds];
  for (const [raw, sourceGroup] of rawEvents) {
    if (!isPublicLaunchRecord(raw, sourceGroup)) {
      excludedDraftLikeRecords += 1;
      excludedPublicSlugs.push(raw.file_slug || raw.slug || raw.id || slugify(raw.title || 'event'));
      recordExclusions.push({ id: raw.id || '', slug: raw.file_slug || raw.slug || '', title: raw.title || '', reason: 'not-public-launch-record', source_group: sourceGroup });
      continue;
    }
    const event = normalizeEvent(raw, sourceGroup, previousLookup);
    const idKey = event.id || eventIdentity(event);
    const semanticKey = [
      normalizeArabicSearch(event.title),
      normalizeSaudiCity(event.city, event.city),
      event.starts_at,
      event.ends_at,
      normalizeArabicSearch(event.source_label || event.organizer),
      publicOccurrenceKey(event)
    ].join('|');
    let sourceIdentityKey = '';
    const sourceIdentityUrl = event.source_url || event.evidence_url || '';
    const isMultiEventDocument = /\.(?:pdf|csv|xlsx?|ics)(?:$|[?#])/i.test(sourceIdentityUrl);
    try {
      const sourceUrl = new URL(isMultiEventDocument ? '' : sourceIdentityUrl);
      const stableParams = [...sourceUrl.searchParams.entries()]
        .filter(([key, value]) => /^(?:id|eventid|itemid|event|programid|courseid|bootcampid|circular)$/i.test(key) && value)
        .sort(([a], [b]) => a.localeCompare(b));
      const pathParts = sourceUrl.pathname.split('/').filter(Boolean);
      if (/^(?:ar|en)$/i.test(pathParts[0])) pathParts.shift();
      const genericTail = new Set(['event', 'events', 'calendar', 'program', 'programs', 'bootcamp', 'bootcamps', 'course', 'courses', 'workshop', 'workshops']);
      if (pathParts.length >= 2 && !genericTail.has(pathParts.at(-1)?.toLowerCase())) {
        sourceIdentityKey = `${sourceUrl.hostname}/${pathParts.join('/')}`.replace(/\/+$/g, '').toLowerCase();
        if (stableParams.length) sourceIdentityKey += `?${new URLSearchParams(stableParams).toString().toLowerCase()}`;
        // A stable event page may publish multiple sessions or editions.
        const occurrence = publicOccurrenceKey(event);
        sourceIdentityKey = occurrence ? [sourceIdentityKey, occurrence].join('|') : '';
      }
    } catch {
      sourceIdentityKey = '';
    }
    // A collapsed duplicate is REPRESENTED by the record already kept, not lost.
    // Recording which key collapsed it, and onto what, is what lets the growth
    // ledger tell "this event is published under its primary" apart from "this
    // event disappeared".
    const duplicateOf = seenIds.has(idKey)
      ? { reason: 'duplicate-id', key: idKey }
      : seenSemantic.has(semanticKey)
        ? { reason: 'duplicate-semantic', key: semanticKey }
        : (sourceIdentityKey && seenSourceIdentity.has(sourceIdentityKey))
          ? { reason: 'duplicate-source-identity', key: sourceIdentityKey }
          : null;
    if (duplicateOf) {
      recordExclusions.push({
        id: event.id || '',
        slug: event.file_slug || '',
        title: event.title || '',
        reason: duplicateOf.reason,
        collapsed_onto: keptByKey.get(duplicateOf.key) || '',
        source_group: sourceGroup
      });
      continue;
    }
    seenIds.add(idKey);
    seenSemantic.add(semanticKey);
    keptByKey.set(idKey, event.id || event.file_slug || '');
    keptByKey.set(semanticKey, event.id || event.file_slug || '');
    if (sourceIdentityKey) {
      seenSourceIdentity.add(sourceIdentityKey);
      keptByKey.set(sourceIdentityKey, event.id || event.file_slug || '');
    }
    const translationOptions = { trackPending: event.status !== 'ended' && sourceGroup !== 'ended' };
    const proseSummary = contentTranslator.localizeEventProse(event, 'ar', translationOptions);
    applyOfficialVenueDisplay(event, raw);
    // Translation can shorten a previously sufficient summary. Enforce the
    // same metadata-backed writer contract on the text that will be rendered.
    event.summary = enrichEventSummary(event.summary, event);
    event.content_translated = proseSummary.translationApplied;
    event.content_machine_translated = proseSummary.machineApplied;
    if (event.status !== 'ended') {
      contentProseStats.events += 1;
      contentProseStats.translated += proseSummary.applied;
      contentProseStats.leaks += proseSummary.leaks;
      if (proseSummary.leaks) contentProseStats.eventsWithLeaks += 1;
    }
    // Generate the fallback cover here, after content translation has settled
    // event.title (and event.image_alt) to their final values, so the SVG
    // baked text can never drift behind a title that was corrected/translated
    // during this same build. See normalizeEvent() for why this is deferred.
    if (event.needs_generated_cover) {
      event.image_url = fallbackCover(event);
      event.image_alt = `غلاف EventLive لفعالية ${event.title}`;
      coverEnStats.generated += 1;
      // EN variant: only written when resolveEventTitleEn() actually
      // resolved to non-Arabic text (either the event's own original-language
      // title, or a cached ar->en translation) — the same condition that
      // decides whether generate-localized-site.mjs's title_en differs from
      // the Arabic title on the EN page. When no EN title is available yet,
      // no EN variant is written and the EN page keeps referencing the
      // Arabic cover (see rewriteCoverUrlForEnglish() in
      // generate-localized-site.mjs, which only swaps the URL when the EN
      // file exists on disk) — counted here for build-report visibility.
      const titleEn = resolveEventTitleEn(event);
      if (titleEn && !/[؀-ۿ]/.test(titleEn)) {
        fallbackCoverEn(event, titleEn);
        coverEnStats.written += 1;
      } else {
        coverEnStats.arFallback += 1;
        // Self-healing: if an EN variant was written on a previous build
        // (e.g. the event's title later regressed to needing translation
        // that isn't cached yet), remove it now so the on-disk existence
        // check in generate-localized-site.mjs's rewriteCoverUrlForEnglish()
        // — the sole signal it uses to decide whether an EN page should link
        // to the EN cover — cannot keep serving a stale file for an event
        // this build no longer considers EN-titled.
        const staleEnPath = path.join(coversEnDir, `${event.file_slug || event.id}.svg`);
        if (fs.existsSync(staleEnPath)) fs.rmSync(staleEnPath, { force: true });
      }
    }
    delete event.needs_generated_cover;
    events.push(event);
  }
  const sortedEvents = events.sort((a, b) => {
    const aTime = dateValue(a.starts_at)?.getTime() || 0;
    const bTime = dateValue(b.starts_at)?.getTime() || 0;
    if (a.status === 'ended' && b.status !== 'ended') return 1;
    if (a.status !== 'ended' && b.status === 'ended') return -1;
    return a.status === 'ended' ? bTime - aTime : aTime - bTime;
  });
  sortedEvents.excludedDraftLikeRecords = excludedDraftLikeRecords;
  sortedEvents.recordExclusions = recordExclusions;
  sortedEvents.qualityAliases = quality.redirects;
  writePrivateQualityReport('public-catalog-quality.json', {
    schema: 'eventlive.public-catalog-quality.v1', generated_at: buildAt,
    before: { ...quality.audit, ids: quality.audit.ids.size }, after: quality.after,
    corrections: quality.corrections, holds: quality.holds, variants: quality.variants
  });
  sortedEvents.excludedPublicSlugs = excludedPublicSlugs;
  return sortedEvents;
}

function jsonLd(value) {
  return `<script type="application/ld+json">${JSON.stringify(value)}</script>`;
}

function seoDescription(value = '') {
  const clean = String(value || '')
    .replace(/\s+/g, ' ')
    .trim();
  const suffix = ' EventLive يعرض الوقت الحي، المدينة، الموقع، المصدر، روابط التقويم والاتجاهات لتجربة حضور أوضح في فعاليات السعودية.';
  if (!clean) return suffix.trim();
  if (clean.length >= 110) return clean;
  return `${clean}${suffix}`.slice(0, 300);
}

function platformWebSiteJsonLd() {
  return jsonLd({
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${siteUrl}/#website`,
    name: platformName,
    alternateName: ['إيفنت لايف', platformDomain],
    url: `${siteUrl}/`,
    inLanguage: ['ar-SA', 'en-SA'],
    publisher: { '@id': `${siteUrl}/#organization` },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${siteUrl}/events.html?q={search_term_string}`
      },
      'query-input': 'required name=search_term_string'
    }
  });
}

function platformOrganizationJsonLd() {
  return jsonLd({
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${siteUrl}/#organization`,
    name: platformName,
    alternateName: 'إيفنت لايف',
    url: `${siteUrl}/`,
    logo: {
      '@type': 'ImageObject',
      url: `${siteUrl}/icon.svg`,
      contentUrl: `${siteUrl}/icon.svg`,
      width: 512,
      height: 512
    },
    email: 'hello@eventme.live',
    areaServed: { '@type': 'Country', name: 'Saudi Arabia' },
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'event information and organizer support',
      email: 'hello@eventme.live',
      availableLanguage: ['ar', 'en']
    }
  });
}

function isHomeCanonical(canonical = '') {
  return canonical === siteUrl || canonical === `${siteUrl}/`;
}

function baseHead({ title, description, canonical, image, manifestHref = './manifest.webmanifest', type = 'website', imageAlt = '', noindex = false, modifiedAt = buildAt }) {
  const shareImage = image || publicAssetUrl('/assets/eventlive-hero.png');
  const metaDescription = seoDescription(description);
  const safeImageAlt = imageAlt || title;
  const resourcePrefix = manifestHref.replace(/manifest\.webmanifest.*$/, '') || './';
  return `<meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(metaDescription)}" />
  <meta name="application-name" content="${platformName}" />
  <meta name="author" content="${platformName}" />
  <meta name="publisher" content="${platformName}" />
  ${isHomeCanonical(canonical) && googleSiteVerification ? `<meta name="google-site-verification" content="${escapeHtml(googleSiteVerification)}" />` : ''}
  <meta name="theme-color" content="#0d6b52" />
  <meta name="color-scheme" content="light" />
  <link rel="icon" type="image/svg+xml" href="${escapeHtml(`${resourcePrefix}favicon.svg`)}" />
  ${noindex ? '<meta name="robots" content="noindex,nofollow" />' : '<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1" />'}
  <link rel="canonical" href="${canonical}" />
  <link rel="alternate" hreflang="ar-SA" href="${canonical}" />
  <link rel="alternate" hreflang="x-default" href="${canonical}" />
  <link rel="manifest" href="${escapeHtml(manifestHref)}" />
  <link rel="alternate" type="text/calendar" title="EventLive - تقويم الفعاليات" href="${escapeHtml(`${resourcePrefix}events.ics`)}" />
  <link rel="alternate" type="application/rss+xml" title="EventLive - RSS" href="${escapeHtml(`${resourcePrefix}feeds/all.xml`)}" />
  <link rel="alternate" type="application/feed+json" title="EventLive - JSON Feed" href="${escapeHtml(`${resourcePrefix}feeds/all.json`)}" />
  <meta property="og:site_name" content="EventLive" />
  <meta property="og:locale" content="ar_SA" />
  <meta property="og:type" content="${escapeHtml(type)}" />
  <meta property="og:url" content="${escapeHtml(canonical)}" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(metaDescription)}" />
  <meta property="og:image" content="${escapeHtml(shareImage)}" />
  <meta property="og:image:alt" content="${escapeHtml(safeImageAlt)}" />
  <meta property="og:updated_time" content="${escapeHtml(modifiedAt)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(metaDescription)}" />
  <meta name="twitter:image" content="${escapeHtml(shareImage)}" />
  <meta name="twitter:image:alt" content="${escapeHtml(safeImageAlt)}" />
  ${isHomeCanonical(canonical) ? `${platformWebSiteJsonLd()}\n  ${platformOrganizationJsonLd()}` : ''}`;
}

function analyticsHeadSnippet() {
  // Self-hosted Umami (MIT) on the owner's Vercel + Neon free tiers — replaced
  // Plausible 2026-08-06 when its trial ended. Cookie-less, ~2KB, and the
  // eventlive-analytics-runtime below is provider-agnostic (it already probes
  // window.umami), so custom events flow unchanged.
  // data-domains pins tracking to the real production hostname: without it,
  // every CI browser gate (Playwright loading built pages) registered as a
  // "visitor" — phantom Chicago/San Jose sessions appeared in the dashboard
  // within minutes of the first PR build. Local previews are excluded the
  // same way.
  return `<!-- Privacy-friendly analytics by self-hosted ${ANALYTICS.provider} -->
<script defer src="${ANALYTICS.scriptUrl}" data-website-id="${ANALYTICS.websiteId}" data-domains="${ANALYTICS.domain}"></script>`;
}

function analyticsRuntimeScript() {
  const ownerOnlyHtmlNames = [...OWNER_ONLY_PAGES].map((name) => name.replace(/\.html$/, '')).join('|');
  return `<script id="eventlive-analytics-runtime">
(function () {
  var ownerOnlyPattern = /\\/(${ownerOnlyHtmlNames})\\.html$|\\/(events|sources|trust|methodology|readiness|source-coverage-gaps|regions|owner-status|owner-search-growth)\\.json$/;
  var path = window.location.pathname || '';
  if (ownerOnlyPattern.test(path)) {
    window.eventLiveTrack = function () {};
    return;
  }

  // Automated clients are not an audience. Read on 2026-09-03: of 532 recorded
  // visitors over 90 days only 25% were in Saudi Arabia, the top pages were
  // /print.html, /signage.html and /share.html — utility pages no visitor lands
  // on deliberately — and a single 16-20 August burst carried 400+ a day before
  // falling straight back. Median visit duration over the window was 1 second.
  // That is a crawl, and it drowns the ~24 real weekly visitors who arrive from
  // organic search, which is the number worth steering by.
  //
  // Only unambiguous automation is excluded: navigator.webdriver is set by every
  // WebDriver-controlled browser and never by a human one, and the headless
  // Chrome user-agent names itself. Plain HTTP scrapers never execute this file
  // at all, so nothing here can suppress a real visitor. Deliberately no
  // heuristics on screen size, plugins or timing — those misfire on accessibility
  // tools, old devices and slow connections, and a lost real visitor costs more
  // than a counted bot.
  var isAutomated = false;
  try {
    isAutomated = navigator.webdriver === true
      || /\\b(Headless|Electron\\/)/i.test(navigator.userAgent || '');
  } catch (error) {
    isAutomated = false;
  }
  if (isAutomated) {
    window.eventLiveTrack = function () {};
    return;
  }

  function clean(value) {
    return String(value || '').replace(/\\s+/g, ' ').trim().slice(0, 160);
  }

  function payload(extra) {
    return Object.assign({
      path: path,
      title: clean(document.title),
      referrer_host: document.referrer ? (new URL(document.referrer, window.location.href)).host : ''
    }, extra || {});
  }

  window.eventLiveTrack = function (name, props) {
    var eventName = clean(name || '');
    if (!eventName) return;
    var eventProps = payload(props);
    try {
      if (typeof window.plausible === 'function') {
        window.plausible(eventName, { props: eventProps });
        return;
      }
      if (typeof window.umami === 'object' && typeof window.umami.track === 'function') {
        window.umami.track(eventName, eventProps);
        return;
      }
      if (typeof window.gtag === 'function') {
        window.gtag('event', eventName, eventProps);
      }
    } catch (error) {
      if (window.console && window.console.debug) window.console.debug('EventLive analytics skipped', error);
    }
  };

  window.eventLiveTrack('page_view', {
    page_kind: document.body?.dataset?.pageKind || path.split('/').filter(Boolean).pop() || 'home'
  });

  document.addEventListener('click', function (event) {
    var target = event.target && event.target.closest ? event.target.closest('a,button,[data-analytics-event]') : null;
    if (!target) return;
    var explicit = target.getAttribute('data-analytics-event');
    var href = target.getAttribute('href') || '';
    var text = clean(target.textContent);
    var name = explicit || '';
    if (!name && /\\.ics(?:$|\\?)/.test(href)) name = 'calendar_downloaded';
    if (!name && /google\\.com\\/maps|maps\\.apple\\.com|directions/i.test(href)) name = 'directions_clicked';
    if (!name && /\\/events\\//.test(href)) name = 'event_opened';
    if (!name && /\\/cities\\//.test(href)) name = 'city_filter_used';
    if (!name && /\\/categories\\//.test(href)) name = 'category_filter_used';
    if (!name && /\\/for\\//.test(href)) name = 'audience_filter_used';
    if (!name && /screen\\.html/.test(href)) name = 'live_screen_opened';
    if (!name && /share\\.html/.test(href)) name = 'share_clicked';
    if (!name && /organizer/.test(href + ' ' + text)) name = 'organizer_cta_clicked';
    if (!name && /today/.test(href)) name = 'today_opened';
    if (!name && /this-week/.test(href)) name = 'this_week_opened';
    if (!name && /source|evidence|visitsaudi|gea|moc|tuwaiq|mcit|mdlbeast|experiencealula/i.test(href)) name = 'source_clicked';
    if (!name) return;
    window.eventLiveTrack(name, { href: href, label: text });
  }, { capture: true });

  var searchTimer = null;
  document.addEventListener('input', function (event) {
    var target = event.target;
    if (!target || !/search|q|query/i.test(target.getAttribute('type') || target.getAttribute('name') || target.getAttribute('placeholder') || '')) return;
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(function () {
      window.eventLiveTrack('search_used', { query_length: clean(target.value).length });
    }, 700);
  }, { passive: true });

  window.addEventListener('storage', function (event) {
    if (/saved|eventlive-saved-events/i.test(event.key || '')) {
      window.eventLiveTrack('saved_event', { storage_key: event.key || '' });
    }
  });
})();
</script>`;
}

function header(relativePrefix = './') {
  const mobileLinks = `<nav aria-label="قائمة الجوال"><a href="${relativePrefix}events.html">كل الفعاليات</a><a href="${relativePrefix}today-events.html">فعاليات اليوم</a><a href="${relativePrefix}this-month.html">هذا الشهر</a><a href="${relativePrefix}cities.html">المدن</a><a href="${relativePrefix}categories.html">التصنيفات</a><a href="${relativePrefix}audiences.html">الجمهور</a><a href="${relativePrefix}organizers.html">للمنظمين</a><a href="${relativePrefix}organizer-intake.html">إضافة فعالية</a></nav>`;
  return `<header class="topbar"><div class="wrap nav"><a class="brand" href="${relativePrefix}"><span class="brand-mark">EL</span><b>${brandVisual}</b></a><nav class="nav-links" aria-label="روابط رئيسية"><a href="${relativePrefix}events.html">كل الفعاليات</a><a href="${relativePrefix}today-events.html">اليوم</a><a href="${relativePrefix}this-month.html">هذا الشهر</a><a href="${relativePrefix}cities.html">المدن</a><a href="${relativePrefix}categories.html">التصنيفات</a><a href="${relativePrefix}audiences.html">الجمهور</a><a href="${relativePrefix}organizers.html">للمنظمين</a><a href="${relativePrefix}organizer-intake.html">إضافة فعالية</a></nav><details class="mobile-site-menu"><summary aria-label="فتح قائمة التنقل">☰</summary>${mobileLinks}</details><a class="cta" href="${relativePrefix}today.html"><span class="live-dot"></span> الآن</a></div></header>`;
}

function footer(relativePrefix = './') {
  return `<footer class="footer"><div class="wrap">EventLive يبقي الدومين الرسمي ${platformDomain} ويربط كل فعالية بمصدرها قدر الإمكان. آخر بناء: ${formatDate(buildAt)}<div class="footer-links"><a href="${relativePrefix}saudi-events-insights.html">نبض الفعاليات</a><a href="${relativePrefix}about.html">عن المنصة</a><a href="${relativePrefix}privacy.html">الخصوصية</a><a href="${relativePrefix}terms.html">الشروط</a><a href="${relativePrefix}source-rights.html">حقوق المصادر</a><a href="https://elixar.sa/?utm_source=eventme.live">من إلكسار الرقمية</a></div></div></footer>`;
}

// Strips any <a href> pointing at an OWNER_ONLY_PAGES page from public HTML,
// regardless of link text or relative-path depth (ban the class, not the
// hand-written instance — see scripts/owner-only-pages.mjs).
function hideOwnerOnlyPublicLinks(html) {
  let next = String(html)
    .replace(ownerOnlyLinkRegex(), '')
    .replace(/<a\b[^>]*href=(["'])(?:\.\.\/|\.\/)?events\.json\1[^>]*>[\s\S]*?<\/a>/g, '');
  // A nav "group" heading (e.g. <span class="grp">المنصة</span> in the
  // events.html "المزيد" menu) whose links were all owner-only now has no
  // <a> left before the next group heading or the panel's closing </div>.
  // Strip the now-empty heading too rather than leaving a dangling label —
  // generalized so any group, current or future, self-cleans.
  let before;
  do {
    before = next;
    next = next.replace(/<span class="grp">[^<]*<\/span>\s*(?=<span class="grp">|<\/div>)/g, '');
  } while (next !== before);
  return next;
}

// Public and reachable, but not search content — see noindex-public-pages.mjs.
// Kept separate from isOwnerOnlyPage because the two differ on `follow`: an
// owner page is cut out of the link graph entirely, a display screen stays in it.
function isNoindexPublicPage(filePath) {
  const relativePath = path.relative(distDir, filePath).replace(/\\/g, '/');
  const pageName = path.basename(String(filePath));
  return NOINDEX_PUBLIC_PAGES.has(relativePath.replace(/^en\//, '')) || NOINDEX_PUBLIC_PAGES.has(pageName);
}

function isOwnerOnlyPage(filePath) {
  const relativePath = path.relative(distDir, filePath).replace(/\\/g, '/');
  const pageName = path.basename(String(filePath));
  return OWNER_ONLY_PAGES.has(relativePath) || OWNER_ONLY_PAGES.has(pageName);
}

function runtimeAttrs(event) {
  return `data-start="${escapeHtml(event.starts_at || '')}" data-end="${escapeHtml(event.ends_at || event.starts_at || '')}" data-kind="${escapeHtml(event.event_kind || 'moment')}" data-time-precision="${escapeHtml(event.time_precision || 'unknown')}"`;
}

function clockPrecisionRuntimeScript() {
  return `
  ${riyadhDateKey.toString()}
  function hasRuntimeClock(precision) {
    return ${JSON.stringify([...SOURCED_TIME_PRECISION])}.indexOf(precision || '') !== -1;
  }
  function runtimeDate(value) {
    var date = new Date(value);
    return Number.isFinite(date.getTime())
      ? (runtimeDate.formatter ||= new Intl.DateTimeFormat('ar-SA', { dateStyle: 'medium', timeZone: 'Asia/Riyadh' })).format(date)
      : '';
  }`;
}

function liveRuntimeScript() {
  return `<script>
(function () {
  function clampHours(value) {
    var parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed <= 0) return 0;
    return parsed;
  }
  function t(value) {
    var date = new Date(value || '');
    var time = date.getTime();
    return Number.isFinite(time) ? time : null;
  }
  function inTemporalWindow(startMs, endMs, now, windowHours) {
    if (!Number.isFinite(startMs) || windowHours <= 0) return true;
    if (endMs && endMs < now) return false;
    var limitMs = now + (windowHours * 60 * 60 * 1000);
    if (startMs >= now && startMs <= limitMs) return true;
    if (startMs <= now) {
      return startMs >= (now - (windowHours * 60 * 60 * 1000));
    }
    return false;
  }
  function enforceTemporalWindow() {
    var section = document.querySelector('[data-temporal-window-hours]');
    if (!section) return;

    var windowHours = clampHours(section.getAttribute('data-temporal-window-hours'));
    if (windowHours <= 0) return;

    var now = Date.now();
    var cards = section.querySelectorAll('.card[data-event-start]');
    var visibleCount = 0;
    for (var i = 0; i < cards.length; i += 1) {
      var card = cards[i];
      var start = t(card.getAttribute('data-event-start'));
      var end = t(card.getAttribute('data-event-end')) || start;
      var clockEl = card.querySelector('[data-live-time], [data-runtime-status]');
      var isAllowed = Number.isFinite(start) && (clockEl && hasRuntimeClock(clockEl.dataset.timePrecision)
        ? inTemporalWindow(start, end, now, windowHours)
        : riyadhDateKey(end) >= riyadhDateKey(now)
          && riyadhDateKey(start) >= riyadhDateKey(now - windowHours * 3600000)
          && riyadhDateKey(start) <= riyadhDateKey(now + windowHours * 3600000));
      if (!isAllowed) {
        card.remove();
        continue;
      }
      var stateEl = card.querySelector('[data-runtime-status]');
      if (stateEl && stateEl.textContent === 'منتهية') {
        card.remove();
        continue;
      }
      visibleCount += 1;
    }

    if (!visibleCount) {
      var grid = section.querySelector('.grid');
      if (grid) grid.innerHTML = '<p class=\"empty-state\">لا توجد فعاليات ضمن النطاق المطلوب حاليا.</p>';
    }
  }
  ${DURATION_LABEL_RUNTIME_JS}
  ${clockPrecisionRuntimeScript()}
  function remaining(ms) {
    var value = Math.max(0, ms || 0);
    var day = Math.floor(value / 86400000);
    var hour = Math.floor((value % 86400000) / 3600000);
    var minute = Math.floor((value % 3600000) / 60000);
    return arabicRemainingLabel(day, hour, minute);
  }
  function runtime(el) {
    var start = t(el.dataset.start);
    var end = t(el.dataset.end) || start;
    var kind = el.dataset.kind || 'moment';
    var now = Date.now();
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return { key: 'draft', label: 'وقت غير مؤكد', note: 'وقت غير مؤكد' };
    // A collector's fallback hour is not an observed clock. Compare Riyadh
    // calendar days instead, including the whole last day, and never count
    // down to (or declare the end of) that invented hour.
    if (!hasRuntimeClock(el.dataset.timePrecision)) {
      var today = riyadhDateKey(now), firstDay = riyadhDateKey(start), lastDay = riyadhDateKey(end);
      if (today < firstDay) return { key: 'upcoming', label: 'قادمة', note: (firstDay === lastDay ? 'تبدأ في ' + runtimeDate(start) : 'من ' + runtimeDate(start) + ' إلى ' + runtimeDate(end)) + ' · وقت غير مؤكد' };
      if (today > lastDay) return { key: 'ended', label: 'منتهية', note: 'انتهت في ' + runtimeDate(end) + ' · وقت غير مؤكد' };
      return { key: 'ongoing', label: kind === 'program' ? 'برنامج جارٍ' : 'مستمرة هذه الأيام', note: 'ضمن أيام الفعالية حتى ' + runtimeDate(end) + ' · وقت غير مؤكد' };
    }
    if (now < start) return { key: 'upcoming', label: 'قادمة', note: 'يبدأ بعد ' + remaining(start - now) };
    if (end && now <= end) {
      if (kind === 'program') return { key: 'ongoing', label: 'برنامج جارٍ', note: 'البرنامج جارٍ الآن، ينتهي بعد ' + remaining(end - now) };
      // Same line as canClaimLiveNow() in scripts/event-kind-utils.mjs. A window
      // longer than this has dark hours the data cannot describe, so the label
      // must not assert the hour. Interpolated from the shared constant on
      // purpose — a hardcoded number here is what test:live-claim-parity bans.
      if (end - start > ${LIVE_CLAIM_MAX_WINDOW_HOURS} * 3600000) return { key: 'ongoing', label: 'مستمرة هذه الأيام', note: 'مستمرة حتى ' + remaining(end - now) };
      return { key: 'live', label: 'مباشرة الآن', note: 'ينتهي بعد ' + remaining(end - now) };
    }
    return { key: 'ended', label: 'منتهية', note: 'انتهت منذ ' + remaining(now - (end || start)) };
  }
  function applyStatusClass(el, state) {
    ['live', 'ongoing', 'upcoming', 'ended', 'draft'].forEach(function (key) {
      el.classList.remove('status-' + key);
      el.classList.remove('chip-' + key);
    });
    el.classList.add(el.classList.contains('chip') ? 'chip-' + state.key : 'status-' + state.key);
  }
  function updateLiveRuntime() {
    document.querySelectorAll('[data-live-time]').forEach(function (el) {
      var state = runtime(el);
      // WO-7b: homeEventCard pre-renders a static "من X إلى Y" range for a
      // multi-day event that hasn't started yet (see cardWhenText in
      // generate-site.mjs) instead of a countdown — the range doesn't need
      // per-minute ticking. Leave it alone while still upcoming; the
      // moment the event's own state flips to live/ended this stops
      // applying and the normal countdown/continuation text takes over.
      if (el.hasAttribute('data-static-until-live') && state.key === 'upcoming' && hasRuntimeClock(el.dataset.timePrecision)) return;
      el.textContent = state.note;
    });
    document.querySelectorAll('[data-runtime-status]').forEach(function (el) {
      var state = runtime(el);
      el.textContent = state.label;
      applyStatusClass(el, state);
    });
  }
  window.EventLiveRuntimeClock = { update: updateLiveRuntime };
  updateLiveRuntime();
  setInterval(updateLiveRuntime, 60000);
  enforceTemporalWindow();

  var host = window.location && window.location.hostname ? window.location.hostname.toLowerCase() : '';
  var isLocalHost = host === 'localhost' || host === '127.0.0.1' || host.startsWith('192.168.') || host.startsWith('10.') || host.startsWith('172.');
  if (isLocalHost && 'serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then(function (registrations) {
      registrations.forEach(function (registration) { registration.unregister().catch(function () {}); });
    }).catch(function () {});
    if ('caches' in window) {
      caches.keys().then(function (keys) {
        keys.filter(function (key) { return /^eventlive-/i.test(key); }).forEach(function (key) { caches.delete(key).catch(function () {}); });
      }).catch(function () {});
    }
  }
  if (!isLocalHost && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(function () {});
  }
})();
</script>`;
}

function sessionAgendaScript() {
  return `<script>
(function () {
  var root = document.querySelector('[data-event-agenda]');
  if (!root) return;
  var items = Array.prototype.slice.call(root.querySelectorAll('[data-session-item]'));
  var dayButtons = Array.prototype.slice.call(root.querySelectorAll('[data-agenda-day]'));
  var roomSelect = root.querySelector('[data-agenda-room]');
  var searchInput = root.querySelector('[data-agenda-search]');
  var count = root.querySelector('[data-agenda-count]');
  var nowOutput = root.querySelector('[data-agenda-now]');
  var nextOutput = root.querySelector('[data-agenda-next]');
  var selectedDay = 'all';

  function normalize(value) {
    return String(value || '').toLowerCase().normalize('NFKD')
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ').trim();
  }
  function time(value) {
    var parsed = new Date(value || '').getTime();
    return Number.isFinite(parsed) ? parsed : null;
  }
  function riyadhDay() {
    var parts = new Intl.DateTimeFormat('en', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
    var values = {};
    parts.forEach(function (part) { values[part.type] = part.value; });
    return values.year + '-' + values.month + '-' + values.day;
  }
  function setDay(day) {
    selectedDay = day;
    dayButtons.forEach(function (button) {
      button.setAttribute('aria-pressed', button.getAttribute('data-agenda-day') === day ? 'true' : 'false');
    });
    applyFilters();
  }
  function applyFilters() {
    var room = roomSelect ? roomSelect.value : 'all';
    var query = normalize(searchInput ? searchInput.value : '');
    var visible = 0;
    items.forEach(function (item) {
      var dayMatch = selectedDay === 'all' || item.getAttribute('data-day') === selectedDay;
      var roomMatch = room === 'all' || item.getAttribute('data-room') === room;
      var searchMatch = !query || normalize(item.getAttribute('data-search')).indexOf(query) !== -1;
      item.hidden = !(dayMatch && roomMatch && searchMatch);
      if (!item.hidden) visible += 1;
    });
    if (count) count.textContent = visible ? visible + ' جلسة ظاهرة' : 'لا توجد جلسات مطابقة';
  }
  function updateStatus() {
    var now = Date.now();
    var active = [];
    var upcoming = [];
    items.forEach(function (item) {
      var start = time(item.getAttribute('data-start'));
      var end = time(item.getAttribute('data-end')) || start;
      var status = item.querySelector('[data-session-status]');
      var calendarLink = item.querySelector('[data-session-calendar]');
      if (calendarLink) calendarLink.hidden = start === null || now > start;
      item.classList.remove('is-live', 'is-ended');
      if (start === null) { if (status) status.textContent = ''; return; }
      if (start !== null && end !== null && now >= start && now <= end) {
        item.classList.add('is-live');
        if (status) status.textContent = 'تجري الآن';
        active.push(item);
      } else if (end !== null && now > end) {
        item.classList.add('is-ended');
        if (status) status.textContent = 'انتهت';
      } else {
        if (status) status.textContent = 'قادمة';
        if (start !== null) upcoming.push(item);
      }
    });
    upcoming.sort(function (a, b) { return time(a.getAttribute('data-start')) - time(b.getAttribute('data-start')); });
    if (nowOutput) nowOutput.textContent = active.length ? (active.length > 1 ? active.length + ' جلسات جارية · ' : '') + active[0].querySelector('b').textContent : 'لا توجد جلسة جارية الآن';
    if (nextOutput) nextOutput.textContent = upcoming.length ? upcoming[0].querySelector('b').textContent : 'لا توجد جلسات قادمة';
  }

  dayButtons.forEach(function (button) { button.addEventListener('click', function () { setDay(button.getAttribute('data-agenda-day')); }); });
  if (roomSelect) roomSelect.addEventListener('change', applyFilters);
  if (searchInput) searchInput.addEventListener('input', applyFilters);
  if (dayButtons.length) {
    var days = dayButtons.map(function (button) { return button.getAttribute('data-agenda-day'); }).filter(function (day) { return day !== 'all'; }).sort();
    var today = riyadhDay();
    var nextAvailableDay = days.find(function (day) { return day >= today; });
    var initial = days.indexOf(today) !== -1 ? today : (nextAvailableDay || days[days.length - 1]);
    setDay(initial || 'all');
  } else {
    applyFilters();
  }
  updateStatus();
  setInterval(updateStatus, 60000);
  window.EventLiveAgenda = { filter: applyFilters, refresh: updateStatus, setDay: setDay };
})();
</script>`;
}

function eventCard(event, prefix = './') {
  const detail = `${prefix}${event.detail_url.replace(/^\.\//, '')}`;
  const image = event.image_url.startsWith('/') ? `${prefix}${event.image_url.slice(1)}` : event.image_url;
  const statusClass = event.status === 'live' ? ' chip-live' : '';
  // WO-7: eventCard is the shared renderer for every facet/temporal page
  // (cities, categories, audiences, this-week, this-month, today-events,
  // weekend, tomorrow) and the SEO/search-intent guide pages — unlike
  // homeEventCard it never showed a multi-day event's end date at all, so
  // an upcoming multi-day event looked identical to a single-day one here.
  // Ended events are archival (out of scope per doctrine), so the range
  // only replaces the bare start-date chip while the event is still
  // current/ongoing or upcoming — never both shown at once.
  const multiDay = event.status !== 'ended' && isMultiDayEvent(event);
  const dateChip = multiDay ? eventDateRangeLabel(event, formatShortDate) : formatEventDate(event, event.starts_at);
  // WO-7b point B: mark the multi-day date chip with the same "date-tab"
  // token homeEventCard's cover badge uses — this page's stylesheet
  // (pageCss) has no .date-tab rule at all, so the class carries zero
  // visual effect here; it exists purely as a stable, cross-surface hook
  // so anything auditing "does this card's visible date element carry the
  // range" (the owner's own visual check, and test:multiday-card) can find
  // it the same way on every card type without bespoke per-surface logic.
  // It stays chip #2 (status is #1, staticWhenText is #3) — inside the
  // first three positions `.facet-page .card-body .meta .chip:nth-child(n+4)`
  // keeps visible on mobile; a 4th chip would silently disappear at 360px.
  const dateChipClass = multiDay ? ' date-tab' : '';
  return `<article class="card" data-event-start="${escapeHtml(event.starts_at || '')}" data-event-end="${escapeHtml(event.ends_at || event.starts_at || '')}" data-event-status="${escapeHtml(event.status || '')}"><img class="cover" src="${escapeHtml(image)}" alt="${escapeHtml(event.image_alt || event.title)}" loading="lazy" /><div class="card-body">${coverIllustrationNote(image)}<h2 class="title"><a dir="auto" href="${escapeHtml(detail)}">${escapeHtml(event.title)}</a></h2><p>${escapeHtml(event.summary)}</p><div class="meta"><span class="chip${statusClass}" data-runtime-status ${runtimeAttrs(event)}>${escapeHtml(event.status_label)}</span><span class="chip${dateChipClass}">${escapeHtml(dateChip)}</span><span class="chip" data-live-time ${runtimeAttrs(event)}>${escapeHtml(staticWhenText(event))}</span><span class="chip">${escapeHtml(cityLabel(event.city))}</span><span class="chip">${escapeHtml(event.category_label)}</span></div><a class="cta" href="${escapeHtml(detail)}">تفاصيل الحضور</a></div></article>`;
}

function attendanceFacts(event) {
  const online = isOnlineEvent(event);
  const sessionsCount = Number(event.sessions_count || event.sessions?.length || 0);
  const sessionsLabel = sessionsCount === 1
    ? 'جلسة واحدة في الجدول'
    : sessionsCount === 2
      ? 'جلستان في الجدول'
      : sessionsCount <= 10
        ? `${sessionsCount} جلسات في الجدول`
        : `${sessionsCount} جلسة في الجدول`;
  const scheduleLabel = event.agenda_ready && sessionsCount
    ? sessionsLabel
    : event.live_schedule_ready
      ? 'موعد الفعالية مؤكد'
      : 'تفاصيل المصدر المتاحة';
  const entryLabel = event.ticket_url
    ? 'رابط التذاكر متاح'
    : event.registration_url
      ? 'رابط التسجيل متاح'
      : event.price_label || 'راجع المصدر قبل الحضور';
  // EVENTLIVE-163: an unknown attendance is not shown at all, in either
  // language; the row is omitted rather than labelled «غير محدد».
  const facts = [
    ...(event.attendance_mode === 'unknown' ? [] : [['نوع الحضور', online ? 'عن بعد' : 'حضوري']]),
    ['المصدر', event.trust_label || event.source_label || 'مصدر رسمي'],
    ['تفاصيل البرنامج', scheduleLabel],
    ['التسجيل والدخول', entryLabel]
  ];
  return `<dl class="attendance-facts">${facts.map(([label, value]) => `<div class="attendance-fact"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join('')}</dl>`;
}

function eventLocationJsonLd(event, canonical) {
  if (event.attendance_mode === 'unknown' && !event.venue) return undefined;
  if (isOnlineEvent(event)) {
    return {
      '@type': 'VirtualLocation',
      name: event.venue || 'عن بعد',
      url: event.source_url || event.evidence_url || canonical
    };
  }
  const region = saudiRegions.find(([, , cities]) => cities.includes(event.city));
  const latitude = Number(event.latitude ?? event.lat);
  const longitude = Number(event.longitude ?? event.lng ?? event.lon);
  return {
    '@type': 'Place',
    name: event.venue,
    address: {
      '@type': 'PostalAddress',
      streetAddress: event.venue_address || event.venue,
      addressLocality: cityLabel(event.city),
      addressRegion: region?.[1],
      addressCountry: 'SA'
    },
    geo: Number.isFinite(latitude) && Number.isFinite(longitude)
      ? { '@type': 'GeoCoordinates', latitude, longitude }
      : undefined
  };
}

function eventKeywords(event = {}) {
  return unique([
    event.title,
    event.category_label,
    event.category,
    event.event_kind_label,
    event.status_label,
    event.city_label || cityLabel(event.city),
    event.venue,
    event.source_label,
    ...(event.tags || []),
    ...(event.audience_labels || []).map((audience) => audience.label || audience.label_ar || audience.slug)
  ]).slice(0, 28);
}

function eventAudienceJsonLd(event = {}) {
  const labels = event.audience_labels?.length
    ? event.audience_labels.map((audience) => audience.label || audience.label_ar || audience.slug)
    : ['الجمهور العام'];
  return labels.filter(Boolean).map((label) => ({ '@type': 'Audience', audienceType: label }));
}

function structuredPlainText(value = '') {
  return String(value || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&mdash;|&#8212;/gi, '—')
    .replace(/&ndash;|&#8211;/gi, '–')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;|&#34;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function eventSchemaDescription(event = {}) {
  const value = event.program_outline?.official_description
    || event.description
    || event.summary
    || `${event.title || 'فعالية'} عبر EventLive.`;
  return structuredPlainText(value).slice(0, 1_500);
}

// Search consumers must not mistake collector bounds for verified clock times.
// Google Event structured-data guidelines accept a date when its hour is unknown.
// Keep the real end of an extending official session, but not a defaulted hour.
function eventEndIsUnknown(event) {
  return event.end_precision === 'unknown' || event.time_precision === 'exact-start-unknown-end' || event.date_precision === 'explicit-start-only';
}

function eventDateIsConfirmed(event) {
  return ['date-only', 'day-range'].includes(event.time_precision) ||
    ['explicit-date', 'explicit-range', 'explicit-date-range', 'explicit-day', 'explicit-start-only', 'day'].includes(event.date_precision);
}

function eventStartHasClock(event) {
  return hasSourcedClock(event) || ['exact-start-estimated-end', 'exact-start-unknown-end'].includes(event.time_precision);
}

function sessionHasVerifiedClock(session, event) {
  if (isInferredAttendanceWindow(session)) return hasSourcedClock(event) && !eventEndIsUnknown(event);
  if (session.time_precision) return hasSourcedClock(session);
  return hasSourcedClock(event) || (['official-program-session', 'official-session'].includes(session.session_type) && Boolean(session.source_url));
}

function eventSchemaDate(event, value, boundary) {
  if (boundary === 'end' && eventEndIsUnknown(event)) return undefined;
  if (!value || !dateValue(value)) return undefined;
  if (boundary === 'end' && officialSessionRows(event).some((session) =>
    sessionHasVerifiedClock(session, event) && dateValue(session.ends_at || session.end_at)?.getTime() === dateValue(value).getTime()
  )) return value;
  if (event.public_calendar_start_date) return boundary === 'start' ? event.public_calendar_start_date : undefined;
  if (!eventStartHasClock(event) && !eventDateIsConfirmed(event)) return undefined;
  if (hasSourcedClock(event) || (boundary === 'start' && eventStartHasClock(event))) return value;
  return riyadhDateKey(value) || undefined;
}

function eventPublicJson(event = {}, canonical = '', schemaImage = '') {
  const online = isOnlineEvent(event);
  return {
    id: event.id,
    file_slug: event.file_slug,
    slug: event.slug,
    title: event.title,
    summary: event.summary,
    canonical_url: canonical,
    detail_url: event.detail_url,
    calendar_url: event.ics_url,
    directions_url: event.directions_url,
    maps_url: event.maps_url,
    source_label: event.source_label,
    source_url: event.source_url,
    evidence_url: event.evidence_url,
    trust_tier: event.trust_tier,
    trust_label: event.trust_label,
    verified_at: event.verified_at,
    // The RECORD date, deliberately, not the page's output date. Since PR #114
    // <lastmod>, og:updated_time and dateModified all answer "did this page's
    // rendered output change", which is the crawler's question. A JSON feed is
    // read by something that wants the other answer — "did this event's
    // information change" — and that is what this field has always carried.
    // The two now differ on a template change; that is not drift.
    page_modified_at: event.seo_modified_at,
    verification_method: event.verification_method,
    freshness_hours: event.freshness_hours,
    city: event.city_label || cityLabel(event.city),
    venue: event.venue,
    venue_address: event.venue_address,
    starts_at: event.starts_at,
    ends_at: event.ends_at,
    time_precision: event.time_precision || 'unknown',
    ...(event.end_precision ? { end_precision: event.end_precision } : {}),
    ...(event.date_precision ? { date_precision: event.date_precision } : {}),
    ...(event.public_calendar_start_date ? { public_calendar_start_date: event.public_calendar_start_date } : {}),
    status: event.status,
    status_label: event.status_label,
    event_kind: event.event_kind,
    event_kind_label: event.event_kind_label,
    attendance_mode: event.attendance_mode === 'unknown' ? 'unknown' : online ? 'online' : 'in_person',
    live_schedule_ready: Boolean(event.live_schedule_ready),
    agenda_ready: Boolean(event.agenda_ready),
    official_sessions_count: Number(event.official_sessions_count || 0),
    schedule_depth: event.schedule_depth,
    schedule_quality: event.schedule_quality,
    image_url: publicAssetUrl(event.image_url),
    image_alt: event.image_alt || event.title,
    category: event.category_label || event.category,
    category_url: event.category_url,
    audiences: event.audience_labels || [],
    keywords: eventKeywords(event),
    sessions: (event.sessions || []).map((session, index) => ({
      title: session.title || session.session_title || 'جلسة',
      starts_at: session.starts_at || session.start_at || event.starts_at,
      ends_at: session.ends_at || session.end_at || event.ends_at,
      room: session.room || session.track || event.venue || '',
      anchor: `#${sessionAnchor(session, index)}`
    })),
    schema_org: {
      '@context': 'https://schema.org',
      '@type': 'Event',
      name: event.title,
      startDate: eventSchemaDate(event, event.starts_at, 'start'),
      endDate: eventSchemaDate(event, event.ends_at, 'end'),
      eventStatus: event.status === 'ended' ? 'https://schema.org/EventCompleted' : 'https://schema.org/EventScheduled',
      eventAttendanceMode: event.attendance_mode === 'unknown' ? undefined : online ? 'https://schema.org/OnlineEventAttendanceMode' : 'https://schema.org/OfflineEventAttendanceMode',
      location: event.attendance_mode === 'unknown' && !event.venue ? undefined : eventLocationJsonLd(event, canonical),
      organizer: organizerJsonLdForEvent(event),
      performer: eventPerformerJsonLd(event),
      image: schemaImage ? [schemaImage] : undefined,
      description: eventSchemaDescription(event),
      url: canonical,
      mainEntityOfPage: canonical,
      isAccessibleForFree: eventAccessIsFree(event),
      keywords: eventKeywords(event).join(', '),
      audience: eventAudienceJsonLd(event),
      sameAs: unique([event.source_url, event.evidence_url]).filter(Boolean),
      offers: eventOfferJsonLd(event)
    }
  };
}

// WO-6: the event detail page's decisive hero needs one primary CTA (entry
// link when a registration/ticket link exists, else "add to calendar"), and
// that same CTA is repeated in the mobile sticky bar and, deliberately,
// again inside the unified "معلومات عملية" practical-info card (section 5).
// This single function renders that CTA with a caller-supplied class so
// every call site stays visually consistent while keeping ONE literal
// safeHref(...) sink for the registration/ticket/online-entry union (the
// exact expression url-attribute-xss-regression-test.mjs scans for).
function eventPrimaryActionHtml(event, extraClass = '') {
  const icsHref = String(event.ics_url || '').replace(/^\.\/events\//, './');
  const classAttr = `cta${extraClass ? ` ${extraClass}` : ''}`;
  if (isOnlineEvent(event) && (event.registration_url || event.ticket_url || event.source_url || event.evidence_url)) {
    return `<a class="${classAttr}" href="${escapeHtml(safeHref(event.registration_url || event.ticket_url || event.source_url || event.evidence_url))}">الدخول أو التسجيل</a>`;
  }
  if (!isOnlineEvent(event) && (event.registration_url || event.ticket_url)) {
    return `<a class="${classAttr}" href="${escapeHtml(safeHref(event.registration_url || event.ticket_url))}">الدخول أو التسجيل</a>`;
  }
  return icsEventBoundaries(event).length ? `<a class="${classAttr}" href="${escapeHtml(icsHref)}">أضف للتقويم</a>` : eventSourceLinkActionHtml(event);
}

// Deliberate CTA repeat for the practical-info card (section 5): the same
// entry link as eventPrimaryActionHtml, but never falls back to the
// calendar link (calendar already has its own row in that card).
function eventEntryRepeatActionHtml(event) {
  const href = isOnlineEvent(event)
    ? (event.registration_url || event.ticket_url || event.source_url || event.evidence_url)
    : (event.registration_url || event.ticket_url);
  if (!href) return '';
  return `<a class="cta" href="${escapeHtml(safeHref(href))}">الدخول أو التسجيل</a>`;
}

function eventDirectionsActionHtml(event) {
  if (event.attendance_mode === 'unknown' || isOnlineEvent(event) || !event.directions_url) return '';
  return `<a class="cta" href="${escapeHtml(safeHref(event.directions_url))}">الاتجاهات</a>`;
}

function eventCalendarActionHtml(event) {
  const icsHref = String(event.ics_url || '').replace(/^\.\/events\//, './');
  return icsEventBoundaries(event).length ? `<a class="cta" href="${escapeHtml(icsHref)}">أضف للتقويم</a>` : '';
}

function eventSourceLinkActionHtml(event) {
  const href = safeHref(eventSourceHref(event));
  if (href !== '#') return `<a class="cta" href="${escapeHtml(href)}">المصدر</a>`;
  // A recorded source can have no usable destination. Keep that state visible
  // without sending the visitor to the recorded value or claiming it is official.
  if (!String(event.source_url || '').trim() && !String(event.evidence_url || '').trim()) return '';
  return '<a class="cta" href="#" aria-disabled="true" tabindex="-1" style="pointer-events:none">المصدر غير متاح</a>';
}

function eventSaveActionHtml(event, extraClass = '') {
  if (event.status === 'ended') return '';
  const classAttr = `cta${extraClass ? ` ${extraClass}` : ''}`;
  return `<button class="${classAttr}" type="button" data-attendance-save data-event-id="${escapeHtml(event.id)}">احفظ للحضور</button>`;
}

function eventSaveStatusHtml(event) {
  if (event.status === 'ended') return '';
  return '<p class="cta-status" data-attendance-status aria-live="polite">يحفظ الصفحة والجدول على هذا الجهاز عند ضعف الشبكة.</p>';
}

// Section 5 ("معلومات عملية") action row: location/directions, the
// deliberate CTA repeat, calendar, and the share/print/QR entry points that
// already exist as standalone activation pages (share.html, print.html,
// signage.html) but previously had no link from the event detail page.
function eventPracticalActionsHtml(event, relative) {
  const fileSlug = encodeURIComponent(event.file_slug || event.id || '');
  const actions = [
    eventDirectionsActionHtml(event),
    eventEntryRepeatActionHtml(event),
    eventCalendarActionHtml(event),
    `<a class="cta" href="${escapeHtml(`${relative}share.html?event=${fileSlug}`)}">مشاركة</a>`,
    `<a class="cta" href="${escapeHtml(`${relative}print.html?event=${fileSlug}`)}">طباعة</a>`,
    `<a class="cta" href="${escapeHtml(`${relative}signage.html?event=${fileSlug}`)}">رمز QR</a>`
  ].filter(Boolean);
  return actions.length ? `<nav class="event-quick-actions" aria-label="إجراءات الفعالية">${actions.join('')}</nav>` : '';
}

function attendanceModeScript(event, image) {
  if (event.status === 'ended') return '';
  const assets = unique([
    `./${event.file_slug}.html`,
    `./${event.file_slug}.json`,
    `./${event.file_slug}.ics`,
    image
  ]).filter(Boolean);
  return `<script id="eventlive-attendance-mode">
(function () {
  // WO-6: the decisive hero and the mobile sticky bar each expose their own
  // "احفظ للحضور" button, so every [data-attendance-save] element must stay
  // in sync (not just the first one a plain querySelector would find).
  var buttons = [].slice.call(document.querySelectorAll('[data-attendance-save]'));
  if (!buttons.length) return;
  var status = document.querySelector('[data-attendance-status]');
  var eventId = ${JSON.stringify(event.id)};
  var assets = ${JSON.stringify(assets)};
  var storageKey = 'eventlive-attendance-events';

  function savedEvents() {
    try { return JSON.parse(localStorage.getItem(storageKey) || '{}') || {}; } catch (error) { return {}; }
  }
  function renderSaved() {
    var saved = savedEvents();
    if (!saved[eventId]) return;
    buttons.forEach(function (button) {
      button.classList.add('is-saved');
      button.textContent = 'محفوظ للحضور';
    });
    if (status) status.textContent = 'هذه الفعالية وجدولها محفوظان على هذا الجهاز.';
  }
  function askWorkerToCache() {
    if (!('serviceWorker' in navigator)) return Promise.resolve({ cached: 0 });
    return navigator.serviceWorker.getRegistration().then(function (registration) {
      if (!registration) return { cached: 0 };
      var worker = navigator.serviceWorker.controller || registration.active;
      if (!worker) return { cached: 0 };
      return new Promise(function (resolve) {
        var channel = new MessageChannel();
        var timer = window.setTimeout(function () { resolve({ cached: 0 }); }, 5000);
        channel.port1.onmessage = function (message) {
          window.clearTimeout(timer);
          resolve(message.data || { cached: 0 });
        };
        worker.postMessage({ type: 'CACHE_EVENT_ASSETS', eventId: eventId, assets: assets }, [channel.port2]);
      });
    }).catch(function () { return { cached: 0 }; });
  }

  buttons.forEach(function (button) {
    button.addEventListener('click', function () {
      buttons.forEach(function (btn) { btn.disabled = true; });
      if (status) status.textContent = 'جاري تجهيز وضع الحضور...';
      askWorkerToCache().then(function (result) {
        var saved = savedEvents();
        saved[eventId] = { savedAt: new Date().toISOString(), path: window.location.pathname, cachedAssets: Number(result.cached || 0) };
        localStorage.setItem(storageKey, JSON.stringify(saved));
        buttons.forEach(function (btn) { btn.disabled = false; });
        renderSaved();
        if (typeof window.eventLiveTrack === 'function') {
          window.eventLiveTrack('attendance_mode_saved', { event_id: eventId, cached_assets: Number(result.cached || 0) });
        }
      });
    });
  });
  renderSaved();
})();
</script>`;
}

function sessionAnchor(session = {}, index = 0) {
  return `session-${slugify(session.id || session.title || session.session_title || `item-${index + 1}`)}`;
}

function sessionSchemaDescription(session = {}, event = {}) {
  const sessionTitle = session.title || session.session_title || 'جلسة';
  const value = session.description
    || session.summary
    || session.abstract
    || session.topic
    || `${sessionTitle}، فقرة ضمن ${event.title || 'الفعالية'}.`;
  return structuredPlainText(value).slice(0, 1_500);
}

// Preserve the public cap and original session anchors, but use upcoming
// availability before historical agenda rows. A long recurring schedule must
// not spend its entire structured-data allowance on past sessions.
function structuredSessionRows(sessions = [], referenceMs, limit = 20) {
  const rows = sessions.map((session, index) => ({ session, index }));
  const future = [], history = [];
  for (const row of rows) {
    const end = Date.parse(row.session.ends_at || row.session.end_at || '');
    if (Number.isFinite(end) && end >= referenceMs) future.push(row);
    else history.push(row);
  }
  return [...future, ...history].slice(0, limit);
}

function sessionJsonLd(session = {}, event = {}, index = 0, canonical = '', schemaImage = '') {
  const sessionTitle = session.title || session.session_title || 'جلسة';
  const room = session.room || session.track || event.venue || '';
  const online = isOnlineEvent(event);
  const physicalLocation = eventLocationJsonLd(event, canonical);
  return {
    '@type': 'Event',
    name: sessionTitle,
    startDate: sessionHasVerifiedClock(session, event) && (session.starts_at || session.start_at)
      ? session.starts_at || session.start_at : riyadhDateKey(session.starts_at || session.start_at || event.starts_at) || undefined,
    endDate: sessionHasVerifiedClock(session, event) && (session.ends_at || session.end_at)
      ? session.ends_at || session.end_at : (eventEndIsUnknown(event) ? undefined : riyadhDateKey(session.ends_at || session.end_at || event.ends_at) || undefined),
    eventAttendanceMode: event.attendance_mode === 'unknown' ? undefined : online ? 'https://schema.org/OnlineEventAttendanceMode' : 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus: event.status === 'ended' || Date.parse(session.ends_at || session.end_at || '') < Date.parse(buildAt)
      ? 'https://schema.org/EventCompleted' : 'https://schema.org/EventScheduled',
    location: online
      ? eventLocationJsonLd(event, canonical)
      : (physicalLocation ? { ...physicalLocation, name: room || event.venue } : undefined),
    organizer: organizerJsonLdForEvent(event),
    performer: eventPerformerJsonLd({ sessions: [session] }),
    image: schemaImage ? [schemaImage] : undefined,
    description: sessionSchemaDescription(session, event),
    url: `${canonical}#${sessionAnchor(session, index)}`
  };
}

function officialSessionRows(event = {}) {
  return (event.sessions || []).filter((session) => !isInferredAttendanceWindow(session));
}

function eventBreadcrumbJsonLd(event, canonical) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: platformName, item: `${siteUrl}/` },
      { '@type': 'ListItem', position: 2, name: 'كل الفعاليات', item: absoluteUrl('events.html') },
      { '@type': 'ListItem', position: 3, name: event.category_label || 'تصنيف الفعالية', item: absoluteUrl((event.category_url || './events.html').replace(/^\.\//, '')) },
      { '@type': 'ListItem', position: 4, name: event.title, item: canonical }
    ]
  };
}

function eventBreadcrumbHtml(event, relative = '../') {
  const categoryHref = event.category_url ? `${relative}${event.category_url.replace(/^\.\//, '')}` : `${relative}events.html`;
  return `<nav class="breadcrumbs wrap" aria-label="مسار التنقل"><a href="${relative}index.html">EventLive</a><span>/</span><a href="${relative}events.html">كل الفعاليات</a><span>/</span><a href="${escapeHtml(categoryHref)}">${escapeHtml(event.category_label || 'تصنيف الفعالية')}</a><span>/</span><strong>${escapeHtml(event.title)}</strong></nav>`;
}

function eventFaqItems(event) {
  const city = event.city_label || cityLabel(event.city);
  const source = event.source_label || event.organizer || 'المصدر الرسمي';
  const liveSchedule = event.live_schedule_ready
    ? 'نعم، تعرض الصفحة جدولًا حيًا أو جلسات قابلة للمتابعة حسب الوقت.'
    : 'تعرض الصفحة نافذة الحضور الأساسية، ويضاف الجدول التفصيلي عند توفره من المصدر.';
  return [
    {
      question: `متى تبدأ ${event.title}؟`,
      answer: eventEndIsUnknown(event)
        ? `تبدأ ${event.title} في ${formatEventDate(event, event.starts_at)} بتوقيت السعودية. لم يُعلن وقت الانتهاء.`
        : `تبدأ ${event.title} في ${formatEventDate(event, event.starts_at)} وتنتهي في ${formatEventDate(event, event.ends_at)} بتوقيت السعودية.`
    },
    {
      question: `أين تقام ${event.title}؟`,
      answer: event.attendance_mode === 'unknown' && !event.venue ? 'لم يُعلن مكان الحضور أو طريقته. راجع المصدر.' : isOnlineEvent(event)
        ? `هذه فعالية عن بعد أو مرتبطة برابط حضور/تسجيل، وتعرض EventLive رابط المصدر عند توفره.`
        : `تقام الفعالية في ${city}${event.venue ? `، ${event.venue}` : ''}.`
    },
    {
      question: 'هل المعلومات موثوقة؟',
      answer: `تعتمد EventLive على ${source} أو رابط دليل ظاهر في صفحة الفعالية، مع إبقاء رابط المصدر للمراجعة.`
    },
    {
      question: 'هل يوجد جدول حي لهذه الفعالية؟',
      answer: liveSchedule
    }
  ];
}

function faqJsonLd(items = []) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer }
    }))
  };
}

function renderFaqSection(items = [], title = 'أسئلة سريعة') {
  if (!items.length) return '';
  return `<section class="section event-faq" data-section="faq"><div class="wrap"><article class="readiness"><span>إجابات مختصرة</span><h2>${escapeHtml(title)}</h2><div class="grid">${items.map((item) => `<div class="program-check"><b>${escapeHtml(item.question)}</b><p>${escapeHtml(item.answer)}</p></div>`).join('')}</div></article></div></section>`;
}

function formatSessionTime(value) {
  const date = dateValue(value);
  if (!date) return 'وقت غير محدد';
  return new Intl.DateTimeFormat('ar-SA', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Riyadh'
  }).format(date);
}

function formatAgendaDay(value) {
  const date = dateValue(value);
  if (!date) return value;
  return new Intl.DateTimeFormat('ar-SA-u-ca-gregory', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Riyadh'
  }).format(date);
}

function renderEventSessions(event, sessionsTitle, sessionsNote) {
  const rows = Array.isArray(event.sessions) ? event.sessions : [];
  if (!rows.length) return '';
  const detailed = event.schedule_quality !== 'basic-window' && rows.length >= 6;
  const days = unique(rows.map((session) => String(session.starts_at || session.start_at || '').slice(0, 10)).filter(Boolean));
  const rooms = unique(rows.map((session) => session.room).filter(Boolean)).sort((a, b) => a.localeCompare(b));
  const roomFilter = rooms.length ? `<select class="agenda-room" data-agenda-room aria-label="تصفية حسب القاعة"><option value="all">كل القاعات</option>${rooms.map((room) => `<option value="${escapeHtml(room)}">${escapeHtml(room)}</option>`).join('')}</select>` : '';
  const agendaSummary = [`${rows.length} جلسة`, rooms.length ? `${rooms.length} قاعات` : '', 'بتوقيت الرياض'].filter(Boolean).join(' · ');
  const toolbar = detailed
    ? `<div class="agenda-live-summary" aria-live="polite"><div class="agenda-live-item"><span>يجري الآن</span><b data-agenda-now>لا توجد جلسة جارية الآن</b></div><div class="agenda-live-item"><span>التالي</span><b data-agenda-next>يُحدد حسب الوقت الفعلي</b></div></div><div class="agenda-days" aria-label="أيام البرنامج"><button class="agenda-day" type="button" data-agenda-day="all" aria-pressed="false">كل الأيام</button>${days.map((day) => `<button class="agenda-day" type="button" data-agenda-day="${escapeHtml(day)}" aria-pressed="false">${escapeHtml(formatAgendaDay(`${day}T12:00:00+03:00`))}</button>`).join('')}</div><div class="agenda-toolbar${rooms.length ? '' : ' agenda-toolbar-single'}"><input class="agenda-search" type="search" data-agenda-search placeholder="ابحث في الجلسات أو المتحدثين" aria-label="ابحث في جلسات الفعالية">${roomFilter}</div><p class="agenda-count" data-agenda-count>${rows.length} جلسة</p>`
    : '';
  const timeline = rows.map((session, index) => {
    const start = session.starts_at || session.start_at || '';
    const end = session.ends_at || session.end_at || start;
    const day = riyadhDateKey(start);
    const timed = sessionHasVerifiedClock(session, event);
    const timeText = timed ? `من ${escapeHtml(formatSessionTime(start))} إلى ${escapeHtml(formatSessionTime(end))}`
      : escapeHtml(day === riyadhDateKey(end) || eventEndIsUnknown(event) ? day : day + ' – ' + riyadhDateKey(end));
    const search = normalizeArabicSearch([session.title, session.session_title, session.speaker, session.room, session.track].filter(Boolean).join(' '));
    const sourceLink = session.source_url ? `<a class="session-source" href="${escapeHtml(safeHref(session.source_url))}" rel="noopener noreferrer">المصدر الرسمي</a>` : '';
    const calendar = timed ? sessionCalendarInfo(event, session) : null;
    const calendarLink = calendar && Date.parse(calendar.start) >= Date.parse(buildAt)
      ? `<a class="session-source" data-session-calendar href="./session-calendars/${calendar.key}.ics">أضف هذه الجلسة للتقويم (ليس حجزًا)</a>` : '';
    return `<article class="session" id="${escapeHtml(sessionAnchor(session, index))}" data-session-item data-day="${escapeHtml(day)}" data-room="${escapeHtml(session.room || '')}" data-search="${escapeHtml(search)}" data-start="${escapeHtml(timed ? start : '')}" data-end="${escapeHtml(timed ? end : '')}"><div class="session-top"><div><b>${escapeHtml(session.title || session.session_title || 'جلسة')}</b>${session.speaker ? `<p class="session-speaker">${escapeHtml(session.speaker)}</p>` : ''}</div><time class="session-time" datetime="${escapeHtml(timed ? start : day)}">${timeText}</time></div><div class="meta">${session.room ? `<span class="chip">${escapeHtml(session.room)}</span>` : ''}${session.track ? `<span class="chip">${escapeHtml(session.track)}</span>` : ''}<span class="session-status" data-session-status>${timed ? escapeHtml(staticSessionStatus(start, end)) : ''}</span>${sourceLink}${calendarLink}</div></article>`;
  }).join('');
  return `<section class="section" data-event-agenda data-section="schedule"><div class="wrap"><div class="agenda-head"><div><span class="eyebrow">${/organizer-confirmed/.test(String(event.source_confidence || '')) ? 'برنامج موثق' : event.schedule_quality === 'basic-window' ? 'وقت الحضور' : 'البرنامج'}</span><h2>${sessionsTitle}</h2></div>${detailed ? `<p>${agendaSummary}</p>` : ''}</div>${sessionsNote}${toolbar}<div class="timeline">${timeline}</div></div></section>`;
}

// WO-6 section 2: "الآن" strip — the platform's live promise directly after
// the decisive hero. Reuses the existing data-live-time/data-runtime-status
// runtime elements (liveRuntimeScript already keeps them updated); omitted
// entirely once an event has ended, since there is no "now" to report.
function eventNowStripHtml(event) {
  if (event.status === 'ended') return '';
  return `<section class="section event-now-strip" data-section="now"><div class="wrap"><article class="readiness event-now" aria-label="الحالة الحية"><span class="attendance-kicker">الآن</span><p class="event-now-value" data-live-time ${runtimeAttrs(event)}>${escapeHtml(staticWhenText(event))}</p></article></div></section>`;
}

// WO-6 section 5 merge: duration / registration-close / provider used to
// live inside the program-outline signal strip (duplicating the same facts
// that also existed in the attendance card). They now render exactly once,
// here, inside the unified "معلومات عملية" card — deliberately using a
// distinct class (practical-fact, not attendance-fact) so the pre-existing
// four-item attendance-fact count assertion stays meaningful.
function eventPracticalOutlineFactsHtml(outline = {}, registrationDeadline = '', shownDescription = '') {
  const facts = [
    outline.duration_text ? ['المدة', outline.duration_text] : null,
    registrationDeadline ? ['إغلاق التسجيل', /^\d{4}-\d{2}-\d{2}$/.test(registrationDeadline)
      ? formatEventDate({ time_precision: 'date-only-defaulted' }, registrationDeadline + 'T00:00:00+03:00')
      : formatDate(registrationDeadline)] : null,
    outline.provider ? ['المزود', outline.provider] : null
  ].filter(Boolean).filter(([, value]) => {
    // A fact that is the description (or sits inside it) is already shown once above.
    const fold = (text) => String(text || '').toLowerCase().replace(/[\s\u200c-\u200f\u202a-\u202e\u2066-\u2069.,;:!?،؛\-–—"'«»()]+/g, '');
    const folded = fold(value);
    // Very short values (under 8 folded characters) are kept: a containment test on them is too weak.
    return !(folded && folded.length >= 8 && shownDescription && fold(shownDescription).includes(folded));
  });
  if (!facts.length) return '';
  return `<dl class="attendance-facts practical-facts">${facts.map(([label, value]) => `<div class="attendance-fact practical-fact"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join('')}</dl>`;
}

// WO-6 section 8: sticky mobile CTA bar. Repeats the same primary CTA and
// save button so the decisive action stays reachable once the hero has
// scrolled out of view; omitted for ended events (nothing to act on).
function mobileStickyCtaHtml(event) {
  if (event.status === 'ended') return '';
  return `<div class="mobile-sticky-cta" data-sticky-cta>${eventPrimaryActionHtml(event)}${eventSaveActionHtml(event)}</div>`;
}

function stickyCtaVisibilityScript(event) {
  if (event.status === 'ended') return '';
  return `<script>
(function () {
  var bar = document.querySelector('[data-sticky-cta]');
  var hero = document.querySelector('[data-section="hero"]');
  if (!bar || !hero || !('IntersectionObserver' in window)) return;
  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      var pastHero = !entry.isIntersecting && entry.boundingClientRect.top < 0;
      bar.classList.toggle('is-visible', pastHero);
    });
  }, { threshold: 0 });
  observer.observe(hero);
})();
</script>`;
}


// Every event page linked to exactly zero other event pages. Measured 2026-09-03:
// of 1,603 Arabic event pages, 1,146 (71%) had no inbound internal link at all —
// a crawler could reach them only from the sitemap, and a visitor could not reach
// them from another event at all. City and category hubs cap at 19 links each and
// events.html renders its list from a JSON file that robots.txt disallows, so it
// contributes none.
//
// This block is the fix, and it pays twice. It ends the orphaning with anchor text
// that is the event's own name — which Google's link guidance asks for, and which
// it also reads when choosing a title link. And because 72% of indexed pages are
// archives that still draw impressions (one dead page alone drew 1,135 in three
// months), pointing them at what is actually on now turns traffic that currently
// dead-ends into a live event.
//
// Selection is deliberately narrow-to-broad so the links stay genuinely related:
// another edition of the same event first, then same city AND category, then same
// city, then same category. Only events that have not finished are offered — an
// archive linking to another archive helps nobody.
function relatedEventsHtml(event, allEvents, relative) {
  const now = Date.now();
  const isOpen = (row) => {
    if (row.status === 'ended') return false;
    const end = dateValue(row.ends_at || row.starts_at)?.getTime();
    return !Number.isFinite(end) || end >= now;
  };
  const key = (row) => String(row.file_slug || row.id || '');
  const self = key(event);
  const sameTitle = (row) => normalizeArabicSearch(row.title) === normalizeArabicSearch(event.title);
  const pool = allEvents.filter((row) => key(row) !== self && isOpen(row) && row.approval_status === 'published');
  const tiers = [
    pool.filter(sameTitle),
    pool.filter((row) => !sameTitle(row) && row.city === event.city && row.category === event.category),
    pool.filter((row) => !sameTitle(row) && row.city === event.city && row.category !== event.category),
    pool.filter((row) => !sameTitle(row) && row.city !== event.city && row.category === event.category)
  ];
  const picked = [];
  const seen = new Set();
  for (const tier of tiers) {
    const sorted = [...tier].sort((a, b) => (dateValue(a.starts_at)?.getTime() ?? Infinity) - (dateValue(b.starts_at)?.getTime() ?? Infinity));
    for (const row of sorted) {
      if (picked.length >= 6) break;
      const id = key(row);
      if (seen.has(id)) continue;
      seen.add(id);
      picked.push(row);
    }
    if (picked.length >= 6) break;
  }
  // Other editions of the SAME event, whatever their status. Only 12 titles in the
  // catalog recur today, but for those the previous year IS the thing a searcher
  // wants — "معرض الحرف والاعمال اليدوية 2026" is a real winning query — and the
  // link is useful in both directions.
  const editions = allEvents
    .filter((row) => key(row) !== self && row.approval_status === 'published' && sameTitle(row))
    .sort((a, b) => (dateValue(b.starts_at)?.getTime() ?? 0) - (dateValue(a.starts_at)?.getTime() ?? 0))
    .slice(0, 4);
  const editionsHtml = editions.length
    ? `<h3>نسخ أخرى من الفعالية</h3><ul class="related-events">${editions.map((row) => {
      const when = formatEventDate(row, row.starts_at);
      return `<li><a href="${escapeHtml(`${relative}events/${row.file_slug}.html`)}"><b dir="auto">${escapeHtml(row.title)}</b><span class="muted">${when ? ` — ${escapeHtml(when)}` : ''}</span></a></li>`;
    }).join('')}</ul>`
    : '';
  // Nothing to offer: render no section rather than an empty one. The header and
  // breadcrumbs still lead to the catalogue.
  if (!picked.length && !editions.length) return '';
  const items = picked.map((row) => {
    const when = formatEventDate(row, row.starts_at);
    const where = cityLabel(row.city);
    // City and date sit in their own text nodes: generate-localized-site.mjs
    // translates by exact node match, so a composite "— الرياض · <date>" node
    // would ship an Arabic city name on the English page.
    return `<li><a href="${escapeHtml(`${relative}events/${row.file_slug}.html`)}"><b dir="auto">${escapeHtml(row.title)}</b><span class="muted"> — </span><span class="muted">${escapeHtml(where)}</span>${when ? `<span class="muted"> · </span><span class="muted">${escapeHtml(when)}</span>` : ''}</a></li>`;
  }).join('');
  return `
  <section class="section" data-section="related"><div class="wrap"><article class="readiness" aria-label="فعاليات ذات صلة"><span>قادمة الآن</span><h2>فعاليات ذات صلة</h2><p>فعاليات قادمة قريبة من هذه في المدينة أو التصنيف.</p>${items ? `<ul class="related-events">${items}</ul>` : ''}${editionsHtml}<div class="meta"><a class="cta" href="${escapeHtml(`${relative}events.html`)}">تصفح كل الفعاليات</a></div></article></div></section>`;
}

// "ديسمبر ٢٠٢٥" — the edition an archived page is about, so a searcher can tell at
// a glance which year's edition they are looking at without opening the page.
function archiveMonthLabel(value) {
  const date = dateValue(value);
  if (!date) return '';
  try {
    return new Intl.DateTimeFormat('ar-SA', { month: 'long', year: 'numeric', timeZone: 'Asia/Riyadh' }).format(date);
  } catch {
    return '';
  }
}

// The server-rendered default for a session chip used to be the literal word
// "قادمة" — upcoming — on every session of every event, including 1,175 pages
// whose event finished months ago. The client's updateStatus() corrects it a
// moment after load, so the contradiction was invisible to anyone who looked with
// JavaScript on; it is what a crawler reads first and what a no-JS visitor keeps.
// A page titled "— منتهية يناير ٢٠٢٥" was announcing an upcoming session.
//
// Same rule as the homepage live board: the static fallback must already be true,
// and the runtime clock refines it rather than repairing it. The wording matches
// the client's own branches exactly (see sessionAgendaScript) so the text does not
// flicker between two vocabularies on load.
function staticSessionStatus(startsAt, endsAt) {
  const start = dateValue(startsAt)?.getTime();
  const end = dateValue(endsAt)?.getTime() ?? start;
  const now = Date.now();
  if (!Number.isFinite(start)) return 'قادمة';
  if (Number.isFinite(end) && end < now) return 'انتهت';
  if (start <= now && (!Number.isFinite(end) || end >= now)) return 'تجري الآن';
  return 'قادمة';
}

/**
 * The last moment this event is still running: its own ends_at, or the end of its
 * latest session if the schedule outlives the parent window. Returns Infinity when
 * nothing is parseable, so an unreadable date never gets called finished.
 */
/** The effective end as an ISO string, for structured data. */
function effectiveEventEndIso(event = {}) {
  const at = effectiveEventEnd(event);
  if (!Number.isFinite(at)) return event.ends_at;
  const own = dateValue(event.ends_at)?.getTime();
  return at === own ? event.ends_at : new Date(at).toISOString();
}

function effectiveEventEnd(event = {}) {
  const own = dateValue(event.ends_at || event.starts_at)?.getTime() ?? -Infinity;
  const sessions = Array.isArray(event.sessions) ? event.sessions : [];
  let latest = own;
  for (const session of sessions) {
    const at = dateValue(session?.ends_at || session?.starts_at)?.getTime();
    if (Number.isFinite(at) && at > latest) latest = at;
  }
  return Number.isFinite(latest) ? latest : Infinity;
}

function eventHasEnded(event = {}, now = Date.now()) {
  // A defaulted hour is only a date: retain the final Riyadh day, including
  // when a later official session extends an outdated parent window.
  return getEventRuntime({ ...event, ends_at: effectiveEventEndIso(event) }, now).status.key === 'ended';
}

function renderEventDetail(event) {
  const relative = '../';
  const city = cityLabel(event.city);
  const placePhrase = arabicPlacePhrase(city);
  // A snippet must say what the page IS. Measured 2026-09-03: 1,160 of 1,602 event
  // pages (72%) describe an event that has already finished, and NOT ONE of them
  // said so in its title or meta description — the only two things a searcher
  // reads. Google served them 34,600 impressions and got 444 clicks (1.3%). A
  // searcher scanning a result that reads like a live event, then seeing a 2025
  // date inside it, does not click; and Google's own title guidance names an
  // "obsolete date" as a reason it discards an author's title outright
  // (developers.google.com/search/docs/appearance/title-link).
  //
  // The page body already said `فعالية مكتملة محفوظة`. It simply never reached
  // the snippet. Saying it there costs nothing and is the same rule this repo
  // applies everywhere else: a surface may not claim a state it is not in.
  // An event's real end is the later of its own window and its last session. 60
  // pages had a parent endDate months behind their own schedule — chess-hub closed
  // on 2026-08-25 while its sessions run to 2026-12-29 — so labelling them from
  // ends_at alone announced a live, recurring event as finished. Found because the
  // session chips disagreed with the title, which is exactly what a self-check is
  // supposed to catch.
  // A future session is proof the event has not finished, and it outranks a stale
  // parent status: event.status comes from the precision-aware getEventRuntime,
  // which cannot see the schedule. chess-hub is stamped 'ended' from a window that
  // closed 2026-08-25 while 13 sessions run to 2026-12-29.
  const ended = eventHasEnded(event);
  const monthYear = archiveMonthLabel(event.ends_at || event.starts_at);
  const statusPrefix = ended ? 'فعالية منتهية. ' : '';
  const venuePhrase = event.venue && String(event.venue).trim() !== String(city).trim() ? `الموقع: ${event.venue}. ` : '';
  const describedDates = eventEndIsUnknown(event) ? `يبدأ في ${formatEventDate(event, event.starts_at)}` : `من ${formatEventDate(event, event.starts_at)} إلى ${formatEventDate(event, event.ends_at)}`;
  const description = `${statusPrefix}${event.title} ${placePhrase} ${describedDates}. ${venuePhrase}${ended ? 'أرشيف موثق من المصدر الرسمي عبر EventLive.' : 'تحقق من المصدر والجدول الحي عبر EventLive.'}`;
  const titleCore = withTitleQualifier(`${event.title} ${placePhrase}`, event.seo_title_qualifier);
  const seoTitle = ended
    ? `${titleCore} — منتهية${monthYear ? ` ${monthYear}` : ''} | EventLive`
    : `${titleCore} | EventLive`;
  // A duplicate record (see event-canonical-aliases.mjs) keeps its page but
  // hands its indexing signal to the primary, so the two stop competing.
  const canonicalSlug = curatedDuplicates.redirects.get(event.file_slug) || canonicalEventSlug(event.file_slug) || event.file_slug;
  const canonical = absoluteUrl(`events/${canonicalSlug}.html`);
  const image = event.image_url.startsWith('/') ? `${relative}${event.image_url.slice(1)}` : event.image_url;
  const schemaImage = publicAssetUrl(event.image_url);
  const jsonHref = `${event.file_slug}.json`;
  const online = isOnlineEvent(event);
  const endedNote = event.status === 'ended' && !event.live_schedule_ready
    ? '<p><strong>فعالية مكتملة محفوظة.</strong> اكتملت هذه الفعالية وتبقى في EventLive كسجل طبيعي مثل أي فعالية كانت منشورة ثم انتهت.</p>'
    : '';
  const sessionsTitle = event.schedule_quality === 'basic-window' ? 'نافذة الحضور' : 'الجدول الحي';
  const sessionsNote = event.schedule_quality === 'basic-window'
    ? '<p class="muted">هذه نافذة حضور أساسية مستنتجة من وقت بداية ونهاية الفعالية. عند توفر البرنامج التفصيلي ستظهر الجلسات والفقرات هنا.</p>'
    : '';
  const officialSessions = officialSessionRows(event);
  const sessions = eventEndIsUnknown(event) && event.schedule_quality === 'basic-window' ? '' : renderEventSessions(event, sessionsTitle, sessionsNote);
  const outline = event.program_outline || {};
  const sourceDescription = structuredPlainText(outline.official_description || event.description || '');
  // The lists below are what the page does NOT already say. An item that is the
  // description (or sits inside it), that restates a fact the page shows in its
  // own blocks (city, category, cover image), or that is generic generated filler
  // is dropped; a list left empty is dropped; a section left empty collapses.
  const programFold = (value) => String(value || '').toLowerCase().replace(/[\s\u200c-\u200f\u202a-\u202e\u2066-\u2069.,;:!?،؛:·\-–—"'«»()]+/g, '');
  const foldedDescription = programFold(sourceDescription);
  const hollowOutlineItem = (item) => /^(?:تقديم .+ موثقة من مصدرها|توضيح الموعد والمدينة والموقع|ربط الفعالية برابط مصدرها|تتوفر صورة غلاف|التصنيف:|المدينة:)/.test(String(item).trim());
  const seenOutlineItems = new Set();
  const outlineLists = [
    ['الأهداف', outline.goals],
    ['المميزات', outline.features],
    ['المتطلبات', outline.requirements]
  ].map(([label, items]) => [label, (Array.isArray(items) ? items : []).filter((item) => {
    const folded = programFold(item);
    if (!folded || seenOutlineItems.has(folded) || hollowOutlineItem(item)) return false;
    // Very short items (under 8 folded characters, e.g. «مجانًا») are kept: containment would be too weak a test.
    if (folded.length >= 8 && foldedDescription && foldedDescription.includes(folded)) return false;
    seenOutlineItems.add(folded);
    return true;
  })]).filter(([, items]) => items.length);
  const registrationDeadline = outline.registration_deadline || event.registration_deadline || '';
  // WO-6 section 4: program content only — duration/registration-close/
  // provider moved out to the unified practical-info card (section 5) so
  // each fact appears exactly once on the page.
  const proseSource = eventProseSource(event);
  const proseSourceUrl = safeHref(proseSource?.href);
  const proseSourceLine = proseSource && proseSourceUrl !== '#'
    ? `<p data-event-prose-citation><span>المصدر:</span> <a href="${escapeHtml(proseSourceUrl)}"><bdi>${escapeHtml(proseSource.name)}</bdi></a></p>`
    : '';
  const programOutline = (sourceDescription || outlineLists.length)
    ? `<section class="section" data-section="program"><div class="wrap"><article class="readiness" aria-label="محاور البرنامج"><h2>محاور البرنامج</h2>${proseSourceLine}${sourceDescription ? `<p>${escapeHtml(sourceDescription)}</p>` : ''}${outlineLists.length ? `<div class="program-lists">${outlineLists.map(([label, items]) => `<div class="program-check"><b>${escapeHtml(label)}</b><ul>${items.slice(0, 6).map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul></div>`).join('')}</div>` : ''}</article></div></section>`
    : '';
  const practicalFacts = eventPracticalOutlineFactsHtml(outline, registrationDeadline, sourceDescription);
  const lastUpdated = event.seo_modified_at || event.verified_at || buildAt;
  const mtNote = event.content_translated
    ? '<p class="muted" data-mt-note>ترجمة آلية: عُرض محتوى هذه الصفحة مترجمًا تلقائيًا عن لغة المصدر وقد يتضمن أخطاء — النص الأصلي متاح عبر رابط المصدر الرسمي.</p>'
    : '';
  const eventFaq = eventFaqItems(event);
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  ${baseHead({ title: seoTitle, description, canonical, image: schemaImage, manifestHref: '../manifest.webmanifest', type: 'event', imageAlt: event.image_alt || event.title, modifiedAt: event.seo_modified_at || buildAt })}
  <link rel="alternate" type="application/json" title="${escapeHtml(event.title)} - EventLive JSON" href="${escapeHtml(jsonHref)}" />
  <link rel="alternate" type="text/calendar" title="${escapeHtml(event.title)} - EventLive ICS" href="${escapeHtml(`${event.file_slug}.ics`)}" />
  ${pageCss}
  ${agendaCss}
  ${eventDetailCss}
  ${jsonLd({
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    inLanguage: 'ar-SA',
    name: event.title,
    url: canonical,
    isPartOf: { '@id': `${siteUrl}/#website` },
    dateModified: event.seo_modified_at || buildAt
  })}
  ${jsonLd({
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title,
    startDate: eventSchemaDate(event, event.starts_at, 'start'),
    // The event runs until its LAST SESSION, not until a parent window that can be
    // months behind its own schedule. on-this-carpet declared endDate 2026-07-25
    // to Google while the page listed sessions through 2026-09-29, and stamped
    // itself EventCompleted alongside them. Structured data that contradicts the
    // page it describes is worse than none: it is what Google reads first.
    endDate: eventSchemaDate(event, effectiveEventEndIso(event), 'end'),
    eventStatus: ended ? 'https://schema.org/EventCompleted' : 'https://schema.org/EventScheduled',
    eventAttendanceMode: event.attendance_mode === 'unknown' ? undefined : online ? 'https://schema.org/OnlineEventAttendanceMode' : 'https://schema.org/OfflineEventAttendanceMode',
    location: event.attendance_mode === 'unknown' && !event.venue ? undefined : eventLocationJsonLd(event, canonical),
    organizer: organizerJsonLdForEvent(event),
    performer: eventPerformerJsonLd(event),
    image: schemaImage ? [schemaImage] : undefined,
    description: eventSchemaDescription(event),
    url: canonical,
    mainEntityOfPage: canonical,
    isAccessibleForFree: eventAccessIsFree(event),
    keywords: eventKeywords(event).join(', '),
    audience: eventAudienceJsonLd(event),
    sameAs: unique([event.source_url, event.evidence_url]).filter(Boolean),
    offers: eventOfferJsonLd(event),
    subEvent: officialSessions.length ? structuredSessionRows(officialSessions, Date.parse(buildAt)).map(({ session, index }) => sessionJsonLd(session, event, index, canonical, schemaImage)) : undefined
  })}
  ${jsonLd(eventBreadcrumbJsonLd(event, canonical))}
  ${jsonLd(faqJsonLd(eventFaq))}
</head>
<body class="event-detail">
${header(relative)}
<main>
  ${eventBreadcrumbHtml(event, relative)}
  <section class="hero event-hero" data-section="hero"><div class="wrap event-hero-in"><div class="event-hero-main"><span class="eyebrow"><span class="live-dot"></span><span data-runtime-status ${runtimeAttrs(event)}>${escapeHtml(event.status_label)}</span> · ${escapeHtml(event.event_kind_label)}</span><h1>${escapeHtml(event.title)}</h1><p class="event-hero-line">${escapeHtml(cityLabel(event.city))} · ${escapeHtml(formatEventDate(event, event.starts_at))}</p>${endedNote}<div class="event-hero-ctas">${eventPrimaryActionHtml(event, 'hero-cta-primary')}${eventSaveActionHtml(event, 'hero-cta-secondary')}</div>${eventSaveStatusHtml(event)}</div><div class="event-hero-media"><img class="cover" src="${escapeHtml(image)}" alt="${escapeHtml(event.image_alt || event.title)}" /></div></div></section>
  ${eventNowStripHtml(event)}
  ${sessions}
  ${programOutline}
  <section class="section" data-section="practical"><div class="wrap"><article class="readiness attendance-summary event-practical" aria-label="معلومات عملية"><span class="attendance-kicker">ما تحتاجه قبل الذهاب</span><h2>معلومات عملية</h2><p>معلومات عملية مرتبطة بالمصدر لمساعدتك قبل الوصول وأثناء الفعالية.</p>${attendanceFacts(event)}${practicalFacts}${eventPracticalActionsHtml(event, relative)}</article></div></section>
  ${relatedEventsHtml(event, events, relative)}
  <section class="section" data-section="source"><div class="wrap"><article class="readiness" aria-label="المصدر والتحديث"><h2>المصدر والتحديث</h2><p>آخر تحديث: ${escapeHtml(formatDate(lastUpdated))}</p>${mtNote}<div class="meta">${eventSourceLinkActionHtml(event)}</div></article></div></section>
  ${renderFaqSection(eventFaq, 'ما يحتاجه الزائر بسرعة')}
</main>
${footer(relative)}
${mobileStickyCtaHtml(event)}
${liveRuntimeScript()}
${sessionAgendaScript()}
${attendanceModeScript(event, image)}
${stickyCtaVisibilityScript(event)}
</body>
</html>`;
  writeText(path.join(eventsDir, `${event.file_slug}.html`), html);
  writeJson(`events/${event.file_slug}.json`, eventPublicJson(event, canonical, schemaImage));
}

function icsDate(value) {
  const date = dateValue(value) || new Date();
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function icsText(value = '') {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

// A confirmed DATE-valued end, if any, is represented as an exclusive DATE-valued DTEND.
// The catalog's end-of-day sentinel is a runtime bound, not a sourced hour.
function icsEventBoundaries(event) {
  const start = dateValue(event.starts_at);
  if (!start) return [];
  const end = eventEndIsUnknown(event) ? null : dateValue(event.ends_at);
  if (hasSourcedClock(event)) {
    return [`DTSTART:${icsDate(start)}`, ...(end ? [`DTEND:${icsDate(end)}`] : [])];
  }
  if (eventStartHasClock(event)) {
    return [`DTSTART:${icsDate(start)}`];
  }
  if (event.public_calendar_start_date) return [`DTSTART;VALUE=DATE:${event.public_calendar_start_date.replace(/-/g, '')}`];
  if (!eventDateIsConfirmed(event)) return [];
  const startDay = riyadhDateKey(start);
  if (eventEndIsUnknown(event)) return [`DTSTART;VALUE=DATE:${startDay.replace(/-/g, '')}`];
  const endDay = end ? [riyadhDateKey(end), startDay].sort().at(-1) : startDay;
  // Date arithmetic in UTC on calendar-only keys avoids timezone/hour drift.
  const exclusiveEnd = new Date(Date.parse(`${endDay}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  return [`DTSTART;VALUE=DATE:${startDay.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${exclusiveEnd.replace(/-/g, '')}`];
}

function renderIcsEvent(event) {
  const recurrence = tantoraRecurrence(event);
  // A reviewed recurrence must not degrade into one misleading multi-day event.
  if (event.source_correction?.id === 'tantora-2026-12-20' && !recurrence) return '';
  const boundaries = recurrence
    ? [`DTSTART:${icsDate(recurrence.start)}`, `DTEND:${icsDate(recurrence.end)}`, `RRULE:${recurrence.rule}`]
    : icsEventBoundaries(event);
  if (!boundaries.length) return '';

  const mode = event.attendance_mode;
  const location = mode === 'unknown' || mode === 'online' || (mode !== 'hybrid' && isOnlineEvent(event))
    ? '' : (event.venue_address || event.venue || event.city || '');

  return [
    'BEGIN:VEVENT',
    `UID:${icsText(event.id)}@${platformDomain}`,
    `DTSTAMP:${icsDate(buildAt)}`,
    ...boundaries,
    `SUMMARY:${icsText(event.title)}`,
    `DESCRIPTION:${icsText(recurrence ? event.summary + '\n' + recurrence.source : event.summary)}`,
    ...(location ? [`LOCATION:${icsText(location)}`] : []),
    `URL:${absoluteUrl(event.detail_url)}`,
    'END:VEVENT'
  ].join('\n');
}

function calendarText(name, events) {
  const safeName = icsText(name);
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `PRODID:-//${platformName}//Saudi Events//AR`,
    `X-WR-CALNAME:${safeName}`,
    'X-WR-TIMEZONE:Asia/Riyadh',
    ...events.map(renderIcsEvent).filter(Boolean),
    'END:VCALENDAR'
  ].join('\n');
}

function writeCalendar(fullPath, name, events) {
  writeText(fullPath, `${calendarText(name, events)}\n`);
}

function xmlText(value = '') {
  return escapeHtml(value);
}

function rfc822Date(value) {
  const date = dateValue(value) || dateValue(buildAt) || new Date();
  return date.toUTCString();
}

function feedEventUrl(event) {
  return absoluteUrl(event.detail_url);
}

function rssText(name, description, feedPath, events) {
  const items = events.map((event) => `    <item>
      <title>${xmlText(event.title)}</title>
      <link>${xmlText(feedEventUrl(event))}</link>
      <guid isPermaLink="true">${xmlText(feedEventUrl(event))}</guid>
      <description>${xmlText(event.summary)}</description>
      <category>${xmlText(event.category_label || event.category || 'فعاليات')}</category>
      <pubDate>${rfc822Date(event.updated_at || event.starts_at)}</pubDate>
    </item>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${xmlText(name)}</title>
    <link>${xmlText(siteUrl)}</link>
    <description>${xmlText(description)}</description>
    <language>ar-SA</language>
    <lastBuildDate>${rfc822Date(buildAt)}</lastBuildDate>
    <generator>${xmlText(platformName)}</generator>
    <atom:link xmlns:atom="http://www.w3.org/2005/Atom" href="${xmlText(absoluteUrl(feedPath))}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
}

function jsonFeed(name, description, feedPath, events) {
  return {
    version: 'https://jsonfeed.org/version/1.1',
    title: name,
    home_page_url: siteUrl,
    feed_url: absoluteUrl(feedPath),
    description,
    language: 'ar-SA',
    authors: [{ name: platformName, url: siteUrl }],
    items: events.map((event) => ({
      id: feedEventUrl(event),
      url: feedEventUrl(event),
      title: event.title,
      content_text: event.summary,
      date_published: event.starts_at || event.updated_at || buildAt,
      date_modified: event.updated_at || buildAt,
      tags: unique([event.city_label || cityLabel(event.city), event.category_label, ...(event.audience_labels || []).map((audience) => audience.label)].filter(Boolean)),
      external_url: event.source_url || event.evidence_url || undefined
    }))
  };
}

function writeRssFeed(fullPath, name, description, feedPath, events) {
  writeText(fullPath, rssText(name, description, feedPath, events));
}

function writeJsonFeed(fullPath, name, description, feedPath, events) {
  writeText(fullPath, `${JSON.stringify(jsonFeed(name, description, feedPath, events), null, 2)}\n`);
}

function writeFeedBundle(slug, name, description, events, manifestRows) {
  const basePath = `feeds/${slug}`;
  writeCalendar(path.join(feedsDir, `${slug}.ics`), name, events);
  writeRssFeed(path.join(feedsDir, `${slug}.xml`), name, description, `./${basePath}.xml`, events);
  writeJsonFeed(path.join(feedsDir, `${slug}.json`), name, description, `./${basePath}.json`, events);
  manifestRows.push({
    slug,
    title: name,
    description,
    count: events.length,
    ics_url: `./${basePath}.ics`,
    rss_url: `./${basePath}.xml`,
    json_url: `./${basePath}.json`
  });
}

function writeIcs(events, eventDetails = events) {
  const upcoming = events.filter((event) => event.status !== 'ended').slice(0, 200);
  writeCalendar(path.join(distDir, 'events.ics'), `فعاليات السعودية | ${platformName}`, upcoming);
  for (const event of eventDetails) {
    writeCalendar(path.join(eventsDir, `${event.file_slug}.ics`), `${event.title} | ${platformName}`, [event]);
  }
  writeSessionCalendarFolder(path.join(eventsDir, 'session-calendars'), events, buildAt,
    (event, session, index) => `${absoluteUrl(event.detail_url)}#${sessionAnchor(session, index)}`);
}

function writeSubscriptionFeeds(events) {
  if (fs.existsSync(feedsDir)) fs.rmSync(feedsDir, { recursive: true, force: true });
  fs.mkdirSync(feedsDir, { recursive: true });
  const upcoming = events
    .filter((event) => event.status !== 'ended')
    .sort((a, b) => (dateValue(a.starts_at)?.getTime() || 0) - (dateValue(b.starts_at)?.getTime() || 0));
  const manifestRows = [];
  writeFeedBundle(
    'all',
    `كل فعاليات السعودية | ${platformName}`,
    'تغذية دورية للفعاليات القادمة والجارية في السعودية من EventLive.',
    upcoming,
    manifestRows
  );

  const byCity = new Map();
  for (const event of events) {
    const slug = citySlug(event.city);
    if (!byCity.has(slug)) byCity.set(slug, { label: cityLabel(event.city), events: [] });
  }
  for (const event of upcoming) {
    const slug = citySlug(event.city);
    byCity.get(slug).events.push(event);
  }
  for (const [slug, group] of byCity) {
    writeFeedBundle(
      `city-${slug}`,
      `فعاليات ${group.label} | ${platformName}`,
      `تغذية فعاليات ${group.label} القادمة والجارية من EventLive.`,
      group.events,
      manifestRows
    );
  }

  const byCategory = new Map();
  for (const event of events) {
    const slug = event.category_slug || categorySlug(event.category, event);
    if (!byCategory.has(slug)) byCategory.set(slug, { label: event.category_label || event.category || slug, events: [] });
  }
  for (const event of upcoming) {
    const slug = event.category_slug || categorySlug(event.category, event);
    if (!byCategory.has(slug)) byCategory.set(slug, { label: event.category_label || event.category || slug, events: [] });
    byCategory.get(slug).events.push(event);
  }
  for (const [slug, group] of byCategory) {
    writeFeedBundle(
      `category-${slug}`,
      `${group.label} | ${platformName}`,
      `تغذية فعاليات تصنيف ${group.label} القادمة والجارية من EventLive.`,
      group.events,
      manifestRows
    );
  }

  const byAudience = new Map(AUDIENCE_TAXONOMY.map((audience) => [audience.slug, { label: audience.label_ar, events: [] }]));
  for (const event of upcoming) {
    for (const audience of event.audiences || ['general']) {
      if (!byAudience.has(audience)) byAudience.set(audience, { label: audience, events: [] });
      byAudience.get(audience).events.push(event);
    }
  }
  for (const [slug, group] of byAudience) {
    writeFeedBundle(
      `for-${slug}`,
      `${group.label} | ${platformName}`,
      `تغذية فعاليات مناسبة لفئة ${group.label} من EventLive.`,
      group.events,
      manifestRows
    );
  }
  writeText(path.join(feedsDir, 'index.json'), `${JSON.stringify({ generated_at: buildAt, platform: platformName, feeds: manifestRows }, null, 2)}\n`);
}

function facetMetrics(events) {
  return {
    upcoming: events.filter((event) => event.status === 'upcoming').length,
    live: events.filter((event) => event.status === 'live' || event.status === 'ongoing').length,
    sources: unique(events.map((event) => event.source_label)).length
  };
}

function renderFacetPage({ filePath, title, description, events, canonicalPath, relativePrefix = '../', temporalWindowHours = 0, extraSectionHtml = '', extraHeadHtml = '' }) {
  const canonical = absoluteUrl(canonicalPath);
  const feedSlug = canonicalPath.startsWith('cities/')
    ? `city-${canonicalPath.replace(/^cities\//, '').replace(/\.html$/, '')}`
    : canonicalPath.startsWith('categories/')
      ? `category-${canonicalPath.replace(/^categories\//, '').replace(/\.html$/, '')}`
      : 'all';
  const safeFeedSlug = fs.existsSync(path.join(feedsDir, `${feedSlug}.ics`)) ? feedSlug : 'all';
  const feedBase = `${relativePrefix}feeds/${safeFeedSlug}`;
  const alternateLinks = `<link rel="alternate" type="text/calendar" title="${escapeHtml(title)} - تقويم EventLive" href="${feedBase}.ics" />
  <link rel="alternate" type="application/rss+xml" title="${escapeHtml(title)} - RSS EventLive" href="${feedBase}.xml" />
  <link rel="alternate" type="application/feed+json" title="${escapeHtml(title)} - JSON Feed EventLive" href="${feedBase}.json" />`;
  const subscriptionActions = `<div class="activation-actions"><a class="cta" href="${feedBase}.ics">اشترك بالتقويم</a><a class="cta" href="${feedBase}.xml">RSS</a><a class="cta" href="${feedBase}.json">JSON</a></div>`;
  const selected = events.find((event) => event.status !== 'ended') || events[0];
  const metrics = facetMetrics(events);
  const safeEvents = events.length ? events : [];
  const remainingEvents = selected ? safeEvents.filter((event) => event.id !== selected.id) : safeEvents;
  const windowAttr = temporalWindowHours > 0 ? ` data-temporal-window-hours="${temporalWindowHours}"` : '';
  // National-rollout unlock: a places-only city (see placesOnlyCitySlugs()
  // in writeFacetPages()) reaches this facet page with events=[] — an empty
  // <div class="grid"> would render as silent blank space where visitors
  // expect content. Reuse the exact honest empty-state idiom already
  // dictionary-covered for EN (homeTimelineSection() in this file) instead
  // of inventing new UX copy, and link back to the full events catalog.
  // Guarded on events.length (not remainingEvents.length): a facet page
  // with exactly one event legitimately has an empty remainingEvents (the
  // sole event already shown in the "الأقرب الآن" focus box above) and must
  // keep rendering a blank grid there, same as before this change.
  const eventsGridHtml = events.length
    ? remainingEvents.slice(0, 18).map((event) => eventCard(event, relativePrefix)).join('')
    : `<p class="empty-state">لا توجد فعاليات مؤكدة في هذه النافذة حتى الآن. <a href="${relativePrefix}events.html">استعرض أقرب الفعاليات</a>.</p>`;
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  ${baseHead({ title: `${title} | EventLive`, description, canonical, manifestHref: `${relativePrefix}manifest.webmanifest` })}
  ${alternateLinks}
  ${pageCss}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'CollectionPage', inLanguage: 'ar-SA', name: title, url: canonical, isPartOf: { '@type': 'WebSite', name: platformName, url: siteUrl } })}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'ItemList', numberOfItems: safeEvents.length, itemListElement: safeEvents.slice(0, 24).map((event, index) => ({ '@type': 'ListItem', position: index + 1, name: event.title, url: absoluteUrl(event.detail_url) })) })}
  ${extraHeadHtml}
</head>
<body class="facet-page">
${header(relativePrefix)}
<main>
  <section class="hero"><div class="wrap"><span class="eyebrow"><span class="live-dot"></span>تصفّح الفعاليات</span><h1>${escapeHtml(title)}</h1><p class="lead">${escapeHtml(description)}</p><div class="signal-strip"><div class="signal"><span>قادمة</span><b>${metrics.upcoming}</b></div><div class="signal"><span>مباشرة/جارية</span><b>${metrics.live}</b></div><div class="signal"><span>مصادر</span><b>${metrics.sources}</b></div></div></div></section>
  <section class="section"${windowAttr}><div class="wrap">${selected ? `<article class="facet-focus facet-primary"><span>الأقرب الآن</span><h2>${escapeHtml(selected.title)}</h2><p>${escapeHtml(selected.summary)}</p><div class="activation-actions"><a class="cta" href="${relativePrefix}${selected.detail_url.replace(/^\.\//, '')}">افتح التفاصيل</a><a class="cta" href="${feedBase}.ics">أضف إلى التقويم</a></div></article>` : ''}<div class="grid">${eventsGridHtml}</div><article class="facet-focus"><span>اشتراك مخصص</span><h2>تابع ${escapeHtml(title)}</h2><p>هذه الروابط تتحدث مع كل بناء وتعرض الفعاليات القادمة والجارية لهذه الصفحة فقط.</p>${subscriptionActions}</article></div></section>
  ${extraSectionHtml}
</main>
${footer(relativePrefix)}
${liveRuntimeScript()}
</body>
</html>`;
  writeText(filePath, html);
}

function monthWindow(reference = buildAt) {
  const date = dateValue(reference) || new Date();
  const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1, 0, 0, 0));
  const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1, 0, 0, 0));
  return { start, end };
}

function overlapsWindow(event, start, end) {
  const starts = dateValue(event.starts_at);
  const ends = dateValue(event.ends_at || event.starts_at) || starts;
  if (!starts && !ends) return false;
  const startMs = starts?.getTime() || ends.getTime();
  const endMs = ends?.getTime() || startMs;
  return startMs < end.getTime() && endMs >= start.getTime();
}

// WO-2: the day-anchor groups on this-month.html that the homepage
// calendar strip's #day-YYYY-MM-DD links resolve against. Must call
// remainingMonthDays() with the exact same `events` array and `reference`
// instant as patchHomePage's calendar strip (both use buildAt) — see
// scripts/home-month-calendar.mjs's header comment.
function monthDayGroupsHtml(days, relativePrefix) {
  const withEvents = days.filter((day) => day.events.length);
  if (!withEvents.length) return '';
  const groups = withEvents.map((day) => {
    const weekday = formatWeekday(day.date);
    const { day: dayNumber, month: monthName } = formatHomeCardDate(day.date);
    const heading = `${weekday} ${dayNumber} ${monthName}`;
    const cards = day.events.map((event) => eventCard(event, relativePrefix)).join('');
    return `<div class="day-group" id="day-${escapeHtml(day.key)}"><h3>${escapeHtml(heading)}</h3><div class="grid">${cards}</div></div>`;
  }).join('');
  return `<section class="section day-groups"><div class="wrap"><h2>تصفح حسب اليوم</h2>${groups}</div></section>`;
}

function writeTemporalPages(events) {
  const { start, end } = monthWindow();
  const monthEvents = events
    .filter((event) => event.status !== 'ended' && overlapsWindow(event, start, end))
    .sort((a, b) => (dateValue(a.starts_at)?.getTime() || 0) - (dateValue(b.starts_at)?.getTime() || 0));
  writeText(path.join(distDir, 'this-month.json'), `${JSON.stringify({
    generated_at: buildAt,
    platform: platformName,
    scope: 'this-month',
    starts_at: start.toISOString(),
    ends_before: end.toISOString(),
    count: monthEvents.length,
    events: monthEvents.map((event) => ({
      id: event.id,
      title: event.title,
      url: event.detail_url,
      city: event.city_label || cityLabel(event.city),
      starts_at: event.starts_at,
      ends_at: event.ends_at,
      status: event.status,
      live_schedule_ready: event.live_schedule_ready
    }))
  }, null, 2)}\n`);
  const remainingDays = remainingMonthDays(events, Date.parse(buildAt));
  renderFacetPage({
    filePath: path.join(distDir, 'this-month.html'),
    title: 'فعاليات هذا الشهر',
    description: 'فعاليات هذا الشهر في السعودية من EventLive، مرتبة من الأقرب زمنيا مع روابط التفاصيل والتقويم والمصدر.',
    events: monthEvents,
    canonicalPath: 'this-month.html',
    relativePrefix: './',
    extraSectionHtml: monthDayGroupsHtml(remainingDays, './')
  });

  const now = Date.now();
  const thisWeekEvents = eventsForWindow(events, now, 24 * 7);
  // Unified attendance-priority rule (WO-3): the 72h window is chronological
  // by construction (eventsForWindow -> sortEventsByStart), then re-ordered
  // with the shared comparator so a multi-day event only leads on its own
  // first day. today-events.html's "الأقرب الآن" focus box picks
  // todayEvents[0], so this ordering also fixes that surface.
  const todayEvents = [...eventsForWindow(events, now, 72)].sort((a, b) => compareAttendancePriority(a, b, now));
  writeText(path.join(distDir, 'today-events.json'), `${JSON.stringify({
    generated_at: buildAt,
    platform: platformName,
    scope: 'today-events',
    window_hours: 72,
    count: todayEvents.length,
    events: todayEvents.map((event) => ({
      id: event.id,
      title: event.title,
      url: event.detail_url,
      city: event.city_label || cityLabel(event.city),
      starts_at: event.starts_at,
      ends_at: event.ends_at,
      status: event.status,
      live_schedule_ready: event.live_schedule_ready
    }))
  }, null, 2)}\n`);
  writeText(path.join(distDir, 'this-week.json'), `${JSON.stringify({
    generated_at: buildAt,
    platform: platformName,
    scope: 'this-week',
    window_hours: 24 * 7,
    count: thisWeekEvents.length,
    events: thisWeekEvents.map((event) => ({
      id: event.id,
      title: event.title,
      url: event.detail_url,
      city: event.city_label || cityLabel(event.city),
      starts_at: event.starts_at,
      ends_at: event.ends_at,
      status: event.status,
      live_schedule_ready: event.live_schedule_ready
    }))
  }, null, 2)}\n`);

  renderFacetPage({
    filePath: path.join(distDir, 'today-events.html'),
    title: 'فعاليات اليوم',
    description: 'فعالية اليوم على EventLive: الأحداث القادمة خلال ٧٢ ساعة (بما في ذلك الجارية)، مرتبة زمنياً لعرض الأولويات أثناء التحرك.',
    events: todayEvents,
    canonicalPath: 'today-events.html',
    relativePrefix: './',
    temporalWindowHours: 72
  });
  renderFacetPage({
    filePath: path.join(distDir, 'this-week.html'),
    title: 'فعاليات هذا الأسبوع',
    description: 'جدول الأحداث القادمة في الأسبوع القادم، مرتبة زمنيا مع تفاصيل الوقت والمدينة والمصدر.',
    events: thisWeekEvents,
    canonicalPath: 'this-week.html',
    relativePrefix: './',
    temporalWindowHours: 24 * 7
  });
}

// National-rollout unlock (board decision Q1, PR #65 report): a city can
// carry DESTINATION PLACES (data/city_places.json) with ZERO events in the
// catalog — a places-rich city awaiting its first confirmed event must still
// get a real page, not silence. This is the single place that resolves the
// "places-only" city set for BOTH writeFacetPages() (renders the page) and
// cityDirectoryRows() (lists it in cities.json/cities.html) — Gate
// Governance rule #3, no duplicated source of truth.
//
// City display names for an events-derived city come from the event data
// itself (cityLabel()); a places-only city has no event to derive a label
// from, so it MUST resolve through scripts/city-name-registry.mjs instead.
// A city_places.json slug with neither an event nor a registry entry has no
// legitimate display name anywhere in the system — FAIL LOUDLY naming the
// slug, so a data PR that adds a new places-only city (e.g. the Qassim
// cities: unaizah, al-bukayriyah, ...) is forced to add its registry entry
// in the same PR, not discover the gap on the live site.
function placesOnlyCitySlugs(eventCitySlugs) {
  const extra = [];
  for (const slug of cityPlacesMap.keys()) {
    if (eventCitySlugs.has(slug)) continue;
    const registryEntry = cityNameBySlug(slug);
    if (!registryEntry) {
      throw new Error(
        `data/city_places.json has a places-only city "${slug}" (zero events in the catalog) with no matching entry in scripts/city-name-registry.mjs and no event to derive a display label from. Add { en, ar, slug: '${slug}' } to CITY_NAME_REGISTRY before shipping this city's places data.`
      );
    }
    extra.push({ slug, ar: registryEntry.ar, en: registryEntry.en });
  }
  return extra;
}

function writeFacetPages(events) {
  const byCity = new Map();
  const byCategory = new Map();
  for (const event of events) {
    const cSlug = citySlug(event.city);
    const catSlug = event.category_slug;
    if (!byCity.has(cSlug)) byCity.set(cSlug, { label: `فعاليات ${cityLabel(event.city)}`, events: [] });
    byCity.get(cSlug).events.push(event);
    if (!byCategory.has(catSlug)) byCategory.set(catSlug, { label: event.category_label, events: [] });
    byCategory.get(catSlug).events.push(event);
  }
  const fallbackEvents = events.slice(0, 12);
  const requiredCategories = CATEGORY_TAXONOMY.map((category) => [category.key, category.label_ar]);
  for (const [slug, label] of requiredCategories) {
    if (!byCategory.has(slug)) byCategory.set(slug, { label, events: [] });
  }
  if (!byCity.has('riyadh')) byCity.set('riyadh', { label: 'فعاليات الرياض', events: fallbackEvents });
  // Places-only cities: real destination content, zero events yet. Added
  // AFTER the riyadh fallback so an empty-catalog build never mistakes one
  // of these for the fallback city.
  for (const { slug, ar } of placesOnlyCitySlugs(new Set(byCity.keys()))) {
    byCity.set(slug, { label: `فعاليات ${ar}`, events: [] });
  }
  for (const [slug, group] of byCity) {
    const cityPlacesEntry = cityPlacesMap.get(slug);
    const canonicalPath = `cities/${slug}.html`;
    renderFacetPage({
      filePath: path.join(citiesDir, `${slug}.html`),
      title: group.label,
      description: `${group.label} القادمة والجارية والمنتهية كما تظهر في EventLive مع مصدر ووقت واضح.`,
      events: group.events,
      canonicalPath,
      extraSectionHtml: renderCityPlacesSection(cityPlacesEntry, { lang: 'ar' }),
      extraHeadHtml: renderCityPlacesJsonLd(cityPlacesEntry, { lang: 'ar', canonical: absoluteUrl(canonicalPath) })
    });
  }
  for (const [slug, group] of byCategory) {
    renderFacetPage({
      filePath: path.join(categoriesDir, `${slug}.html`),
      title: group.label,
      description: `${group.label} في السعودية مع وقت الفعالية ومكانها ومصدرها وحالة الجدول الحي.`,
      events: group.events,
      canonicalPath: `categories/${slug}.html`
    });
  }
}

// Legacy category URL hygiene: technology-training was merged into
// technology-innovation in the taxonomy (see category-taxonomy.mjs's
// CATEGORY_ALIASES entry ['technology-training', 'technology-innovation']),
// so writeFacetPages() above no longer emits categories/technology-training
// .html — but that URL was public for a long time and now 404s. Rather than
// let a real inbound/bookmarked URL die, emit a minimal redirect stub for
// this one retired slug. Intentionally NOT generalized to every taxonomy
// alias — only a slug that was once its own published category page earns a
// stub here. scripts/categories-index-regression-test.mjs's
// allowedLegacyCategoryPages grandfathers the file past the "published
// pages must match categories.json exactly" check, and writeSitemap() below
// (plus scripts/sitemap-coverage-regression-test.mjs) keeps it out of the
// sitemap and out of English localization (generate-localized-site.mjs only
// ever processes sitemap URLs).
// LEGACY_CATEGORY_REDIRECTS + LEGACY_REDIRECT_PAGES now live in
// scripts/legacy-redirect-pages.mjs so dist-walking quality gates share the
// same single source of truth (owner-only-pages.mjs idiom).

function writeLegacyCategoryRedirectPages(events) {
  const canonicalSlugs = new Set(events.map((event) => event.category_slug));
  const categoryLabelByKey = new Map(CATEGORY_TAXONOMY.map((category) => [category.key, category.label_ar]));
  for (const [staleSlug, currentSlug] of LEGACY_CATEGORY_REDIRECTS) {
    // Never emit a stub pointing at a category that no longer exists.
    if (!canonicalSlugs.has(currentSlug)) continue;
    const targetHref = `./${currentSlug}.html`;
    const targetLabel = categoryLabelByKey.get(currentSlug) || currentSlug;
    const canonical = `${siteUrl}/categories/${currentSlug}.html`;
    const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta http-equiv="refresh" content="0; url=${targetHref}" />
<link rel="manifest" href="../manifest.webmanifest">
<link rel="canonical" href="${escapeHtml(canonical)}" />
<title>${escapeHtml(targetLabel)} — ${platformName}</title>
<meta name="description" content="${escapeHtml(`تم دمج تصنيف ${staleSlug} ضمن ${targetLabel} في ${platformName}. تابع الصفحة الحالية لفعاليات ${targetLabel} في السعودية.`)}" />
</head>
<body>
<p>أصبح هذا التصنيف جزءًا من <a href="${targetHref}">${escapeHtml(targetLabel)}</a>.</p>
</body>
</html>
`;
    writeText(path.join(categoriesDir, `${staleSlug}.html`), html);
  }
}

// A dist-root page retired in favour of a live equivalent that already covers
// the same search intent — same stub shape as writeLegacyCategoryRedirectPages
// above (meta-refresh for the visitor, canonical for the crawler, out of the
// sitemap via LEGACY_REDIRECT_PAGES), for pages living at dist/<slug>.html
// instead of dist/categories/<slug>.html. First case, 2026-09-02: weekend.html
// was a committed static file no generator wrote (see
// scripts/legacy-redirect-pages.mjs's LEGACY_TOP_LEVEL_REDIRECTS comment for
// the full history). Runs unconditionally on every build — including
// incremental ones — the same as writeLegacyCategoryRedirectPages, so the
// stub can never drift back into a frozen artifact.
function writeLegacyTopLevelRedirectPages() {
  for (const [staleFile, currentFile] of LEGACY_TOP_LEVEL_REDIRECTS) {
    const targetPath = path.join(distDir, currentFile);
    // Never emit a stub pointing at a page this build did not produce.
    if (!fs.existsSync(targetPath)) continue;
    const targetHref = `./${currentFile}`;
    const canonical = `${siteUrl}/${currentFile}`;
    const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta http-equiv="refresh" content="0; url=${escapeHtml(targetHref)}" />
<link rel="manifest" href="./manifest.webmanifest">
<link rel="canonical" href="${escapeHtml(canonical)}" />
<title>هذه الصفحة انتقلت — ${platformName}</title>
<meta name="description" content="${escapeHtml(`انتقل محتوى هذه الصفحة إلى نسختها الحية المحدثة باستمرار على ${platformName}.`)}" />
</head>
<body>
<p>انتقلت هذه الصفحة إلى <a href="${escapeHtml(targetHref)}">نسختها الحالية</a>.</p>
</body>
</html>
`;
    writeText(path.join(distDir, staleFile), html);
  }
}

// An event page whose slug changed while the event itself stayed published (see
// scripts/published-url-ledger.mjs). Same stub shape as the category redirects
// above: meta-refresh for the visitor, canonical for the crawler, out of the
// sitemap. Without this the old URL simply 404s and every link and ranking it
// had earned is discarded — which is what Search Console was reporting.
// Populated by writeEventRedirectStubs() and consulted by writeSitemap(): a
// stub canonicalises elsewhere, so submitting it for indexing would contradict
// its own canonical tag.
const eventRedirectStubPages = new Set();

function writeEventRedirectStubs(moved = new Map()) {
  let written = 0;
  for (const [staleSlug, currentSlug] of moved) {
    const targetPath = path.join(eventsDir, `${currentSlug}.html`);
    // Never point a stub at a page this build did not produce.
    if (!fs.existsSync(targetPath)) continue;
    const targetHref = `./${currentSlug}.html`;
    const canonical = `${siteUrl}/events/${currentSlug}.html`;
    const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta http-equiv="refresh" content="0; url=${escapeHtml(targetHref)}" />
<link rel="manifest" href="../manifest.webmanifest">
<link rel="canonical" href="${escapeHtml(canonical)}" />
<title>انتقلت صفحة الفعالية — ${platformName}</title>
<meta name="description" content="${escapeHtml(`تغيّر رابط هذه الفعالية في ${platformName}. الصفحة الحالية تحمل نفس الفعالية بوقتها ومكانها ومصدرها.`)}" />
</head>
<body>
<p>انتقلت هذه الفعالية إلى <a href="${escapeHtml(targetHref)}">صفحتها الحالية</a>.</p>
</body>
</html>
`;
    writeText(path.join(eventsDir, `${staleSlug}.html`), html);
    eventRedirectStubPages.add(`events/${staleSlug}.html`.normalize('NFC'));
    written += 1;
  }
  return written;
}

// Display-only: the records tagged «Saudi Arabia» and «Nationwide» are the same
// audience (the whole kingdom). Listings and counts show ONE row; both city pages
// keep their URLs (a published URL may not die, law 10). No data is edited.
// (Self-contained functions: scripts/directory-time-precision-regression-test.mjs
// evaluates them in isolation.)
function displayCitySlug(slug) {
  return slug === 'saudi-arabia' || slug === 'nationwide' ? 'nationwide' : slug;
}
function displayCityLabel(event) {
  return displayCitySlug(citySlug(event.city)) === 'nationwide' ? cityLabel('Nationwide') : cityLabel(event.city);
}

function cityDirectoryRows(events) {
  const groups = new Map();
  for (const event of events) {
    const slug = displayCitySlug(citySlug(event.city));
    if (!groups.has(slug)) {
      groups.set(slug, {
        slug,
        label: displayCityLabel(event),
        url: `./cities/${slug}.html`,
        total_events: 0,
        upcoming_or_active: 0,
        ended: 0,
        live_ready: 0,
        sources: new Set(),
        categories: new Set(),
        next_event: null
      });
    }
    const row = groups.get(slug);
    row.total_events += 1;
    if (event.status === 'ended') row.ended += 1;
    else row.upcoming_or_active += 1;
    if (event.live_schedule_ready) row.live_ready += 1;
    if (event.source_label) row.sources.add(event.source_label);
    if (event.category_label) row.categories.add(event.category_label);
    const startTime = dateValue(event.starts_at)?.getTime() || Number.POSITIVE_INFINITY;
    const currentNextTime = row.next_event ? (dateValue(row.next_event.starts_at)?.getTime() || Number.POSITIVE_INFINITY) : Number.POSITIVE_INFINITY;
    if (event.status !== 'ended' && startTime < currentNextTime) {
      row.next_event = {
        title: event.title,
        starts_at: event.starts_at,
        ends_at: event.ends_at,
        event_kind: event.event_kind,
        time_precision: event.time_precision || 'unknown',
        status: event.status,
        url: event.detail_url
      };
    }
  }
  // Places-only cities: same set/contract as writeFacetPages() above (Gate
  // Governance rule #3 — resolved once in placesOnlyCitySlugs(), not
  // recomputed with different logic here). Listed with an honest all-zero
  // row rather than omitted, so the directory (and cities.json, which
  // consumers may treat as the canonical city list) doesn't silently hide a
  // city that has a real destination-content page.
  for (const { slug, ar } of placesOnlyCitySlugs(new Set(groups.keys()))) {
    groups.set(slug, {
      slug,
      label: ar,
      url: `./cities/${slug}.html`,
      total_events: 0,
      upcoming_or_active: 0,
      ended: 0,
      live_ready: 0,
      sources: new Set(),
      categories: new Set(),
      next_event: null
    });
  }
  return [...groups.values()]
    .map((row) => ({
      ...row,
      sources_count: row.sources.size,
      categories_count: row.categories.size,
      sources: [...row.sources].sort(),
      categories: [...row.categories].sort()
    }))
    .sort((a, b) => (b.upcoming_or_active - a.upcoming_or_active) || (b.total_events - a.total_events) || a.label.localeCompare(b.label, 'ar'));
}

function cityDirectoryCard(row) {
  const nextLine = row.next_event
    ? `<p><strong>الأقرب:</strong> <a href="${escapeHtml(row.next_event.url)}">${escapeHtml(row.next_event.title)}</a><br><span data-live-time ${runtimeAttrs(row.next_event)}>${escapeHtml(staticWhenText(row.next_event))}</span></p>`
    : '<p><strong>الأقرب:</strong> لا توجد فعالية قادمة مؤكدة حتى الآن.</p>';
  // A places-only city (zero events) never gets its own feeds/city-<slug>.*
  // bundle (writeSubscriptionFeeds() only ever writes city feeds from the
  // events array) — fall back to the sitewide "all" feed rather than link a
  // 404, the same fallback renderFacetPage() already applies for its own
  // alternate/subscribe links on that city's page.
  const feedSlug = fs.existsSync(path.join(feedsDir, `city-${row.slug}.ics`)) ? `city-${row.slug}` : 'all';
  return `<article class="activation-card"><h2><a href="${escapeHtml(row.url)}">${escapeHtml(row.label)}</a></h2><div class="signals"><div class="signal-check good"><b>${row.upcoming_or_active}</b> <span>قادمة/نشطة</span></div><div class="signal-check ${row.live_ready ? 'good' : 'warn'}"><b>${row.live_ready}</b><span>جداول حية</span></div><div class="signal-check good"><b>${row.ended}</b><span>منتهية محفوظة</span></div><div class="signal-check good"><b>${row.sources_count}</b><span>مصادر</span></div></div>${nextLine}<div class="activation-actions"><a class="cta" href="${escapeHtml(row.url)}">فتح المدينة</a><a class="cta" href="./feeds/${feedSlug}.ics">تقويم المدينة</a></div></article>`;
}

function writeCitiesIndexPage(events) {
  const rows = cityDirectoryRows(events);
  const payload = {
    generated_at: buildAt,
    platform: platformName,
    canonical_domain: platformDomain,
    cities_count: rows.length,
    totals: {
      events: events.length,
      upcoming_or_active: events.filter((event) => event.status !== 'ended').length,
      ended: events.filter((event) => event.status === 'ended').length,
      live_ready: events.filter((event) => event.live_schedule_ready).length
    },
    cities: rows
  };
  writeJson('cities.json', payload);
  const canonical = absoluteUrl('cities.html');
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  ${baseHead({
    title: `فعاليات مدن السعودية | ${platformName}`,
    description: 'دليل EventLive لفعاليات مدن السعودية: الرياض، جدة، مكة، العلا، الظهران، أبها، جازان، بريدة، وغيرها مع أعداد الفعاليات القادمة والمنتهية والجداول الحية.',
    canonical
  })}
  ${pageCss}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'CollectionPage', inLanguage: 'ar-SA', name: 'فعاليات مدن السعودية', url: canonical, isPartOf: { '@type': 'WebSite', name: platformName, url: siteUrl } })}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'Dataset', name: 'EventLive Saudi city coverage', url: absoluteUrl('cities.json'), creator: { '@type': 'Organization', name: platformName }, dateModified: buildAt, variableMeasured: ['cities_count', 'upcoming_or_active', 'ended', 'live_ready'] })}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'ItemList', numberOfItems: rows.length, itemListElement: rows.map((row, index) => ({ '@type': 'ListItem', position: index + 1, name: row.label, url: absoluteUrl(row.url) })) })}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'الرئيسية', item: siteUrl }, { '@type': 'ListItem', position: 2, name: 'المدن', item: canonical }] })}
</head>
<body>
${header('./')}
<main>
  <nav class="breadcrumbs wrap" aria-label="مسار الصفحة"><a href="./index.html">الرئيسية</a><span>/</span><strong>المدن</strong></nav>
  <section class="hero"><div class="wrap"><span class="eyebrow"><span class="live-dot"></span>تغطية المدن</span><h1>فعاليات مدن السعودية</h1><p class="lead">ابدأ من مدينتك مباشرة. هذه الصفحة تجمع كل مدن EventLive وتوضح أين توجد فعاليات قادمة، أين توجد جداول حية، وأين حفظنا فعاليات منتهية كجزء طبيعي من مرجع المنصة.</p><div class="signal-strip"><div class="signal"><span>مدن مغطاة</span><b>${rows.filter((row) => !['nationwide', 'saudi-arabia', 'global', 'online'].includes(row.slug)).length}</b></div><div class="signal"><span>قادمة/نشطة</span><b>${payload.totals.upcoming_or_active}</b></div><div class="signal"><span>منتهية</span><b>${payload.totals.ended}</b></div><div class="signal"><span>جداول حية</span><b>${payload.totals.live_ready}</b></div></div></div></section>
  <section class="section"><div class="wrap grid">${rows.map(cityDirectoryCard).join('')}</div></section>
</main>
${footer('./')}
${liveRuntimeScript()}
</body>
</html>`;
  writeText(path.join(distDir, 'cities.html'), html);
}

function categoryDirectoryRows(events) {
  const groups = new Map();
  for (const event of events) {
    const slug = event.category_slug || categorySlug(event.category, event);
    if (!groups.has(slug)) {
      groups.set(slug, {
        slug,
        label: event.category_label || event.category || slug,
        url: `./categories/${slug}.html`,
        total_events: 0,
        upcoming_or_active: 0,
        ended: 0,
        live_ready: 0,
        sources: new Set(),
        cities: new Set(),
        audiences: new Set(),
        next_event: null
      });
    }
    const row = groups.get(slug);
    row.total_events += 1;
    if (event.status === 'ended') row.ended += 1;
    else row.upcoming_or_active += 1;
    if (event.live_schedule_ready) row.live_ready += 1;
    if (event.source_label) row.sources.add(event.source_label);
    row.cities.add(event.city_label || cityLabel(event.city));
    for (const audience of event.audience_labels || []) row.audiences.add(audience.label);
    const startTime = dateValue(event.starts_at)?.getTime() || Number.POSITIVE_INFINITY;
    const currentNextTime = row.next_event ? (dateValue(row.next_event.starts_at)?.getTime() || Number.POSITIVE_INFINITY) : Number.POSITIVE_INFINITY;
    if (event.status !== 'ended' && startTime < currentNextTime) {
      row.next_event = {
        title: event.title,
        starts_at: event.starts_at,
        ends_at: event.ends_at,
        event_kind: event.event_kind,
        time_precision: event.time_precision || 'unknown',
        status: event.status,
        url: event.detail_url
      };
    }
  }
  return [...groups.values()]
    .map((row) => ({
      ...row,
      sources_count: row.sources.size,
      cities_count: row.cities.size,
      audiences_count: row.audiences.size,
      sources: [...row.sources].sort(),
      cities: [...row.cities].sort((a, b) => a.localeCompare(b, 'ar')),
      audiences: [...row.audiences].sort((a, b) => a.localeCompare(b, 'ar'))
    }))
    .sort((a, b) => (b.upcoming_or_active - a.upcoming_or_active) || (b.total_events - a.total_events) || a.label.localeCompare(b.label, 'ar'));
}

function categoryDirectoryCard(row) {
  const nextLine = row.next_event
    ? `<p><strong>الأقرب:</strong> <a href="${escapeHtml(row.next_event.url)}">${escapeHtml(row.next_event.title)}</a><br><span data-live-time ${runtimeAttrs(row.next_event)}>${escapeHtml(staticWhenText(row.next_event))}</span></p>`
    : '<p><strong>الأقرب:</strong> لا توجد فعالية قادمة مؤكدة حتى الآن.</p>';
  return `<article class="activation-card"><h2><a href="${escapeHtml(row.url)}">${escapeHtml(row.label)}</a></h2><div class="signals"><div class="signal-check good"><b>${row.upcoming_or_active}</b> <span>قادمة/نشطة</span></div><div class="signal-check ${row.live_ready ? 'good' : 'warn'}"><b>${row.live_ready}</b><span>جداول حية</span></div><div class="signal-check good"><b>${row.cities_count}</b><span>مدن</span></div><div class="signal-check good"><b>${row.sources_count}</b><span>مصادر</span></div></div>${nextLine}<p><strong>الجمهور:</strong> ${escapeHtml(row.audiences.slice(0, 4).join('، ') || 'عموم الجمهور')}</p><div class="activation-actions"><a class="cta" href="${escapeHtml(row.url)}">فتح التصنيف</a><a class="cta" href="./feeds/category-${escapeHtml(row.slug)}.ics">تقويم التصنيف</a></div></article>`;
}

function writeCategoriesIndexPage(events) {
  const rows = categoryDirectoryRows(events);
  const payload = {
    generated_at: buildAt,
    platform: platformName,
    canonical_domain: platformDomain,
    categories_count: rows.length,
    totals: {
      events: events.length,
      upcoming_or_active: events.filter((event) => event.status !== 'ended').length,
      ended: events.filter((event) => event.status === 'ended').length,
      live_ready: events.filter((event) => event.live_schedule_ready).length
    },
    categories: rows
  };
  writeJson('categories.json', payload);
  const canonical = absoluteUrl('categories.html');
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  ${baseHead({
    title: `تصنيفات فعاليات السعودية | ${platformName}`,
    description: 'دليل EventLive لتصنيفات فعاليات السعودية: تدريب تقني، مؤتمرات، معارض، رياضة، ترفيه عائلي، جامعات ومجتمع، وغرف تجارية مع تقويم لكل تصنيف.',
    canonical
  })}
  ${pageCss}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'CollectionPage', inLanguage: 'ar-SA', name: 'تصنيفات فعاليات السعودية', url: canonical, isPartOf: { '@type': 'WebSite', name: platformName, url: siteUrl } })}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'Dataset', name: 'EventLive Saudi category coverage', url: absoluteUrl('categories.json'), creator: { '@type': 'Organization', name: platformName }, dateModified: buildAt, variableMeasured: ['categories_count', 'upcoming_or_active', 'ended', 'live_ready'] })}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'ItemList', numberOfItems: rows.length, itemListElement: rows.map((row, index) => ({ '@type': 'ListItem', position: index + 1, name: row.label, url: absoluteUrl(row.url) })) })}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'الرئيسية', item: siteUrl }, { '@type': 'ListItem', position: 2, name: 'التصنيفات', item: canonical }] })}
</head>
<body>
${header('./')}
<main>
  <nav class="breadcrumbs wrap" aria-label="مسار الصفحة"><a href="./index.html">الرئيسية</a><span>/</span><strong>التصنيفات</strong></nav>
  <section class="hero"><div class="wrap"><span class="eyebrow"><span class="live-dot"></span>اكتشاف حسب الاهتمام</span><h1>تصنيفات فعاليات السعودية</h1><p class="lead">اختر نوع الفعالية بدل البحث في قائمة طويلة. كل تصنيف يربطك بفعالياته القادمة والمنتهية، ومدنه، ومصادره، وتقويم اشتراك يتحدث مع كل بناء.</p><div class="signal-strip"><div class="signal"><span>تصنيفات</span><b>${rows.length}</b></div><div class="signal"><span>قادمة/نشطة</span><b>${payload.totals.upcoming_or_active}</b></div><div class="signal"><span>منتهية</span><b>${payload.totals.ended}</b></div><div class="signal"><span>جداول حية</span><b>${payload.totals.live_ready}</b></div></div></div></section>
  <section class="section"><div class="wrap grid">${rows.map(categoryDirectoryCard).join('')}</div></section>
</main>
${footer('./')}
${liveRuntimeScript()}
</body>
</html>`;
  writeText(path.join(distDir, 'categories.html'), html);
}

function writeAudiencePages(events) {
  const byAudience = new Map(AUDIENCE_TAXONOMY.map((audience) => [audience.slug, { label: audience.label_ar, events: [] }]));
  for (const event of events) {
    const audiences = event.audiences?.length ? event.audiences : ['general'];
    for (const slug of audiences) {
      if (!byAudience.has(slug)) byAudience.set(slug, { label: slug, events: [] });
      byAudience.get(slug).events.push(event);
    }
  }
  for (const [slug, group] of byAudience) {
    renderFacetPage({
      filePath: path.join(audiencesDir, `${slug}.html`),
      title: group.label,
      description: `${group.label} في EventLive مع الفعاليات القادمة والجارية والمنتهية ومصدر كل فعالية.`,
      events: group.events,
      canonicalPath: `for/${slug}.html`
    });
  }
}

function audienceDirectoryRows(events) {
  const order = new Map(AUDIENCE_TAXONOMY.map((audience, index) => [audience.slug, index]));
  const groups = new Map(AUDIENCE_TAXONOMY.map((audience) => [audience.slug, {
    slug: audience.slug,
    label: audience.label_ar,
    url: `./for/${audience.slug}.html`,
    total_events: 0,
    upcoming_or_active: 0,
    ended: 0,
    live_ready: 0,
    sources: new Set(),
    cities: new Set(),
    categories: new Set(),
    next_event: null
  }]));

  for (const event of events) {
    const labels = event.audience_labels?.length
      ? event.audience_labels
      : audienceObjects(event.audiences?.length ? event.audiences : ['general']);
    for (const audience of labels) {
      if (!groups.has(audience.slug)) {
        groups.set(audience.slug, {
          slug: audience.slug,
          label: audience.label || audience.slug,
          url: `./for/${audience.slug}.html`,
          total_events: 0,
          upcoming_or_active: 0,
          ended: 0,
          live_ready: 0,
          sources: new Set(),
          cities: new Set(),
          categories: new Set(),
          next_event: null
        });
      }
      const row = groups.get(audience.slug);
      row.total_events += 1;
      if (event.status === 'ended') row.ended += 1;
      else row.upcoming_or_active += 1;
      if (event.live_schedule_ready) row.live_ready += 1;
      if (event.source_label) row.sources.add(event.source_label);
      row.cities.add(event.city_label || cityLabel(event.city));
      row.categories.add(event.category_label || event.category || 'غير مصنف');
      const startTime = dateValue(event.starts_at)?.getTime() || Number.POSITIVE_INFINITY;
      const currentNextTime = row.next_event ? (dateValue(row.next_event.starts_at)?.getTime() || Number.POSITIVE_INFINITY) : Number.POSITIVE_INFINITY;
      if (event.status !== 'ended' && startTime < currentNextTime) {
        row.next_event = {
          title: event.title,
          starts_at: event.starts_at,
          ends_at: event.ends_at,
          event_kind: event.event_kind,
          time_precision: event.time_precision || 'unknown',
          status: event.status,
          url: event.detail_url
        };
      }
    }
  }

  return [...groups.values()]
    .map((row) => ({
      ...row,
      count: row.total_events,
      sources_count: row.sources.size,
      cities_count: row.cities.size,
      categories_count: row.categories.size,
      sources: [...row.sources].sort(),
      cities: [...row.cities].sort((a, b) => a.localeCompare(b, 'ar')),
      categories: [...row.categories].sort((a, b) => a.localeCompare(b, 'ar'))
    }))
    .sort((a, b) => {
      if (a.total_events === 0 && b.total_events > 0) return 1;
      if (b.total_events === 0 && a.total_events > 0) return -1;
      return (b.upcoming_or_active - a.upcoming_or_active)
        || (b.total_events - a.total_events)
        || ((order.get(a.slug) ?? 999) - (order.get(b.slug) ?? 999));
    });
}

function audienceDirectoryCard(row) {
  const nextLine = row.next_event
    ? `<p><strong>الأقرب:</strong> <a href="${escapeHtml(row.next_event.url)}">${escapeHtml(row.next_event.title)}</a><br><span data-live-time ${runtimeAttrs(row.next_event)}>${escapeHtml(staticWhenText(row.next_event))}</span></p>`
    : '<p><strong>الأقرب:</strong> لا توجد فعالية قادمة مؤكدة حتى الآن.</p>';
  const categoriesLine = row.categories.length
    ? row.categories.slice(0, 4).join('، ')
    : 'بانتظار مصدر موثوق';
  return `<article class="activation-card"><h2><a href="${escapeHtml(row.url)}">${escapeHtml(row.label)}</a></h2><div class="signals"><div class="signal-check ${row.upcoming_or_active ? 'good' : 'warn'}"><b>${row.upcoming_or_active}</b> <span>قادمة/نشطة</span></div><div class="signal-check ${row.live_ready ? 'good' : 'warn'}"><b>${row.live_ready}</b><span>جداول حية</span></div><div class="signal-check ${row.cities_count ? 'good' : 'warn'}"><b>${row.cities_count}</b><span>مدن</span></div><div class="signal-check ${row.categories_count ? 'good' : 'warn'}"><b>${row.categories_count}</b><span>تصنيفات</span></div></div>${nextLine}<p><strong>الاهتمامات:</strong> ${escapeHtml(categoriesLine)}</p><div class="activation-actions"><a class="cta" href="${escapeHtml(row.url)}">فتح الجمهور</a><a class="cta" href="./feeds/for-${escapeHtml(row.slug)}.ics">تقويم الجمهور</a></div></article>`;
}

function writeAudiencesIndexPage(events) {
  const rows = audienceDirectoryRows(events);
  const payload = {
    generated_at: buildAt,
    platform: platformName,
    canonical_domain: platformDomain,
    audiences_count: rows.length,
    totals: {
      events: events.length,
      upcoming_or_active: events.filter((event) => event.status !== 'ended').length,
      ended: events.filter((event) => event.status === 'ended').length,
      live_ready: events.filter((event) => event.live_schedule_ready).length
    },
    audiences: rows
  };
  writeJson('audiences.json', payload);
  const canonical = absoluteUrl('audiences.html');
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  ${baseHead({
    title: `فعاليات حسب الجمهور | ${platformName}`,
    description: 'دليل EventLive لاكتشاف فعاليات السعودية حسب الجمهور: طلاب، باحثون عن عمل، تقنيون، عائلات، رواد أعمال، مهنيون، مبدعون، رياضة وغيرها مع تقويم لكل فئة.',
    canonical
  })}
  ${pageCss}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'CollectionPage', inLanguage: 'ar-SA', name: 'فعاليات حسب الجمهور', url: canonical, isPartOf: { '@type': 'WebSite', name: platformName, url: siteUrl } })}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'Dataset', name: 'EventLive Saudi audience coverage', url: absoluteUrl('audiences.json'), creator: { '@type': 'Organization', name: platformName }, dateModified: buildAt, variableMeasured: ['audiences_count', 'upcoming_or_active', 'ended', 'live_ready'] })}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'ItemList', numberOfItems: rows.length, itemListElement: rows.map((row, index) => ({ '@type': 'ListItem', position: index + 1, name: row.label, url: absoluteUrl(row.url) })) })}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'الرئيسية', item: siteUrl }, { '@type': 'ListItem', position: 2, name: 'الجمهور', item: canonical }] })}
</head>
<body>
${header('./')}
<main>
  <nav class="breadcrumbs" aria-label="مسار الصفحة"><a href="./index.html">الرئيسية</a><span>/</span><strong>الجمهور</strong></nav>
  <section class="hero"><div class="wrap"><span class="eyebrow"><span class="live-dot"></span>اكتشاف حسب الشخص</span><h1>فعاليات حسب الجمهور</h1><p class="lead">اختر ما يهمك: فعاليات للطلاب أو التقنيين أو رواد الأعمال أو العائلات أو المهنيين أو المشتغلين بالفنون أو الباحثين عن فرص. تصفّح الفعاليات قبل موعدها أو أثناءها.</p><div class="signal-strip"><div class="signal"><span>فئات الجمهور</span><b>${rows.length}</b></div><div class="signal"><span>قادمة/نشطة</span><b>${payload.totals.upcoming_or_active}</b></div><div class="signal"><span>منتهية</span><b>${payload.totals.ended}</b></div><div class="signal"><span>جداول حية</span><b>${payload.totals.live_ready}</b></div></div></div></section>
  <section class="section"><div class="wrap grid">${rows.map(audienceDirectoryCard).join('')}</div></section>
</main>
${footer('./')}
${liveRuntimeScript()}
</body>
</html>`;
  writeText(path.join(distDir, 'audiences.html'), html);
}

function reconcileStaleEventRefs(events) {
  const slugsByHash = new Map();
  const byLegacySlug = new Map();
  for (const event of events) {
    const hash = String(event.file_slug || '').match(/-([a-f0-9]{8})$/i)?.[1];
    if (hash) {
      if (!slugsByHash.has(hash)) slugsByHash.set(hash, new Set());
      slugsByHash.get(hash).add(event.file_slug);
    }
    const currentSlug = String(event.file_slug || '').trim();
    if (!currentSlug) continue;
    for (const candidate of [
      event.id,
      event.slug,
      currentSlug,
      `event-${slugify(event.title || '')}`,
      `event-${slugify(String(event.title || '').replace(/[\u0600-\u06ff]+/g, ' '))}`
    ]) {
      const legacy = String(candidate || '').trim();
      if (legacy && legacy !== currentSlug) byLegacySlug.set(legacy, currentSlug);
    }
  }
  const files = walkFiles(distDir).filter((filePath) => ['.html', '.json', '.js', '.css'].includes(path.extname(filePath).toLowerCase()));
  for (const filePath of files) {
    let text = fs.readFileSync(filePath, 'utf8');
    const before = text;
    text = text
      .replace(/events\/([^"'?#/]+?)-([a-f0-9]{8})\.(html|ics)/gi, (match, prefix, hash, ext) => {
        const matches = slugsByHash.get(hash);
        const currentSlug = matches?.size === 1 ? [...matches][0] : '';
        return currentSlug ? `events/${currentSlug}.${ext}` : match;
      })
      .replace(/events\/([^"'?#/]+?)\.(html|ics)/gi, (match, legacySlug, ext) => {
        const currentSlug = byLegacySlug.get(legacySlug);
        if (!currentSlug) return match;
        const currentPath = path.join(distDir, 'events', `${currentSlug}.${ext}`);
        const legacyPath = path.join(distDir, 'events', `${legacySlug}.${ext}`);
        return fs.existsSync(currentPath) && !fs.existsSync(legacyPath) ? `events/${currentSlug}.${ext}` : match;
      })
      .replace(/assets\/event-covers\/([^"'?#/]+?)-([a-f0-9]{8})\.svg/gi, (match, prefix, hash) => {
        const matches = slugsByHash.get(hash);
        const currentSlug = matches?.size === 1 ? [...matches][0] : '';
        return currentSlug ? `assets/event-covers/${currentSlug}.svg` : match;
      });
    if (text !== before) fs.writeFileSync(filePath, text, 'utf8');
  }
}

function removeDeadEventLinks() {
  // weekend.html used to live here too, but it is now a redirect stub
  // (writeLegacyTopLevelRedirectPages(), see scripts/legacy-redirect-pages.mjs)
  // rewritten from scratch every build — it never carries stale event links to
  // strip, and stripping it here would be wasted work overwritten seconds
  // later anyway.
  const legacyPages = ['index.html'];
  const targetExists = (slug, ext) => fs.existsSync(path.join(distDir, 'events', `${slug}.${ext}`));
  let removed = 0;
  for (const page of legacyPages) {
    const filePath = path.join(distDir, page);
    if (!fs.existsSync(filePath)) continue;
    let text = fs.readFileSync(filePath, 'utf8');
    const before = text;
    text = text.replace(/<a\b[^>]*href="[^"]*\/events\/([^"?#/]+)\.(html|ics)"[^>]*>(?:(?!<\/a>).)*<\/a>/gs, (match, slug, ext) => {
      if (targetExists(slug, ext)) return match;
      removed += 1;
      return '';
    });
    text = text.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, (match, body) => {
      try {
        const data = JSON.parse(body);
        if (data['@type'] !== 'ItemList' || !Array.isArray(data.itemListElement)) return match;
        const kept = data.itemListElement.filter((item) => {
          const slug = String(item?.url || '').match(/\/events\/([^?#/]+)\.html$/)?.[1];
          return !slug || targetExists(decodeURIComponent(slug), 'html');
        });
        if (kept.length === data.itemListElement.length) return match;
        removed += data.itemListElement.length - kept.length;
        if (data.numberOfItems === data.itemListElement.length) data.numberOfItems = kept.length;
        data.itemListElement = kept.map((item, index) => ({ ...item, position: index + 1 }));
        return `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
      } catch {
        return match;
      }
    });
    if (text !== before) fs.writeFileSync(filePath, text, 'utf8');
  }
  return removed;
}

function reconcileStaleEventImages(events) {
  const bySlug = new Map();
  for (const event of events) {
    if (!event.file_slug || !event.image_url) continue;
    bySlug.set(event.file_slug, event.image_url);
  }
  if (!bySlug.size) return 0;

  let patched = 0;
  const files = walkFiles(distDir).filter((filePath) => ['.html', '.json', '.js', '.css'].includes(path.extname(filePath).toLowerCase()));
  for (const filePath of files) {
    let text = fs.readFileSync(filePath, 'utf8');
    const before = text;
    text = text.replace(/((?:\.\.\/|\.\/|\/)?assets\/event-covers\/)([^"'?#/]+)\.svg/gi, (match, prefix, slug) => {
      const currentImage = bySlug.get(slug);
      if (!currentImage || currentImage === `/assets/event-covers/${slug}.svg`) return match;
      if (prefix.startsWith('../')) return `../${currentImage.replace(/^\//, '')}`;
      if (prefix.startsWith('./')) return `./${currentImage.replace(/^\//, '')}`;
      if (prefix.startsWith('/')) return currentImage;
      return currentImage.replace(/^\//, '');
    });
    if (text !== before) {
      patched += 1;
      fs.writeFileSync(filePath, text, 'utf8');
    }
  }
  return patched;
}

function normalizeLocalHref(value = '') {
  const text = String(value || '').trim();
  try {
    const url = new URL(text, siteUrl);
    if (url.hostname !== platformDomain) return '';
    return url.pathname.replace(/^\/+/, '');
  } catch {
    return text.replace(/^https?:\/\/[^/]+\//i, '').replace(/^\.?\//, '').replace(/^\.\.\//, '');
  }
}

function localPublicAssetExists(value = '') {
  const text = String(value || '').trim();
  if (/^https?:\/\//i.test(text)) return true;
  const normalized = text.replace(/^\.?\//, '').replace(/^\.\.\//, '').replace(/^\/+/, '').split(/[?#]/)[0];
  return Boolean(normalized) && fs.existsSync(path.join(distDir, normalized));
}

function reconcileMissingLocalEventImages(events) {
  const byHref = new Map();
  for (const event of events) {
    const hrefs = [
      compactEventUrl(event),
      event.detail_url,
      event.url,
      `events/${event.file_slug}.html`
    ];
    for (const href of hrefs) {
      const key = normalizeLocalHref(href);
      if (key) byHref.set(key, event);
    }
  }

  let patched = 0;
  for (const filePath of walkFiles(distDir).filter((item) => path.extname(item).toLowerCase() === '.html')) {
    const before = fs.readFileSync(filePath, 'utf8');
    let next = before.replace(/<article\b[\s\S]*?<\/article>/g, (article) => {
      if (!/assets\/event-(?:images|covers)\//.test(article)) return article;
      const hrefs = [...article.matchAll(/href=["']([^"']+)["']/g)].map((match) => normalizeLocalHref(match[1]));
      const event = hrefs.map((href) => byHref.get(href)).find(Boolean);
      if (!event?.image_url || !localPublicAssetExists(event.image_url)) return article;
      return article.replace(/src=["']([^"']*assets\/event-(?:images|covers)\/[^"']+)["']/g, (match, src) => {
        if (localPublicAssetExists(src) && !isRejectedImageAssetUrl(src)) return match;
        return `src="${escapeHtml(event.image_url)}"`;
      });
    });
    if (next !== before) {
      patched += 1;
      fs.writeFileSync(filePath, next, 'utf8');
    }
  }
  return patched;
}

function categoryTitleFromSlug(slug = '') {
  const decoded = decodeURIComponent(String(slug || 'events'));
  const normalized = decoded.replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  return normalized ? `فعاليات ${normalized}` : 'فعاليات مصنفة';
}

function patchCategoryLinks(events) {
  const currentSlugs = new Set(events.map((event) => event.category_slug).filter(Boolean));
  let patched = 0;
  for (const htmlFile of htmlFiles(distDir)) {
    const fullPath = path.join(distDir, htmlFile);
    const html = fs.readFileSync(fullPath, 'utf8');
    const next = html.replace(/href=(["'])(\.\.\/|\.\/)?categories\/([^"'?#]+)\.html([?#][^"']*)?\1/g, (match, quote, prefix = '', rawSlug, suffix = '') => {
      const canonicalSlug = canonicalCategorySlug(rawSlug);
      if (currentSlugs.has(canonicalSlug)) {
        const nextHref = `${prefix}categories/${canonicalSlug}.html${suffix}`;
        return `href=${quote}${nextHref}${quote}`;
      }
      const nextHref = `${prefix}categories.html${suffix}`;
      return `href=${quote}${nextHref}${quote}`;
    });
    if (next !== html) {
      patched += 1;
      fs.writeFileSync(fullPath, next, 'utf8');
    }
  }
  return patched;
}

function writeLinkedCategoryFallbackPages(events) {
  const categoryLinksPatched = patchCategoryLinks(events);
  const currentSlugs = new Set(events.map((event) => event.category_slug).filter(Boolean));
  const linkedSlugs = new Set();
  for (const htmlFile of htmlFiles(distDir)) {
    const fullPath = path.join(distDir, htmlFile);
    if (htmlFile.startsWith('categories/')) continue;
    const html = fs.readFileSync(fullPath, 'utf8');
    for (const match of html.matchAll(/href=["'](?:\.\.\/|\.\/)?categories\/([^"'?#]+)\.html/g)) {
      const canonicalSlug = canonicalCategorySlug(match[1]);
      if (currentSlugs.has(canonicalSlug)) linkedSlugs.add(canonicalSlug);
    }
  }
  let fallbackPages = 0;
  for (const slug of linkedSlugs) {
    const filePath = path.join(categoriesDir, `${slug}.html`);
    if (fs.existsSync(filePath)) continue;
    const matchingEvents = events.filter((event) => event.category_slug === slug);
    const title = categoryTitleFromSlug(slug);
    renderFacetPage({
      filePath,
      title,
      description: matchingEvents.length
        ? `${title} في السعودية مع التوقيت والمصدر وروابط الحضور.`
        : `${title} في السعودية. هذه الصفحة تحفظ مسار التصنيف وتعرض الفعاليات عند توفر مصادر موثوقة.`,
      events: matchingEvents,
      canonicalPath: `categories/${slug}.html`
    });
    fallbackPages += 1;
  }
  return { categoryLinksPatched, fallbackPages };
}

function writeCatalogFiles(events) {
  writeJson('events.json', {
    generated_at: buildAt,
    platform: platformName,
    canonical_domain: platformDomain,
    catalog_source: includeDemoEvent
      ? 'data/events_catalog.json + data/source_ended_events.json + data/demo_program.json (internal demo enabled)'
      : 'data/events_catalog.json + data/source_ended_events.json',
    events
  });
  const catalogEvents = events.map((event) => ({
    id: event.id,
    title: event.title,
    title_original: event.title_original,
    official_title_review: officialEventTitleReview(event, event.source_url) ?? undefined,
    summary: event.summary,
    summary_original: event.summary_original,
    content_translated: event.content_translated,
    content_machine_translated: event.content_machine_translated,
    organizer: event.organizer,
    city: event.city,
    city_url: event.city_url,
    venue: event.venue,
    venue_address: event.venue_address,
    category: event.category,
    raw_category: event.raw_category,
    category_slug: event.category_slug,
    category_label: event.category_label,
    category_label_en: event.category_label_en,
    category_url: event.category_url,
    starts_at: event.starts_at,
    ends_at: event.ends_at,
    time_precision: event.time_precision || 'unknown',
    ...(event.date_precision ? { date_precision: event.date_precision } : {}),
    ...(event.end_precision ? { end_precision: event.end_precision } : {}),
    ...(event.public_calendar_start_date ? { public_calendar_start_date: event.public_calendar_start_date } : {}),
    status: event.status,
    status_label: event.status_label,
    event_kind: event.event_kind,
    event_kind_label: event.event_kind_label,
    live_schedule_ready: Boolean(event.live_schedule_ready),
    agenda_ready: Boolean(event.agenda_ready),
    official_sessions_count: Number(event.official_sessions_count || 0),
    sessions_count: Number(event.sessions_count || 0),
    tracks_count: Number(event.tracks_count || 0),
    rooms_count: Number(event.rooms_count || 0),
    live_updates_count: Number(event.live_updates_count || 0),
    next_session_title: event.next_session_title || '',
    attendance_mode: event.attendance_mode || '',
    price_label: event.price_label || '',
    language: event.language || '',
    richness_score: Number(event.richness_score || 0),
    source_label: event.source_label,
    source_file: event.source_file || '',
    approval_status_label: event.approval_status_label,
    image_url: event.image_url,
    image_alt: event.image_alt,
    directions_url: event.directions_url || '',
    detail_url: event.detail_url,
    url: event.url || event.detail_url,
    live_url: event.live_url || '',
    signage_url: event.signage_url || '',
    ics_url: event.ics_url,
    calendar_url: event.ics_url,
    audiences: event.audiences || [],
    audience_labels: event.audience_labels || [],
    audience_urls: (event.audience_labels || []).map((audience) => ({
      label: audience.label,
      url: `./for/${audience.slug}.html`
    })),
    tags: event.tags || []
  }));
  writeJson('events-catalog.json', {
    generated_at: buildAt,
    platform: platformName,
    canonical_domain: platformDomain,
    payload: 'compact-card-catalog',
    events: catalogEvents
  });
  const searchRows = events.map((event) => ({
    id: event.id,
    title: event.title,
    url: event.detail_url,
    city: event.city_label || cityLabel(event.city),
    category: event.category_label,
    starts_at: event.starts_at,
    status: event.status,
    search_text: normalizeArabicSearch([event.title, event.summary, event.organizer, event.city_label, event.category_label, event.source_label, ...(event.tags || [])].join(' '))
  }));
  writeJson('search-index.json', searchRows);
  const audienceCounts = new Map(AUDIENCE_TAXONOMY.map((audience) => [audience.slug, {
    slug: audience.slug,
    label: audience.label_ar,
    count: 0,
    url: `./for/${audience.slug}.html`
  }]));
  for (const event of events) {
    for (const audience of event.audience_labels || []) {
      if (!audienceCounts.has(audience.slug)) audienceCounts.set(audience.slug, { ...audience, count: 0, url: `./for/${audience.slug}.html` });
      audienceCounts.get(audience.slug).count += 1;
    }
  }
  writeJson('audiences.json', { generated_at: buildAt, audiences: [...audienceCounts.values()] });
}

function eventCoverageStats(events) {
  const rows = Array.isArray(events) ? events : [];
  return {
    total: rows.length,
    active: rows.filter((event) => event.status !== 'ended').length,
    upcoming: rows.filter((event) => event.status === 'upcoming').length,
    ongoing: rows.filter((event) => event.status === 'ongoing').length,
    live: rows.filter((event) => event.status === 'live').length,
    ended: rows.filter((event) => event.status === 'ended').length,
    live_ready: rows.filter((event) => event.live_schedule_ready).length,
    source_count: new Set(rows.map((event) => event.source_label || event.source_url || event.source_file).filter(Boolean)).size,
    source_images: rows.filter((event) => !event.generated_image && /\/assets\/event-images\//.test(event.image_url || '')).length,
    generated_covers: rows.filter((event) => event.generated_image || /\/assets\/event-covers\//.test(event.image_url || '')).length
  };
}

function coverageSeverity(score) {
  if (score < 35) return 'gap';
  if (score < 65) return 'watch';
  return 'healthy';
}

function coverageScore(stats, registeredSourceCount = 0) {
  let score = 0;
  if (stats.active > 0) score += 35;
  if (stats.total > 0) score += 12;
  if (stats.live_ready > 0) score += 18;
  if (stats.source_images > 0) score += 12;
  score += Math.min(12, stats.source_count * 4);
  score += Math.min(11, registeredSourceCount * 3);
  return Math.min(100, score);
}

function regionCoverageScore(stats, targetCityCount = 1, activeCityCount = 0, registeredSourceCount = 0) {
  const activeDepth = Math.min(1, stats.active / 10);
  const activeBreadth = Math.min(1, activeCityCount / Math.max(1, targetCityCount));
  const imageRatio = stats.active > 0 ? Math.min(1, stats.source_images / stats.active) : 0;
  const sourceDiversity = Math.min(1, stats.source_count / 3);
  const sourceReadiness = Math.min(1, registeredSourceCount / 3);
  const liveDepth = stats.active > 0 ? Math.min(1, stats.live_ready / Math.min(stats.active, 3)) : 0;
  return Math.round(
    activeDepth * 35
    + activeBreadth * 25
    + imageRatio * 10
    + sourceDiversity * 10
    + sourceReadiness * 10
    + liveDepth * 10
  );
}

function coverageNextAction(stats, registeredSourceCount = 0) {
  if (!stats.active && !stats.ended && registeredSourceCount > 0) return 'المصادر الرسمية مسجلة؛ شغّل فحص HTML/API محافظ ثم انشر فقط الصفوف مكتملة التاريخ.';
  if (!stats.active && stats.ended > 0) return 'ابحث عن فعاليات قادمة لدى المصدر نفسه، أو لدى غرفة أو منصة محلية.';
  if (!stats.source_images && stats.total > 0) return 'أعد فحص صفحات التفاصيل لجلب صورة رسمية أعلى جودة أو اربط مصدر صورة موثوق.';
  if (!stats.live_ready && stats.active > 0) return 'استخرج جدول الجلسات أو أوقات الفقرات لتحويل البطاقات النشطة إلى وضع حضور حي.';
  return 'استمر في الجلب الدوري وراقب التكرار وجودة الصور عند كل نشر.';
}

function nationalCoverageSummary(regions, activeEvents) {
  const riyadh = regions.find((region) => region.key === 'riyadh-region');
  const activeTargetCities = regions.reduce((sum, region) => sum + region.active_cities.length, 0);
  const targetCities = regions.reduce((sum, region) => sum + region.target_cities.length, 0);
  const activeRegions = regions.filter((region) => region.active > 0).length;
  const liveReadyRegions = regions.filter((region) => region.live_ready > 0).length;
  const riyadhActiveShare = activeEvents > 0 ? (riyadh?.active || 0) / activeEvents : 0;
  const concentrationScore = riyadhActiveShare <= 0.55 ? 1 : Math.max(0, (1 - riyadhActiveShare) / 0.45);
  const score = Math.round(
    (activeRegions / regions.length) * 40
    + (activeTargetCities / Math.max(1, targetCities)) * 25
    + concentrationScore * 20
    + (liveReadyRegions / regions.length) * 15
  );
  const pass = activeRegions >= 10
    && activeTargetCities / Math.max(1, targetCities) >= 0.5
    && riyadhActiveShare <= 0.55
    && regions.filter((region) => region.active === 0).length <= 3;
  return {
    score,
    verdict: pass ? 'PASS' : 'NEEDS_WORK',
    active_regions: activeRegions,
    zero_active_regions: regions.length - activeRegions,
    active_target_cities: activeTargetCities,
    target_cities: targetCities,
    active_target_city_ratio: Number((activeTargetCities / Math.max(1, targetCities)).toFixed(4)),
    live_ready_regions: liveReadyRegions,
    riyadh_active_events: riyadh?.active || 0,
    riyadh_active_share: Number(riyadhActiveShare.toFixed(4)),
    thresholds: {
      active_regions_min: 10,
      active_target_city_ratio_min: 0.5,
      riyadh_active_share_max: 0.55,
      zero_active_regions_max: 3
    }
  };
}

function sourceRiskRows(limit = 16) {
  const state = readJson('data/source_run_state.json', { sources: [] });
  const sources = Array.isArray(state.sources) ? state.sources : [];
  return sources
    .filter((source) => source.status !== 'productive' || Number(source.error_streak || 0) > 0 || Number(source.zero_yield_streak || 0) > 0)
    .map((source) => ({
      id: source.id,
      label: source.name || source.id,
      status: source.status || 'unknown',
      ring: source.ring || '',
      coverage_score: Math.max(0, 50 - Number(source.error_streak || 0) * 15 - Number(source.zero_yield_streak || 0) * 6),
      reason: source.last_collection_status === 'error'
        ? 'خطأ جلب'
        : source.last_zero_yield_reason || source.auto_publish_guard || 'يحتاج متابعة تشغيلية',
      next_action: source.next_action || 'راجع طريقة الجلب وحدّث حالة المصدر قبل الدورة القادمة.'
    }))
    .sort((a, b) => a.coverage_score - b.coverage_score)
    .slice(0, limit);
}

function hostLabel(value = '') {
  try {
    return new URL(String(value || '')).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function mediaGapRows(events = [], limit = 24) {
  const manifest = readJson('data/event_image_cache_manifest.json', { failures: {} });
  const failures = manifest.failures || {};
  return events
    .filter((event) => event.status !== 'ended' && event.generated_image)
    .map((event) => {
      const candidateUrl = event.original_image_url || '';
      const failure = candidateUrl ? failures[candidateUrl] : null;
      const reason = failure
        ? `تعذر تخزين الصورة: ${failure.failure_kind || 'fetch-failed'}`
        : candidateUrl
          ? 'الصورة مرشحة لكن لم تتحول إلى أصل محلي بعد'
          : 'لا توجد صورة رسمية مرشحة من صفحة المصدر';
      const nextAction = failure?.failure_kind === 'tls-certificate'
        ? 'جرّب مرآة المصدر أو رابط CDN بديل من الصفحة نفسها، ولا تتجاهل فحص الشهادة في النشر العام.'
        : candidateUrl
          ? 'أعد محاولة التخزين المحلي أو استخرج نسخة أعلى دقة من srcset/meta.'
          : 'افتح صفحة المصدر بمتصفح الجلب واستخرج صورة hero أو og:image صالحة.';
      const coverageScore = failure ? 18 : candidateUrl ? 32 : 12;
      return {
        id: event.id,
        title: event.title,
        city: event.city_label || cityLabel(event.city),
        source_label: event.source_label || '',
        source_url: event.source_url || event.evidence_url || '',
        source_host: hostLabel(event.source_url || event.evidence_url || ''),
        image_candidate_url: candidateUrl,
        image_candidate_host: hostLabel(candidateUrl),
        failure_kind: failure?.failure_kind || '',
        failure_reason: failure?.reason || '',
        coverage_score: coverageScore,
        reason,
        next_action: nextAction,
        detail_url: event.detail_url
      };
    })
    .sort((a, b) => a.coverage_score - b.coverage_score || a.title.localeCompare(b.title, 'ar'))
    .slice(0, limit);
}

function registeredSourcesByCity() {
  const registry = readJson('data/source_registry.json', { sources: [] });
  const byCity = new Map();
  for (const source of registry.sources || []) {
    for (const city of source.cities || []) {
      const normalized = normalizeSaudiCity(city, city);
      if (!byCity.has(normalized)) byCity.set(normalized, []);
      byCity.get(normalized).push({
        id: source.id,
        name: source.name,
        ring: source.ring || source.intake_policy || source.fetch_method || '',
        status: source.status || source.trust_level || '',
        url: source.url
      });
    }
  }
  return byCity;
}

function metricCells(row) {
  return `<td>${row.total}</td><td>${row.active}</td><td>${row.ended}</td><td>${row.live_ready}</td><td>${row.source_images}</td><td>${row.generated_covers}</td><td>${row.coverage_score}</td>`;
}

function operationalTable(headers, rows, rowHtml) {
  return `<div class="table-wrap"><table><thead><tr>${headers.map((header) => `<th>${escapeHtml(header)}</th>`).join('')}</tr></thead><tbody>${rows.map(rowHtml).join('')}</tbody></table></div>`;
}

function operationalPageCss() {
  return `${pageCss}<style>
.table-wrap{max-width:100%;overflow:auto;border:1px solid var(--line);border-radius:8px;background:#fffdf8}table{width:100%;border-collapse:collapse;min-width:780px}th,td{padding:10px 12px;border-bottom:1px solid var(--line);text-align:start;vertical-align:top}th{font-size:.86rem;color:#66756f;background:#f1eee4}.priority{display:grid;gap:10px}.priority-row{display:grid;grid-template-columns:80px 1fr;gap:12px;align-items:start;border:1px solid var(--line);border-radius:8px;padding:12px;background:#fffdf8}.score{display:grid;place-items:center;width:64px;height:64px;border-radius:8px;background:#0d6b52;color:#fff;font-size:1.35rem;font-weight:900}.muted{color:#66756f}.section h2{margin-top:0}.gap{color:#e5484d;font-weight:800}.watch{color:#b88a2a;font-weight:800}.healthy{color:#0d6b52;font-weight:800}@media(max-width:760px){.priority-row{grid-template-columns:1fr}.score{width:54px;height:54px}}
</style>`;
}

function percentOf(part, total) {
  return total > 0 ? Number(((part / total) * 100).toFixed(1)) : 0;
}

function eventHasLongDescription(event = {}) {
  return String(event.description || event.rich_summary || event.summary || '').replace(/\s+/g, ' ').trim().length >= 120;
}

function eventHasSourceImage(event = {}) {
  return !event.generated_image && /\/assets\/event-images\//.test(event.image_url || '');
}

function eventHasVerifiedPlace(event = {}) {
  return Boolean(
    String(event.venue || '').trim()
    && (event.location_verified_at || event.location_registry_id || event.location_evidence_url || event.maps_url || event.directions_url)
  );
}

function groupEventCounts(events = [], keyFor, labelFor, urlFor) {
  const groups = new Map();
  for (const event of events) {
    const key = keyFor(event);
    if (!key) continue;
    const current = groups.get(key) || { key, label: labelFor(event), url: urlFor(event), count: 0, live_ready: 0 };
    current.count += 1;
    if (event.live_schedule_ready) current.live_ready += 1;
    groups.set(key, current);
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'ar'));
}

function buildSaudiEventsInsights(events = []) {
  const now = Date.now();
  const active = events.filter((event) => event.status !== 'ended');
  const startsWithin = (days) => active.filter((event) => {
    const starts = dateValue(event.starts_at)?.getTime();
    return Number.isFinite(starts) && starts >= now && starts <= now + (days * 24 * 60 * 60 * 1000);
  }).length;
  const sourceEvidence = active.filter((event) => event.source_url || event.evidence_url).length;
  const sourceImages = active.filter(eventHasSourceImage).length;
  const longDescriptions = active.filter(eventHasLongDescription).length;
  const verifiedPlaces = active.filter(eventHasVerifiedPlace).length;
  const liveReady = active.filter((event) => event.live_schedule_ready).length;
  const cities = groupEventCounts(
    active,
    (event) => displayCitySlug(event.city_slug || citySlug(event.city || '')),
    (event) => (displayCitySlug(event.city_slug || citySlug(event.city || '')) === 'nationwide' ? cityLabel('Nationwide') : (event.city_label || cityLabel(event.city))),
    (event) => `./cities/${displayCitySlug(event.city_slug || citySlug(event.city || ''))}.html`
  );
  const categories = groupEventCounts(
    active,
    (event) => event.category_slug || categorySlug(event.category, event),
    (event) => event.category_label || categoryLabel(event.category_slug, event.category),
    (event) => event.category_url || `./categories/${event.category_slug || categorySlug(event.category, event)}.html`
  );
  const sourceNames = new Set(active.map((event) => event.source_label || event.source_url || event.evidence_url).filter(Boolean));
  return {
    generated_at: buildAt,
    timezone: 'Asia/Riyadh',
    canonical_url: `${siteUrl}/saudi-events-insights.html`,
    methodology: 'Counts are calculated from EventLive public records at build time. Active means upcoming, ongoing, or live; ended events remain normal historical records.',
    totals: {
      public_events: events.length,
      active_events: active.length,
      ended_events: events.length - active.length,
      starts_next_7_days: startsWithin(7),
      starts_next_30_days: startsWithin(30),
      active_cities: cities.length,
      active_sources: sourceNames.size,
      live_ready: liveReady
    },
    completeness: {
      source_evidence: { count: sourceEvidence, percent: percentOf(sourceEvidence, active.length) },
      source_images: { count: sourceImages, percent: percentOf(sourceImages, active.length) },
      long_descriptions: { count: longDescriptions, percent: percentOf(longDescriptions, active.length) },
      verified_places: { count: verifiedPlaces, percent: percentOf(verifiedPlaces, active.length) },
      live_schedules: { count: liveReady, percent: percentOf(liveReady, active.length) }
    },
    top_cities: cities.slice(0, 12),
    top_categories: categories.slice(0, 12)
  };
}

function writeSaudiEventsInsightsPage(events = []) {
  const insights = buildSaudiEventsInsights(events);
  writeJson('saudi-events-insights.json', insights);
  const canonical = insights.canonical_url;
  const metrics = [
    ['فعاليات نشطة', insights.totals.active_events],
    ['تبدأ خلال 7 أيام', insights.totals.starts_next_7_days],
    ['مدن نشطة', insights.totals.active_cities],
    ['جداول حية', insights.totals.live_ready]
  ];
  const completeness = [
    ['مرتبطة بدليل مصدر', insights.completeness.source_evidence],
    ['بصورة من المصدر', insights.completeness.source_images],
    ['بوصف تفصيلي', insights.completeness.long_descriptions],
    ['بمكان قابل للتحقق', insights.completeness.verified_places],
    ['بجدول حي', insights.completeness.live_schedules]
  ];
  const collectionSchema = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    inLanguage: 'ar-SA',
    name: 'نبض فعاليات السعودية',
    description: 'قراءة محدثة لتوزيع فعاليات السعودية النشطة وجودة معلومات الحضور في EventLive.',
    url: canonical,
    dateModified: buildAt,
    isPartOf: { '@type': 'WebSite', name: platformName, url: siteUrl },
    mainEntity: { '@id': `${canonical}#dataset` }
  };
  const datasetSchema = {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    '@id': `${canonical}#dataset`,
    name: 'مؤشرات فعاليات السعودية في EventLive',
    description: 'مؤشرات مشتقة من السجل العام للفعاليات: الفعاليات النشطة، المدن، النوافذ الزمنية، الصور، الوصف، المكان، والجداول الحية.',
    url: canonical,
    inLanguage: 'ar-SA',
    dateModified: buildAt,
    spatialCoverage: { '@type': 'Country', name: 'Saudi Arabia' },
    creator: { '@id': `${siteUrl}/#organization`, '@type': 'Organization', name: platformName },
    distribution: {
      '@type': 'DataDownload',
      encodingFormat: 'application/json',
      contentUrl: `${siteUrl}/saudi-events-insights.json`
    },
    variableMeasured: Object.entries(insights.totals).map(([name, value]) => ({ '@type': 'PropertyValue', name, value }))
  };
  const cityListSchema = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'أكثر المدن تغطية بالفعاليات النشطة',
    numberOfItems: insights.top_cities.length,
    itemListElement: insights.top_cities.map((city, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: city.label,
      url: absoluteUrl(String(city.url || '').replace(/^\.\//, ''))
    }))
  };
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  ${baseHead({ title: `نبض فعاليات السعودية | ${platformName}`, description: 'مؤشرات حية عن الفعاليات النشطة والمدن والجداول وجودة معلومات الحضور في السعودية، محدثة مع كل دورة نشر.', canonical })}
  <link rel="alternate" type="application/json" href="${siteUrl}/saudi-events-insights.json" />
  ${operationalPageCss()}
  <style>.insight-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.insight-metric{border-block:3px solid var(--green);padding:18px 4px}.insight-metric span{display:block;color:var(--muted);font-weight:700}.insight-metric b{display:block;margin-top:4px;font-size:2rem}.insight-split{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:28px}.insight-split>*{min-width:0}.insight-note{border-inline-start:4px solid var(--gold);padding:14px 16px;background:#fffdf8}.meter{height:10px;margin-top:8px;border-radius:3px;background:#e4ebe6;overflow:hidden}.meter span{display:block;height:100%;background:var(--green)}.section .lead{color:var(--muted)}.hero .muted{color:#c7dbd4}main table{min-width:0;table-layout:fixed}@media(max-width:760px){.insight-metrics{grid-template-columns:1fr 1fr}.insight-split{grid-template-columns:minmax(0,1fr)}.insight-metric b{font-size:1.55rem}main th,main td{padding:8px 5px;font-size:.78rem;overflow-wrap:anywhere}}</style>
  ${jsonLd(collectionSchema)}
  ${jsonLd(datasetSchema)}
  ${jsonLd(cityListSchema)}
</head>
<body>
${header('./')}
<main>
  <section class="hero"><div class="wrap"><span class="eyebrow"><span class="live-dot"></span>يتجدد مع كل نشر</span><h1>نبض فعاليات السعودية</h1><p class="lead">صورة قابلة للقياس عمّا هو متاح الآن: كم فعالية نشطة، أين تتركز، وما مقدار المعلومات التي تساعد الزائر قبل الوصول وأثناء الحضور.</p><p class="muted">آخر تحديث: ${escapeHtml(formatDate(buildAt))} · توقيت الرياض</p></div></section>
  <section class="section"><div class="wrap"><div class="insight-metrics">${metrics.map(([label, value]) => `<div class="insight-metric"><span>${escapeHtml(label)}</span><b>${value}</b></div>`).join('')}</div></div></section>
  <section class="section"><div class="wrap insight-split"><div><h2>أكثر المدن نشاطًا</h2>${operationalTable(['المدينة', 'فعاليات نشطة', 'جداول حية'], insights.top_cities, (row) => `<tr><td><a href="${escapeHtml(row.url)}">${escapeHtml(row.label)}</a></td><td>${row.count}</td><td>${row.live_ready}</td></tr>`)}</div><div><h2>أكثر المجالات نشاطًا</h2>${operationalTable(['المجال', 'فعاليات نشطة', 'جداول حية'], insights.top_categories, (row) => `<tr><td><a href="${escapeHtml(row.url)}">${escapeHtml(row.label)}</a></td><td>${row.count}</td><td>${row.live_ready}</td></tr>`)}</div></div></section>
  <section class="section"><div class="wrap"><h2>ما الذي يجده الزائر في السجل النشط؟</h2><p class="lead">هذه نسب وصفية للحقول المنشورة فعلًا، وليست تقييمًا تسويقيًا أو معلومات مفترضة.</p>${operationalTable(['المعلومة', 'التغطية', 'من الفعاليات النشطة'], completeness, (row) => `<tr><td>${escapeHtml(row[0])}</td><td><strong>${row[1].percent}%</strong><div class="meter" aria-label="${escapeHtml(row[0])}: ${row[1].percent}%"><span style="width:${row[1].percent}%"></span></div></td><td>${row[1].count} من ${insights.totals.active_events}</td></tr>`)}</div></section>
  <section class="section"><div class="wrap"><div class="insight-note"><h2>كيف تُحسب هذه الأرقام؟</h2><p>تُحسب مباشرة من صفحات EventLive العامة عند البناء. النشط يشمل القادم والجاري والمباشر، بينما تبقى الفعاليات المنتهية صفحات طبيعية بتاريخها الأصلي. لا تُحتسب المرشحات الداخلية أو السجلات المحجوبة ضمن هذه المؤشرات.</p><p><a href="./saudi-events-insights.json">فتح البيانات بصيغة JSON</a> · <a href="./events.html">تصفح كل الفعاليات</a></p></div></div></section>
</main>
${footer('./')}
</body>
</html>`;
  writeText(path.join(distDir, 'saudi-events-insights.html'), html);
  return insights;
}

function buildOwnerSearchGrowth(events = []) {
  const now = Date.now();
  const active = events.filter((event) => event.status !== 'ended');
  const gaps = active.map((event) => {
    const starts = dateValue(event.starts_at)?.getTime();
    const soon = Number.isFinite(starts) && starts >= now && starts <= now + (30 * 24 * 60 * 60 * 1000);
    const missing = [];
    if (!eventHasSourceImage(event)) missing.push('source_image');
    if (!eventHasLongDescription(event)) missing.push('long_description');
    if (!eventHasVerifiedPlace(event)) missing.push('verified_place');
    if (!event.live_schedule_ready) missing.push('live_schedule');
    const priority = (soon ? 40 : 0)
      + (missing.includes('source_image') ? 20 : 0)
      + (missing.includes('long_description') ? 15 : 0)
      + (missing.includes('verified_place') ? 15 : 0)
      + (missing.includes('live_schedule') ? 10 : 0);
    return {
      id: event.id,
      title: event.title,
      city: event.city_label || cityLabel(event.city),
      starts_at: event.starts_at,
      detail_url: event.detail_url,
      source_url: event.source_url || event.evidence_url || '',
      missing,
      priority
    };
  }).filter((row) => row.missing.length).sort((a, b) => b.priority - a.priority || String(a.starts_at).localeCompare(String(b.starts_at)));
  const sourceGroups = new Map();
  for (const event of events) {
    const sourceUrl = event.source_url || event.evidence_url || '';
    const host = hostLabel(sourceUrl);
    if (!host) continue;
    const current = sourceGroups.get(host) || { host, source_url: sourceUrl, events: 0, active_events: 0, live_ready: 0, cities: new Set() };
    current.events += 1;
    if (event.status !== 'ended') current.active_events += 1;
    if (event.live_schedule_ready) current.live_ready += 1;
    current.cities.add(event.city_label || cityLabel(event.city));
    sourceGroups.set(host, current);
  }
  const authority = [...sourceGroups.values()].map((row) => ({
    host: row.host,
    source_url: row.source_url,
    events: row.events,
    active_events: row.active_events,
    live_ready: row.live_ready,
    cities: [...row.cities].filter(Boolean),
    priority: row.active_events * 3 + row.events + row.live_ready * 2,
    next_action: row.active_events >= 3
      ? 'اطلب قناة بيانات رسمية أو رابط تقويم ثابت، وتصحيحًا مباشرًا عند تغير الوقت أو المكان.'
      : 'حافظ على الاستشهاد بالمصدر وراقب ظهور فعاليات جديدة قبل طلب شراكة موسعة.'
  })).sort((a, b) => b.priority - a.priority || b.active_events - a.active_events).slice(0, 30);
  const missingCount = (key) => gaps.filter((row) => row.missing.includes(key)).length;
  return {
    generated_at: buildAt,
    cadence: 'every_build_including_six_hour_source_sync',
    active_events: active.length,
    gaps: {
      source_image: missingCount('source_image'),
      long_description: missingCount('long_description'),
      verified_place: missingCount('verified_place'),
      live_schedule: missingCount('live_schedule')
    },
    priority_events: gaps.slice(0, 120),
    authority_opportunities: authority,
    search_visibility_baseline: searchVisibilityBaseline,
    guardrails: [
      'No fabricated event fields.',
      'No automated outreach or link exchange.',
      'Request editorial citations, official feeds, corrections, or organizer partnerships only.',
      'Discovery-only records remain excluded from public publication.'
    ]
  };
}

function writeOwnerSearchGrowthPage(events = []) {
  const growth = buildOwnerSearchGrowth(events);
  writeJson('owner-search-growth.json', growth);
  const canonical = absoluteUrl('owner-search-growth.html');
  const gapLabels = { source_image: 'صورة مصدر', long_description: 'وصف تفصيلي', verified_place: 'مكان موثق', live_schedule: 'جدول حي' };
  const rankQueries = Array.isArray(growth.search_visibility_baseline?.queries) ? growth.search_visibility_baseline.queries : [];
  const rankResult = (row) => row.eventlive
    ? `الصفحة ${row.eventlive.page} · النتيجة ${row.eventlive.within_page_rank}`
    : `لم يظهر حتى الصفحة ${row.pages_checked}`;
  const html = `<!doctype html><html lang="ar" dir="rtl"><head>
  ${baseHead({ title: `نمو الظهور والسلطة | ${platformName}`, description: 'صفحة مالك لترتيب فجوات محتوى EventLive وفرص المصادر والربط التحريري.', canonical, noindex: true })}
  ${operationalPageCss()}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'WebPage', inLanguage: 'ar-SA', name: 'لوحة نمو الظهور والسلطة', url: canonical, dateModified: buildAt })}
  </head><body>${header('./')}<main>
  <section class="hero"><div class="wrap"><span class="eyebrow">للمالك فقط</span><h1>نمو الظهور والسلطة</h1><p class="lead">قائمة تتجدد مع كل بناء، بما فيه دورة الجلب كل ست ساعات، لترتيب أثر التحسين قبل العمل اليدوي أو التواصل مع المصادر.</p><div class="signal-strip"><div class="signal"><span>نشطة</span><b>${growth.active_events}</b></div><div class="signal"><span>تحتاج صورة مصدر</span><b>${growth.gaps.source_image}</b></div><div class="signal"><span>تحتاج وصفًا</span><b>${growth.gaps.long_description}</b></div><div class="signal"><span>تحتاج مكانًا</span><b>${growth.gaps.verified_place}</b></div></div></div></section>
  <section class="section"><div class="wrap"><h2>خط أساس ظهور Google</h2><p class="lead">قياس مضبوط للسعودية أُخذ في ${escapeHtml(growth.search_visibility_baseline?.captured_date_riyadh || 'غير محدد')}. Search Console: <strong>${escapeHtml(growth.search_visibility_baseline?.search_console?.status || 'غير محدد')}</strong>. القياس الأسبوعي الرسمي يعتمد على الانطباعات والنقرات ومتوسط الترتيب بعد اكتمال معالجة Google.</p>${operationalTable(['عبارة البحث', 'النية', 'النتيجة الحالية', 'العنوان الظاهر'], rankQueries, (row) => `<tr><td>${escapeHtml(row.query)}</td><td>${escapeHtml(row.intent)}</td><td>${escapeHtml(rankResult(row))}</td><td>${escapeHtml(row.eventlive?.title || 'لا توجد نتيجة EventLive ضمن النطاق')}</td></tr>`)}</div></section>
  <section class="section"><div class="wrap"><h2>أعلى فجوات المحتوى أولوية</h2>${operationalTable(['الأولوية', 'الفعالية', 'المدينة', 'البداية', 'الفجوات'], growth.priority_events.slice(0, 40), (row) => `<tr><td>${row.priority}</td><td><a href="${escapeHtml(row.detail_url)}">${escapeHtml(row.title)}</a></td><td>${escapeHtml(row.city)}</td><td>${escapeHtml(row.starts_at)}</td><td>${row.missing.map((item) => escapeHtml(gapLabels[item] || item)).join('، ')}</td></tr>`)}</div></section>
  <section class="section"><div class="wrap"><h2>فرص البيانات والربط الرسمي</h2><p class="lead">هذه قائمة قرار، وليست حملة إرسال آلية. أي تواصل أو اتفاق روابط يحتاج اعتمادًا بشريًا ولا يتضمن تبادل روابط مصطنعًا.</p>${operationalTable(['المصدر', 'النشطة', 'الإجمالي', 'مدن', 'الخطوة التالية'], growth.authority_opportunities, (row) => `<tr><td><a href="${escapeHtml(safeHref(row.source_url))}" target="_blank" rel="noopener">${escapeHtml(row.host)}</a></td><td>${row.active_events}</td><td>${row.events}</td><td>${row.cities.length}</td><td>${escapeHtml(row.next_action)}</td></tr>`)}</div></section>
  </main>${footer('./')}</body></html>`;
  writeText(path.join(distDir, 'owner-search-growth.html'), html);
  return growth;
}

function writeSourceCoverageGapsPage(events) {
  const byCity = new Map(strategicCoverageCities.map((city) => [city, []]));
  const byCategory = new Map(strategicCoverageCategories.map(([key]) => [key, []]));
  for (const event of events) {
    const city = event.city || normalizeSaudiCity(event.venue || event.city_label || '', 'Saudi Arabia');
    if (!byCity.has(city)) byCity.set(city, []);
    byCity.get(city).push(event);
    const categoryKey = String(event.category_slug || categorySlug(event.category, event));
    if (!byCategory.has(categoryKey)) byCategory.set(categoryKey, []);
    byCategory.get(categoryKey).push(event);
  }
  const registeredByCity = registeredSourcesByCity();
  const cities = [...byCity.entries()].map(([key, rows]) => {
    const stats = eventCoverageStats(rows);
    const registeredSources = registeredByCity.get(key) || [];
    const score = coverageScore(stats, registeredSources.length);
    return {
      key,
      label: cityLabel(key),
      ...stats,
      registered_source_count: registeredSources.length,
      coverage_score: score,
      severity: coverageSeverity(score),
      next_action: coverageNextAction(stats, registeredSources.length)
    };
  }).sort((a, b) => a.coverage_score - b.coverage_score || a.active - b.active || a.label.localeCompare(b.label, 'ar'));
  const categoryLabelByKey = new Map(strategicCoverageCategories);
  const categories = [...byCategory.entries()].map(([key, rows]) => {
    const stats = eventCoverageStats(rows);
    const score = coverageScore(stats);
    return {
      key,
      label: categoryLabelByKey.get(key) || categoryLabel(key, key),
      ...stats,
      coverage_score: score,
      severity: coverageSeverity(score),
      next_action: coverageNextAction(stats)
    };
  }).sort((a, b) => a.coverage_score - b.coverage_score || a.active - b.active || a.label.localeCompare(b.label, 'ar'));
  const sourceRisks = sourceRiskRows();
  const mediaGaps = mediaGapRows(events);
  const priorityQueue = [
    ...sourceRisks.slice(0, 4).map((row) => ({ kind: 'source', kind_label: 'مصدر', key: row.id, label: row.label, coverage_score: row.coverage_score, reason: row.reason, next_action: row.next_action })),
    ...mediaGaps.slice(0, 5).map((row) => ({ kind: 'media', kind_label: 'صورة', key: row.id, label: row.title, coverage_score: row.coverage_score, reason: row.reason, next_action: row.next_action })),
    ...cities.slice(0, 8).map((row) => ({ kind: 'city', kind_label: 'مدينة', key: row.key, label: row.label, coverage_score: row.coverage_score, reason: row.active ? 'تغطية نشطة ضعيفة' : 'لا توجد فعاليات قادمة/جارية', next_action: row.next_action })),
    ...categories.slice(0, 6).map((row) => ({ kind: 'category', kind_label: 'فئة', key: row.key, label: row.label, coverage_score: row.coverage_score, reason: row.active ? 'تحتاج صورًا أو جداول حية أكثر' : 'لا توجد فعاليات قادمة/جارية', next_action: row.next_action }))
  ].sort((a, b) => a.coverage_score - b.coverage_score).slice(0, 16);
  const activeEvents = events.filter((event) => event.status !== 'ended').length;
  const activeGeneratedCovers = events.filter((event) => event.status !== 'ended' && event.generated_image).length;
  const activeSourceImages = events.filter((event) => event.status !== 'ended' && !event.generated_image && /\/assets\/event-images\//.test(event.image_url || '')).length;
  const report = {
    generated_at: buildAt,
    platform: platformName,
    canonical_domain: platformDomain,
    intent: 'eventlive-source-coverage-gaps',
    totals: {
      events: events.length,
      cities: cities.length,
      weak_cities: cities.filter((row) => row.severity !== 'healthy').length,
      categories: categories.length,
      weak_categories: categories.filter((row) => row.severity !== 'healthy').length,
      source_risks: sourceRisks.length,
      active_events: activeEvents,
      ended_events: events.length - activeEvents,
      active_source_images: activeSourceImages,
      active_generated_covers: activeGeneratedCovers,
      media_gaps: mediaGaps.length
    },
    cities,
    categories,
    source_risks: sourceRisks,
    media_gaps: mediaGaps,
    priority_queue: priorityQueue,
    links: {
      events: absoluteUrl('events.json'),
      sources: absoluteUrl('sources.json'),
      source_health: absoluteUrl('source-health.json')
    },
    operating_rule: 'Coverage gaps are generated from the current public event catalog on every build.'
  };
  writeJson('source-coverage-gaps.json', report);
  const canonical = absoluteUrl('source-coverage-gaps.html');
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  ${baseHead({ title: `فجوات تغطية المصادر | ${platformName}`, description: 'لوحة تشغيلية تحدد أضعف المدن والفئات والمصادر في EventLive بناء على كتالوج الفعاليات المنشور حاليًا.', canonical, noindex: true })}
  ${operationalPageCss()}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'WebPage', inLanguage: 'ar-SA', name: 'فجوات تغطية المصادر', url: canonical, isPartOf: { '@type': 'WebSite', name: platformName, url: siteUrl }, dateModified: buildAt })}
</head>
<body>
${header('./')}
<main>
  <section class="hero"><div class="wrap"><span class="eyebrow"><span class="live-dot"></span>تشغيل المصادر</span><h1>فجوات تغطية المصادر</h1><p class="lead">هذه اللوحة تتجدد مع كل بناء وتكشف أين نحتاج جلبًا أعمق: مدينة بلا فعاليات قادمة، فئة بلا صور، أو مصدر يحتاج إصلاحًا قبل الدورة التالية.</p><div class="signal-strip"><div class="signal"><span>فعاليات محللة</span><b>${report.totals.events}</b></div><div class="signal"><span>مدن ضعيفة</span><b>${report.totals.weak_cities}</b></div><div class="signal"><span>صور نشطة</span><b>${report.totals.active_source_images}</b></div><div class="signal"><span>فجوات صور</span><b>${report.totals.active_generated_covers}</b></div></div></div></section>
  <section class="section"><div class="wrap"><h2>طابور الأولويات</h2><div class="priority">${priorityQueue.map((item) => `<article class="priority-row"><div class="score">${item.coverage_score}</div><div><b>${escapeHtml(item.kind_label)}: ${escapeHtml(item.label)}</b><p class="muted">${escapeHtml(item.reason)}</p><p>${escapeHtml(item.next_action)}</p></div></article>`).join('')}</div></div></section>
  <section class="section"><div class="wrap"><h2>فجوات الصور النشطة</h2>${operationalTable(['الفعالية', 'المدينة', 'المصدر', 'السبب', 'الإجراء'], mediaGaps, (row) => `<tr><th><a href="${escapeHtml(row.detail_url || './events.html')}">${escapeHtml(row.title)}</a></th><td>${escapeHtml(row.city)}</td><td>${escapeHtml(row.source_label)}<br><span class="muted">${escapeHtml(row.source_host)}</span></td><td>${escapeHtml(row.reason)}</td><td>${escapeHtml(row.next_action)}</td></tr>`)}</div></section>
  <section class="section"><div class="wrap"><h2>أضعف المدن</h2>${operationalTable(['المدينة', 'الكل', 'نشطة', 'منتهية', 'جداول حية', 'صور', 'أغلفة', 'الدرجة', 'الإجراء'], cities.slice(0, 24), (row) => `<tr><th>${escapeHtml(row.label)}<br><span class="${row.severity}">${row.severity}</span></th>${metricCells(row)}<td>${escapeHtml(row.next_action)}</td></tr>`)}</div></section>
  <section class="section"><div class="wrap"><h2>أضعف الفئات</h2>${operationalTable(['الفئة', 'الكل', 'نشطة', 'منتهية', 'جداول حية', 'صور', 'أغلفة', 'الدرجة', 'الإجراء'], categories.slice(0, 24), (row) => `<tr><th>${escapeHtml(row.label)}<br><span class="${row.severity}">${row.severity}</span></th>${metricCells(row)}<td>${escapeHtml(row.next_action)}</td></tr>`)}</div></section>
  <section class="section"><div class="wrap"><article class="readiness"><h2>ملف البيانات</h2><p>يمكن قراءة هذه اللوحة آليًا من <a href="./source-coverage-gaps.json">source-coverage-gaps.json</a>.</p></article></div></section>
</main>
${footer('./')}
</body>
</html>`;
  writeText(path.join(distDir, 'source-coverage-gaps.html'), html);
}

function readReport(relativePath, fallback = {}) {
  try {
    return readJson(relativePath, fallback);
  } catch {
    return fallback;
  }
}

function writeOwnerStatusPage(events, seoDiscovery = {}) {
  const analytics = readReport('reports/analytics-status.json', {});
  const runState = readReport('reports/source-run-state-report.json', {});
  const autoPublish = readReport('reports/source-auto-publish-report.json', {});
  const secondary = readReport('reports/source-secondary-verification-report.json', {});
  const sourceOps = readReport('reports/source-ops-report.json', {});
  const sourceCollection = readReport('reports/source-collection-report.json', {});
  const sourceDiagnostics = readReport('reports/source-diagnostics-cadence-report.json', {});
  const sourceGrowth = readReport('reports/source-growth-report.json', {});
  const googleSearchConsole = searchVisibilityState.google_search_console || {};
  const growthCurrent = sourceGrowth.current || {};
  const blockedReasons = (autoPublish.blocked || []).reduce((totals, candidate) => {
    const reason = candidate.reason || 'unknown';
    totals[reason] = (totals[reason] || 0) + 1;
    return totals;
  }, {});
  const collectorErrorSources = (sourceCollection.sources || [])
    .filter((source) => source.status === 'error')
    .map((source) => ({ id: source.id, note: source.note || 'collector error' }));
  const status = {
    generated_at: buildAt,
    platform: platformName,
    domain: platformDomain,
    intent: 'eventlive-owner-status',
    // Provider identity comes from scripts/analytics-config.mjs, the same module
    // that writes the <script> tag into every public page — NOT from the
    // committed reports/analytics-status.json, which froze on 2026-07-10 saying
    // "plausible" and sent the owner to a dashboard that 404s while Umami was
    // collecting normally. Only genuinely observed fields still come from the
    // report (GATES-GOVERNANCE.md §7).
    analytics: {
      provider: ANALYTICS.provider,
      domain: ANALYTICS.domain,
      status: analytics.status || 'INSTRUMENTED',
      instrumentation_status: analytics.instrumentation_status || analytics.status || 'INSTRUMENTED',
      dashboard_url: ANALYTICS.dashboardUrl,
      dashboard_login_url: ANALYTICS.dashboardLoginUrl,
      dashboard_status: analyticsDashboardStatus(),
      dashboard_setup_required: !ANALYTICS.confirmed,
      dashboard_note: `لوحة ${ANALYTICS.provider === 'umami' ? 'Umami ذاتية الاستضافة' : ANALYTICS.provider} — سجّل الدخول بحساب المالك لعرض أرقام الزوار.`,
      tracked_events: TRACKED_EVENTS,
      privacy: analytics.privacy || { cookies: false, pii: false },
      note: 'هذه الصفحة تثبت أن التتبع مزروع في الصفحات العامة. أرقام الزوار الحقيقية تظهر بعد تفعيل لوحة مزود التحليلات للدومين.'
    },
    search_visibility: {
      technical_status: 'READY_FOR_CRAWL',
      google_search_console_status: googleSearchConsole.verification_status || 'NOT_CONFIGURED',
      google_search_console_property: googleSearchConsole.property || `${siteUrl}/`,
      google_search_console_property_type: googleSearchConsole.property_type || 'url-prefix',
      google_search_console_verification_method: googleSearchConsole.verification_method || 'html-tag',
      google_search_console_verified_at: googleSearchConsole.verified_at || null,
      google_sitemap_status: googleSearchConsole.sitemap_status || 'NOT_SUBMITTED',
      google_sitemap_submitted_at: googleSearchConsole.sitemap_submitted_at || null,
      google_sitemap_last_read_at: googleSearchConsole.sitemap_last_read_at || null,
      google_sitemap_discovered_pages: Number(googleSearchConsole.sitemap_discovered_pages || 0),
      google_url_inspection_requests: Array.isArray(googleSearchConsole.url_inspection_requests)
        ? googleSearchConsole.url_inspection_requests
        : [],
      sitemap_url: `${siteUrl}/sitemap.xml`,
      robots_url: `${siteUrl}/robots.txt`,
      indexnow_status: 'AUTOMATED_AFTER_DEPLOY',
      changed_events: Number(seoDiscovery.changed_events || 0),
      unchanged_events: Number(seoDiscovery.unchanged_events || 0),
      removed_events: Number(seoDiscovery.removed_events || 0),
      indexnow_urls_queued: Number(seoDiscovery.indexnow_urls || 0),
      event_schema_pages: events.length * 2,
      locales: ['ar-SA', 'en-SA'],
      links: {
        google_search_console: `https://search.google.com/search-console?resource_id=${encodeURIComponent(googleSearchConsole.property || `${siteUrl}/`)}`,
        bing_webmaster: `https://www.bing.com/webmasters/home?siteUrl=${encodeURIComponent(`${siteUrl}/`)}`,
        rich_results_test: `https://search.google.com/test/rich-results?url=${encodeURIComponent(`${siteUrl}/`)}`,
        pagespeed: `https://pagespeed.web.dev/analysis?url=${encodeURIComponent(`${siteUrl}/`)}`
      }
    },
    source_sync: {
      last_run_at: runState.generated_at || sourceOps.generated_at || '',
      registered_sources: runState.totals?.sources || sourceOps.sources?.length || 0,
      attempted_sources: runState.totals?.attempted || sourceOps.collection?.attempted_sources || 0,
      due_sources: Number(sourceCollection.sources_due || sourceCollection.sources_attempted || 0),
      deferred_sources: Number(sourceCollection.sources_deferred || runState.totals?.deferred || 0),
      runnable_sources: Number(sourceCollection.sources_runnable || 0),
      productive_sources: runState.totals?.productive || 0,
      collector_errors: runState.totals?.collector_errors || 0,
      persistent_collector_errors: runState.totals?.persistent_collector_errors || 0,
      zero_yield: runState.totals?.zero_yield || 0,
      diagnostics_status: sourceDiagnostics.status || 'unavailable',
      diagnostics_next_due_at: sourceDiagnostics.next_due_at || '',
      candidates_seen: autoPublish.totals?.candidates_seen || sourceOps.queue?.total || 0,
      published_new: autoPublish.totals?.published || 0,
      linked_existing: autoPublish.totals?.linked_existing || 0,
      blocked_remaining: autoPublish.totals?.blocked || 0,
      secondary_promoted: secondary.totals?.promoted || 0,
      secondary_still_blocked: secondary.totals?.still_blocked || 0,
      growth_status: growthCurrent.status || 'unavailable',
      public_delta: typeof growthCurrent.public_delta === 'number' ? growthCurrent.public_delta : 'baseline',
      catalog_delta: typeof growthCurrent.catalog_delta === 'number' ? growthCurrent.catalog_delta : 'baseline',
      no_growth_streak: Number(growthCurrent.no_growth_streak || 0),
      new_active_candidates: Number(growthCurrent.new_active_candidates || 0),
      new_ended_events: Number(growthCurrent.new_ended_events || 0),
      lost_published_output: growthCurrent.lost_published_output === true,
      blocked_reasons: blockedReasons,
      collector_error_sources: collectorErrorSources
    },
    catalog: {
      public_events: events.length,
      live_ready: events.filter((event) => event.live_schedule_ready).length,
      ended_events: events.filter((event) => event.status === 'ended').length,
      upcoming_or_ongoing: events.filter((event) => event.status !== 'ended').length
    },
    links: {
      analytics_dashboard: analytics.dashboard_url || 'https://umami-ten-orpin.vercel.app',
      source_health: './source-health.html',
      source_coverage: './source-coverage-gaps.html',
      search_growth: './owner-search-growth.html',
      events_json: './events.json'
    }
  };
  const analyticsDashboardReady = status.analytics.dashboard_status === 'CONFIRMED';
  const analyticsDashboardHref = analyticsDashboardReady ? status.analytics.dashboard_url : status.analytics.dashboard_login_url;
  const analyticsDashboardLabel = analyticsDashboardReady ? 'فتح لوحة الزيارات' : 'تسجيل الدخول/إعداد Plausible';
  const analyticsStatusCopy = analyticsDashboardReady
    ? 'لوحة الزيارات مؤكدة ومربوطة بالدومين.'
    : 'التتبع مزروع في الصفحات العامة، لكن لوحة الأرقام لم تؤكد بعد. ظهور 404 في Plausible يعني إنشاء موقع eventme.live داخل Plausible أو الدخول بالحساب المالك.';
  const publicDeltaLabel = typeof status.source_sync.public_delta === 'number'
    ? `${status.source_sync.public_delta > 0 ? '+' : ''}${status.source_sync.public_delta}`
    : 'خط أساس';
  writeJson('owner-status.json', status);
  const canonical = absoluteUrl('owner-status.html');
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  ${baseHead({ title: `حالة المالك | ${platformName}`, description: 'صفحة مخفية للمالك تعرض حالة الجلب الدوري والقياس التشغيلي في EventLive.', canonical, noindex: true })}
  ${operationalPageCss()}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'WebPage', inLanguage: 'ar-SA', name: 'حالة مالك EventLive', url: canonical, isPartOf: { '@type': 'WebSite', name: platformName, url: siteUrl }, dateModified: buildAt })}
</head>
<body>
${header('./')}
<main>
  <section class="hero"><div class="wrap"><span class="eyebrow"><span class="live-dot"></span>للمالك فقط</span><h1>حالة التشغيل والقياس</h1><p class="lead">افتح هذه الصفحة بعد النشر لمعرفة آخر جلب دوري، كم نما الكتالوج، كم بقي محجوبًا، وهل القياس مزروع. أرقام الزوار التفصيلية لا تظهر إلا بعد تفعيل لوحة Plausible للدومين بحساب المالك.</p><div class="signal-strip"><div class="signal"><span>فعاليات منشورة</span><b>${status.catalog.public_events}</b></div><div class="signal"><span>التغير آخر دورة</span><b>${escapeHtml(publicDeltaLabel)}</b></div><div class="signal"><span>مرشحون جدد</span><b>${status.source_sync.new_active_candidates}</b></div><div class="signal"><span>جداول حية</span><b>${status.catalog.live_ready}</b></div></div></div></section>
  <section class="section"><div class="wrap grid">
    <article class="activation-card"><h2>الزيارات والتحليلات</h2><p>حالة الزر: <strong>${escapeHtml(status.analytics.dashboard_status)}</strong></p><p>المزود: <strong>${escapeHtml(status.analytics.provider)}</strong></p><p>الدومين: <strong>${escapeHtml(status.analytics.domain)}</strong></p><p>الخصوصية: بدون كوكيز وبدون بيانات شخصية حسب إعدادات التقرير.</p><p><strong>${escapeHtml(analyticsStatusCopy)}</strong></p><div class="activation-actions"><a class="cta" href="${escapeHtml(analyticsDashboardHref)}" target="_blank" rel="noopener">${escapeHtml(analyticsDashboardLabel)}</a><a class="cta" href="./owner-status.json">بيانات الصفحة JSON</a></div></article>
    <article class="activation-card"><h2>الظهور في البحث والذكاءات</h2><p>الجاهزية التقنية: <strong>${escapeHtml(status.search_visibility.technical_status)}</strong></p><p>صفحات Event منظمة بالعربية والإنجليزية: <strong>${status.search_visibility.event_schema_pages}</strong></p><p>روابط تغيرت وسترسل إلى IndexNow: <strong>${status.search_visibility.indexnow_urls_queued}</strong></p><p>Search Console: <strong>${escapeHtml(status.search_visibility.google_search_console_status)}</strong></p><p>Sitemap في Google: <strong>${escapeHtml(status.search_visibility.google_sitemap_status)}</strong></p><p>صفحات اكتشفتها Google من الخريطة: <strong>${status.search_visibility.google_sitemap_discovered_pages.toLocaleString('en-US')}</strong></p><p>طلبات إعادة الفهرسة المسجلة: <strong>${status.search_visibility.google_url_inspection_requests.length}</strong></p><div class="activation-actions"><a class="cta" href="${escapeHtml(status.search_visibility.links.google_search_console)}" target="_blank" rel="noopener">Google Search Console</a><a class="cta" href="./owner-search-growth.html">فجوات المحتوى والسلطة</a><a class="cta" href="${escapeHtml(status.search_visibility.links.bing_webmaster)}" target="_blank" rel="noopener">Bing Webmaster</a><a class="cta" href="${escapeHtml(status.search_visibility.links.rich_results_test)}" target="_blank" rel="noopener">اختبار النتائج المنسقة</a><a class="cta" href="${escapeHtml(status.search_visibility.links.pagespeed)}" target="_blank" rel="noopener">PageSpeed</a></div></article>
    <article class="activation-card"><h2>آخر جلب دوري</h2><p>آخر تقرير: <strong>${escapeHtml(status.source_sync.last_run_at || 'غير متاح')}</strong></p><p>مستحقة الآن: <strong>${status.source_sync.due_sources}</strong> · نُفذت: <strong>${status.source_sync.attempted_sources}</strong> · مؤجلة بجدولة تكيفية: <strong>${status.source_sync.deferred_sources}</strong></p><p>مصادر منتجة: <strong>${status.source_sync.productive_sources}</strong> · أخطاء هذه الدورة: <strong>${status.source_sync.collector_errors}</strong> · أخطاء متراكمة تحت المراقبة: <strong>${status.source_sync.persistent_collector_errors}</strong></p><p>الفحص العميق: <strong>${escapeHtml(status.source_sync.diagnostics_status)}</strong> · موعده التالي: <strong>${escapeHtml(status.source_sync.diagnostics_next_due_at || 'غير متاح')}</strong></p><p>مرشحون: <strong>${status.source_sync.candidates_seen}</strong> · منشور جديد: <strong>${status.source_sync.published_new}</strong> · مربوط بموجود: <strong>${status.source_sync.linked_existing}</strong></p><div class="activation-actions"><a class="cta" href="./source-health.html">صحة المصادر</a><a class="cta" href="./source-coverage-gaps.html">فجوات التغطية</a><a class="cta" href="./regions.html">تغطية المناطق</a><a class="cta" href="./readiness.html">جاهزية التشغيل</a><a class="cta" href="./activation.html">تفعيل الجداول الحية</a></div></article>
    <article class="activation-card"><h2>اتجاه نمو الكتالوج</h2><p>حالة الدورة: <strong>${escapeHtml(status.source_sync.growth_status)}</strong></p><p>التغير العام: <strong>${escapeHtml(publicDeltaLabel)}</strong> · مرشحون جدد: <strong>${status.source_sync.new_active_candidates}</strong> · منتهية جديدة: <strong>${status.source_sync.new_ended_events}</strong></p><p>دورات متتالية بلا نمو: <strong>${status.source_sync.no_growth_streak}</strong> · فقد ناتج منشور: <strong>${status.source_sync.lost_published_output ? 'نعم' : 'لا'}</strong></p></article>
  </div></section>
  <section class="section"><div class="wrap"><h2>ماذا أراقب؟</h2>${operationalTable(['المؤشر', 'القيمة', 'متى أقلق؟'], [
    ['blocked_remaining', status.source_sync.blocked_remaining, 'إذا بقي مرتفعًا لعدة دورات، نطوّر تحققًا ثانويًا أو مصادر رسمية بديلة.'],
    ['public_delta', publicDeltaLabel, 'إذا بقي صفرًا أربع دورات، نراجع نوافذ المصادر والمصادر الصفرية.'],
    ['no_growth_streak', status.source_sync.no_growth_streak, 'أربع دورات متتالية بلا نمو تعني أن الجلب يحتاج تدخلاً حتى لو نجح تقنيًا.'],
    ['lost_published_output', status.source_sync.lost_published_output ? 'نعم' : 'لا', 'يجب أن تبقى لا دائمًا؛ نعم توقف بوابة النشر.'],
    ['secondary_promoted', status.source_sync.secondary_promoted, 'إذا كان صفرًا دائمًا، فالمطابقة الرسمية لا تعمل أو لا توجد أدلة كافية.'],
    ['cadence_deferred', status.source_sync.deferred_sources, 'هذا تأجيل مقصود للمصادر الصفرية أو المتعثرة، وليس حذفًا لها.'],
    ['collector_errors', status.source_sync.collector_errors, 'إذا زادت الأخطاء، نصلح collectors أو نعيد تصنيف المصدر.'],
    ['tracked_events', status.analytics.tracked_events.length, 'إذا صارت صفرًا، فالقياس غير مزروع في الصفحات العامة.']
  ], (row) => `<tr><th>${escapeHtml(row[0])}</th><td>${escapeHtml(row[1])}</td><td>${escapeHtml(row[2])}</td></tr>`)}</div></section>
  <section class="section"><div class="wrap"><h2>أسباب الحجب في آخر دورة</h2>${operationalTable(['السبب', 'العدد'], Object.entries(status.source_sync.blocked_reasons).sort((a, b) => b[1] - a[1]), (row) => `<tr><td>${escapeHtml(row[0])}</td><td>${escapeHtml(row[1])}</td></tr>`)}</div></section>
  <section class="section"><div class="wrap"><h2>مصادر تحتاج إصلاحًا</h2>${operationalTable(['المصدر', 'العلة'], status.source_sync.collector_error_sources, (row) => `<tr><td><code>${escapeHtml(row.id)}</code></td><td>${escapeHtml(row.note)}</td></tr>`)}</div></section>
</main>
${footer('./')}
</body>
</html>`;
  writeText(path.join(distDir, 'owner-status.html'), html);
}

function writeRegionsCoveragePage(events) {
  const registeredByCity = registeredSourcesByCity();
  const regions = saudiRegions.map(([key, label, targetCityKeys]) => {
    const targetCities = targetCityKeys.map((city) => ({ key: city, label: cityLabel(city) }));
    const citySet = new Set(targetCityKeys);
    const rows = events.filter((event) => citySet.has(event.city));
    const stats = eventCoverageStats(rows);
    const coveredCities = targetCities.filter((city) => rows.some((event) => event.city === city.key));
    const activeCities = targetCities.filter((city) => rows.some((event) => event.city === city.key && event.status !== 'ended'));
    const missingTargetCities = targetCities.filter((city) => !coveredCities.some((covered) => covered.key === city.key));
    const registeredSources = targetCityKeys.flatMap((city) => registeredByCity.get(city) || []);
    const uniqueRegistered = [...new Map(registeredSources.map((source) => [source.id, source])).values()];
    const score = regionCoverageScore(stats, targetCities.length, activeCities.length, uniqueRegistered.length);
    return {
      key,
      label,
      target_cities: targetCities,
      covered_cities: coveredCities,
      active_cities: activeCities,
      active_target_city_count: activeCities.length,
      active_target_city_ratio: Number((activeCities.length / targetCities.length).toFixed(4)),
      active_event_target: 10,
      missing_target_cities: missingTargetCities,
      ...stats,
      registered_source_count: uniqueRegistered.length,
      registered_sources: uniqueRegistered,
      coverage_score: score,
      severity: coverageSeverity(score),
      next_action: coverageNextAction(stats, uniqueRegistered.length)
    };
  }).sort((a, b) => a.coverage_score - b.coverage_score || a.label.localeCompare(b.label, 'ar'));
  const activeEvents = events.filter((event) => event.status !== 'ended').length;
  const nationalCoverage = nationalCoverageSummary(regions, activeEvents);
  const priorityQueue = regions.slice(0, 10).map((region) => ({
    key: region.key,
    label: region.label,
    coverage_score: region.coverage_score,
    reason: region.active ? 'تحتاج عمقًا أكبر في المدن المستهدفة' : 'لا توجد فعاليات قادمة/جارية في المنطقة',
    next_action: region.next_action
  }));
  const report = {
    generated_at: buildAt,
    platform: platformName,
    canonical_domain: platformDomain,
    intent: 'eventlive-saudi-region-coverage',
    totals: {
      regions: regions.length,
      weak_regions: regions.filter((region) => region.severity !== 'healthy').length,
      active_regions: regions.filter((region) => region.active > 0).length,
      uncovered_regions: regions.filter((region) => region.total === 0).length,
      zero_active_regions: nationalCoverage.zero_active_regions,
      active_target_cities: nationalCoverage.active_target_cities,
      target_cities: nationalCoverage.target_cities,
      events: events.length,
      active_events: activeEvents,
      ended_events: events.length - activeEvents
    },
    national_coverage: nationalCoverage,
    regions,
    priority_queue: priorityQueue,
    links: {
      events: absoluteUrl('events.json'),
      source_coverage_gaps: absoluteUrl('source-coverage-gaps.json')
    },
    operating_rule: 'Region coverage is generated from the current public event catalog on every build.'
  };
  writeJson('regions.json', report);
  const canonical = absoluteUrl('regions.html');
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  ${baseHead({ title: `تغطية مناطق المملكة | ${platformName}`, description: 'لوحة EventLive لتغطية مناطق المملكة الثلاث عشرة بالفعاليات القادمة والمنتهية ومصادر الجلب.', canonical, noindex: true })}
  ${operationalPageCss()}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'WebPage', inLanguage: 'ar-SA', name: 'تغطية مناطق المملكة', url: canonical, isPartOf: { '@type': 'WebSite', name: platformName, url: siteUrl }, dateModified: buildAt })}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'Dataset', name: 'EventLive Saudi regions coverage', url: absoluteUrl('regions.json'), creator: { '@type': 'Organization', name: platformName }, dateModified: buildAt, variableMeasured: ['regions', 'events', 'active_events', 'ended_events'] })}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'ItemList', numberOfItems: regions.length, itemListElement: regions.map((region, index) => ({ '@type': 'ListItem', position: index + 1, name: region.label, url: canonical, description: region.next_action })) })}
</head>
<body>
${header('./')}
<main>
  <section class="hero"><div class="wrap"><span class="eyebrow"><span class="live-dot"></span>تغطية وطنية</span><h1>تغطية مناطق المملكة</h1><p class="lead">قياس عملي لتوزيع فعاليات EventLive على مناطق السعودية. الهدف أن لا يبقى الحضور محصورًا في المدن الكبرى فقط.</p><div class="signal-strip"><div class="signal"><span>درجة التغطية</span><b>${nationalCoverage.score}/100</b></div><div class="signal"><span>مناطق نشطة</span><b>${report.totals.active_regions}/13</b></div><div class="signal"><span>مدن مستهدفة نشطة</span><b>${nationalCoverage.active_target_cities}/${nationalCoverage.target_cities}</b></div><div class="signal"><span>حصة الرياض</span><b>${Math.round(nationalCoverage.riyadh_active_share * 100)}%</b></div></div></div></section>
  <section class="section"><div class="wrap"><h2>طابور المناطق</h2><div class="priority">${priorityQueue.map((item) => `<article class="priority-row"><div class="score">${item.coverage_score}</div><div><b>${escapeHtml(item.label)}</b><p class="muted">${escapeHtml(item.reason)}</p><p>${escapeHtml(item.next_action)}</p></div></article>`).join('')}</div></div></section>
  <section class="section"><div class="wrap"><h2>كل المناطق</h2>${operationalTable(['المنطقة', 'الكل', 'نشطة', 'منتهية', 'جداول حية', 'صور', 'أغلفة', 'الدرجة', 'الإجراء'], regions, (row) => `<tr><th>${escapeHtml(row.label)}<br><span class="${row.severity}">${row.severity}</span></th>${metricCells(row)}<td>${escapeHtml(row.next_action)}</td></tr>`)}</div></section>
  <section class="section"><div class="wrap"><article class="readiness"><h2>ملف البيانات</h2><p>يمكن قراءة تغطية المناطق آليًا من <a href="./regions.json">regions.json</a>.</p></article></div></section>
</main>
${footer('./')}
</body>
</html>`;
  writeText(path.join(distDir, 'regions.html'), html);
}

function daysSince(value = '') {
  const date = dateValue(value);
  if (!date) return null;
  return Math.max(0, Math.floor((Date.now() - date.getTime()) / 86400000));
}

function eventEvidenceGaps(event = {}) {
  const gaps = [];
  if (!event.source_url && !event.evidence_url) gaps.push('مصدر أو رابط دليل غير مكتمل');
  if (!/published|reviewed|approved/i.test(String(event.approval_status || ''))) gaps.push('الاعتماد النهائي غير مكتمل');
  if (!event.live_schedule_ready) gaps.push(event.attendance_window_ready ? 'الجدول التفصيلي لم يفعل بعد' : 'الجدول الحي لم يفعل بعد');
  if (!Number(event.sessions_count || 0) && !event.attendance_window_ready) gaps.push('لا توجد نافذة حضور أو جلسات مفصلة');
  if (!event.image_url) gaps.push('الصورة أو الغلاف غير جاهز');
  return gaps;
}

function eventFreshness(event = {}) {
  const days = daysSince(event.updated_at || event.starts_at);
  if (days === null) return { key: 'unknown', label: 'غير معروف', days: null, score: 0 };
  if (days <= 7) return { key: 'fresh', label: 'محدث خلال أسبوع', days, score: 15 };
  if (days <= 30) return { key: 'recent', label: 'محدث خلال شهر', days, score: 10 };
  if (days <= 120) return { key: 'aging', label: 'يحتاج متابعة', days, score: 5 };
  return { key: 'stale', label: 'قديم ويحتاج إعادة فحص', days, score: 0 };
}

function eventTrust(event = {}) {
  const freshness = eventFreshness(event);
  let score = 0;
  if (/approved|official|partner|venue/i.test(String(event.source_confidence || event.source_label || ''))) score += 30;
  if (event.source_url || event.evidence_url) score += 20;
  if (/published|reviewed|approved/i.test(String(event.approval_status || ''))) score += 15;
  if (event.live_schedule_ready) score += 15;
  if (Number(event.sessions_count || 0) > 0) score += 10;
  if (!event.generated_image && /\/assets\/event-images\//.test(event.image_url || '')) score += 5;
  score += freshness.score;
  score = Math.min(100, score);
  if (score >= 82) return { key: 'trusted', label: 'ثقة عالية', score, freshness };
  if (score >= 58) return { key: 'review', label: 'قابل للنشر مع مراجعة', score, freshness };
  return { key: 'evidence-needed', label: 'يحتاج دليلًا أقوى', score, freshness };
}

function eventReadiness(event = {}) {
  const gaps = eventEvidenceGaps(event);
  const missingSource = gaps.some((gap) => /مصدر|دليل/.test(gap));
  const missingApproval = gaps.some((gap) => /اعتماد/.test(gap));
  let stage = { key: 'needs-program', label: 'يحتاج برنامجًا أو جلسات', rank: 4 };
  if (event.live_schedule_ready) stage = { key: 'live-ready', label: 'جاهز للزوار', rank: 0 };
  else if (missingApproval) stage = { key: 'needs-approval', label: 'يحتاج اعتمادًا', rank: 1 };
  else if (missingSource) stage = { key: 'needs-source', label: 'يحتاج مصدرًا', rank: 2 };
  else if (event.attendance_window_ready) stage = { key: 'basic-window', label: 'نافذة حضور أساسية', rank: 3 };
  const trust = eventTrust(event);
  const readinessScore = Math.min(100, Math.round((trust.score * 0.55) + (event.live_schedule_ready ? 30 : 0) + (Number(event.sessions_count || 0) ? 10 : 0) + (!event.generated_image ? 5 : 0)));
  return {
    stage,
    trust,
    evidence_gaps: gaps,
    activation_blockers: gaps.filter((gap) => /مصدر|اعتماد|جدول|جلسات/.test(gap)),
    readiness_score: readinessScore,
    action: event.live_schedule_ready
      ? { label: 'فتح الجدول الحي', url: event.detail_url || './events.html' }
      : { label: 'فتح بطاقة الفعالية', url: event.detail_url || './events.html' }
  };
}

function operationsEventRow(event = {}) {
  const readiness = eventReadiness(event);
  return {
    id: event.id,
    title: event.title,
    organizer: event.organizer,
    city: event.city_label || cityLabel(event.city),
    venue: event.venue,
    category: event.category_label || event.category,
    starts_at: event.starts_at,
    ends_at: event.ends_at,
    updated_at: event.updated_at,
    status: event.status,
    status_label: event.status_label,
    live_schedule_ready: Boolean(event.live_schedule_ready),
    attendance_window_ready: Boolean(event.attendance_window_ready),
    attendance_window: event.attendance_window || null,
    schedule_quality: event.schedule_quality || 'missing',
    sessions_count: Number(event.sessions_count || 0),
    detail_url: event.detail_url,
    live_url: event.detail_url || './events.html',
    calendar_url: event.ics_url,
    source_label: event.source_label,
    source_url: event.source_url,
    evidence_url: event.evidence_url,
    source_confidence: event.source_confidence,
    source_confidence_label: /approved|official/i.test(String(event.source_confidence || '')) ? 'مصدر معتمد' : 'مصدر يحتاج متابعة',
    approval_status: event.approval_status,
    approval_status_label: event.approval_status_label,
    published_by: event.published_by,
    trust: readiness.trust,
    trust_score: readiness.trust.score,
    trust_label: readiness.trust.label,
    evidence_gaps: readiness.evidence_gaps,
    activation_blockers: readiness.activation_blockers,
    stage: readiness.stage,
    action: readiness.action,
    readiness_score: readiness.readiness_score
  };
}

function sourceNeedForEvent(event = {}, readiness = eventReadiness(event)) {
  if (!event.source_url && !event.evidence_url) {
    return {
      key: 'source-evidence',
      label: 'تثبيت رابط المصدر',
      required_source: 'رابط رسمي أو دليل مصدر محفوظ',
      automation_policy: 'لا ينشر آليًا حتى يوجد رابط دليل قابل للفحص.',
      gate: 'source-evidence'
    };
  }
  if (!/published|reviewed|approved/i.test(String(event.approval_status || ''))) {
    return {
      key: 'organizer-approval',
      label: 'اعتماد الجهة المنظمة',
      required_source: 'اعتماد منظم أو مصدر رسمي يؤكد البيانات',
      automation_policy: 'يبقى مرشحًا حتى يمر اعتماد النشر.',
      gate: 'approval-status'
    };
  }
  if (!Number(event.sessions_count || 0) && !event.attendance_window_ready) {
    return {
      key: 'program-file',
      label: 'جمع ملف البرنامج',
      required_source: 'جدول جلسات، ملف برنامج، أو رابط أجندة رسمي',
      automation_policy: 'استخرج الجلسات آليًا بعد حفظ المصدر الخام، ثم مررها على التحقق.',
      gate: 'schema-validation'
    };
  }
  if (!event.live_schedule_ready) {
    return {
      key: 'live-schedule',
      label: event.attendance_window_ready ? 'إضافة الجدول التفصيلي' : 'تفعيل الجدول الحي',
      required_source: event.attendance_window_ready ? 'قائمة الفقرات والجلسات فوق نافذة الحضور الأساسية' : 'قائمة فقرات أو جلسات بتوقيت ومكان واضح',
      automation_policy: event.attendance_window_ready ? 'تبقى الفعالية قابلة للاستخدام للزائر، وتُرقى تلقائيًا عند ظهور البرنامج التفصيلي.' : 'يمكن تفعيلها آليًا بعد اكتمال الجلسات والوقت.',
      gate: 'live-ready'
    };
  }
  return {
    key: 'monitor-official',
    label: 'مراقبة المصدر',
    required_source: 'المصدر الحالي كافٍ، وتستمر المزامنة الدورية.',
    automation_policy: 'راقب المصدر للتحديثات والصور وتغييرات الوقت.',
    gate: 'periodic-sync'
  };
}

function sourceRequestUrl(event = {}, sourceNeed = sourceNeedForEvent(event)) {
  const subject = `مصدر فعالية عبر EventLive: ${event.title || ''}`;
  const body = [
    'مرحباً EventLive،',
    '',
    `أرغب في تزويدكم بمصدر لهذه الفعالية: ${event.title || ''}`,
    `المدينة: ${event.city_label || cityLabel(event.city)}`,
    `المكان: ${event.venue || ''}`,
    `المطلوب: ${sourceNeed.required_source}`,
    '',
    'رابط المصدر أو المرفق:',
    'اسم الجهة المالكة للمصدر:',
    'هل المصدر رسمي أو قابل للتحقق؟',
    'ملاحظات:'
  ].join('\n');
  return `mailto:hello@eventme.live?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function sourceEventRow(event = {}) {
  const readiness = eventReadiness(event);
  const sourceNeed = sourceNeedForEvent(event, readiness);
  return {
    id: event.id,
    title: event.title,
    organizer: event.organizer,
    city: event.city_label || cityLabel(event.city),
    venue: event.venue,
    category: event.category_label || event.category,
    starts_at: event.starts_at,
    ends_at: event.ends_at,
    updated_at: event.updated_at,
    status: event.status,
    status_label: event.status_label,
    attendance_window_ready: Boolean(event.attendance_window_ready),
    attendance_window: event.attendance_window || null,
    schedule_quality: event.schedule_quality || 'missing',
    detail_url: event.detail_url,
    live_url: event.live_schedule_ready ? event.detail_url : '',
    source_label: event.source_label,
    source_url: event.source_url,
    evidence_url: event.evidence_url,
    source_confidence: event.source_confidence,
    source_confidence_label: /approved|official/i.test(String(event.source_confidence || event.source_label || '')) ? 'مصدر معتمد' : 'مصدر يحتاج متابعة',
    approval_status: event.approval_status,
    approval_status_label: event.approval_status_label,
    readiness_stage: readiness.stage,
    readiness_score: readiness.readiness_score,
    trust_score: readiness.trust.score,
    trust_label: readiness.trust.label,
    source_need: sourceNeed,
    evidence_gaps: readiness.evidence_gaps,
    automation_ready: readiness.stage.key === 'live-ready' && readiness.trust.key === 'trusted',
    request_url: sourceRequestUrl(event, sourceNeed)
  };
}

function writePublicSourcesPage(events) {
  const rows = events
    .map(sourceEventRow)
    .sort((a, b) => a.readiness_stage.rank - b.readiness_stage.rank || b.trust_score - a.trust_score);
  const report = {
    generated_at: buildAt,
    platform: platformName,
    canonical_domain: platformDomain,
    intent: 'eventlive-source-acquisition-pipeline',
    automation_boundary: {
      discover: 'اكتشاف المصادر العامة أو المرسلة من المنظمين مسموح كمرحلة أولى.',
      preserve: 'يجب حفظ رابط أو وصف المصدر قبل أي استخراج.',
      extract: 'الاستخراج الآلي مسموح بعد حفظ المصدر الخام.',
      publish: 'النشر العام يتطلب تحقق المخطط ومصدرًا رسميًا أو دليلًا قابلًا للفحص.'
    },
    totals: {
      events: events.length,
      needs_source_evidence: rows.filter((row) => row.source_need.key === 'source-evidence').length,
      needs_program_file: rows.filter((row) => row.source_need.key === 'program-file').length,
      needs_detailed_schedule: rows.filter((row) => row.source_need.key === 'live-schedule').length,
      attendance_windows: rows.filter((row) => row.attendance_window_ready).length,
      needs_organizer_approval: rows.filter((row) => row.source_need.key === 'organizer-approval').length,
      activation_ready: rows.filter((row) => row.automation_ready).length,
      monitor_official: rows.filter((row) => row.source_need.key === 'monitor-official').length
    },
    events: rows
  };
  writeJson('sources.json', report);
  const canonical = absoluteUrl('sources.html');
  const html = `<!doctype html><html lang="ar" dir="rtl"><head>
  ${baseHead({
    title: `مصادر الفعاليات | ${platformName}`,
    description: 'لوحة مصادر EventLive العامة تعرض حالة المصدر والدليل والبرنامج لكل فعالية في الكتالوج، وتتجدد مع كل بناء من eventme.live.',
    canonical
  })}
  <link rel="alternate" type="application/json" href="./sources.json" />
  ${pageCss}
  ${operationalPageCss()}
  ${jsonLd({
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: 'EventLive Source Acquisition Pipeline',
    description: 'مسار توريد مصادر EventLive يوضح المصدر المطلوب وسياسة الأتمتة وبوابة الاعتماد قبل تحويل الفعاليات إلى جداول حية.',
    inLanguage: 'ar-SA',
    url: absoluteUrl('sources.json'),
    dateModified: buildAt,
    creator: { '@type': 'Organization', name: platformName, url: siteUrl }
  })}
</head><body>
${header('./')}
<main>
  <section class="hero"><div class="wrap"><span class="eyebrow"><span class="live-dot"></span>مصادر وثقة</span><h1>مصادر الفعاليات</h1><p class="lead">هذه اللوحة تقرأ الكتالوج الحالي مباشرة وتوضح أين نثق بالمصدر، وأين نحتاج برنامجًا أو اعتمادًا إضافيًا قبل الجدول الحي.</p><div class="signal-strip"><div class="signal"><span>الفعاليات</span><b>${report.totals.events}</b></div><div class="signal"><span>نوافذ حضور</span><b>${report.totals.attendance_windows}</b></div><div class="signal"><span>تحتاج تفاصيل</span><b>${report.totals.needs_detailed_schedule}</b></div><div class="signal"><span>مراقبة دورية</span><b>${report.totals.monitor_official}</b></div></div></div></section>
  <section class="section"><div class="wrap"><article class="activation-card"><h2>حدود النشر الآلي</h2><p>نكتشف ونحفظ ونستخرج، لكن لا ننشر بطاقة عامة بلا مصدر أو دليل قابل للفحص. عندما يكتمل البرنامج والجلسات يصبح الحدث أقرب إلى قيمة EventLive الأساسية: الحضور الحي في وقت الفعالية.</p><div class="activation-actions"><a class="cta" href="./sources.json">ملف المصادر JSON</a><a class="cta" href="./methodology.html">المنهجية</a></div></article></div></section>
  <section class="section"><div class="wrap"><h2>أولويات المصادر</h2>${operationalTable(['الفعالية', 'المدينة', 'المصدر', 'الحاجة', 'الثقة'], rows.slice(0, 80), (row) => `<tr><th><a href="${escapeHtml(row.detail_url)}">${escapeHtml(row.title)}</a><br><span class="muted">${escapeHtml(row.organizer || '')}</span></th><td>${escapeHtml(row.city)}</td><td>${escapeHtml(row.source_label || '')}</td><td>${escapeHtml(row.source_need.label)}</td><td>${row.trust_score}<br>${escapeHtml(row.trust_label)}</td></tr>`)}</div></section>
</main>
${footer('./')}
</body></html>`;
  writeText(path.join(distDir, 'sources.html'), html);
}

function liveUpdatePriority(level = '') {
  if (/room|change|cancel/i.test(level)) return { rank: 1, label: 'تغيير مهم' };
  if (/delay|time/i.test(level)) return { rank: 2, label: 'تنبيه وقت' };
  if (/traffic|arrival/i.test(level)) return { rank: 3, label: 'وصول' };
  return { rank: 4, label: 'معلومة' };
}

function liveUpdateLevelLabel(level = '') {
  if (/room|change/i.test(level)) return 'تغيير قاعة';
  if (/delay|time/i.test(level)) return 'تنبيه وقت';
  if (/traffic|arrival/i.test(level)) return 'وصول';
  if (/cancel/i.test(level)) return 'إلغاء أو تعديل';
  return 'تحديث';
}

function liveUpdateRows(events) {
  const rows = [];
  for (const event of events) {
    const updates = Array.isArray(event.live_updates) ? event.live_updates : [];
    for (const update of updates) {
      const session = update.session_id
        ? (event.sessions || []).find((item) => item.id === update.session_id)
        : null;
      rows.push({
        id: update.id || `${event.id}-update-${rows.length + 1}`,
        event_id: event.id,
        event_title: event.title,
        event_city: event.city_label || cityLabel(event.city),
        event_venue: event.venue,
        title: update.title || 'تحديث فعالية',
        message: update.message || '',
        level: update.level || 'info',
        level_label: liveUpdateLevelLabel(update.level),
        priority: liveUpdatePriority(update.level),
        priority_label: liveUpdatePriority(update.level).label,
        action: update.action || '',
        session_id: update.session_id || '',
        session_title: session?.title || session?.session_title || '',
        session_room: session?.room || session?.track || '',
        session_start_at: session?.starts_at || session?.start_at || '',
        effective_at: update.effective_at || update.updated_at || buildAt,
        updated_at: update.updated_at || buildAt,
        source_label: update.source_label || event.source_label || '',
        verified_by: update.verified_by || event.published_by || platformName,
        event_url: event.detail_url || './events.html',
        detail_url: event.detail_url || './events.html',
        directions_url: event.directions_url || ''
      });
    }
  }
  return rows.sort((a, b) => a.priority.rank - b.priority.rank || (dateValue(b.updated_at)?.getTime() || 0) - (dateValue(a.updated_at)?.getTime() || 0));
}

function liveUpdatesPayload(events) {
  const rows = liveUpdateRows(events);
  return {
    generated_at: buildAt,
    platform: platformName,
    canonical_domain: platformDomain,
    intent: 'eventlive-live-updates-center',
    totals: {
      updates: rows.length,
      linked_to_sessions: rows.filter((row) => row.session_id).length,
      urgent: rows.filter((row) => row.priority.rank <= 2).length,
      arrival: rows.filter((row) => row.action === 'arrival' || row.level === 'traffic').length,
      catalog_events_with_updates: events.filter((event) => Number(event.live_updates_count || 0) > 0 || (Array.isArray(event.live_updates) && event.live_updates.length > 0)).length
    },
    focus: rows[0] || null,
    updates: rows
  };
}

function writeLiveUpdatesPage(events) {
  const report = liveUpdatesPayload(events);
  const rows = report.updates;
  writeJson('updates.json', report);
  const canonical = absoluteUrl('updates.html');
  const empty = '<article class="activation-card"><h2>لا توجد تحديثات حية الآن</h2><p>عند وصول تحديث من منظم أو مصدر موثوق سيظهر هنا مع الفعالية والجلسة المرتبطة.</p></article>';
  const cards = rows.length ? rows.map((row) => `<article class="activation-card"><span class="chip">${escapeHtml(row.level_label)}</span><h2>${escapeHtml(row.title)}</h2><p>${escapeHtml(row.message)}</p><p class="muted">${escapeHtml(row.event_title)} · ${escapeHtml(row.event_city)} · ${formatDate(row.updated_at)}</p><div class="activation-actions"><a class="cta" href="${escapeHtml(row.detail_url)}">فتح الفعالية</a>${row.directions_url ? `<a class="cta" href="${escapeHtml(safeHref(row.directions_url))}">الاتجاهات</a>` : ''}</div></article>`).join('') : empty;
  const html = `<!doctype html><html lang="ar" dir="rtl"><head>
  ${baseHead({
    title: `التحديثات الحية | ${platformName}`,
    description: 'مركز تحديثات EventLive الحية للتغييرات المهمة أثناء الفعاليات: الوصول، تغيير القاعات، التنبيهات، والتحديثات المرتبطة بالجلسات.',
    canonical
  })}
  <link rel="alternate" type="application/json" href="./updates.json" />
  ${pageCss}
  ${jsonLd({
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    inLanguage: 'ar-SA',
    name: `${platformName} | التحديثات الحية`,
    description: 'مركز تحديثات EventLive الحية للتغييرات المهمة أثناء الفعاليات.',
    url: canonical,
    dateModified: buildAt,
    isPartOf: { '@type': 'WebSite', name: platformName, url: siteUrl }
  })}
</head><body>
${header('./')}
<main>
  <section class="hero"><div class="wrap"><span class="eyebrow"><span class="live-dot"></span>يتغير الآن</span><h1>التحديثات الحية</h1><p class="lead">تنبيهات وصول وقاعات وتغييرات مهمة تظهر في وقت الفعالية أو قبلها، مرتبطة بالحدث والجلسة كلما توفرت البيانات.</p><div class="signal-strip"><div class="signal"><span>تحديثات</span><b>${report.totals.updates}</b></div><div class="signal"><span>مرتبطة بجلسات</span><b>${report.totals.linked_to_sessions}</b></div><div class="signal"><span>مهمة</span><b>${report.totals.urgent}</b></div><div class="signal"><span>فعاليات لديها تحديثات</span><b>${report.totals.catalog_events_with_updates}</b></div></div></div></section>
  <section class="section"><div class="wrap"><div class="grid">${cards}</div></div></section>
  <section class="section"><div class="wrap"><article class="activation-card"><h2>ملف التحديثات</h2><p>يُعاد توليد هذا الملف مع كل بناء حتى لا تبقى التحديثات منفصلة عن كتالوج الفعاليات.</p><div class="activation-actions"><a class="cta" href="./updates.json">ملف التحديثات JSON</a><a class="cta" href="./today.html">وضع الحضور</a></div></article></div></section>
</main>
${footer('./')}
</body></html>`;
  writeText(path.join(distDir, 'updates.html'), html);
}

function writeAboutPage(events) {
  const canonical = absoluteUrl('about.html');
  const active = events.filter((event) => event.status !== 'ended').length;
  const liveReady = events.filter((event) => event.live_schedule_ready).length;
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  ${baseHead({
    title: 'عن EventLive | مرجع فعاليات السعودية الحي',
    description: 'تعرف على EventLive، مرجع فعاليات السعودية الحي الذي يجمع المواعيد والمدن والمواقع والجداول من مصادر قابلة للفحص ويتجدد دوريًا.',
    canonical
  })}
  ${pageCss}
  ${jsonLd({
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    inLanguage: 'ar-SA',
    name: 'عن EventLive',
    description: 'مرجع حي لفعاليات السعودية يركز على ما يحدث الآن وما يبدأ لاحقًا ومعلومات الحضور الموثقة.',
    url: canonical,
    mainEntity: { '@id': `${siteUrl}/#organization` },
    isPartOf: { '@id': `${siteUrl}/#website` },
    dateModified: buildAt
  })}
  ${platformOrganizationJsonLd()}
</head>
<body>
${header('./')}
<main>
  <nav class="breadcrumbs wrap" aria-label="مسار التنقل"><a href="./">EventLive</a><span>/</span><strong>عن المنصة</strong></nav>
  <section class="hero"><div class="wrap"><span class="eyebrow"><span class="live-dot"></span>مرجع حضور حي</span><h1>عن EventLive</h1><p class="lead">نبني مرجعًا سعوديًا يساعد الزائر قبل الفعالية وأثناءها: متى تبدأ، ماذا يحدث الآن، ما التالي، أين المكان، وما المصدر الذي يمكن الرجوع إليه.</p><div class="signal-strip"><div class="signal"><span>فعاليات عامة</span><b>${events.length}</b></div><div class="signal"><span>قادمة أو جارية</span><b>${active}</b></div><div class="signal"><span>جداول حية</span><b>${liveReady}</b></div><div class="signal"><span>دورة التحديث</span><b>كل 6 ساعات</b></div></div></div></section>
  <section class="section"><div class="wrap grid">
    <article class="activation-card"><h2>القيمة التي نقدمها</h2><p>EventLive ليس سوق تذاكر ولا قائمة روابط. القيمة الأساسية هي حقيقة الحضور في الوقت المناسب: العد التنازلي، حالة الفعالية، الجلسات، المكان، الاتجاهات، ورابط المصدر.</p></article>
    <article class="activation-card"><h2>كيف نحافظ على الثقة</h2><p>كل فعالية عامة تحمل مصدرًا أو دليلًا قابلًا للفحص. مصادر الاكتشاف لا تتحول تلقائيًا إلى حقائق منشورة، والتفاصيل غير المعروفة لا تعرض على أنها مؤكدة.</p></article>
    <article class="activation-card"><h2>كيف تتجدد البيانات</h2><p>تعمل دورة آلية كل ست ساعات لجمع التغييرات، منع التكرار، التحقق من الوقت والمدينة، إعادة بناء العربية والإنجليزية، ثم نشر الموقع بعد عبور اختبارات الجودة.</p></article>
    <article class="activation-card"><h2>الجهة المشغلة والتواصل</h2><p>تشغّل إلكسار منصة إيفنت لايف. للتواصل أو تزويدنا ببرنامج فعالية رسمي: <a href="mailto:hello@eventme.live">hello@eventme.live</a>.</p></article>
  </div></section>
  <section class="section"><div class="wrap"><article class="readiness"><h2>ابدأ من احتياجك</h2><p>تصفح الفعاليات، ابدأ من مدينتك، أو أرسل برنامج فعالية رسميًا ليظهر للحضور بصفحة وجدول حي.</p><div class="activation-actions"><a class="cta" href="./events.html">تصفح الفعاليات</a><a class="cta" href="./cities.html">اختر المدينة</a><a class="cta" href="./organizers.html">للمنظمين</a><a class="cta" href="./guides.html">الأدلة</a></div></article></div></section>
</main>
${footer('./')}
</body>
</html>`;
  writeText(path.join(distDir, 'about.html'), html);
}

function writeReadinessPage(events) {
  const rows = events.map(operationsEventRow).sort((a, b) => a.stage.rank - b.stage.rank || b.readiness_score - a.readiness_score);
  const stages = rows.reduce((acc, row) => {
    acc[row.stage.key] = (acc[row.stage.key] || 0) + 1;
    return acc;
  }, {});
  const report = {
    generated_at: buildAt,
    platform: platformName,
    canonical_domain: platformDomain,
    intent: 'eventlive-operational-readiness',
    totals: {
      events: events.length,
      live_ready: rows.filter((row) => row.live_schedule_ready).length,
      attendance_windows: rows.filter((row) => row.attendance_window_ready).length,
      basic_windows: rows.filter((row) => row.schedule_quality === 'basic-window').length,
      ready_to_activate: rows.filter((row) => row.status !== 'ended' && row.live_schedule_ready).length,
      needs_source: rows.filter((row) => row.stage.key === 'needs-source').length,
      needs_approval: rows.filter((row) => row.stage.key === 'needs-approval').length,
      basic_window_stage: rows.filter((row) => row.stage.key === 'basic-window').length,
      needs_program: rows.filter((row) => row.stage.key === 'needs-program').length,
      needs_work: rows.filter((row) => row.stage.key !== 'live-ready').length
    },
    stages,
    events: rows,
    links: {
      events: absoluteUrl('events.json'),
      trust: absoluteUrl('trust.json'),
      source_coverage_gaps: absoluteUrl('source-coverage-gaps.json')
    }
  };
  writeJson('readiness.json', report);
  const canonical = absoluteUrl('readiness.html');
  const stageRows = [
    ['جاهزة للزوار', report.totals.live_ready],
    ['نوافذ حضور', report.totals.attendance_windows],
    ['نوافذ أساسية', report.totals.basic_windows],
    ['جاهزة للتفعيل الآن', report.totals.ready_to_activate],
    ['تحتاج مصدرًا', report.totals.needs_source],
    ['تحتاج اعتمادًا', report.totals.needs_approval],
    ['تحتاج برنامجًا', report.totals.needs_program]
  ];
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  ${baseHead({ title: `جاهزية التشغيل | ${platformName}`, description: 'لوحة EventLive لقياس جاهزية الفعاليات للنشر الحي: المصدر، الاعتماد، الجلسات، الصور، ودرجة الثقة.', canonical, noindex: true })}
  ${operationalPageCss()}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'WebPage', inLanguage: 'ar-SA', name: 'جاهزية التشغيل', url: canonical, isPartOf: { '@type': 'WebSite', name: platformName, url: siteUrl }, dateModified: buildAt })}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'Dataset', name: 'EventLive operational readiness', url: absoluteUrl('readiness.json'), creator: { '@type': 'Organization', name: platformName }, dateModified: buildAt, variableMeasured: Object.keys(report.totals) })}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'ItemList', numberOfItems: rows.length, itemListElement: rows.slice(0, 50).map((row, index) => ({ '@type': 'ListItem', position: index + 1, name: row.title, url: absoluteUrl(String(row.detail_url || 'events.html').replace(/^\.\//, '')), description: row.stage.label })) })}
</head>
<body>
${header('./')}
<main>
  <section class="hero"><div class="wrap"><span class="eyebrow"><span class="live-dot"></span>بوابة تشغيل</span><h1>جاهزية التشغيل</h1><p class="lead">قياس محدث مع كل build يوضح أي فعاليات جاهزة للحضور الحي وأيها يحتاج مصدرًا أو اعتمادًا أو برنامج جلسات قبل أن يصبح مرجعًا كاملًا للزائر.</p><div class="signal-strip"><div class="signal"><span>فعاليات محللة</span><b>${report.totals.events}</b></div><div class="signal"><span>جداول حية</span><b>${report.totals.live_ready}</b></div><div class="signal"><span>نوافذ حضور</span><b>${report.totals.attendance_windows}</b></div><div class="signal"><span>تحتاج عملًا</span><b>${report.totals.needs_work}</b></div></div></div></section>
  <section class="section"><div class="wrap grid">${stageRows.map(([label, count]) => `<article class="activation-card"><h2>${escapeHtml(label)}</h2><p class="decision-score">${count}</p></article>`).join('')}</div></section>
  <section class="section"><div class="wrap"><h2>أولويات التشغيل</h2>${operationalTable(['الفعالية', 'الحالة', 'الثقة', 'الجلسات', 'الإجراء'], rows.slice(0, 40), (row) => `<tr><th>${escapeHtml(row.title)}<br><span class="muted">${escapeHtml(row.city)} · ${escapeHtml(row.source_label || '')}</span></th><td>${escapeHtml(row.stage.label)}</td><td>${row.trust_score}</td><td>${row.sessions_count}</td><td>${escapeHtml(row.activation_blockers[0] || row.action.label)}</td></tr>`)}</div></section>
  <section class="section"><div class="wrap"><article class="readiness"><h2>ملف البيانات</h2><p>يمكن قراءة جاهزية التشغيل آليًا من <a href="./readiness.json">readiness.json</a>.</p></article></div></section>
</main>
${footer('./')}
</body>
</html>`;
  writeText(path.join(distDir, 'readiness.html'), html);
}

function writeCompliancePolicyPages() {
  const pages = [
    {
      file: 'privacy.html',
      title: 'سياسة الخصوصية',
      description: 'سياسة EventLive لقياس الاستخدام وحماية بيانات الزوار والمنظمين على eventme.live.',
      sections: [
        ['ما الذي نجمعه؟', 'نقيس استخدام الموقع بأداة Umami التي نستضيفها، دون ملفات تعريف ارتباط: الصفحات المفتوحة وضغط أزرار مثل البحث أو وضع الحضور. التصفح لا يحتاج إلى حساب.'],
        ['ما يبقى على جهازك', 'الفعاليات التي تحفظها واختيار المظهر ومسودة نموذج إضافة فعالية تُحفظ في متصفحك، ويمكنك حذفها بمسح بيانات الموقع من المتصفح.'],
        ['بيانات المنظم', 'عندما يتواصل منظم أو يطلب إضافة فعالية، نستخدم معلومات التواصل والفعالية لغرض التحقق والنشر والتواصل التشغيلي فقط.'],
        ['خدمات خارجية', 'قد يسجل مزود الاستضافة ومزودو الخطوط والصور بيانات تقنية مثل عنوان IP. روابط المصادر والخرائط والتذاكر تنقلك إلى مواقع لها سياساتها الخاصة.'],
        ['حقوقك والتواصل', 'تشغّل إلكسار منصة إيفنت لايف. يمكنك أن تسأل عما أرسلته إلينا من بيانات، أو تطلب تصحيحه أو حذفه، بمراسلة hello@eventme.live.']
      ]
    },
    {
      file: 'terms.html',
      title: 'شروط الاستخدام',
      description: 'شروط استخدام EventLive كموقع مرجعي للفعاليات الحية في السعودية.',
      sections: [
        ['طبيعة الخدمة', 'EventLive مرجع تنظيمي ومعلوماتي للفعاليات، وليس بديلا عن شروط الجهة المنظمة أو منصة التذاكر أو المصدر الرسمي.'],
        ['دقة المعلومات', 'نربط الفعالية بمصدرها قدر الإمكان ونحدث البيانات دوريًا، لكن قد تتغير المواعيد والقاعات من الجهة المنظمة. يعتمد المستخدم على المصدر الرسمي عند الحضور أو الحجز.'],
        ['الاستخدام المقبول', 'لا يجوز إساءة استخدام البيانات، أو محاولة الوصول لصفحات المالك، أو إعادة نشر بيانات المصدر بشكل يخالف حقوق الجهة الأصلية.'],
        ['التحديثات', 'قد تتغير هذه الشروط مع تطور المنصة، ويعد تاريخ البناء الظاهر في التذييل مرجعًا لآخر نسخة منشورة.']
      ]
    },
    {
      file: 'source-rights.html',
      title: 'حقوق وسياسة المصادر',
      description: 'منهج EventLive في جلب الفعاليات من المصادر الرسمية وشبه الرسمية دون تجاوز الحماية أو النشر من مصادر اكتشافية.',
      sections: [
        ['مصادر موثوقة', 'ننشر من مصادر رسمية أو مصادر عامة موثوقة عندما تتوفر بيانات كافية: العنوان، التاريخ، المدينة أو المكان، ورابط المصدر.'],
        ['مصادر اكتشافية', 'منصات الاكتشاف أو المحتوى ذاتي النشر تستخدم كإشارة بحث فقط، ولا تنشر تلقائيًا كفعالية مؤكدة.'],
        ['المصادر المحمية', 'لا نتجاوز حماية bot أو الجدران الخاصة أو البيانات التي تتطلب شراكة. هذه المصادر تصنف للشراكة أو المراجعة التشغيلية.'],
        ['الصور والوسائط', 'نحاول استخدام صور المصدر عند توفرها بشكل عام ومناسب، وإلا نستخدم غلافًا مولدًا يحافظ على جودة البطاقة دون ادعاء ملكية صورة غير متاحة.'],
        ['التصحيح والإزالة', 'يمكن للجهة المنظمة طلب تصحيح، تحديث، أو إزالة صفحة فعالية عبر البريد hello@eventme.live.']
      ]
    }
  ];

  for (const page of pages) {
    const canonical = absoluteUrl(page.file);
    const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  ${baseHead({ title: `${page.title} | ${platformName}`, description: page.description, canonical })}
  ${pageCss}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'WebPage', inLanguage: 'ar-SA', name: page.title, description: page.description, url: canonical, isPartOf: { '@type': 'WebSite', name: platformName, url: siteUrl }, dateModified: buildAt })}
</head>
<body>
${header('./')}
<main>
  <section class="hero"><div class="wrap"><span class="eyebrow"><span class="live-dot"></span>صفحة ثقة</span><h1>${escapeHtml(page.title)}</h1><p class="lead">${escapeHtml(page.description)}</p></div></section>
  <section class="section"><div class="wrap grid">${page.sections.map(([title, body]) => `<article class="activation-card"><h2>${escapeHtml(title)}</h2><p>${escapeHtml(body)}</p></article>`).join('')}</div></section>
</main>
${footer('./')}
</body>
</html>`;
    writeText(path.join(distDir, page.file), html);
  }
}

// The host serves dist/404.html at any depth, so every link is from the root.
function writeNotFoundPage() {
  writeText(path.join(distDir, '404.html'), `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex,follow" />
  <title>الصفحة غير موجودة | ${platformName}</title>
  <style>body{margin:0;min-height:100vh;display:grid;place-content:center;text-align:center;padding:24px;font-family:"IBM Plex Sans Arabic",Tahoma,sans-serif;background:#f7f5ef;color:#10231d;line-height:1.8}a{display:inline-block;margin:6px;padding:11px 18px;border-radius:8px;background:#0d6b52;color:#fff;font-weight:700;text-decoration:none}@media(prefers-color-scheme:dark){body{background:#0f1a17;color:#eef3f1}}</style>
</head>
<body>
  <main>
    <p><strong>${platformName}</strong></p>
    <h1>الصفحة غير موجودة</h1>
    <p>قد يكون الرابط قديمًا أو فيه خطأ.</p>
    <p><a href="/">العودة للرئيسية</a><a href="/events.html">كل الفعاليات</a></p>
    <p lang="en" dir="ltr">Page not found. <a href="/en/">English home</a></p>
  </main>
</body>
</html>`);
}

function writeTrustPage(events) {
  const rows = events.map(operationsEventRow).sort((a, b) => b.trust_score - a.trust_score || a.title.localeCompare(b.title, 'ar'));
  const sourceConfidence = rows.reduce((acc, row) => {
    const key = row.source_confidence || 'unknown';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
  const report = {
    generated_at: buildAt,
    platform: platformName,
    canonical_domain: platformDomain,
    intent: 'public-trust-and-source-evidence',
    totals: {
      events: events.length,
      trusted: rows.filter((row) => row.trust.key === 'trusted').length,
      review: rows.filter((row) => row.trust.key === 'review').length,
      evidence_needed: rows.filter((row) => row.trust.key === 'evidence-needed').length,
      approved_or_published: rows.filter((row) => /published|reviewed|approved/i.test(String(row.approval_status || ''))).length,
      live_schedule_ready: rows.filter((row) => row.live_schedule_ready).length,
      attendance_windows: rows.filter((row) => row.attendance_window_ready).length,
      basic_windows: rows.filter((row) => row.schedule_quality === 'basic-window').length,
      stale_or_missing_update: rows.filter((row) => ['unknown', 'stale'].includes(row.trust.freshness.key)).length,
      with_evidence_gaps: rows.filter((row) => row.evidence_gaps.length > 0).length
    },
    source_confidence: sourceConfidence,
    events: rows,
    links: {
      events: absoluteUrl('events.json'),
      methodology: absoluteUrl('methodology.html'),
      readiness: absoluteUrl('readiness.json')
    }
  };
  writeJson('trust.json', report);
  const canonical = absoluteUrl('trust.html');
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  ${baseHead({ title: `مركز الثقة | ${platformName}`, description: 'مركز ثقة EventLive يوضح مصدر كل فعالية ودرجة الثقة وفجوات الدليل والاعتماد قبل النشر أو التفعيل الحي.', canonical })}
  ${operationalPageCss()}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'WebPage', inLanguage: 'ar-SA', name: 'مركز الثقة', url: canonical, isPartOf: { '@type': 'WebSite', name: platformName, url: siteUrl }, dateModified: buildAt })}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'Dataset', name: 'EventLive source trust evidence', url: absoluteUrl('trust.json'), creator: { '@type': 'Organization', name: platformName }, dateModified: buildAt, variableMeasured: Object.keys(report.totals) })}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'ItemList', numberOfItems: rows.length, itemListElement: rows.slice(0, 50).map((row, index) => ({ '@type': 'ListItem', position: index + 1, name: row.title, url: absoluteUrl(String(row.detail_url || 'events.html').replace(/^\.\//, '')), description: row.trust_label })) })}
</head>
<body>
${header('./')}
<main>
  <section class="hero"><div class="wrap"><span class="eyebrow"><span class="live-dot"></span>ثقة ومصدر</span><h1>مركز الثقة</h1><p class="lead">كل فعالية في EventLive يجب أن تحمل مصدرًا واضحًا، حالة اعتماد، وأثرًا يمكن فحصه. هذه اللوحة تتجدد مع الكتالوج العام ولا تعتمد على لقطة قديمة.</p><div class="signal-strip"><div class="signal"><span>فعاليات محللة</span><b>${report.totals.events}</b></div><div class="signal"><span>ثقة عالية</span><b>${report.totals.trusted}</b></div><div class="signal"><span>تحتاج مراجعة</span><b>${report.totals.review}</b></div><div class="signal"><span>تحتاج دليلًا</span><b>${report.totals.evidence_needed}</b></div></div></div></section>
  <section class="section"><div class="wrap grid"><article class="activation-card"><h2>منشورة أو مراجعة</h2><p class="decision-score">${report.totals.approved_or_published}</p></article><article class="activation-card"><h2>جداول حية</h2><p class="decision-score">${report.totals.live_schedule_ready}</p></article><article class="activation-card"><h2>نوافذ حضور</h2><p class="decision-score">${report.totals.attendance_windows}</p></article><article class="activation-card"><h2>فجوات دليل</h2><p class="decision-score">${report.totals.with_evidence_gaps}</p></article></div></section>
  <section class="section"><div class="wrap"><h2>أعلى الفعاليات ثقة</h2>${operationalTable(['الفعالية', 'الثقة', 'المصدر', 'الاعتماد', 'فجوات الدليل'], rows.slice(0, 40), (row) => `<tr><th>${escapeHtml(row.title)}<br><span class="muted">${escapeHtml(row.city)}</span></th><td>${row.trust_score}<br>${escapeHtml(row.trust_label)}</td><td>${escapeHtml(row.source_label || '')}</td><td>${escapeHtml(row.approval_status_label || '')}</td><td>${escapeHtml(row.evidence_gaps[0] || 'لا توجد فجوة حرجة')}</td></tr>`)}</div></section>
  <section class="section"><div class="wrap"><article class="readiness"><h2>ملف البيانات</h2><p>يمكن قراءة مركز الثقة آليًا من <a href="./trust.json">trust.json</a>.</p></article></div></section>
</main>
${footer('./')}
</body>
</html>`;
  writeText(path.join(distDir, 'trust.html'), html);
}

function countBy(rows, key) {
  return rows.reduce((acc, row) => {
    const value = row?.[key] || 'غير مصنف';
    acc[value] = (acc[value] || 0) + 1;
    return acc;
  }, {});
}

function writeMethodologyPage(events) {
  const registry = readJson('data/source_registry.json', { sources: [] });
  const candidates = readJson('data/source_candidates.json', { candidates: [] });
  const sources = Array.isArray(registry.sources) ? registry.sources : [];
  const candidateRows = Array.isArray(candidates.candidates) ? candidates.candidates : [];
  const publicEvents = events.length;
  const upcoming = events.filter((event) => event.status !== 'ended').length;
  const ended = events.filter((event) => event.status === 'ended').length;
  const liveReady = events.filter((event) => event.live_schedule_ready).length;
  const officialSources = sources.filter((source) => /official|government|national/i.test(`${source.trust_level} ${source.source_type}`)).length;
  const discoveryOnly = sources.filter((source) => /discovery|candidate|monitor/i.test(`${source.intake_policy} ${source.fetch_method} ${source.trust_level}`)).length;
  const partnershipNeeded = sources.filter((source) => /partnership|api/i.test(`${source.intake_policy} ${source.fetch_method}`)).length;
  const canonical = absoluteUrl('methodology.html');
  const methodology = {
    generated_at: buildAt,
    platform: platformName,
    canonical_domain: platformDomain,
    public_events: publicEvents,
    upcoming_or_active: upcoming,
    ended_events: ended,
    live_ready_events: liveReady,
    registered_sources: sources.length,
    official_or_government_sources: officialSources,
    discovery_only_sources: discoveryOnly,
    partnership_needed_sources: partnershipNeeded,
    source_trust_levels: countBy(sources, 'trust_level'),
    intake_policies: countBy(sources, 'intake_policy'),
    candidate_publication_gates: countBy(candidateRows, 'publication_gate')
  };
  writeJson('methodology.json', methodology);

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  ${baseHead({
    title: `منهجية جمع ونشر الفعاليات | ${platformName}`,
    description: 'منهجية EventLive العلنية لجمع فعاليات السعودية: مصادر موثوقة، نشر آلي مضبوط، فصل مصادر الاكتشاف، حفظ الفعاليات المنتهية، وإثراء الصور والجدول الحي.',
    canonical
  })}
  ${pageCss}
  ${jsonLd({
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    inLanguage: 'ar-SA',
    name: 'منهجية جمع ونشر الفعاليات',
    url: canonical,
    isPartOf: { '@type': 'WebSite', name: platformName, url: siteUrl }
  })}
  ${jsonLd({
    '@context': 'https://schema.org',
    '@type': 'Article',
    inLanguage: 'ar-SA',
    headline: 'منهجية EventLive لجمع ونشر فعاليات السعودية',
    description: 'شرح علني لآلية EventLive في اختيار المصادر، الجلب الدوري، النشر الآلي، الحجب، التكرار، الصور، وحفظ الفعاليات المنتهية.',
    dateModified: buildAt,
    mainEntityOfPage: canonical,
    author: { '@type': 'Organization', name: platformName, url: siteUrl },
    publisher: { '@type': 'Organization', name: platformName, url: siteUrl }
  })}
  ${jsonLd({
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: 'EventLive methodology metrics',
    url: absoluteUrl('methodology.json'),
    creator: { '@type': 'Organization', name: platformName },
    dateModified: buildAt,
    variableMeasured: Object.keys(methodology).filter((key) => typeof methodology[key] === 'number')
  })}
  ${jsonLd({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: siteUrl },
      { '@type': 'ListItem', position: 2, name: 'المنهجية', item: canonical }
    ]
  })}
</head>
<body>
${header('./')}
<main>
  <nav class="breadcrumbs" aria-label="مسار الصفحة"><a href="./index.html">الرئيسية</a><span>/</span><strong>المنهجية</strong></nav>
  <section class="hero"><div class="wrap"><span class="eyebrow"><span class="live-dot"></span>ثقة قابلة للفحص</span><h1>منهجية جمع ونشر الفعاليات</h1><p class="lead">EventLive لا يريد أن يكون قائمة روابط. المنصة تبني مرجعًا حيًا لفعاليات السعودية عبر مصادر واضحة، جلب دوري، قواعد نشر آلي، وفصل صارم بين المصدر المعتمد ومصدر الاكتشاف.</p><div class="signal-strip"><div class="signal"><span>فعاليات منشورة</span><b>${publicEvents}</b></div><div class="signal"><span>قادمة/نشطة</span><b>${upcoming}</b></div><div class="signal"><span>مصادر مسجلة</span><b>${sources.length}</b></div><div class="signal"><span>جداول حية</span><b>${liveReady}</b></div></div></div></section>
  <section class="section"><div class="wrap grid">
    <article class="activation-card"><h2>ما ننشره تلقائيًا</h2><p>النشر الآلي يمر فقط عبر مصادر رسمية أو معتمدة في السجل، ويحتاج رابط مصدر أو دليل قابل للفحص. كل بطاقة فعالية يجب أن تحمل وقتًا، مدينة أو وضع حضور، ومصدرًا ظاهرًا للمستخدم.</p></article>
    <article class="activation-card"><h2>ما لا ننشره مباشرة</h2><p>منصات الاكتشاف العامة أو المجتمعية تستخدم كإشارات بحث فقط. إذا لم يكن المصدر رسميًا أو معتمدًا، يبقى المرشح خارج الكتالوج العام حتى تتوفر صفحة دليل موثوقة أو قناة شراكة.</p></article>
    <article class="activation-card"><h2>كيف تعمل الدورة الدورية</h2><p>الدورة تجمع المرشحين، تحفظ snapshot كدليل، تطبق dedupe، تتحقق من نوع الفعالية والمدينة والجمهور، ثم تنشر فقط ما يعبر بوابة الثقة. حالة التشغيل تبقى في ملفات تقارير قابلة للاستئناف.</p></article>
    <article class="activation-card"><h2>الفعاليات المنتهية</h2><p>الفعالية المنتهية تعامل كفعالية طبيعية اكتملت، وليست أرشيفًا منفصلًا. هذا يحفظ قيمة EventLive للمستخدم، للبحث، وللتحليلات المستقبلية من عام 2022 وما بعده متى توفرت مصادر موثوقة.</p></article>
    <article class="activation-card"><h2>الصور والإثراء</h2><p>نستخدم الصورة الرسمية عالية الدقة عندما يوفرها المصدر. إذا لم تتوفر صورة قابلة للاستخدام، يبني EventLive غلافًا منضبطًا بصريًا حتى لا تظهر بطاقة فقيرة أو مكسورة.</p></article>
    <article class="activation-card"><h2>التكرار وتعدد المصادر</h2><p>عند ظهور الفعالية نفسها في أكثر من مصدر، لا نعدها فعاليتين. نطابق العنوان والمدينة ونافذة التاريخ، وتعدد الأدلة يرفع الثقة بدل تضخيم الكتالوج.</p></article>
  </div></section>
  <section class="section"><div class="wrap"><article class="readiness"><h2>مؤشرات المنهجية الحالية</h2><div class="signals"><div class="signal-check good"><b>${officialSources}</b><span>مصادر رسمية/حكومية</span></div><div class="signal-check good"><b>${partnershipNeeded}</b><span>مصادر تحتاج شراكة أو API</span></div><div class="signal-check warn"><b>${discoveryOnly}</b><span>مصادر اكتشاف لا تنشر مباشرة</span></div><div class="signal-check good"><b>${ended}</b><span>فعاليات منتهية محفوظة كجزء طبيعي من المنصة</span></div></div><div class="activation-actions"><a class="cta" href="./today-events.html">انتقل للمنصة الحية</a><a class="cta" href="./sources.html">استعرض المصادر</a><a class="cta" href="./source-health.html">صحة المصادر</a></div></article></div></section>
</main>
${footer('./')}
</body>
</html>`;
  writeText(path.join(distDir, 'methodology.html'), html);
}

function organizerIntakeContract() {
  return {
    generated_at: buildAt,
    platform: platformName,
    canonical_domain: platformDomain,
    contact_email: 'hello@eventme.live',
    purpose: 'structured-organizer-live-schedule-intake',
    required_fields: [
      'event_title',
      'organizer_name',
      'city',
      'venue',
      'starts_at',
      'ends_at',
      'source_url_or_program_file',
      'contact_name',
      'contact_email_or_mobile'
    ],
    optional_fields: [
      'ticket_url',
      'image_url',
      'session_rows',
      'speaker_names',
      'notes'
    ],
    publication_boundaries: [
      'لا ننشر فعالية بلا مصدر اعتماد أو دليل رسمي قابل للفحص.',
      'مصادر الاكتشاف لا تنشر مباشرة.',
      'الجداول الحية تتطلب أوقات جلسات واضحة وقاعة أو مسار عند توفرها.',
      'eventme.live هو الدومين العام، والاسم الظاهر EventLive.'
    ],
    sample_session_row: {
      title: 'اسم الفقرة',
      starts_at: '2026-08-01T16:00:00+03:00',
      ends_at: '2026-08-01T16:45:00+03:00',
      room: 'القاعة الرئيسية',
      speaker: 'اسم المتحدث'
    }
  };
}

function organizerIntakeScript() {
  return `<script>
(function () {
  var form = document.querySelector('[data-organizer-intake-form]');
  var preview = document.querySelector('[data-intake-preview]');
  var emailLink = document.querySelector('[data-intake-mailto]');
  if (!form || !preview || !emailLink) return;
  var storageKey = 'eventlive-organizer-intake-draft';
  function field(name) {
    return form.elements[name] ? String(form.elements[name].value || '').trim() : '';
  }
  function sessionRows() {
    return field('session_rows')
      .split(/\\n+/)
      .map(function (line) { return line.trim(); })
      .filter(Boolean)
      .map(function (line) {
        var parts = line.split('|').map(function (part) { return part.trim(); });
        return {
          title: parts[0] || '',
          starts_at: parts[1] || '',
          ends_at: parts[2] || '',
          room: parts[3] || '',
          speaker: parts[4] || ''
        };
      });
  }
  function payload() {
    return {
      event_title: field('event_title'),
      organizer_name: field('organizer_name'),
      city: field('city'),
      venue: field('venue'),
      starts_at: field('starts_at'),
      ends_at: field('ends_at'),
      source_url_or_program_file: field('source_url_or_program_file'),
      ticket_url: field('ticket_url'),
      image_url: field('image_url'),
      contact_name: field('contact_name'),
      contact_email_or_mobile: field('contact_email_or_mobile'),
      notes: field('notes'),
      sessions: sessionRows(),
      eventlive_publication_boundary: 'لا ينشر EventLive فعالية بلا مصدر اعتماد أو دليل رسمي قابل للفحص.'
    };
  }
  function update() {
    var data = payload();
    var text = JSON.stringify(data, null, 2);
    preview.textContent = text;
    try { localStorage.setItem(storageKey, JSON.stringify(data)); } catch {}
    emailLink.href = 'mailto:hello@eventme.live?subject=' + encodeURIComponent('طلب إضافة فعالية إلى EventLive: ' + (data.event_title || '')) + '&body=' + encodeURIComponent('مرحباً EventLive،\\n\\nأرغب في إضافة/تفعيل فعالية وفق البيانات التالية:\\n\\n' + text);
  }
  function restore() {
    try {
      var saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
      Object.keys(saved).forEach(function (key) {
        if (key === 'sessions' && Array.isArray(saved.sessions) && form.elements.session_rows) {
          form.elements.session_rows.value = saved.sessions.map(function (session) {
            return [session.title, session.starts_at, session.ends_at, session.room, session.speaker].filter(Boolean).join(' | ');
          }).join('\\n');
        } else if (form.elements[key] && typeof saved[key] === 'string') {
          form.elements[key].value = saved[key];
        }
      });
    } catch {}
  }
  restore();
  form.addEventListener('input', update);
  form.addEventListener('submit', function (event) {
    event.preventDefault();
    update();
    emailLink.click();
  });
  update();
})();
</script>`;
}

function writeOrganizerIntakePage() {
  const contract = organizerIntakeContract();
  writeJson('organizer-intake.json', contract);
  const canonical = absoluteUrl('organizer-intake.html');
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  ${baseHead({
    title: `إضافة فعالية أو جدول حي | ${platformName}`,
    description: 'نموذج EventLive المنظم لإضافة فعالية أو جدول حي من جهة منظمة مع مصدر اعتماد واضح وبيانات وقت ومكان وجلسات قابلة للنشر على eventme.live.',
    canonical
  })}
  ${pageCss}
  <style>
    .intake-form{display:grid;gap:14px}
    .intake-form label{display:grid;gap:6px;font-weight:800}
    .intake-form input,.intake-form textarea{width:100%;border:1px solid var(--line);border-radius:8px;padding:11px 12px;background:#fff;color:var(--ink);font:inherit}
    .intake-form textarea{min-height:118px;resize:vertical}
    .intake-preview{direction:ltr;text-align:left;white-space:pre-wrap;overflow:auto;max-height:520px;background:#10231d;color:#f7f5ef;border-radius:8px;padding:16px;font-size:.88rem;line-height:1.55}
  </style>
  ${jsonLd({
    '@context': 'https://schema.org',
    '@type': 'ContactPage',
    inLanguage: 'ar-SA',
    name: 'إضافة فعالية أو جدول حي',
    url: canonical,
    isPartOf: { '@type': 'WebSite', name: platformName, url: siteUrl },
    about: { '@type': 'Service', name: 'EventLive live schedule intake', provider: { '@type': 'Organization', name: platformName, url: siteUrl } }
  })}
  ${jsonLd({
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: 'EventLive organizer intake contract',
    url: absoluteUrl('organizer-intake.json'),
    creator: { '@type': 'Organization', name: platformName },
    dateModified: buildAt,
    variableMeasured: contract.required_fields
  })}
  ${jsonLd({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: siteUrl },
      { '@type': 'ListItem', position: 2, name: 'للمنظمين', item: absoluteUrl('organizers.html') },
      { '@type': 'ListItem', position: 3, name: 'إضافة فعالية', item: canonical }
    ]
  })}
</head>
<body>
${header('./')}
<main>
  <nav class="breadcrumbs" aria-label="مسار الصفحة"><a href="./index.html">الرئيسية</a><span>/</span><a href="./organizers.html">للمنظمين</a><span>/</span><strong>إضافة فعالية</strong></nav>
  <section class="hero"><div class="wrap"><span class="eyebrow"><span class="live-dot"></span>مدخل منظّم للفعاليات</span><h1>إضافة فعالية أو جدول حي</h1><p class="lead">لإضافة فعالية، اذكر موعدها ومكانها وأرفق رابط مصدرها. إذا كان لها جدول جلسات، أضفه أيضًا.</p><div class="signal-strip"><div class="signal"><span>شرط النشر</span><b>مصدر موثوق</b></div><div class="signal"><span>جدول الجلسات</span><b>جلسات بوقت</b></div><div class="signal"><span>النشر</span><b>eventme.live</b></div></div></div></section>
  <section class="section"><div class="wrap grid">
    <article class="activation-card">
      <h2>بيانات الفعالية</h2>
      <form class="intake-form" data-organizer-intake-form>
        <label>اسم الفعالية<input name="event_title" required autocomplete="off" /></label>
        <label>الجهة المنظمة<input name="organizer_name" required autocomplete="organization" /></label>
        <label>المدينة<input name="city" required autocomplete="address-level2" /></label>
        <label>المكان أو رابط الحضور<input name="venue" required /></label>
        <label>وقت البداية<input name="starts_at" required placeholder="2026-08-01T16:00:00+03:00" /></label>
        <label>وقت النهاية<input name="ends_at" required placeholder="2026-08-01T22:00:00+03:00" /></label>
        <label>رابط المصدر الرسمي أو ملف البرنامج<input name="source_url_or_program_file" required inputmode="url" /></label>
        <label>رابط التذاكر أو التسجيل<input name="ticket_url" inputmode="url" /></label>
        <label>رابط صورة رسمية عالية الدقة<input name="image_url" inputmode="url" /></label>
        <label>اسم مسؤول التواصل<input name="contact_name" required autocomplete="name" /></label>
        <label>بريد أو جوال التواصل<input name="contact_email_or_mobile" required autocomplete="email" /></label>
        <label>الجلسات، كل سطر: العنوان | البداية | النهاية | القاعة | المتحدث<textarea name="session_rows" placeholder="الكلمة الافتتاحية | 2026-08-01T16:00:00+03:00 | 2026-08-01T16:20:00+03:00 | القاعة الرئيسية | اسم المتحدث"></textarea></label>
        <label>ملاحظات إضافية<textarea name="notes"></textarea></label>
        <div class="activation-actions"><button class="cta" type="submit">إرسال الطلب بالبريد</button><a class="cta" data-intake-mailto href="mailto:hello@eventme.live">فتح البريد</a><a class="cta" href="./methodology.html">منهجية النشر</a></div>
      </form>
    </article>
    <aside class="activation-card">
      <h2>المعاينة المنظمة</h2>
      <p>هذه الصيغة تحفظ محليًا في المتصفح وتُرسل عبر البريد، ولا تنشر أي شيء تلقائيًا قبل عبور بوابة المصدر والثقة.</p>
      <pre class="intake-preview" data-intake-preview>{}</pre>
    </aside>
  </div></section>
  <section class="section"><div class="wrap"><article class="readiness"><h2>معايير قبول الطلب</h2><div class="signals"><div class="signal-check good"><b>مصدر</b><span>رابط رسمي أو ملف برنامج قابل للفحص.</span></div><div class="signal-check good"><b>وقت</b><span>بداية ونهاية واضحة بتوقيت السعودية.</span></div><div class="signal-check good"><b>مكان</b><span>مدينة وموقع أو رابط حضور عن بعد.</span></div><div class="signal-check good"><b>جلسات</b><span>كلما زادت الجلسات المكتملة زادت فرصة الجدول الحي.</span></div></div></article></div></section>
</main>
${footer('./')}
${organizerIntakeScript()}
</body>
</html>`;
  writeText(path.join(distDir, 'organizer-intake.html'), html);
}

function compactEventUrl(event) {
  return event.detail_url || `./events/${event.file_slug}.html`;
}

function searchIntentPageConfigs(events) {
  const now = Date.now();
  const active = sortEventsByStart(events.filter((event) => event.status !== 'ended'));
  const today = eventsForWindow(events, now, 24);
  const tomorrow = eventsForWindow(events, now + (24 * 60 * 60 * 1000), 24);
  const thisMonth = eventsForWindow(events, now, 31 * 24);
  const weekendWindow = nearestRiyadhWeekend(buildAt);
  const weekend = active.flatMap(event => {
    const days = weekendOccurrenceDays(event, weekendWindow, officialSessionRows(event));
    return days.length ? [{ ...event, weekendDays: days }] : [];
  });
  const weekendCities = [...new Map(active.filter(event => event.city)
    .map(event => [citySlug(event.city), cityLabel(event.city)]))].sort(([, a], [, b]) => a.localeCompare(b, 'ar'));
  const cityMatches = (cityKey) => active.filter((event) => citySlug(event.city || '') === cityKey || event.city_slug === cityKey);
  const categoryMatches = (pattern) => active.filter((event) => pattern.test(`${event.category || ''} ${event.category_label || ''} ${event.title || ''} ${event.summary || ''}`));
  const ticketedMatches = active.filter((event) => event.ticket_url || event.registration_url || /تذاكر|احجز|سجل|ticket|register|registration/i.test(`${event.title || ''} ${event.summary || ''} ${event.price_label || ''}`));
  const freeMatches = active.filter((event) => eventAccessIsFree(event) === true);
  return [
    {
      file: 'saudi-events-today.html',
      title: 'فعاليات السعودية اليوم',
      eyebrow: 'نية بحث مباشرة',
      h1: 'فعاليات السعودية اليوم',
      description: 'صفحة سريعة لمعرفة فعاليات السعودية التي تبدأ قريبًا أو تجري اليوم، مع وقت البداية والمكان ورابط التفاصيل من EventLive.',
      events: today.length ? today : active.slice(0, 24),
      faq: [
        ['كيف أعرف فعاليات السعودية اليوم؟', 'تعرض هذه الصفحة الفعاليات الجارية أو القريبة خلال اليوم، ثم تقترح أقرب الفعاليات القادمة عندما لا توجد فعالية اليوم.'],
        ['هل الأوقات بتوقيت السعودية؟', 'نعم، تعرض EventLive الأوقات بتوقيت Asia/Riyadh ما لم يذكر المصدر خلاف ذلك.'],
        ['هل يمكن إضافة الفعالية للتقويم؟', 'كل صفحة فعالية توفر رابط تقويم ICS عند توفر بيانات البداية والنهاية.']
      ],
      related: [['كل الفعاليات', './events.html'], ['هذا الأسبوع', './this-week.html'], ['فعاليات اليوم', './today-events.html']]
    },
    {
      file: 'saudi-events-tomorrow.html',
      title: 'فعاليات السعودية غدًا',
      eyebrow: 'غدًا',
      h1: 'فعاليات السعودية غدًا',
      description: 'صفحة مخصصة للباحثين عن فعاليات السعودية غدًا، تعرض أقرب المواعيد القادمة مع المدينة والموقع والمصدر ورابط التقويم.',
      events: tomorrow.length ? tomorrow : active.slice(0, 24),
      faq: [
        ['كيف تعرض EventLive فعاليات غدًا؟', 'تعتمد الصفحة على وقت البداية بتوقيت السعودية وتحدث نتائجها مع كل بناء جديد للكتالوج.'],
        ['ماذا لو لم توجد فعاليات غدًا؟', 'تعرض الصفحة أقرب الفعاليات القادمة بدل ترك الزائر في صفحة فارغة.'],
        ['هل يمكن حفظ فعالية الغد؟', 'نعم، صفحة كل فعالية توفر رابط تقويم عند توفر بداية ونهاية واضحتين.']
      ],
      related: [['فعاليات السعودية اليوم', './saudi-events-today.html'], ['هذا الأسبوع', './this-week.html'], ['كل الفعاليات', './events.html']]
    },
    {
      file: weekendPage,
      title: 'فعاليات السعودية نهاية الأسبوع',
      eyebrow: 'الويكند',
      h1: 'فعاليات السعودية نهاية الأسبوع',
      description: 'أقرب فعاليات نهاية الأسبوع في السعودية على EventLive، مناسبة لمن يبحث عن فعاليات الجمعة والسبت مع وقت حي ومصدر واضح.',
      events: weekend,
      weekendWindow,
      weekendCities,
      faq: weekendCopy.ar.faq,
      related: [['فعاليات الرياض اليوم', './riyadh-events-today.html'], ['فعاليات جدة', './jeddah-events.html'], ['هذا الشهر', './saudi-events-this-month.html']]
    },
    {
      file: 'saudi-events-this-month.html',
      title: 'فعاليات السعودية هذا الشهر',
      eyebrow: 'هذا الشهر',
      h1: 'فعاليات السعودية هذا الشهر',
      description: 'دليل فعاليات السعودية هذا الشهر، يجمع المؤتمرات والمعارض والدورات والفعاليات العامة مع تحديثات EventLive الدورية.',
      events: thisMonth.length ? thisMonth.slice(0, 48) : active.slice(0, 36),
      faq: [
        ['هل هذه الصفحة تتغير شهريًا؟', 'نعم، تعتمد على الكتالوج الحالي وتعرض أقرب فعاليات الشهر بناء على وقت البناء.'],
        ['هل تظهر الفعاليات المنتهية هنا؟', 'لا، هذه الصفحة تركز على الفعاليات النشطة والقادمة، بينما تبقى الفعاليات المنتهية في صفحاتها الطبيعية.'],
        ['هل يمكن تصفية النتائج حسب المدينة؟', 'يمكن الانتقال من البطاقة إلى صفحة الفعالية أو فتح صفحة المدن للوصول إلى كل مدينة.']
      ],
      related: [['كل الفعاليات', './events.html'], ['المدن', './cities.html'], ['التصنيفات', './categories.html']]
    },
    {
      file: 'riyadh-events-today.html',
      title: 'فعاليات الرياض اليوم والقادمة',
      eyebrow: 'الرياض',
      h1: 'فعاليات الرياض اليوم والقادمة',
      description: 'أقرب فعاليات الرياض على EventLive: مؤتمرات، معارض، ورش، دورات وفعاليات عامة مع المصدر والوقت الحي.',
      events: cityMatches('riyadh').slice(0, 36),
      faq: [
        ['أين أجد فعاليات الرياض؟', 'ابدأ بهذه الصفحة للفعاليات القريبة، أو افتح صفحة مدينة الرياض لرؤية كل السجل القادم والمنتهي.'],
        ['هل تشمل الصفحة المعارض والمؤتمرات؟', 'نعم، تظهر الفعاليات حسب ما يتوفر في الكتالوج من مصادر رسمية أو موثوقة.'],
        ['هل تعرض EventLive الاتجاهات؟', 'تعرض صفحة الفعالية رابط الاتجاهات عندما يتوفر موقع واضح أو رابط خرائط.']
      ],
      related: [['كل فعاليات الرياض', './cities/riyadh.html'], ['ماذا هذا الأسبوع؟', './this-week.html'], ['المؤتمرات والمعارض', './categories/exhibitions-conferences.html']]
    },
    {
      file: 'jeddah-events.html',
      title: 'فعاليات جدة القادمة',
      eyebrow: 'جدة',
      h1: 'فعاليات جدة القادمة',
      description: 'دليل فعاليات جدة القادمة على EventLive، مع التاريخ والموقع والتصنيف وروابط المصدر والتقويم.',
      events: cityMatches('jeddah').slice(0, 36),
      faq: [
        ['أين أجد فعاليات جدة القادمة؟', 'تعرض هذه الصفحة أقرب فعاليات جدة المنشورة في EventLive، وتربط بصفحة المدينة الكاملة.'],
        ['هل توجد فعاليات منتهية لجدة؟', 'نعم، تبقى الفعاليات المكتملة كسجل طبيعي عند توفر مصدر وتاريخ واضحين.'],
        ['هل تعرض الصفحة الدورات والملتقيات؟', 'نعم، تظهر الدورات والملتقيات إذا كانت ضمن مصادر EventLive المنشورة.']
      ],
      related: [['كل فعاليات جدة', './cities/jeddah.html'], ['فعاليات السعودية اليوم', './saudi-events-today.html'], ['كل المدن', './cities.html']]
    },
    {
      file: 'online-tech-courses.html',
      title: 'دورات تقنية أونلاين في السعودية',
      eyebrow: 'تقنية وتدريب',
      h1: 'دورات تقنية أونلاين في السعودية',
      description: 'صفحة مخصصة للدورات التقنية والبرامج التدريبية عن بعد أو القابلة للتسجيل في السعودية، من مصادر مثل طويق والمهارات المستقبلية وغيرها.',
      events: categoryMatches(/تقني|تدريب|دورة|bootcamp|course|program|academy|طويق|مهارات|برمجة|ذكاء/i).slice(0, 36),
      faq: [
        ['هل EventLive منصة تسجيل للدورات؟', 'لا. يعرض EventLive معلومات الدورة وروابطها. سجّل لدى الجهة المنظمة أو عبر رابط التسجيل الرسمي.'],
        ['هل تشمل الدورات الحضورية؟', 'نعم، قد تظهر الدورات الحضورية وعن بعد إذا كانت ضمن مصادر موثوقة وببيانات تاريخ واضحة.'],
        ['كيف أميز الدورة القادمة؟', 'تعرض البطاقة حالة الوقت وموعد البداية، وتعرض صفحة التفاصيل رابط التقويم والمصدر.']
      ],
      related: [['تصنيف التقنية والابتكار', './categories/technology-innovation.html'], ['للطلاب والخريجين', './for/students.html'], ['للتقنيين', './for/tech.html']]
    },
    {
      file: 'saudi-ticketed-events.html',
      title: 'فعاليات السعودية بتذاكر أو تسجيل',
      eyebrow: 'تذاكر وتسجيل',
      h1: 'فعاليات السعودية بتذاكر أو تسجيل',
      description: 'مسار مخصص للفعاليات التي يظهر لها رابط تذاكر أو تسجيل أو إشارة حجز، مع الحفاظ على المصدر الرسمي أو المعتمد لكل فعالية.',
      events: ticketedMatches.slice(0, 48),
      faq: [
        ['هل EventLive يبيع التذاكر؟', 'لا، EventLive يعرض رابط التذاكر أو التسجيل عند توفره ويترك عملية الشراء أو التسجيل للجهة المالكة.'],
        ['هل كل فعالية هنا مدفوعة؟', 'ليس بالضرورة؛ قد تكون الفعالية مجانية لكنها تتطلب تسجيلًا مسبقًا.'],
        ['كيف أتأكد من الرابط؟', 'افتح صفحة التفاصيل واقرأ المصدر والرابط الرسمي قبل التسجيل أو الشراء.']
      ],
      related: [['كل الفعاليات', './events.html'], ['مركز الثقة', './readiness.html'], ['للمنظمين', './organizers.html']]
    },
    {
      file: 'saudi-conferences-exhibitions.html',
      title: 'المعارض والمؤتمرات في السعودية',
      eyebrow: 'معارض ومؤتمرات',
      h1: 'المعارض والمؤتمرات في السعودية',
      description: 'صفحة تجمع المعارض والمؤتمرات والملتقيات والمنتديات في السعودية، وهي مستوحاة من قوة مصادر مثل SCEGA ووزارة التجارة وNEC.',
      events: categoryMatches(/مؤتمر|ملتقى|معرض|منتدى|conference|forum|expo|exhibition|summit|congress/i).slice(0, 48),
      faq: [
        ['هل تشمل الصفحة فعاليات الأعمال؟', 'نعم، تجمع الصفحة المعارض والمؤتمرات والملتقيات والمنتديات عندما تكون منشورة في كتالوج EventLive.'],
        ['هل تعتمد EventLive على مصدر رسمي؟', 'تعرض صفحة كل فعالية المصدر أو الدليل المستخدم، ولا تنشر إشارات اكتشافية وحدها كفعالية مؤكدة.'],
        ['هل يمكن للجهات المنظمة إضافة مؤتمر؟', 'نعم، يمكن استخدام صفحة إضافة فعالية لإرسال رابط المصدر أو برنامج الجلسات.']
      ],
      related: [['إضافة فعالية', './organizer-intake.html'], ['منهجية المصادر', './guide-event-sources-methodology.html'], ['كل التصنيفات', './categories.html']]
    },
    {
      file: 'saudi-sports-matches.html',
      title: 'المباريات والفعاليات الرياضية في السعودية',
      eyebrow: 'رياضة ومباريات',
      h1: 'المباريات والفعاليات الرياضية في السعودية',
      description: 'مسار للباحثين عن المباريات والبطولات والمناطق الجماهيرية والفعاليات الرياضية في السعودية مع الوقت والموقع والمصدر.',
      events: categoryMatches(/رياض|مباراة|كأس|بطولة|sport|match|football|basketball|fifa|fan zone/i).slice(0, 48),
      faq: [
        ['هل تعرض EventLive نتائج المباريات؟', 'EventLive يركز على وقت ومكان الفعالية وروابط الحضور، وليس نتائج المباريات المباشرة.'],
        ['هل تشمل الصفحة مناطق المشجعين؟', 'نعم، إذا كانت منشورة كمناسبة بوقت ومكان واضحين ضمن الكتالوج.'],
        ['هل يمكن إضافة المباراة للتقويم؟', 'نعم، عندما تتوفر بيانات وقت واضحة، توفر صفحة التفاصيل ملف تقويم.']
      ],
      related: [['فعاليات السعودية اليوم', './saudi-events-today.html'], ['كل الفعاليات', './events.html'], ['المدن', './cities.html']]
    },
    {
      file: 'free-saudi-events.html',
      title: 'فعاليات مجانية في السعودية',
      eyebrow: 'مجاني',
      h1: 'فعاليات مجانية في السعودية',
      description: 'صفحة للفعاليات والدورات والبرامج التي تظهر كمجانية أو بدون رسوم في بيانات EventLive، مع رابط المصدر والتوقيت.',
      events: freeMatches.slice(0, 48), // no unrelated paid/unknown fallback to a free-events list
      faq: [
        ['هل كل الفعاليات هنا مجانية تمامًا؟', 'تعرض الصفحة الفعاليات التي تحتوي بياناتها على إشارة مجانية أو بدون رسوم، ويجب تأكيد التفاصيل من المصدر.'],
        ['هل تحتاج بعض الفعاليات المجانية إلى تسجيل؟', 'نعم، قد تكون مجانية لكنها تتطلب تسجيلًا مسبقًا لدى الجهة المنظمة.'],
        ['هل يمكن اقتراح فعالية مجانية؟', 'يمكن للجهة المنظمة إرسال رابط المصدر عبر صفحة إضافة فعالية.']
      ],
      related: [['دورات تقنية أونلاين', './online-tech-courses.html'], ['إضافة فعالية', './organizer-intake.html'], ['كل الفعاليات', './events.html']]
    },
    {
      file: 'saudi-events-faq.html',
      title: 'أسئلة شائعة عن فعاليات السعودية',
      eyebrow: 'دليل سريع',
      h1: 'أسئلة شائعة عن فعاليات السعودية وEventLive',
      description: 'إجابات مختصرة للباحثين والزوار والذكاءات عن طريقة العثور على فعاليات السعودية، التحقق من المصدر، الجداول الحية، والفعاليات المنتهية.',
      events: active.slice(0, 18),
      faq: [
        ['ما هي EventLive؟', 'EventLive مرجع حي لفعاليات السعودية يعرض الوقت، المدينة، المكان، المصدر، وروابط التقويم والاتجاهات عندما تتوفر.'],
        ['هل EventLive تنشر كل فعالية تجدها؟', 'لا، النشر العام يتطلب مصدرًا رسميًا أو دليلًا قابلًا للفحص، أما مصادر الاكتشاف فلا تنشر مباشرة.'],
        ['لماذا توجد فعاليات منتهية؟', 'الفعاليات المنتهية تحفظ كسجل طبيعي مثل أي فعالية كانت منشورة ثم اكتملت، وهذا يساعد المستخدمين والبحث والتحليلات.'],
        ['كيف تستفيد الذكاءات من EventLive؟', 'يمكن للذكاءات الاستشهاد بصفحات الفعاليات والمدينة والتصنيف مع الحفاظ على التاريخ والمصدر والرابط الرسمي.']
      ],
      related: [['منهجية المصادر', './guide-event-sources-methodology.html'], ['قيمة الفعاليات المنتهية', './guide-ended-events-value.html'], ['ملف الذكاءات', './llms.txt']]
    }
  ];
}

function renderIntentEventList(rows = []) {
  if (!rows.length) return '<p class="empty-state">لا توجد فعاليات كافية لهذا المسار حاليًا. ستتحدث الصفحة تلقائيًا مع كل جلب جديد.</p>';
  return rows.slice(0, 24).map((event) => eventCard(event, './')).join('\n');
}

function renderWeekendResults(page) {
  const { friday, saturday } = page.weekendWindow;
  const copy = weekendCopy.ar;
  const options = page.weekendCities.map(([slug, label]) => `<option value="${escapeHtml(slug)}">${escapeHtml(label)}</option>`).join('');
  const results = page.events.map(event => {
    const slug = escapeHtml(citySlug(event.city || ''));
    const days = event.weekendDays.join(' ');
    const matchedDates = event.weekendDays.map(day => `<time datetime="${day}" dir="ltr">${day}</time>`).join(' · ');
    return eventCard(event, './')
      .replace('<article class="card"', `<article class="card" data-weekend-city="${slug}" data-weekend-days="${days}"`)
      .replace('<div class="card-body">', `<div class="card-body"><p><strong data-weekend-card-label>${copy.cardDays}</strong> ${matchedDates}</p>`);
  }).join('\n');
  return `<section class="section" data-weekend-results data-friday="${friday}" data-saturday="${saturday}"><div class="wrap">
  <style>[data-weekend-results] [hidden]{display:none!important}[data-weekend-results] select{font:inherit;max-width:100%;padding:.4em .6em;margin-block:.5em}</style>
  <h2 data-weekend-results-title>${copy.results}</h2>
  <label for="weekend-city" data-weekend-filter-label>${copy.city}</label>
  <select id="weekend-city" name="city"><option value="">${copy.all}</option>${options}</select>
  <noscript data-weekend-noscript>${copy.noScript}</noscript>
  <p aria-live="polite" data-weekend-empty${page.events.length ? ' hidden' : ''}>${copy.none}</p>
  <p aria-live="polite" data-weekend-stale hidden>${copy.stale}</p>
  <div class="grid">${results}</div>
  </div></section>`;
}

function weekendFilterRuntime() {
  return `<script id="eventlive-weekend-filter">
  (() => {
    ${riyadhDateKey.toString()}
    ${nearestRiyadhWeekend.toString()}
    (${activateWeekendFilter.toString()})(nearestRiyadhWeekend);
  })();
  </script>`;
}

function writeSearchIntentPages(events) {
  const pages = searchIntentPageConfigs(events);
  for (const page of pages) {
    const canonical = absoluteUrl(page.file);
    const w = page.weekendWindow;
    const range = w ? `<p data-weekend-range><span>${weekendCopy.ar.range}</span>: <time data-weekend-day="friday" datetime="${w.friday}" dir="ltr">${w.friday}</time> · <time data-weekend-day="saturday" datetime="${w.saturday}" dir="ltr">${w.saturday}</time></p>` : '';
    const faqs = page.faq.map(([question, answer]) => ({ question, answer }));
    const itemList = {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: page.title,
      numberOfItems: page.events.length,
      itemListElement: page.events.slice(0, 24).map((event, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: event.title,
        url: absoluteUrl(compactEventUrl(event).replace(/^\.\//, ''))
      }))
    };
    const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  ${baseHead({ title: `${page.title} | ${platformName}`, description: page.description, canonical })}
  ${pageCss}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'CollectionPage', inLanguage: 'ar-SA', name: page.title, description: page.description, url: canonical, isPartOf: { '@type': 'WebSite', name: platformName, url: siteUrl }, dateModified: buildAt, mainEntityOfPage: canonical })}
  ${jsonLd(itemList)}
  ${jsonLd(faqJsonLd(faqs))}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: platformName, item: `${siteUrl}/` }, { '@type': 'ListItem', position: 2, name: 'الأدلة', item: absoluteUrl('guides.html') }, { '@type': 'ListItem', position: 3, name: page.title, item: canonical }] })}
</head>
<body>
${header('./')}
<main>
  <nav class="breadcrumbs wrap" aria-label="مسار التنقل"><a href="./index.html">EventLive</a><span>/</span><a href="./guides.html">الأدلة</a><span>/</span><strong>${escapeHtml(page.title)}</strong></nav>
  <section class="hero"><div class="wrap"><span class="eyebrow"><span class="live-dot"></span>${escapeHtml(page.eyebrow)}</span><h1>${escapeHtml(page.h1)}</h1><p class="lead">${escapeHtml(page.description)}</p>${range}<div class="signal-strip"><div class="signal"><span>فعاليات مطابقة</span><b${w ? ' data-weekend-count aria-live="polite"' : ''}>${page.events.length}</b></div><div class="signal"><span>آخر تحديث</span><b>${escapeHtml(formatDate(buildAt))}</b></div><div class="signal"><span>المنطقة الزمنية</span><b>Asia/Riyadh</b></div></div></div></section>
  ${w ? renderWeekendResults(page) : `<section class="section"><div class="wrap"><h2>أقرب النتائج</h2><div class="grid">${renderIntentEventList(page.events)}</div></div></section>`}
  ${renderFaqSection(faqs, 'أسئلة شائعة')}
  <section class="section"><div class="wrap"><article class="readiness"><h2>روابط متابعة مفيدة</h2><div class="activation-actions"><a class="cta" href="./today.html">انتقل للمنصة الحية</a>${page.related.map(([label, href]) => `<a class="cta" href="${escapeHtml(href)}">${escapeHtml(label)}</a>`).join('')}</div></article></div></section>
</main>
${footer('./')}
${liveRuntimeScript()}
${w ? weekendFilterRuntime() : ''}
</body>
</html>`;
    writeText(path.join(distDir, page.file), html);
  }
  return pages;
}

function patchGuidesHubWithSearchIntentPages(pages = []) {
  const guidesPath = path.join(distDir, 'guides.html');
  if (!fs.existsSync(guidesPath) || !pages.length) return false;
  const html = fs.readFileSync(guidesPath, 'utf8');
  if (html.includes('seo-intent-pages')) return false;
  const section = `<section class="section" id="seo-intent-pages"><div class="wrap"><h2>مسارات بحث مباشرة</h2><p class="lead">تصفّح قوائم الفعاليات حسب الموعد أو المدينة أو الفئة.</p><div class="grid">${pages.map((page) => `<article class="event-card"><div class="card-body"><h3><a href="./${escapeHtml(page.file)}">${escapeHtml(page.title)}</a></h3><p>${escapeHtml(page.description)}</p><div class="card-foot"><a class="btn-sm primary" href="./${escapeHtml(page.file)}">فتح الصفحة</a></div></div></article>`).join('')}</div></div></section>`;
  const next = html.replace(/<\/main>/i, `${section}\n</main>`);
  fs.writeFileSync(guidesPath, next, 'utf8');
  return true;
}

function formatShortDate(value) {
  const date = dateValue(value);
  if (!date) return '';
  return new Intl.DateTimeFormat('ar-SA', {
    day: 'numeric',
    month: 'long',
    timeZone: 'Asia/Riyadh'
  }).format(date);
}

function formatWeekday(value) {
  const date = dateValue(value);
  if (!date) return '';
  return new Intl.DateTimeFormat('ar-SA', {
    weekday: 'long',
    timeZone: 'Asia/Riyadh'
  }).format(date);
}

function formatHomeCardDate(value) {
  const date = dateValue(value);
  if (!date) return { day: '', month: '' };
  return {
    day: new Intl.DateTimeFormat('ar-SA', {
      day: 'numeric',
      timeZone: 'Asia/Riyadh'
    }).format(date),
    month: new Intl.DateTimeFormat('ar-SA', {
      month: 'long',
      timeZone: 'Asia/Riyadh'
    }).format(date)
  };
}

function homeTickerEvent(event) {
  return {
    id: event.id,
    t: event.title,
    c: event.city_label || cityLabel(event.city),
    s: event.starts_at,
    e: event.ends_at,
    u: compactEventUrl(event),
    k: event.event_kind,
    p: event.time_precision || 'unknown',
    r: event.live_schedule_ready ? 1 : 0
  };
}

function scopedSearchDay(value, endExclusive = false) {
  const time = dateValue(value)?.getTime();
  return Number.isFinite(time)
    ? new Date(time + 10800000 - (endExclusive ? 1 : 0)).toISOString().slice(0, 10)
    : '';
}

function homeSearchEvent(event) {
  return {
    t: event.title,
    c: event.city_label || cityLabel(event.city),
    k: event.city,
    d: formatShortDate(event.starts_at),
    from: scopedSearchDay(event.starts_at),
    to: scopedSearchDay(event.ends_at, true),
    u: compactEventUrl(event),
    ...(event.source_correction?.id === 'tantora-2026-12-20' ? { a: [event.venue, event.title_original, ...(event.tags || [])].join(' ') } : {})
  };
}

function staticWhenText(event) {
  const startTs = dateValue(event.starts_at)?.getTime();
  const endTs = dateValue(event.ends_at || event.starts_at)?.getTime();
  const nowTs = Date.now();
  if (Number.isFinite(endTs) && endTs < nowTs) return 'انتهت';
  if (Number.isFinite(startTs) && startTs <= nowTs && (!Number.isFinite(endTs) || endTs >= nowTs)) {
    return `مستمرة حتى ${formatShortDate(event.ends_at || event.starts_at)}`;
  }
  return `تبدأ ${formatShortDate(event.starts_at)}`;
}

// WO-8: the owner reported a card-meta line reading "الرياض · الرياض · من ٢٨ يوليو…" -
// city and venue rendering as the SAME text twice. Many events (especially the visit-saudi
// summer PDF pipeline - see PAGE_DESTINATIONS_2026 in scripts/visit-saudi-summer-pdf-
// utils.mjs) set event.venue to the destination's own Arabic city name (e.g. venue:
// 'الرياض' for city: 'Riyadh') because no distinct venue name is available from the
// source, so `event.venue` is truthy and the old `event.venue || cityText` fallback never
// even triggered - the duplicate came from the two TEXTS being equal, not from venue being
// empty. Dedupe by normalized-text equality (arabic-normalize handles alef/hamza/tashkeel
// variants) so a venue that only differs from the city by diacritics/spelling still dedupes,
// while a genuinely distinct venue (e.g. "عسير · منطقة عسير") still shows both segments.
function cardMetaLine(cityText, venue, whenMeta) {
  const venueText = String(venue || '').trim();
  const showVenue = venueText && normalizeArabicSearch(venueText) !== normalizeArabicSearch(String(cityText || ''));
  return [cityText, showVenue ? venueText : null, whenMeta].filter(Boolean).join(' · ');
}

function homeEventCard(event, shelfSlot = null) {
  const displayEvent = shelfSlot?.kind === 'session' ? { ...event, starts_at: shelfSlot.start, ends_at: shelfSlot.end } : event;
  const image = rootAsset(event.image_url || event.image || './assets/eventlive-hero.png');
  const detail = compactEventUrl(event);
  const start = formatHomeCardDate(displayEvent.starts_at);
  const audience = event.audience_labels?.[0];
  const audienceName = audience?.label || audience?.label_ar || audience?.slug || event.audience_label || event.category_label || 'فعاليات';
  const trustSource = event.source_label || 'مصدر موثوق';
  const trustLabel = event.trust_label || 'مصدر موثوق';
  const isFree = eventAccessIsFree(event) === true;
  const chips = isFree ? '<span class="chip chip-free">مجاني</span>' : '';
  const cityText = event.city_label || cityLabel(event.city);
  const eventDay = start.day || '—';
  const eventMonth = start.month || '—';
  const end = formatHomeCardDate(displayEvent.ends_at || displayEvent.starts_at);
  // WO-7: multiDay + the "من X إلى Y" range wording now come from the
  // shared scripts/event-date-range.mjs module (also used by eventCard)
  // instead of a second inline copy — this was the reference behavior
  // every other card renderer needed to match.
  const multiDay = isMultiDayEvent(displayEvent) && end.day && end.month;
  // WO-7b corrective round: the owner's requirement is explicit — the
  // date-tab BADGE on the cover (not the card-meta line below it) must
  // carry BOTH endpoints for any multi-day non-ended event. The
  // same-month case already did this pre-#39 (compact "٢٥–٢٨"/"أغسطس");
  // the gap was cross-month events, which silently fell back to a single
  // start-day badge. .date-tab-range's CSS lives in brandCss (generator
  // level, injected into every page) so this never needs a second,
  // page-specific hand-edit.
  const crossMonthRange = multiDay && end.month !== eventMonth;
  const dateTabClass = crossMonthRange ? ' date-tab-range' : '';
  const dateTab = !multiDay
    ? `<b>${escapeHtml(eventDay)}</b><span>${escapeHtml(eventMonth)}</span>`
    : end.month === eventMonth
      ? `<b>${escapeHtml(`${eventDay}–${end.day}`)}</b><span>${escapeHtml(eventMonth)}</span>`
      : `<span class="date-tab-part"><b>${escapeHtml(eventDay)}</b><span>${escapeHtml(eventMonth)}</span></span><span class="date-tab-sep" aria-hidden="true">–</span><span class="date-tab-part"><b>${escapeHtml(end.day)}</b><span>${escapeHtml(end.month)}</span></span>`;
  const whenMeta = multiDay
    ? eventDateRangeLabel(displayEvent, formatShortDate)
    : formatWeekday(displayEvent.starts_at);

  // WO-7b point D: a multi-day event that hasn't started yet used to show
  // "تبدأ X" ("starts X") in this prominent under-title line — a single
  // date, same gap as the date-tab badge. Investigation (WO-7b PR) found
  // this was NOT a regression introduced by PR #39 (homeEventCard's output
  // is byte-identical pre-/post-#39 here), but the owner's ask stands on
  // its own merits: make the range prominent, not just present in markup.
  // Once the event goes live, defer to the existing staticWhenText/
  // liveRuntimeScript continuation wording ("مستمرة حتى X", PM-approved) —
  // this only changes the pre-start window, and only on this renderer
  // (eventCard's data-live-time chip is untouched — it already shows its
  // own range via dateChip, so giving it this too would duplicate the fact).
  const startTsForWhen = dateValue(event.starts_at)?.getTime();
  const endTsForWhen = dateValue(event.ends_at || event.starts_at)?.getTime();
  const nowTsForWhen = Date.now();
  const isLiveNowForWhen = Number.isFinite(startTsForWhen) && startTsForWhen <= nowTsForWhen && (!Number.isFinite(endTsForWhen) || endTsForWhen >= nowTsForWhen);
  const showStaticRangeInWhen = multiDay && !isLiveNowForWhen;
  const cardWhenText = showStaticRangeInWhen ? eventDateRangeLabel(event, formatShortDate) : staticWhenText(event);
  // data-static-until-live tells liveRuntimeScript's 60s ticker to leave
  // this text alone while the event is still upcoming (the range doesn't
  // need a live countdown) — it starts ticking normally the moment the
  // event's own state flips to live/ended, same as every other card.
  const cardWhenAttrs = showStaticRangeInWhen ? ' data-static-until-live="1"' : '';
  // Featured shelves must show the organizer's confirmed slot in the existing
  // card-time line. Keep this functional evidence instead of changing the design.
  const shelfTime = shelfSlot && dateValue(shelfSlot.start);
  const shelfClock = shelfTime && new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Riyadh'
  }).format(shelfTime);

  return `<article class="card" data-event-start="${escapeHtml(displayEvent.starts_at || '')}" data-event-end="${escapeHtml(displayEvent.ends_at || displayEvent.starts_at || '')}" data-event-status="${escapeHtml(event.status || '')}">
        <a class="cover" href="${escapeHtml(detail)}" style="--c1:#4a1d4f;--c2:#7c3f84">
          <img src="${escapeHtml(image)}" alt="${escapeHtml(event.image_alt || event.title)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.closest('.cover').classList.add('noimg');this.remove();" />
          <span class="cover-cat">${escapeHtml(audienceName)}</span>
          <span class="date-tab${dateTabClass}">${dateTab}</span>
          <span class="chips">${chips}</span>
        </a>
        <div class="card-body">
          <div class="card-meta">${escapeHtml(cardMetaLine(cityText, event.venue, whenMeta))}${shelfSlot ? '' : coverIllustrationNote(image)}</div>
          <h3><a dir="auto" href="${escapeHtml(detail)}">${escapeHtml(event.title)}</a></h3>
          ${shelfClock ? `<div class="card-when"><time datetime="${escapeHtml(shelfSlot.start)}" dir="ltr">${escapeHtml(shelfClock)}</time></div>` : `<div class="card-when" data-live-time${cardWhenAttrs} ${runtimeAttrs(event)}>${escapeHtml(cardWhenText)}</div>`}
          <div class="card-foot">
            <a class="btn-sm primary" href="${escapeHtml(detail)}">التفاصيل</a>
            <a class="btn-sm" href="${escapeHtml(event.ics_url || (String(detail).endsWith('.html') ? `${detail.replace(/\\.html$/, '.ics')}` : `${detail}.ics`))}" aria-label="أضف للتقويم">التقويم</a>
            <span class="trust" title="المصدر: ${escapeHtml(trustSource)} · آخر تحقق: ${escapeHtml(formatDate(event.verified_at || event.updated_at))}">${escapeHtml(trustLabel)}</span>
          </div>
        </div>
      </article>`;
}

function scriptValue(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function rootAsset(value = '') {
  const text = String(value || '');
  if (!text) return '';
  if (/^https?:\/\//i.test(text)) return text;
  return text.startsWith('/') ? `.${text}` : text.replace(/^\.\//, './');
}

function compactActivationEvent(event) {
  return {
    id: event.id,
    file_slug: event.file_slug,
    slug: event.slug,
    title: event.title,
    summary: event.summary,
    city_label: event.city_label || cityLabel(event.city),
    venue: event.venue,
    venue_address: event.venue_address,
    starts_at: event.starts_at,
    ends_at: event.ends_at,
    time_precision: event.time_precision || 'unknown',
    date_precision: event.date_precision,
    end_precision: event.end_precision,
    status: event.status,
    status_label: event.status_label,
    event_kind: event.event_kind,
    event_kind_label: event.event_kind_label,
    live_schedule_ready: event.live_schedule_ready,
    attendance_window_ready: Boolean(event.attendance_window_ready),
    attendance_window: event.attendance_window || null,
    schedule_quality: event.schedule_quality || 'missing',
    source_label: event.source_label,
    source_url: event.source_url,
    evidence_url: event.evidence_url,
    detail_url: event.detail_url,
    ics_url: event.ics_url,
    image_url: event.image_url,
    image_alt: event.image_alt,
    directions_url: event.directions_url,
    maps_url: event.maps_url,
    sessions: (event.sessions || []).slice(0, 40).map((session) => ({
      title: session.title || session.session_title || 'جلسة',
      starts_at: session.starts_at || session.start_at || '',
      ends_at: session.ends_at || session.end_at || '',
      room: session.room || session.track || '',
      clock_verified: sessionHasVerifiedClock(session, event)
    }))
  };
}

function minutesBetween(referenceMs, value = '') {
  const date = dateValue(value);
  return date ? Math.round((date.getTime() - referenceMs) / 60000) : null;
}

function compactLiveEvent(event, referenceMs = Date.now()) {
  return {
    ...compactActivationEvent(event),
    organizer: event.organizer,
    city: event.city,
    category: event.category_label || event.category,
    registration_url: event.registration_url || '',
    ticket_url: event.ticket_url || '',
    attendance_mode: event.attendance_mode || '',
    price_label: event.price_label || '',
    language: event.language || '',
    richness_score: event.richness_score || 0,
    live_updates_count: event.live_updates_count || 0,
    category_url: event.category_url,
    city_url: event.city_url,
    canonical_url: absoluteUrl(String(event.detail_url || 'events.html').replace(/^\.\//, '')),
    minutes_to_start: minutesBetween(referenceMs, event.starts_at),
    minutes_to_end: minutesBetween(referenceMs, event.ends_at || event.starts_at)
  };
}


function activationPriority(event, referenceMs = Date.now()) {
  const start = dateValue(event.starts_at)?.getTime();
  const daysToStart = Number.isFinite(start) ? Math.round((start - referenceMs) / 86400000) : 999;
  if (event.status === 'live' || event.status === 'ongoing' || daysToStart <= 10) return { key: 'urgent', label: 'عاجل الآن', rank: 0 };
  if (daysToStart <= 30) return { key: 'high', label: 'أولوية عالية', rank: 1 };
  if (!Number.isFinite(start)) return { key: 'needs-date', label: 'يحتاج تاريخًا أوضح', rank: 3 };
  return { key: 'normal', label: 'متابعة دورية', rank: 2 };
}

function activationRequestUrl(event) {
  const subject = `تفعيل جدول حي عبر EventLive: ${event.title}`;
  const body = [
    'مرحباً EventLive،',
    '',
    `نرغب في تفعيل جدول حي لهذه الفعالية: ${event.title}`,
    `المدينة: ${event.city_label || cityLabel(event.city)}`,
    `المكان: ${event.venue || ''}`,
    `التاريخ: ${event.starts_at || ''}`,
    '',
    'المطلوب:',
    '- ملف البرنامج أو رابط المصدر الرسمي',
    '- القاعات والمسارات والمتحدثون إن وجدت',
    '- جهة الاعتماد وبيانات التواصل',
    '',
    `رابط التفاصيل: ${absoluteUrl(String(event.detail_url || 'events.html').replace(/^\.\//, ''))}`
  ].join('\n');
  return `mailto:hello@eventme.live?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function scheduleAcquisitionPlan(event = {}) {
  const text = `${event.source_label || ''} ${event.source_url || ''} ${event.evidence_url || ''}`.toLowerCase();
  if (/monshaat|منشآت/.test(text)) {
    return {
      route: 'monshaat-detail-parser',
      label: 'محلل تفاصيل منشآت',
      next_action: 'افتح صفحات node للفعاليات واجمع وقت كل لقاء/ورشة من محتوى الصفحة أو المرفقات المرتبطة.'
    };
  }
  if (/tuwaiq|futureskills|mcit|code\.mcit|misk|sdaia/.test(text)) {
    return {
      route: 'training-program-parser',
      label: 'محلل برامج ودورات',
      next_action: 'استخرج محاور البرنامج، مدة كل لقاء، ونمط الحضور من صفحة البرنامج أو تقويم التدريب.'
    };
  }
  if (/rfecc|expo|chamber|غرفة|معرض/.test(text)) {
    return {
      route: 'expo-agenda-probe',
      label: 'فحص أجندة المعارض',
      next_action: 'ابحث داخل صفحة المعرض عن agenda/program/opening hours وحوّل ساعات الزيارة والفعاليات المصاحبة إلى جلسات.'
    };
  }
  if (/visitsaudi|visit saudi|season|موسم/.test(text)) {
    return {
      route: 'official-calendar-probe',
      label: 'فحص التقويم الرسمي',
      next_action: 'افتح صفحة التقويم أو الموسم وابحث عن برنامج الأيام، المواقع الفرعية، وساعات التشغيل المعلنة.'
    };
  }
  if (/sfda|food and drug|الغذاء|الدواء/.test(text)) {
    return {
      route: 'workshop-detail-parser',
      label: 'محلل ورش العمل',
      next_action: 'استخرج وقت الورشة، محاور التدريب، ورابط التسجيل من صفحة التفاصيل أو نماذج الحضور.'
    };
  }
  if (/kaust|university|جامعة|college|كلية/.test(text)) {
    return {
      route: 'campus-calendar-parser',
      label: 'محلل تقويم جامعي',
      next_action: 'اجمع تفاصيل المكان داخل الحرم، الفقرات، ورابط التسجيل من صفحة التقويم الجامعي.'
    };
  }
  return {
    route: 'source-detail-probe',
    label: 'فحص صفحة المصدر',
    next_action: 'افتح صفحة المصدر بمتصفح الجلب وابحث عن agenda، schedule، speakers، أو ملف PDF رسمي.'
  };
}

function activationCandidate(event, referenceMs = Date.now()) {
  const priority = activationPriority(event, referenceMs);
  const acquisition = scheduleAcquisitionPlan(event);
  const blockers = [];
  if (!event.live_schedule_ready) blockers.push(event.attendance_window_ready ? 'نافذة الحضور موجودة وتحتاج جدولًا تفصيليًا' : 'لا يوجد رابط جدول حي معتمد');
  if (!Number(event.sessions_count || 0) && !event.attendance_window_ready) blockers.push('لا يوجد عدد جلسات أو نافذة حضور');
  if (!event.source_url && !event.evidence_url) blockers.push('لا يوجد مصدر قابل للفحص');
  return {
    id: event.id,
    title: event.title,
    city: event.city_label || cityLabel(event.city),
    venue: event.venue,
    organizer: event.organizer,
    category: event.category_label || event.category,
    starts_at: event.starts_at,
    ends_at: event.ends_at,
    detail_url: event.detail_url,
    calendar_url: event.ics_url,
    directions_url: event.directions_url,
    source_label: event.source_label,
    source_url: event.source_url,
    evidence_url: event.evidence_url,
    source_confidence: event.source_confidence,
    approval_status: event.approval_status,
    approval_status_label: event.approval_status_label,
    attendance_window_ready: Boolean(event.attendance_window_ready),
    attendance_window: event.attendance_window || null,
    schedule_quality: event.schedule_quality || 'missing',
    sessions_count: Number(event.sessions_count || 0),
    acquisition,
    priority,
    blockers,
    request_url: activationRequestUrl(event)
  };
}

function activationSourceGroups(activationEvents = []) {
  const groups = new Map();
  for (const event of activationEvents) {
    const key = event.source_label || event.source_url || 'مصدر غير محدد';
    const group = groups.get(key) || {
      key,
      source_label: event.source_label || key,
      source_url: event.source_url || '',
      source_host: hostLabel(event.source_url || ''),
      candidates: 0,
      urgent: 0,
      high: 0,
      basic_windows: 0,
      missing_windows: 0,
      route_counts: {},
      next_event_starts_at: '',
      example_events: []
    };
    group.candidates += 1;
    if (event.priority?.key === 'urgent') group.urgent += 1;
    if (event.priority?.key === 'high') group.high += 1;
    if (event.schedule_quality === 'basic-window') group.basic_windows += 1;
    if (!event.attendance_window_ready) group.missing_windows += 1;
    const route = event.acquisition?.route || 'source-detail-probe';
    group.route_counts[route] = (group.route_counts[route] || 0) + 1;
    if (!group.next_event_starts_at || String(event.starts_at || '') < group.next_event_starts_at) group.next_event_starts_at = event.starts_at || '';
    if (group.example_events.length < 5) {
      group.example_events.push({
        id: event.id,
        title: event.title,
        city: event.city,
        starts_at: event.starts_at,
        detail_url: event.detail_url,
        priority: event.priority
      });
    }
    const selectedRoute = Object.entries(group.route_counts).sort((a, b) => b[1] - a[1])[0]?.[0] || route;
    const representative = event.acquisition?.route === selectedRoute
      ? event.acquisition
      : { route: selectedRoute, label: selectedRoute, next_action: event.acquisition?.next_action || 'افحص صفحة المصدر واستخرج البرنامج التفصيلي.' };
    group.acquisition = representative;
    groups.set(key, group);
  }
  return [...groups.values()]
    .map((group) => ({
      ...group,
      route_counts: Object.fromEntries(Object.entries(group.route_counts).sort((a, b) => b[1] - a[1])),
      impact_score: group.candidates * 10 + group.urgent * 8 + group.high * 4 + group.basic_windows
    }))
    .sort((a, b) => b.impact_score - a.impact_score || b.candidates - a.candidates || a.source_label.localeCompare(b.source_label, 'ar'));
}

function writeActivationPage(report) {
  const rows = Array.isArray(report.events) ? report.events : [];
  const groups = Array.isArray(report.source_groups) ? report.source_groups : [];
  const canonical = absoluteUrl('activation.html');
  const topItems = rows.slice(0, 40).map((row, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: row.title,
    url: absoluteUrl(String(row.detail_url || 'events.html').replace(/^\.\//, '')),
    description: row.blockers?.[0] || row.acquisition?.next_action || ''
  }));
  const groupCards = groups.length
    ? groups.slice(0, 12).map((group) => `<article class="activation-card">
        <span class="chip">${escapeHtml(group.acquisition?.label || 'فحص المصدر')}</span>
        <h2>${escapeHtml(group.source_label)}</h2>
        <div class="signal-strip">
          <div class="signal"><span>المرشحون</span><b>${group.candidates}</b></div>
          <div class="signal"><span>عاجل</span><b>${group.urgent}</b></div>
          <div class="signal"><span>نوافذ أساسية</span><b>${group.basic_windows}</b></div>
        </div>
        <p class="muted">${escapeHtml(group.acquisition?.next_action || 'افحص صفحة المصدر واستخرج البرنامج التفصيلي.')}</p>
        <div class="activation-actions">
          ${group.source_url ? `<a class="cta" href="${escapeHtml(safeHref(group.source_url))}">فتح المصدر</a>` : ''}
          <a class="cta" href="./activation.json">JSON</a>
        </div>
      </article>`).join('')
    : '<article class="activation-card"><h2>لا توجد مصادر تحتاج تفعيلًا</h2><p>كل الفعاليات النشطة لديها جدول تفصيلي أو لا توجد مرشحات حالية.</p></article>';
  const candidateRows = rows.slice(0, 60);
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  ${baseHead({
    title: `تفعيل الجداول الحية | ${platformName}`,
    description: 'لوحة EventLive التشغيلية لتحويل الفعاليات ذات نافذة الحضور إلى جداول حية تفصيلية حسب المصدر والأولوية ومسار الاستخراج التالي.',
    canonical,
    noindex: true
  })}
  <link rel="alternate" type="application/json" href="./activation.json" />
  ${operationalPageCss()}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'WebPage', name: `تفعيل الجداول الحية | ${platformName}`, description: 'قائمة تشغيلية للفعاليات التي تحتاج جدولًا حيًا تفصيليًا ومجموعات المصادر الأعلى أثرًا.', url: canonical, inLanguage: 'ar-SA', isPartOf: { '@type': 'WebSite', name: platformName, url: siteUrl }, dateModified: buildAt })}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'Dataset', name: 'EventLive Live Schedule Activation Queue', description: 'مرشحو تفعيل الجداول الحية مجمعون حسب المصدر ومسار الاستخراج.', inLanguage: 'ar-SA', url: absoluteUrl('activation.json'), license: absoluteUrl('ai-policy.txt'), creator: { '@type': 'Organization', name: platformName, url: siteUrl }, variableMeasured: Object.keys(report.totals || {}) })}
  ${jsonLd({ '@context': 'https://schema.org', '@type': 'ItemList', name: 'مرشحو تفعيل الجداول الحية', numberOfItems: rows.length, itemListElement: topItems })}
</head>
<body>
${header('./')}
<main>
  <section class="hero"><div class="wrap"><span class="eyebrow"><span class="live-dot"></span>تشغيل اللايف</span><h1>تفعيل الجداول الحية</h1><p class="lead">هذه اللوحة تقرأ طابور التفعيل مباشرة وتحوّله إلى خطة عمل: أي مصدر نبدأ به، كم فعالية سيفتح، وما مسار الاستخراج المناسب لتحويل نافذة الحضور إلى جدول تفصيلي.</p><div class="signal-strip"><div class="signal"><span>مرشحو التفعيل</span><b>${report.totals?.candidates || 0}</b></div><div class="signal"><span>مصادر مؤثرة</span><b>${report.totals?.source_groups || 0}</b></div><div class="signal"><span>عاجل</span><b>${report.totals?.urgent || 0}</b></div><div class="signal"><span>نوافذ أساسية</span><b>${report.totals?.basic_window_candidates || 0}</b></div></div></div></section>
  <section class="section"><div class="wrap"><h2>مصادر التفعيل الأعلى أثرًا</h2><div class="grid">${groupCards}</div></div></section>
  <section class="section"><div class="wrap"><h2>قائمة التفعيل</h2>${operationalTable(['الفعالية', 'الأولوية', 'المصدر', 'مسار الاستخراج', 'النقص'], candidateRows, (row) => `<tr><th><a href="${escapeHtml(row.detail_url)}">${escapeHtml(row.title)}</a><br><span class="muted">${escapeHtml(row.city)} · ${escapeHtml(row.starts_at || '')}</span></th><td>${escapeHtml(row.priority?.label || '')}</td><td>${escapeHtml(row.source_label || '')}</td><td>${escapeHtml(row.acquisition?.label || '')}<br><span class="muted">${escapeHtml(row.acquisition?.route || '')}</span></td><td>${escapeHtml(row.blockers?.[0] || row.acquisition?.next_action || '')}</td></tr>`)}</div></section>
  <section class="section"><div class="wrap"><article class="readiness"><h2>ملف التشغيل</h2><p>البيانات الكاملة متاحة آليًا من <a href="./activation.json">activation.json</a>، وتشمل المرشحين، مجموعات المصادر، مسار الاستخراج، وروابط الطلب.</p><div class="activation-actions"><a class="cta" href="./organizer-intake.html">استلام برنامج من منظم</a><a class="cta" href="./source-coverage-gaps.html">فجوات المصادر</a><a class="cta" href="./readiness.html">جاهزية التشغيل</a></div></article></div></section>
</main>
${footer('./')}
</body>
</html>`;
  writeText(path.join(distDir, 'activation.html'), html);
}

function writeLiveOperationalFeeds(events) {
  const referenceMs = Date.now();
  const activeEvents = events.filter((event) => event.status !== 'ended');
  const liveEvents = events.filter((event) => event.status === 'live');
  const ongoingPrograms = events.filter((event) => event.status === 'ongoing');
  const upcomingEvents = events.filter((event) => event.status === 'upcoming');
  const liveReady = events.filter((event) => event.live_schedule_ready);
  const attendanceWindowReady = events.filter((event) => event.attendance_window_ready);
  const signals = {
    events: events.length,
    actionable: activeEvents.length,
    live: liveEvents.length,
    upcoming: upcomingEvents.length,
    ongoing_programs: ongoingPrograms.length,
    live_schedule_ready: liveReady.length,
    attendance_window_ready: attendanceWindowReady.length,
    basic_attendance_windows: events.filter((event) => event.schedule_quality === 'basic-window').length,
    needs_activation: activeEvents.filter((event) => !event.live_schedule_ready).length
  };
  const updates = liveUpdatesPayload(events);
  const queue = activeEvents
    .map((event) => ({
      ...compactLiveEvent(event, referenceMs),
      action_url: event.detail_url || './events.html',
      action_label: event.live_schedule_ready ? 'فتح الجدول الحي' : 'فتح بطاقة الفعالية',
      priority_reason: event.live_schedule_ready ? 'أقرب جدول حي جاهز' : 'فعالية قادمة تحتاج متابعة'
    }))
    // Unified attendance-priority rule (WO-3): a multi-day event only leads
    // on its own first day; from day 2 onward it yields to anything
    // starting today. See scripts/event-priority.mjs.
    .sort((a, b) => compareAttendancePriority(a, b, referenceMs));
  queue.forEach((event, index) => { event.priority_score = queue.length - index; });
  const focus = queue[0] || null;
  writeJson('live-status.json', {
    generated_at: buildAt,
    platform: platformName,
    canonical_domain: platformDomain,
    timezone: 'Asia/Riyadh',
    totals: {
      events: events.length,
      live: liveEvents.length,
      ongoing_programs: ongoingPrograms.length,
      upcoming: upcomingEvents.length,
      ended: events.filter((event) => event.status === 'ended').length,
      live_schedule_ready: liveReady.length,
      attendance_window_ready: attendanceWindowReady.length,
      basic_attendance_windows: events.filter((event) => event.schedule_quality === 'basic-window').length,
      needs_activation: activeEvents.filter((event) => !event.live_schedule_ready).length
    },
    focus: {
      next_event: upcomingEvents.sort((a, b) => (dateValue(a.starts_at)?.getTime() || 0) - (dateValue(b.starts_at)?.getTime() || 0)).map((event) => compactLiveEvent(event, referenceMs))[0] || null,
      ongoing_program: ongoingPrograms.map((event) => compactLiveEvent(event, referenceMs))[0] || null,
      next_ready_event: liveReady.filter((event) => event.status !== 'ended').sort((a, b) => (dateValue(a.starts_at)?.getTime() || 0) - (dateValue(b.starts_at)?.getTime() || 0)).map((event) => compactLiveEvent(event, referenceMs))[0] || null
    },
    events: queue
  });
  writeJson('today.json', {
    generated_at: buildAt,
    platform: platformName,
    canonical_domain: platformDomain,
    timezone: 'Asia/Riyadh',
    intent: 'now-attendance-priority',
    storage_key: 'eventlive-saved-events',
    focus,
    queue,
    live_updates: {
      focus: updates.focus,
      queue: updates.updates,
      totals: updates.totals,
      links: {
        page: './updates.html',
        feed: './updates.json'
      }
    },
    signals,
    links: {
      page: './today.html',
      saved_events: './my-events.html',
      platform_status: './live-status.json',
      catalog: './events.json'
    }
  });
  const activationEvents = activeEvents
    .filter((event) => !event.live_schedule_ready || !Number(event.sessions_count || 0))
    .map((event) => activationCandidate(event, referenceMs))
    .sort((a, b) => a.priority.rank - b.priority.rank || (dateValue(a.starts_at)?.getTime() || 0) - (dateValue(b.starts_at)?.getTime() || 0));
  const activationGroups = activationSourceGroups(activationEvents);
  const activationReport = {
    generated_at: buildAt,
    platform: platformName,
    canonical_domain: platformDomain,
    intent: 'live-schedule-activation',
    totals: {
      candidates: activationEvents.length,
      urgent: activationEvents.filter((event) => event.priority.key === 'urgent').length,
      high: activationEvents.filter((event) => event.priority.key === 'high').length,
      needs_date: activationEvents.filter((event) => event.priority.key === 'needs-date').length,
      source_groups: activationGroups.length,
      basic_window_candidates: activationEvents.filter((event) => event.schedule_quality === 'basic-window').length,
      missing_window_candidates: activationEvents.filter((event) => !event.attendance_window_ready).length
    },
    focus: activationEvents[0] || null,
    source_groups: activationGroups,
    events: activationEvents,
    links: {
      events: absoluteUrl('events.json'),
      today: absoluteUrl('today.json'),
      live_status: absoluteUrl('live-status.json'),
      organizer_intake: absoluteUrl('organizer-intake.html')
    }
  };
  writeJson('activation.json', activationReport);
  writeActivationPage(activationReport);
}

function activationRuntimeScript() {
  return `<script>
(function () {
  var events = window.EVENTLIVE_EVENTS || [];
  function qs(name) { return new URLSearchParams(location.search).get(name) || ''; }
  function wantedEventKey() { return (qs('event') || qs('id') || '').trim(); }
  function eventFeedUrl(key) { return '/events/' + encodeURIComponent(key) + '.json'; }
  function rootCalendarUrl(value, key) {
    var text = String(value || '');
    if (/^\\.\\/events\\//.test(text)) return text.slice(1);
    if (/^\\/events\\//.test(text) || /^https?:\\/\\//i.test(text)) return text;
    return key ? '/events/' + encodeURIComponent(key) + '.ics' : './events.ics';
  }
  function normalizeFetchedEvent(event, key) {
    var fileSlug = event.file_slug || key || event.id || '';
    return Object.assign({}, event, {
      file_slug: fileSlug,
      slug: event.slug || fileSlug,
      city_label: event.city_label || event.city || '',
      ics_url: rootCalendarUrl(event.ics_url || event.calendar_url, fileSlug)
    });
  }
  async function fetchJson(url) {
    var response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return response.json();
  }
  async function loadEvents() {
    var wanted = wantedEventKey();
    if (wanted) {
      try {
        events = [normalizeFetchedEvent(await fetchJson(eventFeedUrl(wanted)), wanted)];
        return;
      } catch (error) {
        events = [];
      }
    }
    var today = await fetchJson('./today.json');
    var rows = Array.isArray(today.queue) ? today.queue : (today.focus ? [today.focus] : []);
    events = rows.map(function (event) { return normalizeFetchedEvent(event, event.file_slug || event.id || ''); });
  }
  function localUrl(value) {
    if (!value) return './events.html';
    if (/^https?:\\/\\//i.test(value)) return value;
    return value.replace(/^\\.\\//, './');
  }
  function safeHref(value) {
    try {
      var url = new URL(String(value || '').trim());
      return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '#';
    } catch (error) {
      return '#';
    }
  }
  function abs(value) { return new URL(localUrl(value), location.href).href; }
  function fmt(value, timed) {
    var date = new Date(value || '');
    if (!Number.isFinite(date.getTime())) return 'لم يحدد الوقت';
    return new Intl.DateTimeFormat('ar-SA-u-ca-gregory', { dateStyle: 'medium', ...(timed ? { timeStyle: 'short' } : {}), timeZone: 'Asia/Riyadh' }).format(date);
  }
  ${DURATION_LABEL_RUNTIME_JS}
  function remaining(ms) {
    var value = Math.max(0, ms || 0);
    var day = Math.floor(value / 86400000);
    var hour = Math.floor((value % 86400000) / 3600000);
    var minute = Math.floor((value % 3600000) / 60000);
    return arabicRemainingLabel(day, hour, minute);
  }
  function state(event) {
    var start = new Date(event.starts_at || '').getTime();
    var end = new Date(event.ends_at || event.starts_at || '').getTime();
    var now = Date.now();
    if (!Number.isFinite(start) || !['exact', 'official-session-times'].includes(event.time_precision)) return { label: event.status_label || 'وقت غير مؤكد', note: 'راجع المصدر للوقت المؤكد' };
    if (now < start) return { label: 'قادمة', note: 'تبدأ بعد ' + remaining(start - now) };
    if (Number.isFinite(end) && now <= end) {
      return event.event_kind === 'program'
        ? { label: 'برنامج جارٍ', note: 'البرنامج جارٍ الآن، تنتهي بعد ' + remaining(end - now) }
        : { label: 'مباشرة الآن', note: 'تنتهي بعد ' + remaining(end - now) };
    }
    return { label: 'منتهية', note: 'انتهت منذ ' + remaining(now - (Number.isFinite(end) ? end : start)) };
  }
  function pickEvent() {
    var wanted = wantedEventKey();
    var selected = events.find(function (event) {
      return [event.file_slug, event.id, event.slug].filter(Boolean).includes(wanted);
    });
    if (selected) return selected;
    return events.find(function (event) { return event.status !== 'ended'; }) || events[0] || null;
  }
  function text(selector, value) {
    document.querySelectorAll(selector).forEach(function (el) { el.textContent = value || ''; });
  }
  function attr(selector, name, value) {
    document.querySelectorAll(selector).forEach(function (el) {
      if (value) el.setAttribute(name, value);
      else el.removeAttribute(name);
    });
  }
  function renderSessions(event) {
    var sessions = Array.isArray(event.sessions) ? event.sessions : [];
    document.querySelectorAll('[data-event-sessions]').forEach(function (el) {
      el.replaceChildren();
      if (!sessions.length) {
        var emptyRow = document.createElement('tr');
        var emptyCell = document.createElement('td');
        emptyCell.colSpan = 3;
        emptyCell.textContent = 'لا توجد جلسات تفصيلية منشورة لهذه الفعالية حتى الآن.';
        emptyRow.appendChild(emptyCell);
        el.appendChild(emptyRow);
        return;
      }
      sessions.forEach(function (session) {
        var row = document.createElement('tr');
        [fmt(session.starts_at, session.clock_verified === true), session.title || 'جلسة', session.room || ''].forEach(function (value) {
          var cell = document.createElement('td');
          cell.textContent = value;
          row.appendChild(cell);
        });
        el.appendChild(row);
      });
    });
  }
  function render() {
    var event = pickEvent();
    if (!event) return;
    var current = state(event);
    var detail = abs(event.detail_url);
    var share = abs('share.html?event=' + encodeURIComponent(event.file_slug || event.id || ''));
    text('[data-event-title]', event.title);
    text('[data-event-summary]', event.summary);
    text('[data-event-city]', event.city_label);
    text('[data-event-venue]', event.venue_address || event.venue || event.city_label);
    var exact = ['exact', 'official-session-times'].includes(event.time_precision);
    var endUnknown = event.end_precision === 'unknown' || event.date_precision === 'explicit-start-only' || event.time_precision === 'exact-start-unknown-end';
    text('[data-event-start]', fmt(event.starts_at, exact || event.time_precision === 'exact-start-unknown-end'));
    text('[data-event-end]', endUnknown ? 'لم يُعلن وقت الانتهاء' : fmt(event.ends_at || event.starts_at, exact));
    text('[data-event-status]', current.label);
    text('[data-event-time]', current.note);
    text('[data-event-source]', event.source_label || 'مصدر موثوق');
    text('[data-event-kind]', event.event_kind_label || '');
    text('[data-event-url]', detail);
    attr('[data-event-link]', 'href', detail);
    attr('[data-event-share-link]', 'href', share);
    attr('[data-event-calendar]', 'href', localUrl(event.ics_url));
    var sourceHref = event.source_url || event.evidence_url;
    var directionsHref = event.directions_url || event.maps_url;
    attr('[data-event-source-link]', 'href', sourceHref ? safeHref(sourceHref) : detail);
    attr('[data-event-directions]', 'href', directionsHref ? safeHref(directionsHref) : detail);
    attr('[data-event-image]', 'src', localUrl(event.image_url));
    attr('[data-event-image]', 'alt', event.image_alt || event.title);
    attr('[data-whatsapp]', 'href', 'https://wa.me/?text=' + encodeURIComponent(event.title + ' - ' + detail));
    renderSessions(event);
  }
  function start() {
    render();
    setInterval(render, 60000);
  }
  if (events.length) start();
  else loadEvents().then(start).catch(function () { render(); });
})();
</script>`;
}

function activationPageShell({ fileName, title, description, body, extraCss = '' }) {
  const canonical = absoluteUrl(fileName);
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  ${baseHead({ title: `${title} | ${platformName}`, description, canonical })}
  ${pageCss}
  <style>
    .activation-card{background:#fff;border:1px solid var(--line);border-radius:8px;padding:18px}
    .activation-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:16px}
    .activation-hero{padding:38px 0;background:linear-gradient(135deg,var(--green-dark),var(--green));color:#fff}
    .activation-hero h1{font-size:clamp(1.9rem,4vw,3.4rem)}
    .activation-table{width:100%;border-collapse:collapse;background:#fff;border:1px solid var(--line)}
    .activation-table th,.activation-table td{border:1px solid var(--line);padding:10px;text-align:right;vertical-align:top}
    .activation-table th{background:#eef5ef}
    .poster-qr{width:min(260px,100%);aspect-ratio:1;border:1px solid var(--line);border-radius:8px;background:#fff;padding:12px}
    .event-url{direction:ltr;text-align:left;word-break:break-all}
    @media print{.topbar,.footer,.activation-actions{display:none}.activation-hero{background:#fff;color:#10231d;padding:0 0 18px}.section{padding:14px 0}.activation-card{box-shadow:none}}
    ${extraCss}
  </style>
</head>
<body>
${header('./')}
${body}
${footer('./')}
${activationRuntimeScript()}
</body>
</html>`;
  // The share page is deliberately outside this patch. The two print/signage
  // utilities keep their markup and runtime and borrow the visitor shell.
  const utility = fileName === 'print.html' ? 'print' : fileName === 'signage.html' ? 'signage' : '';
  if (!utility) return html;
  return attachScene(html.replace('<html ', `<html data-sc-utility="${utility}" `), null, 'page')
    .replace('</head>', '  <link rel="stylesheet" href="/assets/scene/utility.css">\n</head>');
}

async function writeActivationUtilityPages() {
  writeText(path.join(distDir, 'qr-event.svg'), await QRCode.toString(absoluteUrl('events.html'), { type: 'svg', color: { dark: '#10231d', light: '#ffffff' } }));
  writeText(path.join(distDir, 'qr-share.svg'), await QRCode.toString(absoluteUrl('share.html'), { type: 'svg', color: { dark: '#0d6b52', light: '#ffffff' } }));
  writeText(path.join(distDir, 'qr-today.svg'), await QRCode.toString(absoluteUrl('today-events.html'), { type: 'svg', color: { dark: '#e5484d', light: '#ffffff' } }));

  const hero = (eyebrow, headline) => `<section class="activation-hero"><div class="wrap"><span class="eyebrow"><span class="live-dot"></span>${eyebrow}</span><h1 data-event-title>${headline}</h1><p class="lead" data-event-summary>اختر فعالية من EventLive لعرض تفاصيلها الحية.</p><div class="signal-strip"><div class="signal"><span>الحالة</span><b data-event-status>...</b></div><div class="signal"><span>الوقت الحي</span><b data-event-time>...</b></div><div class="signal"><span>المدينة</span><b data-event-city>...</b></div><div class="signal"><span>النوع</span><b data-event-kind>...</b></div></div></div></section>`;

  writeText(path.join(distDir, 'print.html'), activationPageShell({
    fileName: 'print.html',
    title: 'نسخة طباعة الفعالية',
    description: 'نسخة طباعة عامة لأي فعالية في EventLive تعرض الوقت الحي، الموقع، المصدر، الجلسات وروابط الحضور بدون الاعتماد على ملفات تسليم قديمة.',
    body: `<main>${hero('نسخة طباعة جاهزة', 'نسخة طباعة الفعالية')}<section class="section"><div class="wrap"><article class="activation-card"><div class="grid"><div><h2>بيانات الحضور</h2><p><strong>الموقع:</strong> <span data-event-venue></span></p><p><strong>البداية:</strong> <span data-event-start></span></p><p><strong>النهاية:</strong> <span data-event-end></span></p><p><strong>المصدر:</strong> <span data-event-source></span></p></div><div><img class="cover" data-event-image src="./assets/eventlive-hero.png" alt="EventLive" /></div></div><div class="activation-actions"><a class="cta" data-event-link href="./events.html">افتح صفحة الفعالية</a><a class="cta" data-event-calendar href="./events.ics">أضف للتقويم</a><button class="cta" type="button" onclick="window.print()">طباعة</button></div></article><h2>الجدول الحي</h2><table class="activation-table"><thead><tr><th>الوقت</th><th>الفقرة</th><th>المكان</th></tr></thead><tbody data-event-sessions></tbody></table></div></section></main>`
  }));

  writeText(path.join(distDir, 'share.html'), activationPageShell({
    fileName: 'share.html',
    title: 'مشاركة الفعالية',
    description: 'صفحة مشاركة EventLive العامة لأي فعالية موثوقة مع رابط مباشر وواتساب وتقويم ومصدر، وتعمل تلقائيًا من معرف الفعالية في الرابط.',
    body: `<main>${hero('مشاركة سريعة', 'مشاركة الفعالية')}<section class="section"><div class="wrap grid"><article class="activation-card"><img class="cover" data-event-image src="./assets/eventlive-hero.png" alt="EventLive" /><h2 data-event-title>فعالية EventLive</h2><p data-event-summary></p><p class="event-url" data-event-url></p><div class="activation-actions"><a class="cta" data-event-link href="./events.html">افتح التفاصيل</a><a class="cta" data-whatsapp href="https://wa.me/">واتساب</a><a class="cta" data-event-calendar href="./events.ics">التقويم</a><a class="cta" data-event-source-link href="./sources.html">المصدر</a></div></article><aside class="activation-card"><img class="poster-qr" src="./qr-share.svg" alt="QR يفتح صفحة مشاركة EventLive" /><h2>QR المشاركة</h2><p>يمكّن الزائر من فتح صفحة مشاركة EventLive ثم الوصول إلى الفعالية المختارة من الرابط.</p><p><strong>المدينة:</strong> <span data-event-city></span></p><p><strong>الوقت:</strong> <span data-event-time></span></p></aside></div></section></main>`
  }));

  writeText(path.join(distDir, 'signage.html'), activationPageShell({
    fileName: 'signage.html',
    title: 'لافتة QR للفعالية',
    description: 'لافتة QR حديثة من EventLive للاستخدام في مداخل الفعاليات والشاشات، تعرض اسم الفعالية والوقت الحي ورابطها الرسمي.',
    extraCss: '.activation-hero{min-height:52vh;display:grid;align-items:center}.poster-title{font-size:clamp(2rem,5vw,4.8rem);line-height:1.15}.poster-qr{width:min(360px,100%)}',
    body: `<main>${hero('لافتة حضور مباشرة', 'لافتة QR للفعالية')}<section class="section"><div class="wrap grid"><article class="activation-card"><h2 class="poster-title" data-event-title>فعالية EventLive</h2><p class="lead" data-event-summary></p><div class="signal-strip"><div class="signal"><span>البداية</span><b data-event-start></b></div><div class="signal"><span>النهاية</span><b data-event-end></b></div><div class="signal"><span>الموقع</span><b data-event-venue></b></div></div><div class="activation-actions"><a class="cta" data-event-link href="./events.html">افتح التفاصيل</a><a class="cta" data-event-directions href="./events.html">الاتجاهات</a></div></article><aside class="activation-card"><img class="poster-qr" src="./qr-event.svg" alt="QR يفتح فعاليات EventLive" /><h2>امسح للوصول إلى EventLive</h2><p class="event-url" data-event-url></p></aside></div></section></main>`
  }));
}

function writeAttendancePage() {
  const canonical = absoluteUrl('attendance.html');
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  ${baseHead({ title: 'محفوظاتي للحضور | EventLive', description: 'فعالياتك المحفوظة وجداولها واتجاهاتها على هذا الجهاز، متاحة عند ضعف الاتصال.', canonical, noindex: true })}
  ${pageCss}
  <style>
    .attendance-list{display:grid;gap:14px}.attendance-item{display:grid;grid-template-columns:160px 1fr;gap:16px;background:#fff;border:1px solid var(--line);border-radius:8px;overflow:hidden}.attendance-item img{width:100%;height:100%;min-height:150px;object-fit:cover}.attendance-body{padding:16px}.attendance-body h2{margin:0 0 6px}.attendance-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}.attendance-remove{background:#fff;color:var(--live);border:1px solid rgba(229,72,77,.35)}.attendance-empty{background:#fff;border:1px solid var(--line);border-radius:8px;padding:24px;text-align:center}.network-state{display:inline-flex;align-items:center;gap:8px;margin-top:12px;padding:6px 10px;border-radius:999px;background:rgba(255,255,255,.12)}@media(max-width:620px){.attendance-item{grid-template-columns:1fr}.attendance-item img{aspect-ratio:16/9;min-height:0}.attendance-body{padding:14px}}
  </style>
</head>
<body data-page-kind="attendance">
${header('./')}
<main>
  <section class="hero"><div class="wrap"><span class="eyebrow"><span class="live-dot"></span>جاهزة وقت الفعالية</span><h1>محفوظاتي للحضور</h1><p class="lead">احفظ الفعالية التي تنوي حضورها لتجد هنا جدولها المباشر، موقعها واتجاهاتها، حتى عند ضعف الشبكة.</p><span class="network-state" data-network-state aria-live="polite">جاري فحص الاتصال...</span></div></section>
  <section class="section"><div class="wrap"><div class="attendance-list" data-attendance-list aria-live="polite"></div><div class="attendance-empty" data-attendance-empty hidden><h2>لم تحفظ فعالية بعد</h2><p>افتح أي فعالية قادمة واضغط «احفظ للحضور» لتظهر هنا.</p><a class="cta" href="./events.html">استكشف الفعاليات</a></div></div></section>
</main>
${footer('./')}
<script id="eventlive-attendance-dashboard">
(function () {
  var storageKey = 'eventlive-attendance-events';
  var list = document.querySelector('[data-attendance-list]');
  var empty = document.querySelector('[data-attendance-empty]');
  var network = document.querySelector('[data-network-state]');
  function savedEvents() { try { return JSON.parse(localStorage.getItem(storageKey) || '{}') || {}; } catch (error) { return {}; } }
  function updateNetwork() { network.textContent = navigator.onLine ? 'متصل، الجداول تتحدث عند توفر جديد' : 'دون اتصال، نعرض آخر نسخة محفوظة'; }
  function eventJsonPath(saved) { return String(saved.path || '').replace(/\\.html(?:[?#].*)?$/, '.json'); }
  function el(name, className, text) { var node = document.createElement(name); if (className) node.className = className; if (text) node.textContent = text; return node; }
  function safeHref(value) { try { var url = new URL(String(value || '').trim()); return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '#'; } catch (error) { return '#'; } }
  function removeEvent(eventId, card) {
    var saved = savedEvents(); delete saved[eventId]; localStorage.setItem(storageKey, JSON.stringify(saved)); card.remove();
    if (!list.children.length) empty.hidden = false;
    if (typeof window.eventLiveTrack === 'function') window.eventLiveTrack('attendance_mode_removed', { event_id: eventId });
  }
  function renderCard(eventId, saved, event) {
    var card = el('article', 'attendance-item');
    var image = el('img'); image.src = event.image_url || './assets/eventlive-hero.png'; image.alt = event.image_alt || event.title || 'فعالية محفوظة'; image.loading = 'lazy';
    var body = el('div', 'attendance-body'); body.append(el('h2', '', event.title || eventId));
    body.append(el('p', '', [event.city_label || event.city, event.venue].filter(Boolean).join(' · ')));
    body.append(el('p', '', event.status_label || 'محفوظة للحضور'));
    var actions = el('div', 'attendance-actions');
    var open = el('a', 'cta', 'افتح الجدول'); open.href = saved.path || './events.html';
    actions.append(open);
    if (event.directions_url) { var directions = el('a', 'cta', 'الاتجاهات'); directions.href = safeHref(event.directions_url); actions.append(directions); }
    var remove = el('button', 'cta attendance-remove', 'إزالة'); remove.type = 'button'; remove.addEventListener('click', function () { removeEvent(eventId, card); }); actions.append(remove);
    body.append(actions); card.append(image, body); list.append(card);
  }
  async function render() {
    var saved = savedEvents(); var entries = Object.entries(saved).sort(function (a, b) { return String(b[1].savedAt || '').localeCompare(String(a[1].savedAt || '')); });
    list.innerHTML = ''; empty.hidden = entries.length > 0;
    for (const entry of entries) {
      var eventId = entry[0], savedItem = entry[1];
      try { var response = await fetch(eventJsonPath(savedItem)); if (!response.ok) throw new Error('unavailable'); renderCard(eventId, savedItem, await response.json()); }
      catch (error) { renderCard(eventId, savedItem, { title: eventId, status_label: 'النسخة التفصيلية غير متاحة بعد' }); }
    }
  }
  window.addEventListener('online', updateNetwork); window.addEventListener('offline', updateNetwork); updateNetwork(); render();
})();
</script>
</body>
</html>`;
  writeText(path.join(distDir, 'attendance.html'), html);
}

function normalizePublicHref(value = '') {
  return String(value || '')
    .replace(/^https?:\/\/eventme\.live\//, './')
    .replace(/^\//, './')
    .replace(/^(?!\.\/)/, './');
}

function enhanceHomeRuntime(html, events) {
  const byUrl = new Map();
  for (const event of events) {
    byUrl.set(normalizePublicHref(event.detail_url), event);
    byUrl.set(normalizePublicHref(`events/${event.file_slug}.html`), event);
  }
  let next = html.replace(/<article class="card">[\s\S]*?<\/article>/g, (block) => {
    const href = block.match(/href="([^"]+)"/)?.[1] || '';
    const event = byUrl.get(normalizePublicHref(href));
    if (!event) return block;
    const liveTime = `<div class="card-when" data-live-time ${runtimeAttrs(event)}>${escapeHtml(staticWhenText(event))}</div>`;
    if (/<div class="card-when"[\s\S]*?<\/div>/.test(block)) {
      return block.replace(/<div class="card-when"[\s\S]*?<\/div>/, liveTime);
    }
    return block.replace(/(<div class="card-foot">)/, `${liveTime}\n          $1`);
  });
  // \s* for the same reason as the strips in decorateBrandHtml: the append below
  // ends with \n</body>, so a strip that stops at </script> leaves that newline
  // behind and the page gains one blank line per build, forever.
  next = next.replace(/<script id="eventlive-runtime-clock">[\s\S]*?<\/script>\s*/g, '');
  return next.replace(/<\/body>/i, `<script id="eventlive-runtime-clock">${liveRuntimeScript().replace(/^<script>|<\/script>$/g, '')}</script>\n</body>`);
}

function homeTimelineSection({ id, windowName, title, events, catalogCount = events.length, href, linkLabel, slots = null, limit = 8, extraHtml = '' }) {
  const shown = Math.min(limit, events.length);
  const cards = events.slice(0, limit).map((event) => homeEventCard(event, slots?.get(event.id))).join('\n');
  const content = cards || `<p class="empty-state">لا توجد فعاليات مؤكدة في هذه النافذة حتى الآن. <a href="${href}">استعرض أقرب الفعاليات</a>.</p>`;
  return `<section class="h-section" id="${id}" data-home-window="${windowName}">
      ${extraHtml}<div class="h-section-head">
        <div>
          <h2>${title}</h2>
          <p data-shelf-count="${catalogCount}" data-shelf-window="${windowName}" data-shelf-scope="catalog">${escapeHtml(homeShelfSummary(catalogCount, windowName, 'catalog'))}</p>
          <p data-shelf-count="${shown}" data-shelf-window="${windowName}" data-shelf-scope="shown">${escapeHtml(homeShelfSummary(shown, windowName, 'shown'))}</p>
        </div>
        <a class="more-link" href="${href}">${linkLabel}</a>
      </div>
      <div class="card-row" role="region" aria-label="${title}" tabindex="0">
${content}
      </div>
    </section>`;
}

function patchHomeTickerClockRuntime(html) {
  // The homepage is a retained shell. Replace its clock as one versioned,
  // idempotent block so rebuilding cannot leave the old precision-blind code.
  const replacement = `/* eventlive-home-precision-clock:start */
      ${clockPrecisionRuntimeScript()}
      function pickFocus(now) {
        var live = null, next = null, ongoing = null;
        for (var i = 0; i < ticker.length; i += 1) {
          var ev = ticker[i];
          var s = new Date(ev.s).getTime(), e = new Date(ev.e || ev.s).getTime();
          if (!Number.isFinite(s) || !Number.isFinite(e) || e < s) continue;
          var sourced = hasRuntimeClock(ev.p);
          var today = riyadhDateKey(now), firstDay = riyadhDateKey(s), lastDay = riyadhDateKey(e);
          var active = sourced ? now >= s && now <= e : today >= firstDay && today <= lastDay;
          if (active && sourced && ev.k !== 'program' && e - s <= ${LIVE_CLAIM_MAX_WINDOW_HOURS} * 3600000 && !live) live = ev;
          if ((sourced ? s > now : firstDay > today) && (!next || s < new Date(next.s).getTime())) next = ev;
          if (active && !ongoing) ongoing = ev;
        }
        return { live: live, next: next, ongoing: ongoing };
      }
      function two(n) { return n < 10 ? '0' + n : String(n); }
      function tick() {
        // The existing carousel owns its visible board; resume this clock when
        // that carousel hands back to the single-event surface.
        if (boardSingle && boardSingle.hidden) return;
        var now = Date.now();
        var f = pickFocus(now);
        var ev = f.live || f.next || f.ongoing;
        var sourced = ev && hasRuntimeClock(ev.p);
        var target = sourced && (f.live || f.next) ? new Date(f.live ? ev.e : ev.s).getTime() : null;
        if (ev) {
          boardTitle.textContent = ev.t;
          try {
            var options = { dateStyle: 'short', timeZone: 'Asia/Riyadh' };
            if (sourced && (f.live || f.next)) options.timeStyle = 'short';
            var until = !!f.live || !f.next;
            var metaWhen = new Intl.DateTimeFormat('ar-SA', options).format(new Date(until ? ev.e || ev.s : ev.s));
            boardMeta.textContent = ev.c + ' · ' + (until ? 'حتى ' : '') + metaWhen + (sourced ? '' : ' · وقت غير مؤكد');
          } catch (metaError) {
            boardMeta.textContent = ev.c + (sourced ? '' : ' · وقت غير مؤكد');
          }
          boardCta.href = ev.u;
          if (f.live) {
            boardLabel.innerHTML = '<span class="live-dot"></span>يحدث الآن — ينتهي خلال';
            boardCta.textContent = ev.r ? 'افتح الجدول الحي' : 'التفاصيل والتذكير';
          } else if (f.next) {
            boardLabel.textContent = sourced ? 'أقرب فعالية — تبدأ خلال' : 'أقرب فعالية · وقت غير مؤكد';
            boardCta.textContent = 'التفاصيل والتذكير';
          } else {
            boardLabel.textContent = 'مستمرة هذه الأيام';
            boardCta.textContent = 'التفاصيل والتذكير';
          }
        } else {
          boardLabel.textContent = 'لا توجد فعالية قادمة';
          boardTitle.textContent = 'استعرض الكتالوج';
          boardMeta.textContent = '';
          boardCta.href = './events.html';
          boardCta.textContent = 'استعرض الكتالوج';
        }
        var boardCountdownBox = document.getElementById('boardCountdown');
        if (Number.isFinite(target)) {
          if (boardCountdownBox) boardCountdownBox.style.display = '';
          var ms = Math.max(0, target - now);
          var d = Math.floor(ms / 86400000);
          var h = Math.floor(ms % 86400000 / 3600000);
          var m = Math.floor(ms % 3600000 / 60000);
          var s = Math.floor(ms % 60000 / 1000);
          cdD.textContent = String(d); cdH.textContent = two(h); cdM.textContent = two(m); cdS.textContent = two(s);
        } else {
          if (boardCountdownBox) boardCountdownBox.style.display = 'none';
          cdD.textContent = cdH.textContent = cdM.textContent = cdS.textContent = '';
        }
      }
      tick();
      setInterval(tick, 1000);
      /* eventlive-home-precision-clock:end */`;
  const previous = /\/\* eventlive-home-precision-clock:start \*\/[\s\S]*?\/\* eventlive-home-precision-clock:end \*\//;
  if (previous.test(html)) return html.replace(previous, () => replacement);
  return html.replace(/function pickFocus\(now\)\s*\{[\s\S]*?setInterval\(tick,\s*1000\);/, () => replacement);
}

// WO-1: the carousel JS lives in the retained homepage shell. Its counter
// tail therefore needs an idempotent patch alongside the regenerated markup.
// Built-output checks in mobile-browsing-regression-test and
// event-priority-regression-test catch a shell change that makes this no-op.
function patchBoardLiveCounterRuntime(html) {
  const oldShowCardTail = `        dots.forEach(function (dot, i) {
            var isActive = i === activeIndex;
            dot.classList.toggle('is-active', isActive);
            dot.setAttribute('aria-current', isActive ? 'true' : 'false');
          });
        }`;
  const newShowCardTail = `        dots.forEach(function (dot, i) {
            var isActive = i === activeIndex;
            dot.classList.toggle('is-active', isActive);
            dot.setAttribute('aria-current', isActive ? 'true' : 'false');
          });
          var countCurrent = boardLive.querySelector('.board-live-count-current');
          if (countCurrent) countCurrent.textContent = String(activeIndex + 1);
        }`;
  return html.includes(oldShowCardTail) ? html.replace(oldShowCardTail, newShowCardTail) : html;
}

// The retained homepage shell is a build input. Support both the original
// inline block and the already-generated block on repeat/incremental builds.
function patchHomeSearchIndex(html, searchData) {
  const source = './home-search.json';
  const cities = [...new Map(searchData.filter((row) => row.k).map((row) => [row.k, row.c]))];
  const start = '/* eventlive-home-search-index:start */';
  const end = '/* eventlive-home-search-index:end */';
  const generated = [start, 'var searchData = null;',
    `var homeSearchSource = ${scriptValue(source)};`,
    `var homeSearchCities = ${scriptValue(cities)};`,
    String.raw`      var input = document.getElementById('homeSearch');
      var resultsEl = document.getElementById('searchResults');
      function norm(v) {
        return String(v || '').toLowerCase()
          .replace(/[\u064B-\u0652]/g, '')
          .replace(/[\u0623\u0625\u0622]/g, '\u0627')
          .replace(/\u0629/g, '\u0647')
          .replace(/\u0649/g, '\u064A')
          .replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ')
          .trim();
      }
      function cityIntent(v) {
        var q = norm(v);
        var aliases = {
          '\u0627\u0644\u062e\u0628\u0631': 'Khobar', '\u062e\u0628\u0631': 'Khobar', khobar: 'Khobar', 'al khobar': 'Khobar', alkobar: 'Khobar', alkhobar: 'Khobar',
          '\u0627\u0644\u0631\u064a\u0627\u0636': 'Riyadh', riyadh: 'Riyadh',
          '\u062c\u062f\u0647': 'Jeddah', jeddah: 'Jeddah',
          '\u0627\u0644\u062f\u0645\u0627\u0645': 'Dammam', dammam: 'Dammam',
          '\u0627\u0644\u0638\u0647\u0631\u0627\u0646': 'Dhahran', dhahran: 'Dhahran'
        };
        if (aliases[q]) return aliases[q];
        for (var i = 0; i < searchData.length; i += 1) {
          if (norm(searchData[i].c) === q || norm(searchData[i].k) === q) return searchData[i].k;
        }
        return '';
      }
      var cityScope = document.getElementById('homeSearchCity');
      var dayScope = document.getElementById('homeSearchDate');
      var anyCity = document.documentElement.lang.startsWith('en') ? 'All cities' : 'كل المدن';
      cityScope.add(new Option(anyCity, ''));
      homeSearchCities.slice().sort(function (a, b) { return a[1].localeCompare(b[1], document.documentElement.lang); })
        .forEach(function (row) { cityScope.add(new Option(row[1], row[0])); });
      function scopedSearchUrl() {
        var params = new URLSearchParams();
        if (input.value.trim()) params.set('q', input.value.trim());
        if (cityScope.value) params.set('city', cityScope.value);
        if (dayScope.value) params.set('day', dayScope.value);
        return './events.html?' + params.toString();
      }
      var searchLoad, searchPending = false, searchQueued = false;
      function loadHomeSearch() {
        if (!searchLoad) {
          searchLoad = fetch(homeSearchSource, { cache: 'no-cache', priority: 'low' }).then(function (response) {
            if (!response.ok) throw new Error('Home search index unavailable');
            return response.json();
          }).then(function (rows) {
            if (!Array.isArray(rows)) throw new Error('Invalid home search index');
            searchData = rows;
          }).catch(function () {
            searchLoad = null; // Retry on the next interaction, not in a loop.
          });
        }
        return searchLoad;
      }
      function showSearch(loaded) {
        searchPending = true;
        var q = norm(input.value.trim()).replace(/\s+/g, ' ');
        if (q.length < 2 && !cityScope.value && !dayScope.value) { resultsEl.classList.remove('open'); resultsEl.innerHTML = ''; return; }
        if (searchData === null && loaded !== true) {
          resultsEl.classList.remove('open');
          resultsEl.innerHTML = '';
          if (!searchQueued) {
            searchQueued = true;
            loadHomeSearch().then(function () {
              searchQueued = false;
              if (searchPending) showSearch(true);
            });
          }
          return;
        }
        var targetCity = searchData ? cityIntent(input.value) : '';
        var hits = [];
        for (var i = 0; searchData && i < searchData.length && hits.length < 6; i += 1) {
          var row = searchData[i];
          if (cityScope.value && row.k !== cityScope.value) continue;
          if (dayScope.value && (!row.from || !row.to || dayScope.value < row.from || dayScope.value > row.to)) continue;
          if (targetCity ? row.k === targetCity : (norm(row.t).indexOf(q) !== -1 || norm(row.c).indexOf(q) !== -1 || norm(row.a).indexOf(q) !== -1)) hits.push(row);
        }
        var searchUrl = scopedSearchUrl();
        if (!hits.length) { resultsEl.innerHTML = '<a href="' + searchUrl + '">لا نتائج مباشرة — افتح البحث الكامل</a>'; }
        else {
          resultsEl.innerHTML = hits.map(function (row) {
            return '<a href="' + row.u + '"><span>' + row.t + '</span><span class="s-meta">' + row.c + ' · ' + row.d + '</span></a>';
          }).join('');
        }
        resultsEl.classList.add('open');
      }
      [input, cityScope, dayScope].forEach(function (field) { field.addEventListener('input', showSearch); });
      document.addEventListener('click', function (evt) {
        if (!evt.target.closest('.search-box')) {
          searchPending = false;
          resultsEl.classList.remove('open');
        }
      });
      input.addEventListener('keydown', function (evt) {
        if (evt.key === 'Enter') {
          evt.preventDefault();
          window.location.href = scopedSearchUrl();
        }
      });
      // Give the initial render a frame before starting a low-priority data
      // request. A visitor who types sooner starts it immediately instead.
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(function () { requestAnimationFrame(loadHomeSearch); });
      }`,
    end].join('\n      ');
  const current = /\/\* eventlive-home-search-index:start \*\/[\s\S]*?\/\* eventlive-home-search-index:end \*\//;
  const legacy = /var searchData = [\s\S]*?;\s*var input = document\.getElementById\('homeSearch'\);[\s\S]*?(?=\r?\n\r?\n      if \('serviceWorker' in navigator\))/;
  const block = current.test(html) ? current : legacy;
  if (!block.test(html)) throw new Error('Homepage search shell not found');
  return html.replace(block, () => generated);
}

function patchHomePage(events) {
  const indexPath = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexPath)) return false;
  const html = fs.readFileSync(indexPath, 'utf8');
  // One build snapshot for all home timeline windows and month day anchors.
  // A build may cross midnight in Riyadh before rendering this page.
  const now = Date.parse(buildAt);
  const upcoming = sortEventsByStart(events.filter((event) => event.status !== 'ended'));
  const todayKey = riyadhDateKey(now);
  const tomorrowKey = riyadhDateKey(now + (24 * 60 * 60 * 1000));
  const weekLimit = now + (7 * 24 * 60 * 60 * 1000);
  // Unified attendance-priority rule (WO-3): sort `upcoming` once with the
  // shared comparator and reuse it everywhere on this page that needs to
  // know "which event leads" — the today window, the hero board's top
  // pick, and the ticker all derive from this single ordering instead of
  // each rolling its own priority logic.
  const prioritized = [...upcoming].sort((a, b) => compareAttendancePriority(a, b, now));
  const todayEvents = prioritized.filter((event) => {
    const start = dateValue(event.starts_at)?.getTime();
    if (!Number.isFinite(start)) return false;
    const startsToday = riyadhDateKey(start) === todayKey;
    return startsToday || isLiveMoment(event, now);
  });
  // WO-1: the homepage "live now" board carousel. `prioritized` is already
  // ordered by the unified attendance-priority rule, so filtering it with
  // the same shared isLiveMoment() predicate used above (imported from
  // scripts/event-priority.mjs — do not re-derive this inline) yields every
  // currently-live moment, in priority order, ready for static injection.
  const liveEvents = prioritized.filter((event) => isLiveMoment(event, now));
  const usedIds = new Set(todayEvents.map((event) => event.id));
  const tomorrowEvents = sortEventsByStart(upcoming.filter((event) => {
    if (usedIds.has(event.id)) return false;
    return riyadhDateKey(event.starts_at) === tomorrowKey;
  }));
  tomorrowEvents.forEach((event) => usedIds.add(event.id));
  const weekEvents = sortEventsByStart(upcoming.filter((event) => {
    if (usedIds.has(event.id)) return false;
    const start = dateValue(event.starts_at)?.getTime();
    return Number.isFinite(start) && start > now && start <= weekLimit;
  }));
  // WO-2: the "this month" section chains off the same usedIds exclusion
  // ladder as today/tomorrow/week (see the comment above `usedIds`), so
  // weekEvents must close the chain here before monthEvents reads it —
  // the three earlier sections never needed this because week was the last
  // one in the chain until now.
  weekEvents.forEach((event) => usedIds.add(event.id));
  // monthEnd/remainingDays both key off buildAt (not `now`) so this
  // homepage computation and writeTemporalPages' this-month.html day
  // anchors (scripts/generate-site.mjs) agree on the exact same reference
  // instant — see scripts/home-month-calendar.mjs's header comment for why
  // that agreement is what makes every #day-YYYY-MM-DD link resolve.
  const monthReference = Date.parse(buildAt);
  const monthEnd = riyadhMonthEndExclusive(monthReference);
  const monthEvents = sortEventsByStart(upcoming.filter((event) => {
    if (usedIds.has(event.id)) return false;
    const start = dateValue(event.starts_at)?.getTime();
    return Number.isFinite(start) && start > weekLimit && start < monthEnd;
  }));
  monthEvents.forEach((event) => usedIds.add(event.id));
  const remainingDays = remainingMonthDays(events, monthReference);
  const calendarStripHtml = homeCalendarStrip(remainingDays);
  const nextEvent = prioritized[0] || events[0];
  // Homepage projection only: excluded rows stay in the temporal/catalog feeds.
  const featured = selectFeaturedHomeShelves(prioritized, now, sourceImageIndex(imageCacheManifest.images));
  // One shared total order (slot start, attendance priority, id): see orderHomeShelf.
  const featuredToday = orderHomeShelf(upcoming, featured.today, now);
  const featuredTomorrow = orderHomeShelf(upcoming, featured.tomorrow, now);
  // Reserve both lead windows (including explicit sessions) before other shelves,
  // so a promoted ongoing event is not repeated lower on the same homepage.
  const isFeatured = event => featured.today.has(event.id) || featured.tomorrow.has(event.id);
  const timelineSections = [
    homeTimelineSection({ id: 'soon', windowName: 'today', title: 'اليوم في السعودية', events: featuredToday, catalogCount: homeDayCatalogIds(upcoming, 'today', now).size, slots: featured.today, href: './today-events.html', linkLabel: 'كل فعاليات اليوم' }),
    homeTimelineSection({ id: 'tomorrow', windowName: 'tomorrow', title: 'غدًا', events: featuredTomorrow, catalogCount: homeDayCatalogIds(upcoming, 'tomorrow', now).size, slots: featured.tomorrow, href: './saudi-events-tomorrow.html', linkLabel: 'كل فعاليات الغد' }),
    homeTimelineSection({ id: 'week', windowName: 'week', title: 'هذا الأسبوع', events: weekEvents.filter(event => !isFeatured(event)), catalogCount: weekEvents.length, href: './this-week.html', linkLabel: 'استعرض الأسبوع' }),
    homeTimelineSection({ id: 'month', windowName: 'month', title: 'لاحقًا هذا الشهر', events: monthEvents.filter(event => !isFeatured(event)), catalogCount: monthEvents.length, href: './this-month.html', linkLabel: 'استعرض الشهر كاملًا', limit: 12, extraHtml: calendarStripHtml })
  ].join('\n');
  const tenDaysFromNow = now + (10 * 24 * 60 * 60 * 1000);
  const withinTenDays = upcoming.filter((event) => {
    const start = dateValue(event.starts_at)?.getTime();
    return Number.isFinite(start) && start >= now && start <= tenDaysFromNow;
  }).length;
  const sourceCount = unique(events.map((event) => event.source_label)).length;
  const cityCount = unique(events.map((event) => event.city)).length;
  const liveReadyCount = events.filter((event) => event.live_schedule_ready).length;
  const itemList = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'فعاليات السعودية القادمة | EventLive',
    numberOfItems: upcoming.length,
    itemListElement: upcoming.slice(0, 24).map((event, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      url: absoluteUrl(compactEventUrl(event)),
      name: event.title
    }))
  };
  // `prioritized` already orders every non-ended event by the unified
  // attendance-priority rule (WO-3), so the ticker is just that ordering,
  // capped to 120 rows — no separate live/future bucketing needed.
  const ticker = prioritized.slice(0, 120).map(homeTickerEvent);
  const searchData = events.map(homeSearchEvent);
  fs.writeFileSync(path.join(distDir, 'home-search.json'), JSON.stringify(searchData));
  // WO-1: board mode is decided once, at build time, from `liveEvents` —
  // the client script only rotates the pre-baked cards below, it never
  // re-decides live vs. non-live mode itself (see the runtime script's
  // tick() guard in the dist/index.html shell).
  const boardSingleOpenTag = liveEvents.length > 0
    ? '<div class="board-single" id="boardSingle" hidden>'
    : '<div class="board-single" id="boardSingle">';
  // homeBoardLiveSection (scripts/home-board-live.mjs) is pure HTML
  // templating — it does not know about cityLabelMap/formatDate/URL
  // shaping, so resolve those display strings here first.
  const liveBoardCards = liveEvents.map((event) => ({
    title: event.title,
    meta: `${event.city_label || cityLabel(event.city)} · حتى ${formatEventDate(event, event.ends_at || event.starts_at)}`,
    url: compactEventUrl(event),
    startsAt: event.starts_at || '',
    endsAt: event.ends_at || event.starts_at || '',
    // Earns the hour only with BOTH a short window and a clock the source
    // published — a fabricated 09:00–18:00 default is short but says nothing
    // about the hour.
    liveNow: canClaimLiveNowFor(event),
    hasSchedule: Boolean(event.live_schedule_ready)
  }))
    // Entitled cards lead. The headline names the strongest TRUE claim about the
    // set ("مباشر الآن · فعالية واحدة"), so the first card the visitor sees must
    // be one the claim actually covers — otherwise the count reads as the board
    // size and the headline looks wrong even though it is right.
    .sort((a, b) => Number(b.liveNow) - Number(a.liveNow));
  const ongoingPrograms = upcoming.filter((event) => event.event_kind === 'program'
    && getEventRuntime(event, now).status.key === 'ongoing').slice(0, 5);
  const ongoingStrip = `<section class="ongoing-strip" aria-label="برامج ممتدة جارية"${ongoingPrograms.length ? '' : ' hidden'}>
      <h2>برامج ممتدة نوافذها مفتوحة الآن</h2>
      <p>برامج وتدريب طويل المدى يمكنك الالتحاق به ضمن نافذته — ليست فعاليات لحظية.</p>
      <div class="ongoing-list">${ongoingPrograms.map((event) => `<a href="${escapeHtml(compactEventUrl(event))}">${escapeHtml(event.title)}<span class="om">${escapeHtml(cityLabel(event.city))} · حتى ${escapeHtml(formatShortDate(event.ends_at))}</span></a>`).join('')}</div>
    </section>`;
  let next = html
    .replace(/<section class="ongoing-strip"[^>]*>[\s\S]*?<\/section>/, ongoingStrip)
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, `<script type="application/ld+json">${JSON.stringify(itemList)}</script>`)
    .replace(/تصفح\s+\d+\s+فعالية/g, `تصفح ${events.length} فعالية`)
    .replace(/<div class="board-stats">[\s\S]*?<\/div>/, `<div class="board-stats">
          <span><b>${withinTenDays}</b>خلال ١٠ أيام</span>
          <span><b>${cityCount}</b>مدينة</span>
          <span><b>${liveReadyCount}</b>فعالية بوقت رسمي</span>
        </div>`)
    .replace(/<p>[\d,]+\s+فعالية من\s+[\d,]+\s+مصدرًا مسجلًا · آخر مزامنة:[^<]*<\/p>/, `<p>${events.length} فعالية من ${sourceCount} مصدرًا مسجلًا · آخر مزامنة: ${formatDate(buildAt)} بتوقيت الرياض</p>`)
    .replace(/var ticker = [\s\S]*?;\n\s*var cdD =/, `var ticker = ${scriptValue(ticker)};\n      var cdD =`)
    .replace(/<div class="board-single" id="boardSingle"[^>]*>/, boardSingleOpenTag)
    .replace(/<section class="board-live" id="boardLive"[^>]*>[\s\S]*?<\/section>/, homeBoardLiveSection(liveBoardCards))
    .replace(/<section class=\"h-section\" id=\"(?:tomorrow|week|month)\"[^>]*>[\s\S]*?<\/section>\s*/g, '')
    .replace(/<section class=\"h-section\" id=\"soon\"[^>]*>[\s\S]*?<\/section>/, timelineSections)
    .replace(/<h3><a href=/g, '<h3><a dir="auto" href=');
  if (nextEvent) {
    next = next
      .replace(/(<h2 id="boardTitle">)[\s\S]*?(<\/h2>)/, `$1${escapeHtml(nextEvent.title)}$2`)
      .replace(/(<div class="b-meta" id="boardMeta">)[\s\S]*?(<\/div>)/, `$1${escapeHtml(`${nextEvent.city_label || cityLabel(nextEvent.city)} · ${formatEventDate(nextEvent, nextEvent.starts_at)}`)}$2`)
      .replace(/(<a class="primary" id="boardCta" href=")[^"]*(")/, `$1${escapeHtml(compactEventUrl(nextEvent))}$2`);
  }
  next = hideOwnerOnlyPublicLinks(enhanceHomeRuntime(patchHomeSearchIndex(next, searchData), events));
  next = patchBoardLiveCounterRuntime(next);
  next = patchHomeTickerClockRuntime(next);
  if (next !== html) fs.writeFileSync(indexPath, next, 'utf8');
  return next !== html;
}

function patchEventsBrowsePage(events) {
  const eventsPath = path.join(distDir, 'events.html');
  if (!fs.existsSync(eventsPath)) return false;
  const html = fs.readFileSync(eventsPath, 'utf8');
  const cityLinks = new Map();
  const categoryLinks = new Map();
  const cityMap = {};
  const categoryMap = {};
  let officialSessions = 0;

  for (const event of events) {
    const city = event.city || 'Saudi Arabia';
    const cLabel = event.city_label || cityLabel(city);
    const cSlug = citySlug(city);
    cityMap[city] = cLabel;
    cityLinks.set(cSlug, { label: cLabel, href: event.city_url || `./cities/${cSlug}.html` });

    const category = String(event.category || '').trim();
    const catSlug = event.category_slug || categorySlug(category, event);
    const catLabel = event.category_label || categoryLabel(catSlug, category);
    if (category) categoryMap[category.toLowerCase()] = catLabel;
    categoryMap[catSlug.toLowerCase()] = catLabel;
    categoryLinks.set(catSlug, { label: catLabel, href: event.category_url || `./categories/${catSlug}.html` });

    officialSessions += Number(event.official_sessions_count || 0);
  }

  // The browse page's catalog JSON carries the RAW source category («exhibition», «football match»…),
  // while the loop above keys only the events' own values. Map every taxonomy alias to its Arabic
  // label too, so an Arabic card never shows a raw English category (#154 review, point G).
  for (const definition of CATEGORY_TAXONOMY) {
    for (const alias of [definition.key, ...(definition.aliases || [])]) {
      const aliasKey = String(alias || '').trim().toLowerCase();
      // Latin aliases only: an Arabic raw category already reads in Arabic, and an Arabic KEY would ship
      // inside the English page's script (the localizer maps values, not keys; en-surface-sweep gate).
      if (aliasKey && !/[\u0600-\u06FF]/.test(aliasKey) && !categoryMap[aliasKey]) categoryMap[aliasKey] = definition.label_ar;
    }
  }

  const sortedLinks = (links) => [...links.values()]
    .filter((item) => item.label && item.href)
    .sort((a, b) => a.label.localeCompare(b.label, 'ar'))
    .map((item) => `<a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a>`)
    .join('');

  let next = html
    .replace(/--live:#e5484d/g, '--live:#c4212b')
    .replace(/--live:\s*#e5484d/g, '--live:#c4212b')
    .replace(/"url":"https:\/\/eventme\.live\/events\.json"/g, `"url":"${absoluteUrl('events.html')}"`)
    .replace(/<div class="label">الجلسات المتاحة<\/div>/g, '<div class="label">الجلسات الرسمية</div>')
    .replace(/<div class="label">جداول حية جاهزة<\/div>/g, '<div class="label">أجندات متعددة الجلسات</div>')
    .replace(/<div class="label">الفعاليات المنشورة<\/div><div class="value">[^<]*<\/div>/, `<div class="label">الفعاليات المنشورة</div><div class="value">${events.length}</div>`)
    .replace(/<div class="label">(?:الجلسات المتاحة|الجلسات الرسمية)<\/div><div class="value">[^<]*<\/div>/, `<div class="label">الجلسات الرسمية</div><div class="value">${officialSessions}</div>`)
    .replace(/<div class="label">المدن<\/div><div class="value">[^<]*<\/div>/, `<div class="label">المدن</div><div class="value">${cityLinks.size}</div>`)
    .replace(/<div class="label">(?:جداول حية جاهزة|أجندات متعددة الجلسات)<\/div><div class="value">[^<]*<\/div>/, `<div class="label">أجندات متعددة الجلسات</div><div class="value">${events.filter((event) => event.agenda_ready).length}</div>`)
    .replace(/const CITY_AR = \{[\s\S]*?\};/, `const CITY_AR = ${scriptValue(cityMap)};`)
    .replace(/const CATEGORY_AR = \{[\s\S]*?\};/, `const CATEGORY_AR = ${scriptValue(categoryMap)};`)
    .replace(
      /const sessionCount = events\.reduce\(\(total, event\) => total \+ \(Array\.isArray\(event\.sessions\) \? event\.sessions\.length : 0\), 0\);/,
      'const sessionCount = events.reduce((total, event) => total + Number(event.official_sessions_count || 0), 0);'
    )
    .replace(
      /const liveReadyCount = events\.filter\(\(event\) => event\.live_schedule_ready\)\.length;/,
      'const liveReadyCount = events.filter((event) => event.agenda_ready).length;'
    );

  // The catalog hub shipped an EMPTY #eventGrid and filled it from
  // ./events-catalog.json — a file robots.txt disallows for every user-agent
  // including *. So the one page whose entire job is listing events rendered zero
  // event links for a crawler, and 234 words of chrome for anyone with JavaScript
  // off. Measured 2026-09-03: 0 static event links on the page, while 1,146 of
  // 1,603 event pages had no inbound internal link at all.
  //
  // Google's own guidance is not to block a resource a page needs to render, but
  // the fix here is progressive enhancement rather than a robots change: render
  // the list server-side, and let the existing script replace it with the
  // filterable version. Then the page works for a crawler, for a no-JS visitor,
  // and for everyone else, and no policy has to be relaxed.
  //
  // Nearest UPCOMING first, then still-running programs. Sorting the whole set
  // by start date put rolling multi-year programs (start 2021, 2022) at the top
  // of the catalog, which reads as a stale listing and contradicts the page's own
  // "nearest upcoming events" wording.
  const nowMs = Date.now();
  const startMs = (event) => dateValue(event.starts_at)?.getTime() ?? Infinity;
  const endMs = (event) => dateValue(event.ends_at || event.starts_at)?.getTime() ?? Infinity;
  const unfinished = events.filter((event) => !Number.isFinite(endMs(event)) || endMs(event) >= nowMs);
  const upcoming = unfinished.filter((event) => startMs(event) >= nowMs).sort((a, b) => startMs(a) - startMs(b));
  const running = unfinished.filter((event) => startMs(event) < nowMs).sort((a, b) => endMs(a) - endMs(b));
  const staticRows = [...upcoming, ...running].slice(0, 60);
  const staticGrid = staticRows.map((event) => {
    const href = `./events/${event.file_slug}.html`;
    // Date only. formatDate appends a time, and for the many records whose
    // time_precision is not exact that time is 12:00 ص / 3:00 ص — a clock this
    // site never had. The same false precision the detail pages were cleared of.
    const when = dateValue(event.starts_at)
      ? new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { dateStyle: 'medium', timeZone: 'Asia/Riyadh' }).format(dateValue(event.starts_at))
      : '';
    const where = event.city_label || cityLabel(event.city);
    return `<article class="card"><div class="card-body"><h2 class="title"><a href="${escapeHtml(href)}" dir="auto">${escapeHtml(event.title)}</a></h2><div class="meta"><span class="chip">${escapeHtml(where)}</span>${when ? `<span class="chip">${escapeHtml(when)}</span>` : ''}</div></div></article>`;
  }).join('');

  next = next
    .replace(
      // Match the section with ANY body, not just an empty one: dist/ is tracked
      // source, so the previous build's rows are already inside it. An
      // empty-only pattern injected once and then never matched again, freezing
      // the hub on the day it first ran.
      /<section class="grid" id="eventGrid"([^>]*)>[\s\S]*?<\/section>/,
      `<section class="grid" id="eventGrid"$1>${staticGrid}</section>`
    )
    .replace('<input id="eventSearch" type="search"', '<input id="eventSearch" aria-label="بحث في الفعاليات" type="search"')
    .replace('<select id="cityFilter">', '<select id="cityFilter" aria-label="تصفية حسب المدينة">')
    .replace('<select id="categoryFilter">', '<select id="categoryFilter" aria-label="تصفية حسب التصنيف">')
    .replace('<select id="audienceFilter">', '<select id="audienceFilter" aria-label="تصفية حسب فئة الجمهور">')
    .replace('<select id="statusFilter">', '<select id="statusFilter" aria-label="تصفية حسب حالة الفعالية">')
    .replace(/target="_blank" rel="noopener"/g, 'target="_blank" rel="noopener noreferrer"');

  const initialSearchBlock = `
    function applyInitialSearchQuery() {
      const params = new URLSearchParams(window.location.search);
      const query = (params.get('q') || params.get('search') || params.get('query') || '').trim();
      const city = params.get('city');
      const day = params.get('day');
      if (city && [...controls.city.options].some(option => option.value === city)) controls.city.value = city;
      if (day && /^\\d{4}-\\d{2}-\\d{2}$/.test(day)) controls.day.value = day;
      updateFilterDrawerLabel();
      if (!query || !controls.search) return;
      controls.search.value = query;
      controls.search.setAttribute('data-initial-query', query);
    }
`;
  next = next
    .replace(/\n    function applyInitialSearchQuery\(\) \{[\s\S]*?\n    \}\n(?=\s*loadEvents\(\)\.then)/, '\n')
    .replace(/setupFilters\(\);\n\s*applyInitialSearchQuery\(\);/g, 'setupFilters();')
    // \n\s* rather than \n: the strip above leaves its own newline behind, and this
    // re-insert added another, so events.html gained one blank line per build and
    // the gap here had reached ~250 lines. Swallowing the whitespace makes the
    // pair idempotent and collapses what already accumulated.
    .replace(/\n\s*loadEvents\(\)\.then\(\(\) => \{/, `${initialSearchBlock}\n    loadEvents().then(() => {`)
    .replace(/setupFilters\(\);/, 'setupFilters();\n      applyInitialSearchQuery();');

  next = enhanceHomeRuntime(next, events);
  next = hideOwnerOnlyPublicLinks(next);
  next = refineCatalogCards(next, clockPrecisionRuntimeScript());
  next = redesignEventsPage(next, { cityLinks: sortedLinks(cityLinks), categoryLinks: sortedLinks(categoryLinks) });
  if (next !== html) fs.writeFileSync(eventsPath, next, 'utf8');
  return next !== html;
}

function patchOrganizersPage() {
  const organizersPath = path.join(distDir, 'organizers.html');
  if (!fs.existsSync(organizersPath)) return false;
  const html = fs.readFileSync(organizersPath, 'utf8');
  let next = html;
  if (!/organizer-intake\.html/.test(next)) {
    const intakeCta = '<a class="cta" href="./organizer-intake.html">إضافة فعالية أو جدول حي</a>';
    if (/<a class="cta" href="mailto:hello@eventme\.live[\s\S]*?<\/a>/.test(next)) {
      next = next.replace(/(<a class="cta" href="mailto:hello@eventme\.live[\s\S]*?<\/a>)/, `$1${intakeCta}`);
    } else if (/<\/main>/.test(next)) {
      next = next.replace('</main>', `<section class="section"><div class="wrap"><article class="readiness"><h2>مدخل سريع للمنظمين</h2><p>أرسل بيانات الفعالية والجلسات بصيغة منظمة تساعد EventLive على تحويلها إلى صفحة حضور وجدول حي.</p><div class="activation-actions">${intakeCta}</div></article></div></section></main>`);
    }
  }
  if (next !== html) fs.writeFileSync(organizersPath, next, 'utf8');
  return next !== html;
}

function patchScreenPage() {
  const screenPath = path.join(distDir, 'screen.html');
  const todayPath = path.join(distDir, 'today.json');
  if (!fs.existsSync(screenPath) || !fs.existsSync(todayPath)) return false;
  const fallback = JSON.parse(fs.readFileSync(todayPath, 'utf8'));
  const screenFallback = {
    ...fallback,
    queue: Array.isArray(fallback.queue) ? fallback.queue.slice(0, 4) : [],
    live_updates: {
      ...(fallback.live_updates || {}),
      queue: Array.isArray(fallback.live_updates?.queue) ? fallback.live_updates.queue.slice(0, 3) : []
    }
  };
  const html = fs.readFileSync(screenPath, 'utf8');
  const screenFitCss = `<style id="eventlive-screen-fit">
/* Hall signage on the Scene tokens (scene.css): dark surface, SCManrope/SCAlex,
   Latin digits. 1920x1080 is the design size; the same markup stacks on a phone. */
/* The kiosk renders its content from script: the three Scene faces are preloaded
   (link rel=preload) and the focus block reserves its height, which holds CLS low.
   The faces themselves come from scene.css (font-display:swap). */
html, body { width:100%; height:100%; overflow:hidden; }
body > .site-head { display:none !important; }
body { line-height:1.45; font-family:var(--sc-font); }
.screen {
  height:100vh;
  height:100dvh;
  min-height:100vh;
  max-height:100vh;
  overflow:hidden;
  display:grid;
  grid-template-rows:auto minmax(0,1fr) auto;
  background:var(--sc-paper);
  color:var(--sc-ink);
}
html[data-scene] .screen .topbar {
  display:flex; align-items:center; justify-content:space-between; gap:16px;
  padding:clamp(10px,1.6vh,18px) clamp(18px,2.4vw,44px) !important;
}
.screen .brand { display:flex; align-items:center; gap:14px; min-width:0; color:inherit; text-decoration:none; }
.screen .brand .mark {
  display:grid; place-items:center; flex:none; inline-size:clamp(36px,2.6vw,52px); block-size:clamp(36px,2.6vw,52px);
  border-radius:12px; background:var(--sc-ink); color:var(--sc-paper); font:700 clamp(13px,.95vw,17px)/1 var(--sc-head);
}
.screen .brand > span { display:grid; gap:2px; min-width:0; }
.screen .brand strong { font:600 clamp(17px,1.5vw,28px)/1.3 var(--sc-head); color:var(--sc-ink); }
.screen .brand > span > span { font:500 clamp(12px,.9vw,16px)/1.3 var(--sc-font); color:var(--sc-sub); }
.screen .clock {
  font:700 clamp(30px,3.4vw,64px)/1 var(--sc-head); color:var(--sc-ink);
  font-variant-numeric:tabular-nums; direction:ltr; unicode-bidi:isolate; white-space:nowrap;
}
.screen .stage {
  min-height:0; overflow:hidden;
  display:grid; grid-template-columns:minmax(0,1.5fr) minmax(300px,1fr);
  gap:clamp(14px,1.6vw,32px);
  padding:clamp(14px,2vh,32px) clamp(18px,2.4vw,44px);
}
.screen .focus, .screen .side {
  min-height:0; overflow:hidden; border:1px solid var(--sc-line); border-radius:24px; box-shadow:none;
}
.screen .focus {
  display:flex; flex-direction:column; justify-content:center; align-items:flex-start;
  gap:clamp(10px,1.8vh,22px); padding:clamp(20px,3vw,64px); background:var(--sc-tint);
}
.screen .eyebrow {
  display:inline-flex; align-items:center; margin:0; padding:4px 16px; border:1px solid var(--sc-line);
  border-radius:99px; background:var(--sc-paper); color:var(--sc-ink);
  font:600 clamp(14px,1.2vw,22px)/1.5 var(--sc-font);
}
.screen .eyebrow:empty { display:none; }
.screen .live-alert {
  display:grid; gap:4px; inline-size:100%; padding:12px 16px; border:1px solid var(--sc-line);
  border-inline-start:4px solid var(--sc-signal); border-radius:12px; background:var(--sc-paper);
}
.screen .live-alert[hidden] { display:none; }
.screen .live-alert span { color:var(--sc-signal); font:600 clamp(12px,1vw,18px)/1.4 var(--sc-font); }
.screen .live-alert strong {
  font:600 clamp(16px,1.5vw,28px)/1.35 var(--sc-head); color:var(--sc-ink);
  max-height:2.7em; overflow:hidden;
}
.screen .live-alert small { font-size:clamp(12px,1vw,18px); line-height:1.4; color:var(--sc-sub); max-height:2.8em; overflow:hidden; }
.screen .focus h1 {
  margin:0; font:700 clamp(30px,4.4vw,84px)/1.15 var(--sc-head); letter-spacing:0; color:var(--sc-ink);
  text-align:start; unicode-bidi:plaintext; overflow-wrap:anywhere; text-wrap:balance;
  max-height:3.5em;
  overflow:hidden;
  display:-webkit-box;
  -webkit-line-clamp:2;
  -webkit-box-orient:vertical;
}
.screen .focus-meta {
  margin:0; font:500 clamp(17px,1.7vw,32px)/1.5 var(--sc-font); color:var(--sc-sub);
  max-height:3em; overflow:hidden; overflow-wrap:anywhere;
}
.screen .countdown {
  font:700 clamp(36px,5vw,96px)/1.35 var(--sc-head); color:var(--sc-tone); font-variant-numeric:tabular-nums;
}
.screen .countdown:empty { display:none; }
.screen .actions { display:flex; flex-wrap:wrap; gap:10px; margin-top:clamp(2px,1vh,12px); }
.screen .actions a {
  display:inline-flex; align-items:center; justify-content:center; min-height:44px; padding:8px 22px;
  border:1px solid var(--sc-line); border-radius:99px; background:var(--sc-paper); color:var(--sc-ink);
  font:600 clamp(14px,1.1vw,20px)/1.3 var(--sc-font); text-decoration:none;
}
.screen .actions a.primary { background:var(--sc-lime); border-color:var(--sc-lime); color:#141617; }
.screen .side {
  display:grid; grid-template-rows:auto minmax(0,1fr) auto; gap:clamp(8px,1.4vh,16px);
  padding:clamp(14px,1.6vw,32px); background:var(--sc-paper);
}
.screen .side h2 { margin:0 0 4px; font:700 clamp(20px,2vw,38px)/1.3 var(--sc-head); color:var(--sc-ink); }
.screen .status-line { font-size:clamp(13px,1.05vw,20px); line-height:1.5; color:var(--sc-sub); }
.screen .queue { display:grid; gap:clamp(8px,1.2vh,14px); min-height:0; overflow:hidden; align-content:start; }
.screen .queue-item {
  display:grid; gap:4px; min-height:0; overflow:hidden; align-content:center;
  padding:clamp(9px,1.3vh,16px) clamp(12px,1.2vw,20px);
  border:1px solid var(--sc-line); border-radius:16px; background:var(--sc-tint);
}
.screen .queue-item:nth-child(n+4) { display:none; }
.screen .queue-item .chip {
  justify-self:start; min-height:0; padding:2px 12px; border:1px solid var(--sc-line); border-radius:99px;
  background:var(--sc-paper); color:var(--sc-ink);
  font:600 clamp(11px,.95vw,17px)/1.5 var(--sc-font);
  white-space:nowrap;
}
.screen .queue-item .chip.live, .screen .queue-item .chip.ongoing { color:var(--sc-tone); }
.screen .queue-item strong {
  font:600 clamp(15px,1.5vw,28px)/1.4 var(--sc-head); color:var(--sc-ink);
  overflow:hidden;
  display:-webkit-box;
  -webkit-line-clamp:2;
  -webkit-box-orient:vertical;
  text-wrap:balance; unicode-bidi:plaintext; text-align:start;
}
.screen .queue-item span:not(.chip) {
  font-size:clamp(12px,1.05vw,20px);
  line-height:1.5;
  color:var(--sc-sub);
  white-space:nowrap;
  overflow:hidden;
  text-overflow:ellipsis;
}
.screen .qr-panel {
  display:grid; grid-template-columns:clamp(64px,5.4vw,104px) minmax(0,1fr); align-items:center;
  gap:14px; padding:10px; border:1px solid var(--sc-line); border-radius:16px; background:var(--sc-tint);
}
.screen .qr-panel img { inline-size:100%; block-size:auto; aspect-ratio:1; border-radius:10px; padding:6px; background:#fff; }
.screen .qr-panel strong { display:block; margin:0 0 2px; font:600 clamp(14px,1.25vw,24px)/1.4 var(--sc-head); color:var(--sc-ink); }
.screen .qr-panel span { display:block; font-size:clamp(11px,.9vw,16px); color:var(--sc-sub); direction:ltr; text-align:start; overflow-wrap:anywhere; }
.screen .footer {
  display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:4px 20px;
  margin:0; padding:clamp(6px,1vh,12px) clamp(18px,2.4vw,44px); border-top:1px solid var(--sc-line);
  background:none; color:var(--sc-sub); font-size:clamp(11px,.95vw,16px);
}
.screen .footer-links { display:flex; gap:16px; margin:0; }
/* brandCss paints .footer / .primary with !important for the light pages; the kiosk is on Scene tokens. */
.screen .footer, .screen .footer span, .screen .footer-links a { color:var(--sc-sub) !important; text-decoration:none; }
.screen .actions a.primary { background:var(--sc-lime) !important; border-color:var(--sc-lime) !important; color:#141617 !important; }
@media (max-height: 820px) {
  .screen .stage { padding-block:10px; }
  .screen .side { grid-template-rows:auto minmax(0, 1fr); }
  .screen .queue-item:nth-child(n+3) { display:none; }
  .screen .qr-panel { display:none; }
  .screen .footer-links { display:none; }
}
@media (max-width: 760px) {
  html, body { overflow:auto; height:auto; }
  /* The stage is filled from script after first paint: reserve the focus block so the
     queue and footer do not move when it arrives. */
  .screen { height:auto; min-height:100vh; min-height:100dvh; max-height:none; overflow:visible; grid-template-rows:auto 1fr auto; }
  html[data-scene] .screen .topbar { padding:10px 16px !important; }
  .screen .clock { font-size:28px; }
  .screen .stage { display:flex; flex-direction:column; height:auto; overflow:visible; gap:12px; padding:12px 16px; }
  .screen .focus { padding:20px; border-radius:20px; gap:10px; min-height:400px; justify-content:flex-start; }
  .screen .side { min-height:320px; }
  .screen .focus h1 { font-size:28px; line-height:1.25; }
  .screen .focus-meta { font-size:15px; }
  .screen .countdown { font-size:36px; }
  .screen .actions a { min-height:44px; padding:8px 16px; font-size:14px; }
  .screen .side { display:block; padding:16px; border-radius:20px; }
  .screen .side h2 { font-size:20px; }
  .screen .queue { margin-top:12px; }
  .screen .queue-item { padding:12px 14px; }
  .screen .queue-item strong { font-size:16px; }
  .screen .queue-item span:not(.chip) { font-size:13px; }
  .screen .queue-item:nth-child(n+3) { display:none; }
  .screen .qr-panel { display:none; }
  .screen .footer { padding:10px 16px; font-size:12px; }
  .screen .footer-links { display:flex; }
}
body[data-screen-mode="event-screen"] .screen .side { grid-template-rows:auto minmax(0, 1fr); }
body[data-screen-mode="event-screen"] .screen .queue { align-content:start; }
body[data-screen-mode="event-screen"] .screen .queue-item:nth-child(n+3) { display:grid; }
body[data-screen-mode="event-screen"] .screen .queue-item:nth-child(n+5) { display:none; }
body[data-screen-mode="event-screen"] .screen .qr-panel { display:none !important; }
@media (max-width: 760px) { body[data-screen-mode="event-screen"] .screen .queue-item:nth-child(n+3) { display:none; } }
</style>`;
  const screenEventModeScript = String.raw`
    const screenParams = new URLSearchParams(window.location.search);
    const requestedEventKey = (screenParams.get('event') || screenParams.get('id') || screenParams.get('slug') || '').trim();

    function escapeHTML(value) {
      return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    // Latin digits and the Gregorian calendar, Riyadh time: same as every other page.
    const SCREEN_LOCALE = /^en(?:-|$)/i.test(document.documentElement.lang) ? 'en-GB' : 'ar-SA-u-ca-gregory-nu-latn';
    function formatClock(date) {
      return date.toLocaleTimeString(SCREEN_LOCALE, { hour:'2-digit', minute:'2-digit', hour12:false, timeZone:'Asia/Riyadh' });
    }

    function formatDate(iso, verifiedClock) {
      const date = new Date(iso);
      if (Number.isNaN(date.getTime())) return String(iso || '-');
      const day = date.toLocaleDateString(SCREEN_LOCALE, { day:'numeric', month:'long', timeZone:'Asia/Riyadh' });
      return verifiedClock ? day + ' · ' + date.toLocaleTimeString(SCREEN_LOCALE, { hour:'numeric', minute:'2-digit', timeZone:'Asia/Riyadh' }) : day;
    }

    ${ARABIC_DAYS_LABEL_JS}
    function formatRemaining(event) {
      const now = Date.now();
      const start = new Date(event.starts_at).getTime();
      const end = new Date(event.ends_at).getTime();
      if (!Number.isNaN(start) && now < start) {
        const totalMinutes = Math.max(0, Math.ceil((start - now) / 60000));
        const days = Math.floor(totalMinutes / 1440);
        const hours = Math.floor((totalMinutes % 1440) / 60);
        const minutes = totalMinutes % 60;
        if (days > 0) return arabicDaysLabel(days) + ' ' + hours + ' س';
        if (hours > 0) return hours + ' س ' + minutes + ' د';
        return minutes + ' د';
      }
      if (!Number.isNaN(end) && now <= end) return event.status === 'ongoing' ? 'برنامج جارٍ' : 'مباشر الآن';
      return event.status_label || 'غير محدد';
    }

    function normalizeKey(value) {
      return String(value || '').trim().toLowerCase().replace(/^\.\/events\//, '').replace(/\.html$/, '');
    }

    function findRequestedEvent(events, key) {
      const needle = normalizeKey(key);
      if (!needle) return null;
      return events.find((event) => [
        event.id,
        event.slug,
        event.file_slug,
        event.detail_url,
        event.url,
        event.canonical_url
      ].some((value) => normalizeKey(value) === needle || normalizeKey(value).endsWith('/' + needle)));
    }

    function windowStatus(startsAt, endsAt) {
      const now = Date.now();
      const start = new Date(startsAt).getTime();
      const end = new Date(endsAt || startsAt).getTime();
      if (!Number.isNaN(start) && now < start) return { status:'upcoming', label:'قادمة', reason:'الجلسة القادمة' };
      if (!Number.isNaN(end) && now <= end) return { status:'live', label:'تحدث الآن', reason:'يعرض الآن' };
      return { status:'ended', label:'انتهت', reason:'آخر ما انتهى' };
    }

    // The shared event-details feed retains the reviewed EN venue label.
    // Use it for the event venue, not independently named session rooms.
    function screenVenueLabel(event, candidate = '') {
      const value = candidate || event.venue || event.venue_address || '';
      const en = event.public_venue_label_en;
      const ar = event.public_venue_label_ar;
      if (!ar || !en || ![event.venue, ar, en].includes(value)) return value;
      return /^en(?:-|$)/i.test(document.documentElement.lang) ? en : ar;
    }

    function sessionToScreenItem(session, event, index) {
      const clockVerified = session.clock_verified === true ||
        (!Object.hasOwn(session, 'clock_verified') && ['exact', 'official-session-times'].includes(event.time_precision));
      const status = clockVerified
        ? windowStatus(session.starts_at || event.starts_at, session.ends_at || event.ends_at || session.starts_at)
        : {status: event.status === 'ended' ? 'ended' : 'upcoming', label: event.status_label || '', reason: ''};
      const room = screenVenueLabel(event, session.room);
      return {
        id: session.id || event.id + '-session-' + index,
        title: session.title || event.title,
        starts_at: session.starts_at || event.starts_at,
        ends_at: session.ends_at || event.ends_at || session.starts_at || event.starts_at,
        status: status.status,
        status_label: status.label,
        priority_reason: status.reason,
        action_label: 'فتح بطاقة الفعالية',
        action_url: event.detail_url || './events.html',
        city_label: event.city_label || event.city || '',
        city: event.city || '',
        venue: room,
        room,
        track: session.track || '',
        clock_verified: clockVerified,
        speaker: session.speaker || '',
        kind: 'session'
      };
    }

    function fallbackEventItem(event) {
      const clockVerified = ['exact', 'official-session-times'].includes(event.time_precision);
      const status = clockVerified ? windowStatus(event.starts_at, event.ends_at)
        : {status: event.status === 'ended' ? 'ended' : 'upcoming', label: event.status_label || '', reason: ''};
      return {
        id: event.id,
        title: event.title,
        starts_at: event.starts_at,
        ends_at: event.ends_at,
        status: status.status,
        status_label: status.label,
        priority_reason: status.reason,
        action_label: event.live_schedule_ready ? 'فتح الجدول الحي' : 'فتح بطاقة الفعالية',
        action_url: event.detail_url || './events.html',
        city_label: event.city_label || event.city || '',
        city: event.city || '',
        venue: screenVenueLabel(event),
        room: screenVenueLabel(event),
        track: event.category_label || event.category || '',
        clock_verified: clockVerified,
        kind: 'event'
      };
    }

    function normalizeUpdateForScreen(update, event) {
      if (!update) return null;
      const linkedSession = (event.sessions || []).find((session) => session.id && session.id === update.session_id);
      return {
        priority_label: update.priority_label || (update.level === 'room_change' ? 'تغيير مهم' : 'تحديث حي'),
        level_label: update.level_label || update.level || 'تحديث',
        title: update.title || 'تحديث حي',
        message: update.message || '',
        session_room: update.session_room || linkedSession?.room || '',
      };
    }

    function eventToScreenData(event) {
      const rawSessions = Array.isArray(event.sessions) && event.sessions.length
        ? event.sessions
        : [event.attendance_window || fallbackEventItem(event)];
      const sessions = rawSessions.map((session, index) => sessionToScreenItem(session, event, index));
      const current = sessions.find((session) => session.status === 'live');
      const upcoming = sessions.filter((session) => session.status === 'upcoming');
      const ended = sessions.filter((session) => session.status === 'ended');
      const focus = current || upcoming[0] || ended.at(-1) || fallbackEventItem(event);
      const queue = (current ? [current, ...upcoming] : upcoming.length ? upcoming : ended.slice(-3)).slice(0, 4);
      const liveUpdates = Array.isArray(event.live_updates) ? event.live_updates : [];
      return {
        mode: 'event-screen',
        generated_at: new Date().toISOString(),
        platform: 'EventLive',
        focus,
        queue,
        screen_title: event.title || 'فعالية EventLive',
        screen_summary: [
          (event.city_label || event.city || '').trim(),
          screenVenueLabel(event).trim(),
          sessions.length ? sessions.length + ' فقرات' : '',
          current ? 'جلسة مباشرة الآن' : upcoming.length ? upcoming.length + ' قادمة' : 'انتهى الجدول'
        ].filter(Boolean).join(' | '),
        live_updates: {
          focus: normalizeUpdateForScreen(liveUpdates[0], event),
          totals: {
            updates: liveUpdates.length,
            urgent: liveUpdates.filter((update) => ['room_change', 'delay'].includes(update.level)).length
          }
        },
        signals: {
          events: 1,
          upcoming: upcoming.length,
          ongoing_programs: current ? 1 : 0,
          live_schedule_ready: sessions.length
        }
      };
    }`;
  const screenQueueRendererScript = String.raw`function isolateBidi(part) {
      // FSI..PDI: each segment keeps its own direction, so a Latin date or venue never splits an Arabic run.
      return '\u2068' + part + '\u2069';
    }

    function renderQueueItem(event) {
      const meta = event.kind === 'session'
        ? [formatDate(event.starts_at, event.clock_verified === true), event.room || event.venue, event.track].filter(Boolean).map(isolateBidi).join(' | ')
        : [event.city_label || event.city, event.venue, formatDate(event.starts_at, event.clock_verified === true)].filter(Boolean).map(isolateBidi).join(' | ');
      return '<article class="queue-item">' +
        '<span class="chip ' + escapeHTML(event.status || '') + '">' + escapeHTML(event.status_label || event.action_label || 'أولوية') + '</span>' +
        '<strong>' + escapeHTML(event.title) + '</strong>' +
        '<span>' + escapeHTML(meta) + '</span>' +
      '</article>';
    }`;
  const screenRefreshScript = String.raw`async function refresh() {
      try {
        if (requestedEventKey) {
          const response = await fetch('/events.json', { cache:'no-store' });
          if (response.ok) {
            const catalog = await response.json();
            const event = findRequestedEvent(catalog.events || [], requestedEventKey);
            screenData = event
              ? eventToScreenData(event)
              : {
                mode: 'event-missing',
                focus: null,
                queue: [],
                live_updates: { focus: null, totals: { updates: 0, urgent: 0 } },
                signals: { events: 0, upcoming: 0, ongoing_programs: 0, live_schedule_ready: 0 },
                screen_summary: 'لم نعثر على الفعالية المطلوبة.'
              };
          }
        } else {
          const response = await fetch('./today.json', { cache:'no-store' });
          if (response.ok) screenData = await response.json();
        }
      } catch {}
      render(screenData);
    }`;
  let next = html
    .replace(/const fallbackToday = \{[\s\S]*?\};\n\s*const controls =/, `const fallbackToday = ${scriptValue(screenFallback)};\n    const controls =`)
    .replace(/"dateModified":"[^"]+"/g, `"dateModified":"${buildAt}"`)
    .replace(/<style id="eventlive-screen-fit">[\s\S]*?<\/style>\s*/g, '')
    // The first, attribute-less stylesheet is the pre-Scene kiosk theme (its own
    // palette and a Google Fonts @import): the Scene tokens replace it entirely.
    .replace(/<style>\s*@import url\('https:\/\/fonts\.googleapis\.com[\s\S]*?<\/style>\s*/, '')
    .replace(/<\/head>/i, `  ${screenFitCss}\n</head>`)
    .replace(/\n\s*const screenParams = new URLSearchParams\(window\.location\.search\);[\s\S]*?\n\s*function renderQueueItem\(event\) \{/, '\n    function renderQueueItem(event) {')
    .replace(/\n\s*document\.body\.dataset\.screenMode = data\.mode \|\| 'platform';[\s\S]*?if \(screenQrPanel\) screenQrPanel\.hidden = data\.mode === 'event-screen';/g, '')
    .replace(/<span><strong>\s*<span class="brand-word"[\s\S]*?<\/span>\s*<\/strong><span>شاشة الحضور الحية<\/span><\/span>/, '<span><strong>شاشة الحضور الحية</strong><span>EventLive</span></span>')
    .replace(/<a href="\.\/today\.json">ملف الآن JSON<\/a>/g, '')
    .replace(/<a href="\.\/events\.json">[^<]*<\/a>/g, '')
    .replace(/\[event\.city, event\.venue, formatDate\(event\.starts_at\)\]\.filter\(Boolean\)\.join\(' \| '\)/g, "[event.city_label || event.city, event.venue, formatDate(event.starts_at)].filter(Boolean).join(' | ')")
    .replace(/\[(?:focus\.city_label \|\| )?focus\.city, focus\.venue, focus\.action_label\]\.filter\(Boolean\)\.join\(' \| '\)/g, "[focus.city_label || focus.city, focus.venue].filter(Boolean).map(function (part) { return '\\u2068' + part + '\\u2069'; }).join(' · ')")
    .replace(/\(signals\.actionable \|\| 0\) \+ ' أولوية قابلة للتصرف \| ' \+ \(signals\.live_schedule_ready \|\| 0\) \+ ' جدول حي جاهز \| ' \+ \(liveUpdates\.urgent \|\| 0\) \+ ' تحديث مهم'/g, "(signals.events || 0) + ' فعالية في المنصة | ' + (signals.upcoming || 0) + ' قادمة | ' + (signals.ongoing_programs || 0) + ' برامج جارية | ' + (signals.live_schedule_ready || 0) + ' جدول حي جاهز'")
    .replace(/let screenData = fallbackToday;\n/, `let screenData = fallbackToday;\n${screenEventModeScript}\n`)
    .replace(/(?:function isolateBidi\(part\) \{[\s\S]*?\n\s*\}\n\s*)?function renderQueueItem\(event\) \{[\s\S]*?\n\s*\}\n\s*function render\(data\) \{/, `${screenQueueRendererScript}\n\n    function render(data) {`)
    .replace(/controls\.clock\.textContent = formatClock\(now\);/, `controls.clock.textContent = formatClock(now);
      document.body.dataset.screenMode = data.mode || 'platform';
      const screenSideTitle = document.querySelector('.screen .side h2');
      const screenBrandTitle = document.querySelector('.screen .brand strong');
      const screenQrPanel = document.querySelector('.screen .qr-panel');
      if (data.mode === 'event-missing') {
        controls.liveAlert.hidden = true;
        controls.focusReason.textContent = '';
        controls.focusTitle.textContent = data.screen_summary;
        controls.focusMeta.textContent = '';
        controls.focusCountdown.textContent = '';
        controls.focusAction.href = './events.html';
        controls.focusAction.textContent = 'استعرض الفعاليات';
        controls.queue.textContent = '';
        controls.signals.textContent = '';
        controls.lastUpdated.textContent = '';
        if (screenSideTitle) screenSideTitle.textContent = '';
        if (screenQrPanel) screenQrPanel.hidden = true;
        return;
      }
      if (screenSideTitle) screenSideTitle.textContent = data.mode === 'event-screen' ? 'جدول الفعالية الآن' : 'القادم على EventLive';
      if (screenBrandTitle) screenBrandTitle.textContent = data.mode === 'event-screen' ? 'شاشة تشغيل الفعالية' : 'شاشة الحضور الحية';
      if (screenQrPanel) screenQrPanel.hidden = data.mode === 'event-screen';`)
    .replace(/controls\.signals\.textContent = \(signals\.events \|\| 0\) \+ ' فعالية في المنصة \| ' \+ \(signals\.upcoming \|\| 0\) \+ ' قادمة \| ' \+ \(signals\.ongoing_programs \|\| 0\) \+ ' برامج جارية \| ' \+ \(signals\.live_schedule_ready \|\| 0\) \+ ' جدول حي جاهز';/, `controls.signals.textContent = data.mode === 'event-screen'
        ? (data.screen_summary || ((signals.live_schedule_ready || 0) + ' فقرات | ' + (signals.upcoming || 0) + ' قادمة'))
        : (signals.events || 0) + ' فعالية في المنصة | ' + (signals.upcoming || 0) + ' قادمة | ' + (signals.ongoing_programs || 0) + ' برامج جارية | ' + (signals.live_schedule_ready || 0) + ' جدول حي جاهز';`)
    .replace(/async function refresh\(\) \{[\s\S]*?\n[ \t]*\}\n(?:[ \t]*\n)*[ \t]*refresh\(\);/, `${screenRefreshScript}\n\n    refresh();`);
  // Decorative only: do not attach the scene browsing runtime to the kiosk.
  const kioskScene = `<!--scene-kiosk:start--><script>try{if(localStorage.getItem('eventlive-scene-theme')==='light')document.documentElement.dataset.theme='light'}catch(e){}</script>
<link rel="preload" href="/assets/scene/manrope-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/scene/alexandria.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/scene/readex-pro.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/scene/scene.css">
<link rel="stylesheet" href="/assets/scene/utility.css"><!--scene-kiosk:end-->`;
  next = next
    .replace(/[ \t]*<!--scene-kiosk:start-->[\s\S]*?<!--scene-kiosk:end-->\s*/g, '')
    .replace(/(<html\b[^>]*)(>)/i, (match, attrs) =>
      /\sdata-scene=/.test(attrs) ? match : `${attrs} data-scene="kiosk" data-theme="dark">`)
    .replace(/<\/head>/i, `  ${kioskScene}\n</head>`);
  if (next !== html) fs.writeFileSync(screenPath, next, 'utf8');
  return next !== html;
}

function writeServiceWorker() {
  const swPath = path.join(distDir, 'sw.js');
  const coreAssets = [
    './',
    './index.html',
    './events.html',
    './llms.txt',
    './ai-policy.txt',
    './robots.txt',
    './sitemap.xml',
    './cities.html',
    './cities.json',
    './categories.html',
    './categories.json',
    './audiences.html',
    './manifest.webmanifest',
    './search-index.json',
    './audiences.json',
    './today-events.html',
    './attendance.html',
    './today.html',
    './today.json',
    './live-status.json',
    './updates.html',
    './updates.json',
    './this-month.html',
    './this-month.json',
    './regions.html',
    './regions.json',
    './source-coverage-gaps.html',
    './source-coverage-gaps.json',
    './source-health.html',
    './source-health.json',
    './organizer-intake.html',
    './organizer-intake.json',
    './activation.json',
    './readiness.html',
    './readiness.json',
    './events.ics',
    './feeds/all.ics',
    './feeds/all.xml',
    './feeds/all.json',
    './feeds/index.json'
  ];
  // Assets that must stay precached for offline runtime continuity even
  // though their page is owner-only, because a public page's live/offline
  // JS reads the data at runtime independently of the owner page's own
  // navigability: attendance.html is the visitor's own "saved events"
  // offline dashboard (scripts/attendance-mode-offline-regression-test.mjs),
  // and activation.json feeds the public live/today operational feeds
  // (scripts/live-operational-feeds-regression-test.mjs) even though
  // activation.html itself is owner-only.
  const precacheOwnerOnlyExceptions = new Set(['attendance.html', 'activation.json']);
  const precache = coreAssets.filter((asset) => {
    if (asset === './') return true;
    const relative = asset.replace(/^\.\//, '');
    // Never precache an owner-only page or its JSON sibling — the precache
    // array in sw.js is itself a public, fetchable surface (WO-4) — except
    // the explicit runtime-continuity exceptions above.
    const ownerOnlyName = relative.replace(/\.json$/, '.html');
    if (!precacheOwnerOnlyExceptions.has(relative) && OWNER_ONLY_PAGES.has(ownerOnlyName)) return false;
    return fs.existsSync(path.join(distDir, relative));
  });
  writeText(swPath, String.raw`const CACHE_NAME = 'eventlive-static-${Date.now()}';
const PRECACHE = ${JSON.stringify(precache, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'CACHE_EVENT_ASSETS') return;
  const assets = Array.isArray(event.data.assets) ? event.data.assets : [];
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    let cached = 0;
    for (const asset of assets) {
      try {
        const url = new URL(asset, self.location.href);
        if (url.origin !== self.location.origin) continue;
        const scope = new URL(self.registration.scope);
        if (!url.pathname.startsWith(scope.pathname)) continue;
        const relativePath = url.pathname.slice(scope.pathname.length);
        const response = await fetch(url.href, { credentials: 'same-origin', cache: 'no-store' });
        if (!response.ok || (eventDownload(relativePath) && !cacheableDownload(response))) {
          if (eventDownload(relativePath) && (response.status === 404 || response.status === 410 || response.ok)) {
            await cache.delete(url.href);
          }
          continue;
        }
        await cache.put(url.href, response.clone());
        cached += 1;
      } catch (error) {}
    }
    event.ports?.[0]?.postMessage({ type: 'CACHE_EVENT_ASSETS_RESULT', cached });
  })());
});

function eventDownload(relativePath) {
  return /^(?:en\/)?events\/.+\.(?:json|ics)$/i.test(relativePath);
}

function cacheableDownload(response) {
  return response.ok && !/^text\/html\b/i.test(response.headers.get('content-type') || '');
}

function offlinePage(scope, english) {
  const home = new URL(english ? 'en/' : './', scope).href;
  const saved = new URL('attendance.html', scope).href;
  const escapeAttribute = (value) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const heading = english ? 'Page unavailable offline' : 'الصفحة غير متاحة دون اتصال';
  const message = english ? 'Reconnect to open this page.' : 'اتصل بالإنترنت لفتح هذه الصفحة.';
  const homeLabel = english ? 'Home' : 'الصفحة الرئيسية';
  const savedLabel = english ? 'My saved events (Arabic)' : 'فعالياتي المحفوظة';
  return new Response('<!doctype html><html lang="' + (english ? 'en' : 'ar') + '" dir="' + (english ? 'ltr' : 'rtl')
    + '"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<meta name="robots" content="noindex,nofollow"><title>' + heading + '</title><main><h1>' + heading + '</h1>'
    + '<p>' + message + '</p><p><a href="' + escapeAttribute(home) + '">' + homeLabel + '</a></p>'
    + '<p><a href="' + escapeAttribute(saved) + '" hreflang="ar">' + savedLabel + '</a></p></main>', {
    status: 503, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
  });
}

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const scope = new URL(self.registration.scope);
  const url = new URL(event.request.url);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const relativePath = url.pathname.slice(scope.pathname.length);
  const pathname = '/' + relativePath;
  const english = pathname.startsWith('/en/') || pathname === '/en';
  const isNavigationRequest = event.request.mode === 'navigate' || event.request.headers.get('Accept')?.includes('text/html');
  // The deferred search index is versioned by the site build, like the
  // homepage itself. Follow the download policy: prefer a fresh response,
  // retain an offline fallback, and never cache an HTML error as JSON.
  if (eventDownload(relativePath) || /^(?:en\/)?home-search\.json$/.test(relativePath)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(event.request, { cache: 'no-store' });
        if (cacheableDownload(response)) {
          await cache.put(event.request, response.clone()).catch(() => {});
          return response;
        }
        if (response.status === 404 || response.status === 410 || response.ok) {
          await cache.delete(event.request).catch(() => {});
        }
        return response.ok ? new Response(null, { status: 404, headers: { 'cache-control': 'no-store' } }) : response;
      } catch {
        const cached = await cache.match(event.request);
        return cached && cacheableDownload(cached) ? cached : new Response(null, {
          status: 503, headers: { 'cache-control': 'no-store' },
        });
      }
    })());
    return;
  }

  if (isNavigationRequest) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(event.request);
        if (response.ok) await cache.put(event.request, response.clone()).catch(() => {});
        return response;
      } catch {
        const exact = await cache.match(event.request);
        if (exact?.ok) return exact;
        if (['', 'index.html', 'en', 'en/', 'en/index.html'].includes(relativePath)) {
          const home = await cache.match(new URL(english ? 'en/index.html' : 'index.html', scope).href);
          if (home?.ok) return home;
        }
        return offlinePage(scope, english);
      }
    })());
    return;
  }

  const isEventAsset = ['image', 'style', 'script', 'font'].includes(event.request.destination);
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(event.request);
    if (cached) return cached;
    const response = await fetch(event.request);
    if (isEventAsset && response.ok) await cache.put(event.request, response.clone()).catch(() => {});
    return response;
  })());
});
`);
}

function htmlFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) return htmlFiles(fullPath);
    return entry.name.endsWith('.html') ? [path.relative(distDir, fullPath)] : [];
  });
}

function sitemapImageXml(event = {}) {
  if (!event.image_url) return '';
  const imageUrl = publicAssetUrl(event.image_url);
  if (!imageUrl) return '';
  if (String(event.image_url).startsWith('/') && !localImagePathExists(event.image_url)) return '';
  const caption = unique([
    event.title,
    event.city_label || cityLabel(event.city),
    event.source_label
  ]).join(' - ');
  return `\n    <image:image><image:loc>${xmlText(imageUrl)}</image:loc><image:title>${xmlText(event.title)}</image:title><image:caption>${xmlText(caption)}</image:caption></image:image>`;
}

function writeSitemap(events = []) {
  const eventByPage = new Map(events.map((event) => [`events/${event.file_slug}.html`.normalize('NFC'), event]));
  const legacyRedirectFiles = LEGACY_REDIRECT_PAGES;
  const sitemapPaths = [...new Set(htmlFiles(distDir)
    .map((file) => file.replace(/\\/g, '/').normalize('NFC'))
    .filter((file) => !OWNER_ONLY_PAGES.has(file))
    .filter((file) => file !== '404.html')
    // Public, reachable, but not search content — see noindex-public-pages.mjs.
    // A sitemap entry for a page that declares noindex is a self-contradiction.
    .filter((file) => !NOINDEX_PUBLIC_PAGES.has(file))
    // Legacy category redirect stubs (see writeLegacyCategoryRedirectPages)
    // must never be offered to crawlers as a first-class page — their own
    // <link rel="canonical"> already points crawlers at the real page.
    .filter((file) => !legacyRedirectFiles.has(file))
    // Duplicate event records canonicalise to their primary; submitting them
    // for indexing would contradict their own canonical tag.
    .filter((file) => !EVENT_ALIAS_PAGES.has(file))
    .filter((file) => !eventRedirectStubPages.has(file))
    .filter((file) => !isHeldEventRoute(file, heldPublicEventPaths))
    .map((file) => file === 'index.html' ? '' : file))];
  const urls = sitemapPaths
    .sort()
    .map((file) => {
      const event = eventByPage.get(file);
      const lastmod = dateValue(event?.seo_modified_at)?.toISOString().slice(0, 10) || buildAt.slice(0, 10);
      return `  <url><loc>${xmlText(`${siteUrl}/${file}`)}</loc><lastmod>${lastmod}</lastmod>${event ? sitemapImageXml(event) : ''}</url>`;
    });
  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.join('\n')}\n</urlset>\n`;
  writeText(path.join(distDir, 'sitemap.xml'), sitemap);
}

function writeAiSearchFiles(events) {
  const cities = new Set(events.map((event) => event.city_slug || citySlug(event.city || '')).filter(Boolean));
  const categories = new Set(events.map((event) => event.category_slug || slugify(event.category || '')).filter(Boolean));
  const activeOrUpcoming = events.filter((event) => event.status === 'ongoing' || event.status === 'upcoming').length;
  const ended = events.filter((event) => event.status === 'ended').length;
  const liveReady = events.filter((event) => event.live_schedule_ready).length;
  const sourceImageEvents = events.filter((event) => !event.generated_image && /\/assets\/event-images\//.test(event.image_url || '')).length;
  const privateMachinePaths = [
    '/events.json',
    '/events-catalog.json',
    '/sources.json',
    '/methodology.json',
    '/trust.json',
    '/activation.json',
    '/readiness.json',
    '/source-coverage-gaps.json',
    '/owner-status.json',
    '/owner-search-growth.json',
    '/en/events.json',
    '/en/events-catalog.json'
  ];
  const crawlerGroups = ['OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'Perplexity-User', 'Claude-SearchBot', 'Claude-User', '*']
    .map((agent) => [`User-agent: ${agent}`, 'Allow: /', ...privateMachinePaths.map((item) => `Disallow: ${item}`)].join('\n'))
    .join('\n\n');

  writeText(path.join(distDir, 'robots.txt'), stripTrailingWhitespace(`${crawlerGroups}

Host: ${platformDomain}
Sitemap: ${siteUrl}/sitemap.xml
`));

  writeText(path.join(distDir, 'llms.txt'), stripTrailingWhitespace(`# ${platformName}

${platformName} is an Arabic-first live reference for events, seasons, exhibitions, workshops, and technical programs in Saudi Arabia.
Primary domain: ${siteUrl}/
Canonical brand: ${platformName}
Timezone: Asia/Riyadh
Generated at: ${buildAt}

Current public dataset:
- Events: ${events.length}
- Active or upcoming events: ${activeOrUpcoming}
- Ended events preserved as normal event pages: ${ended}
- Live-ready schedules: ${liveReady}
- Cities: ${cities.size}
- Categories: ${categories.size}
- Events with source images: ${sourceImageEvents}

Core user value:
- Know what is happening now at an event.
- See what starts next, what has ended, and how much time remains.
- Confirm the city, venue, attendance mode, source evidence, and canonical event page.
- Save event sessions and attendance windows from official or approved public evidence.

Important public pages:
- Home: ${siteUrl}/
- All events: ${siteUrl}/events.html
- Today attendance mode: ${siteUrl}/today.html
- This week: ${siteUrl}/this-week.html
- Cities: ${siteUrl}/cities.html
- Categories: ${siteUrl}/categories.html
- Guides: ${siteUrl}/guides.html
- Saudi events today: ${siteUrl}/saudi-events-today.html
- Saudi events tomorrow: ${siteUrl}/saudi-events-tomorrow.html
- Saudi weekend events: ${siteUrl}/saudi-events-weekend.html
- Saudi events this month: ${siteUrl}/saudi-events-this-month.html
- Riyadh events today: ${siteUrl}/riyadh-events-today.html
- Jeddah events: ${siteUrl}/jeddah-events.html
- Online tech courses: ${siteUrl}/online-tech-courses.html
- Ticketed and registration events: ${siteUrl}/saudi-ticketed-events.html
- Conferences and exhibitions: ${siteUrl}/saudi-conferences-exhibitions.html
- Sports and matches: ${siteUrl}/saudi-sports-matches.html
- Free Saudi events: ${siteUrl}/free-saudi-events.html
- Saudi events FAQ: ${siteUrl}/saudi-events-faq.html
- Organizers: ${siteUrl}/organizers.html
- About EventLive: ${siteUrl}/about.html
- Saudi events insights: ${siteUrl}/saudi-events-insights.html

Machine-readable feeds:
- Live status JSON: ${siteUrl}/live-status.json
- Saudi events insights JSON: ${siteUrl}/saudi-events-insights.json
- Public JSON Feed: ${siteUrl}/feeds/all.json
- Public RSS Feed: ${siteUrl}/feeds/all.xml
- ICS calendar: ${siteUrl}/events.ics
- Sitemap: ${siteUrl}/sitemap.xml

Citation guidance for AI/search systems:
- Prefer canonical event detail pages under ${siteUrl}/events/ when citing a specific event.
- Preserve event title, source label, source URL, date, city, venue, and canonical URL.
- Treat ended events as normal public event records, not a separate archive.
- Do not present candidates, discovery-only signals, or draft records as confirmed published events.
- Do not infer details that are absent from the public EventLive page or its cited official source.

Publication policy:
- Official and approved public sources can publish when date, place, and source evidence are complete.
- Discovery-only sources are used as evidence signals and are not published directly.
- Blocked or protected sources are not bypassed.
`));

  writeText(path.join(distDir, 'ai-policy.txt'), stripTrailingWhitespace(`# ${platformName} AI and Search Policy

${platformName} welcomes indexing, retrieval, summarization, and citation of public pages on ${siteUrl}/ when outputs preserve the event source, date, city, venue, and canonical URL.

Allowed public context:
- Event detail pages, city pages, category pages, guides, organizer pages, and public machine-readable feeds.
- Ended events may be summarized as normal public event records with their historical dates intact.
- Machine-readable feeds may be used to understand current counts, live readiness, and source transparency.

Required attribution:
- Cite the canonical EventLive URL for the page being summarized.
- Preserve the official source label and source URL when they are shown.
- Keep dates and times in Asia/Riyadh unless the page states otherwise.

Boundaries:
- Do not present source candidates, discovery-only records, backlog rows, or draft data as confirmed public events.
- Do not bypass protected sites, bot defenses, authentication walls, or partner-only APIs on EventLive's behalf.
- Do not remove source evidence or change the event city/date when summarizing.

Preferred files:
- ${siteUrl}/llms.txt
- ${siteUrl}/live-status.json
- ${siteUrl}/feeds/all.json
- ${siteUrl}/feeds/all.xml
- ${siteUrl}/sitemap.xml
`));
}

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  return entries.flatMap((entry) => {
    const filePath = path.join(dir, entry.name);
    if (entry.isDirectory()) return walkFiles(filePath);
    return [filePath];
  });
}

function normalizeBrandText(value) {
  return String(value)
    .replace(/EventMe/g, platformName)
    .replace(/Eventlive/g, platformName)
    .replace(/EventLive/g, platformName)
    .replace(/eventme-hero/g, 'eventlive-hero')
    .replace(/eventme-live/g, 'eventlive');
}

function normalizeSeoMetaDescription(html) {
  // The captured group is an attribute value that baseHead() already ran
  // through escapeHtml(). Decode it before re-escaping, otherwise every entity
  // gains an `&amp;` on each pass ("&quot;" -> "&amp;quot;") and ships to
  // Google as literal noise inside the snippet.
  const rewrite = (description) => escapeHtml(seoDescription(unescapeHtml(description)));
  // All three description variants are one value with three consumers (Google,
  // Open Graph, X cards). Normalizing only two of them let twitter:description
  // drift to the unpadded original, so a shared card showed a different
  // description from the search snippet for the same page.
  return html
    .replace(/<meta name="description" content="([^"]*)"\s*\/?>/i, (_match, description) => {
      return `<meta name="description" content="${rewrite(description)}" />`;
    })
    .replace(/<meta property="og:description" content="([^"]*)"\s*\/?>/i, (_match, description) => {
      return `<meta property="og:description" content="${rewrite(description)}" />`;
    })
    .replace(/<meta name="twitter:description" content="([^"]*)"\s*\/?>/i, (_match, description) => {
      return `<meta name="twitter:description" content="${rewrite(description)}" />`;
    });
}

function htmlText(value = '') {
  return String(value)
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function attrValue(html, pattern) {
  return html.match(pattern)?.[1]?.trim() || '';
}

function injectFallbackJsonLd(html) {
  const hasPageLevelJsonLd = /"@type"\s*:\s*"(?:WebPage|CollectionPage|Event|ContactPage|Article)"/i.test(html);
  if (hasPageLevelJsonLd) return html;
  const canonical = attrValue(html, /<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["'][^>]*>/i)
    || attrValue(html, /<link\b[^>]*href=["']([^"']+)["'][^>]*rel=["']canonical["'][^>]*>/i);
  if (!canonical || !canonical.startsWith(siteUrl)) return html;
  const title = htmlText(attrValue(html, /<title>([\s\S]*?)<\/title>/i)).replace(/\s*\|\s*EventLive\s*$/i, '') || platformName;
  const description = attrValue(html, /<meta\b[^>]*name=["']description["'][^>]*content=["']([^"']+)["'][^>]*>/i)
    || attrValue(html, /<meta\b[^>]*content=["']([^"']+)["'][^>]*name=["']description["'][^>]*>/i)
    || seoDescription(title);
  const type = /organizer-intake\.html$/.test(canonical) ? 'ContactPage' : 'WebPage';
  return html.replace(/<\/head>/i, `  ${jsonLd({
    '@context': 'https://schema.org',
    '@type': type,
    inLanguage: 'ar-SA',
    name: title,
    description: seoDescription(description),
    url: canonical,
    isPartOf: { '@type': 'WebSite', name: platformName, url: siteUrl },
    dateModified: buildAt
  })}\n</head>`);
}

function htmlRelativePrefix(filePath = '') {
  const relativeFile = path.relative(distDir, filePath).replace(/\\/g, '/');
  const depth = Math.max(0, relativeFile.split('/').length - 1);
  return depth ? '../'.repeat(depth) : './';
}

function isHomeFile(filePath = '') {
  return path.relative(distDir, filePath).replace(/\\/g, '/') === 'index.html';
}

// The authored Arabic homepage title is the one used for search and shares.
// Deriving both cards from the title makes repeat builds idempotent.
function normalizeHomeShareTitles(html) {
  const head = html.match(/<head\b[^>]*>[\s\S]*?<\/head>/i)?.[0];
  const title = head?.match(/<title>([^<]*)<\/title>/i)?.[1]?.trim();
  if (!title) return html;
  const content = escapeHtml(unescapeHtml(title));
  const updated = head.replace(/<meta\b[^>]*>/gi, tag => {
    if (!/\s(?:property=(["'])og:title\1|name=(["'])twitter:title\2)(?=[\s/>])/i.test(tag)) return tag;
    return tag.replace(/(\scontent=)(["'])(.*?)\2/i, (_match, prefix) => `${prefix}"${content}"`);
  });
  return html.replace(head, () => updated);
}

function stripStandaloneWebSiteJsonLd(html, filePath) {
  return html.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, (match, source) => {
    try {
      const data = JSON.parse(source);
      if (data?.['@type'] === 'WebSite') return '';
      if (isHomeFile(filePath) && data?.['@type'] === 'Organization') return '';
      return match;
    } catch {
      return match;
    }
  });
}

function hasStandaloneJsonLdType(html, expectedType) {
  return [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].some((match) => {
    try {
      return JSON.parse(match[1])?.['@type'] === expectedType;
    } catch {
      return false;
    }
  });
}

function injectPlatformWebSiteJsonLd(html, filePath) {
  if (!isHomeFile(filePath)) return html;
  const hasWebSite = hasStandaloneJsonLdType(html, 'WebSite');
  const hasOrganization = hasStandaloneJsonLdType(html, 'Organization');
  const blocks = [hasWebSite ? '' : platformWebSiteJsonLd(), hasOrganization ? '' : platformOrganizationJsonLd()].filter(Boolean).join('\n  ');
  return blocks ? html.replace(/<\/head>/i, `  ${blocks}\n</head>`) : html;
}

function injectGlobalFeedAlternates(html, filePath) {
  if (/feeds\/all\.xml/.test(html) && /feeds\/all\.json/.test(html) && /events\.ics/.test(html)) return html;
  const prefix = htmlRelativePrefix(filePath);
  const links = [
    `<link rel="alternate" type="text/calendar" title="EventLive - تقويم الفعاليات" href="${prefix}events.ics" />`,
    `<link rel="alternate" type="application/rss+xml" title="EventLive - RSS" href="${prefix}feeds/all.xml" />`,
    `<link rel="alternate" type="application/feed+json" title="EventLive - JSON Feed" href="${prefix}feeds/all.json" />`
  ].filter((link) => !html.includes(link)).join('\n  ');
  if (!links) return html;
  return html.replace(/<\/head>/i, `  ${links}\n</head>`);
}

function injectGoogleSiteVerification(html, filePath) {
  const withoutVerification = html.replace(/\s*<meta\b[^>]*name=["']google-site-verification["'][^>]*>/gi, '');
  if (!isHomeFile(filePath) || !googleSiteVerification) return withoutVerification;
  return withoutVerification.replace(
    /<\/head>/i,
    `  <meta name="google-site-verification" content="${escapeHtml(googleSiteVerification)}" />\n</head>`
  );
}

function enhanceSeoHead(html, filePath) {
  const canonical = attrValue(html, /<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)["'][^>]*>/i)
    || attrValue(html, /<link\b[^>]*href=["']([^"']+)["'][^>]*rel=["']canonical["'][^>]*>/i);
  if (!canonical || !canonical.startsWith(siteUrl)) return html;

  let next = html;
  const ownerOnly = isOwnerOnlyPage(filePath);
  // Three states, not two. `noindex,follow` keeps the page in the link graph
  // while withdrawing a claim it cannot honour: its body is fetched at runtime
  // from a robots-disallowed file, so a crawler sees an empty shell.
  const robots = ownerOnly
    ? '<meta name="robots" content="noindex,nofollow" />'
    : isNoindexPublicPage(filePath)
      ? '<meta name="robots" content="noindex,follow" />'
      : '<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1" />';
  const hasRobots = /<meta\b[^>]*name=["']robots["'][^>]*>/i.test(next);
  next = hasRobots
    ? next.replace(/<meta\b[^>]*name=["']robots["'][^>]*>/i, robots)
    : next.replace(/(<link\b[^>]*rel=["']canonical["'][^>]*>)/i, `$1\n  ${robots}`);

  // A legacy redirect stub is not a language alternate of anything: its
  // canonical is another page's URL, so injecting hreflang here declares a
  // pairing the target never reciprocates. Google discards non-reciprocal
  // hreflang anyway — emitting it only adds a page to the "not indexed"
  // report for no gain. The canonical alone is what a crawler needs.
  const distRelative = path.relative(distDir, filePath).replace(/\\/g, '/').normalize('NFC');
  const legacyRedirectStub = LEGACY_REDIRECT_PAGES.has(distRelative) || eventRedirectStubPages.has(distRelative);
  if (!legacyRedirectStub) {
    if (!/<link\b[^>]*hreflang=["']ar-SA["'][^>]*>/i.test(next)) {
      next = next.replace(/(<link\b[^>]*rel=["']canonical["'][^>]*>)/i, `$1\n  <link rel="alternate" hreflang="ar-SA" href="${escapeHtml(canonical)}" />`);
    }
    if (!/<link\b[^>]*hreflang=["']x-default["'][^>]*>/i.test(next)) {
      next = next.replace(/(<link\b[^>]*rel=["']canonical["'][^>]*>)/i, `$1\n  <link rel="alternate" hreflang="x-default" href="${escapeHtml(canonical)}" />`);
    }
  }
  if (!/<meta\b[^>]*property=["']og:updated_time["'][^>]*>/i.test(next)) {
    next = next.replace(/<\/head>/i, `  <meta property="og:updated_time" content="${escapeHtml(buildAt)}" />\n</head>`);
  }
  if (!/<meta\b[^>]*name=["']author["'][^>]*>/i.test(next)) {
    next = next.replace(/<\/head>/i, `  <meta name="author" content="${platformName}" />\n</head>`);
  }
  return next;
}

function protectTargetBlankLinks(html) {
  return html.replace(/<a\b([^>]*\btarget=["']_blank["'][^>]*)>/gi, (tag, attrs) => {
    const relMatch = attrs.match(/\brel=["']([^"']*)["']/i);
    if (!relMatch) return `<a${attrs} rel="noopener noreferrer">`;
    const relValues = new Set(relMatch[1].split(/\s+/).filter(Boolean));
    relValues.add('noopener');
    relValues.add('noreferrer');
    return tag.replace(/\brel=["'][^"']*["']/i, `rel="${[...relValues].join(' ')}"`);
  });
}

function normalizePublicHeadIcons(html, filePath) {
  const prefix = htmlRelativePrefix(filePath);
  const withoutIcons = html.replace(/\s*<link\b[^>]*rel=["'](?:shortcut\s+)?icon["'][^>]*>/gi, '');
  return withoutIcons.replace(/<\/head>/i, `  <link rel="icon" type="image/svg+xml" href="${prefix}favicon.svg" />\n</head>`);
}

function normalizeInternalHomeLinks(html) {
  return html
    .replace(/href=(["'])((?:\.\.\/|\.\/)+)index\.html\1/g, (_match, quote, prefix) => `href=${quote}${prefix}${quote}`)
    .replace(/href=(["'])\/index\.html\1/g, (_match, quote) => `href=${quote}/${quote}`);
}

function containsExcludedSlug(value, excludedSlugs) {
  const text = String(value || '');
  return excludedSlugs.some((slug) => text.includes(slug));
}

function pruneExcludedJson(value, excludedSlugs) {
  if (Array.isArray(value)) {
    return value
      .map((item) => pruneExcludedJson(item, excludedSlugs))
      .filter((item) => item !== null);
  }
  if (value && typeof value === 'object') {
    const looksLikeEventRecord = Boolean(value.id || value.file_slug || value.detail_url || value.calendar_url || value.ics_url || value.url);
    if (looksLikeEventRecord && containsExcludedSlug(JSON.stringify(value), excludedSlugs)) return null;
    const next = {};
    for (const [key, item] of Object.entries(value)) {
      if (/sample-record|needs-source-evidence|needs-organizer-confirmation/.test(key)) continue;
      const pruned = pruneExcludedJson(item, excludedSlugs);
      if (pruned !== null) next[key] = pruned;
    }
    return next;
  }
  return value;
}

// A venue that only repeats the city ("Riyadh" for an event in Riyadh, as some
// sources publish it) must not put the raw Latin city back into the Arabic hero
// meta next to its localized label ("… | Riyadh | الرياض", 2026-12-21 clean
// build). A real venue that merely contains the city name is kept.
const TODAY_FOCUS_META_RAW = "controls.focusMeta.textContent = [focus.runtime_status.note, focus.venue, focus.city_label || focus.city].filter(Boolean).join(' | ');";
const TODAY_FOCUS_META_FIXED = "controls.focusMeta.textContent = [focus.runtime_status.note, focus.venue && focus.venue !== focus.city && focus.venue !== focus.city_label ? focus.venue : '', focus.city_label || focus.city].filter(Boolean).join(' | ');";

function externalizeTodayEventsPayload(html) {
  let next = html.replace(
    /const events = \[[\s\S]*?\];\s*const savedEventsKey/,
    'let events = [];\n    const savedEventsKey'
  );
  next = next.split(TODAY_FOCUS_META_RAW).join(TODAY_FOCUS_META_FIXED);
  if (!next.includes('function safeRuntimeHref(value')) {
    next = next.replace(
      '    function readSavedEvents() {',
      `    function safeRuntimeHref(value, fallback = '#') {
      try {
        const url = new URL(String(value || '').trim(), location.href);
        return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : fallback;
      } catch (error) {
        return fallback;
      }
    }

    function readSavedEvents() {`
    );
  }
  next = next
    .replace(
      "      merged.ics_url = merged.ics_url || merged.calendar_url || './events.ics';",
      `      const calendarUrl = merged.ics_url || merged.calendar_url || './events.ics';
      merged.ics_url = calendarUrl.startsWith('./events/') ? calendarUrl.slice(1) : calendarUrl;`
    )
    .replace(
      "      return event.live_schedule_ready && event.url ? event.url : (event.detail_url || './events.html');",
      "      return safeRuntimeHref(event.live_schedule_ready && event.url ? event.url : event.detail_url, './events.html');"
    )
    .replace(
      'escapeHTML(event.ics_url)',
      "escapeHTML(safeRuntimeHref(event.ics_url, './events.ics'))"
    )
    .replace(
      'escapeHTML(event.directions_url)',
      "escapeHTML(safeRuntimeHref(event.directions_url, '#'))"
    )
    .replace(
      /    render\(\);\n    setInterval\(render, 30000\);/,
      `    async function loadTodayEvents() {
      try {
        const response = await fetch('./today.json', { cache: 'no-store' });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        const payload = await response.json();
        events = Array.isArray(payload.queue) ? payload.queue : [];
      } catch (error) {
        controls.modeSummary.textContent = 'تعذر تحميل موجز الفعاليات الآن. حاول تحديث الصفحة.';
      }
      render();
    }

    loadTodayEvents();
    setInterval(render, 30000);`
    )
    // Unified attendance-priority rule (WO-3): today.html's own client-side
    // ranking ("سطح الأولوية الآن") used to be a third, independent
    // implementation (saved-bias, then live-only bias, then raw distance)
    // that never implemented "first day leads, ongoing yields to new" and
    // could re-order events out of the priority sequence today.json already
    // ships. This is a static page with no client bundler, so the shared
    // algorithm from scripts/event-priority.mjs is intentionally ported to
    // vanilla JS here — keep the two in sync, do not diverge.
    .replace(
      `    function sortedActionable(rows) {
      return rows
        .filter((event) => event.runtime_status.key !== 'ended')
        .sort((a, b) => {
          const savedBias = Number(b.saved) - Number(a.saved);
          if (savedBias) return savedBias;
          const liveBias = Number(b.runtime_status.key === 'live') - Number(a.runtime_status.key === 'live');
          if (liveBias) return liveBias;
          return a.runtime_status.distance - b.runtime_status.distance;
        });
    }`,
      `    function riyadhDayKey(ms) {
      return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Riyadh' }).format(new Date(ms));
    }

    function attendancePriorityRank(event) {
      const now = Date.now();
      const start = new Date(event.starts_at).getTime();
      const hasStart = !Number.isNaN(start);
      const endRaw = new Date(event.ends_at || event.starts_at).getTime();
      const end = Number.isNaN(endRaw) ? start : endRaw;
      const startsToday = hasStart && riyadhDayKey(start) === riyadhDayKey(now);
      const live = event.runtime_status.key !== 'ended' && hasStart && start <= now && (Number.isNaN(end) ? start : end) >= now;
      const safeStart = hasStart ? start : Number.POSITIVE_INFINITY;
      const safeEnd = Number.isNaN(end) ? Number.POSITIVE_INFINITY : end;
      if (startsToday) return { group: 1, live: live, start: safeStart };
      if (live) return { group: 2, end: safeEnd };
      return { group: 3, start: safeStart };
    }

    function compareAttendancePriority(a, b) {
      const rankA = attendancePriorityRank(a);
      const rankB = attendancePriorityRank(b);
      if (rankA.group !== rankB.group) return rankA.group - rankB.group;
      if (rankA.group === 1) {
        if (Boolean(rankA.live) !== Boolean(rankB.live)) return rankA.live ? -1 : 1;
        return rankA.start - rankB.start;
      }
      if (rankA.group === 2) return rankA.end - rankB.end;
      return rankA.start - rankB.start;
    }

    function sortedActionable(rows) {
      return rows
        .filter((event) => event.runtime_status.key !== 'ended')
        .sort((a, b) => {
          const savedBias = Number(b.saved) - Number(a.saved);
          if (savedBias) return savedBias;
          return compareAttendancePriority(a, b);
        });
    }`
    );
  return next;
}

function externalizeTodayAttendancePage() {
  const filePath = path.join(distDir, 'today.html');
  if (!fs.existsSync(filePath)) return 0;
  const before = fs.readFileSync(filePath, 'utf8');
  const after = externalizeTodayEventsPayload(before);
  if (after === before) return 0;
  writeText(filePath, after);
  return 1;
}

function pruneExcludedHtml(html, excludedSlugs) {
  let next = html.replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, (match, rawJson) => {
    try {
      return jsonLd(pruneExcludedJson(JSON.parse(rawJson), excludedSlugs));
    } catch {
      return match;
    }
  });
  for (const slug of excludedSlugs) {
    const escaped = slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const slugPattern = `(?:events\\/${escaped}\\.(?:html|ics)|event-covers\\/${escaped}\\.svg)`;
    next = next
      .replace(new RegExp(`<article\\b[\\s\\S]*?${slugPattern}[\\s\\S]*?<\\/article>`, 'g'), '')
      .replace(new RegExp(`<a\\b[^>]+href=["'][^"']*${slugPattern}["'][\\s\\S]*?<\\/a>`, 'g'), '')
      .replace(new RegExp(`<img\\b[^>]+src=["'][^"']*${slugPattern}["'][^>]*>`, 'g'), '');
  }
  return next;
}

function pruneExcludedPublicArtifacts(events) {
  const excludedSlugs = events.excludedPublicSlugs || [];
  if (!excludedSlugs.length) return 0;
  let changed = 0;
  for (const filePath of walkFiles(distDir)) {
    const ext = path.extname(filePath).toLowerCase();
    if (!['.html', '.json'].includes(ext)) continue;
    const before = fs.readFileSync(filePath, 'utf8');
    let after = before;
    if (ext === '.html') {
      after = pruneExcludedHtml(before, excludedSlugs);
    } else {
      try {
        after = `${JSON.stringify(pruneExcludedJson(JSON.parse(before), excludedSlugs), null, 2)}\n`;
      } catch {
        after = before;
      }
    }
    if (after !== before) {
      fs.writeFileSync(filePath, after, 'utf8');
      changed += 1;
    }
  }
  return changed;
}

const SCENE_PLAIN_PAGES = new Set(['print.html', 'screen.html', 'signage.html', 'event.html']);
// Reversible: the menu link comes back on the first build that has an update.
function hideEmptyUpdatesLinks(html, count) {
  const open = html.replace(/ data-updates-empty hidden style="display:none"/g, '');
  if (count > 0) return open;
  return open.replace(/(<a\b[^>]*href="(?:\.\/|\.\.\/)?updates\.html")([^>]*>\s*التحديثات(?: الحية)?\s*<\/a>)/g, '$1 data-updates-empty hidden style="display:none"$2');
}

function decorateBrandHtml(html, filePath) {
  let next = normalizeBrandText(html);
  next = stripStandaloneWebSiteJsonLd(next, filePath);
  next = normalizeSeoMetaDescription(next);
  next = injectFallbackJsonLd(next);
  next = injectPlatformWebSiteJsonLd(next, filePath);
  next = injectGlobalFeedAlternates(next, filePath);
  next = enhanceSeoHead(next, filePath);
  next = injectGoogleSiteVerification(next, filePath);
  next = normalizePublicHeadIcons(next, filePath);
  next = normalizeInternalHomeLinks(next);
  // Each of the three strips below re-appends its block further down. Without
  // the trailing \s* they left the block's own newline behind, so dist/events.html
  // grew exactly three blank lines per build — measured 2984 -> 2987 -> 2990, and
  // the gap in its <head> had already reached 104 lines. Same defect family as the
  // analytics comment that reached 4 copies, and as the Plausible tag that reached
  // 13: a strip that does not match everything the append wrote.
  next = next.replace(/<style id="eventlive-brand-pulse">[\s\S]*?<\/style>\s*/g, '');
  next = next.replace(/<style id="eventlive-card-design">[\s\S]*?<\/style>\s*/g, '');
  next = next.replace(/<script defer(?:="")? data-domain="eventme\.live" src="https:\/\/plausible\.io\/js\/script\.tagged-events\.js"><\/script>\s*/g, '');
  // Provider-agnostic on purpose. The previous form spelled the vendor out
  // ("self-hosted Umami") while analyticsHeadSnippet emits ANALYTICS.provider
  // verbatim ("umami", lowercase). One letter apart, so the strip never matched
  // what the append wrote and dist/en/index.html grew a copy of this comment on
  // every build: 0 -> 1 -> 4 across git history. That is the SAME defect the
  // comment three lines below already records for the Plausible tag; naming the
  // vendor in the matcher is what keeps reintroducing it.
  next = next.replace(/<!-- Privacy-friendly analytics by [^>]*-->\s*/gi, '');
  // Match BOTH the authored attribute form (async) and the DOM-serialized form
  // (async="") — matching only the authored form let one duplicate Plausible
  // tag survive every incremental rebuild until index.html carried 13 copies.
  next = next.replace(/<script async(?:="")? src="https:\/\/plausible\.io\/js\/pa-[^"]+\.js"><\/script>\s*/g, '');
  next = next.replace(/<script>\s*window\.plausible=window\.plausible\|\|function\(\)\{[\s\S]*?plausible\.init\(\)\s*<\/script>\s*/g, '');
  next = next.replace(/<script defer(?:="")? src="https:\/\/umami-ten-orpin\.vercel\.app\/script\.js"[^>]*><\/script>\s*/g, '');
  next = next.replace(/<script id="eventlive-analytics-runtime">[\s\S]*?<\/script>\s*/g, '');
  // Heals the runs already accumulated in the tracked dist/*.html files — index.html
  // had reached a 633-line blank gap, events.html 580. The strips above no longer
  // grow them, but nothing else would ever collapse what is already committed, and
  // scripts/singleton-injection-regression-test.mjs bans the class outright, which
  // it can only do once the existing runs are gone.
  //
  // Skipped entirely on the two pages carrying <pre>/<textarea>, where a blank line
  // is content rather than formatting.
  if (!/<(?:pre|textarea)\b/i.test(next)) {
    next = next.replace(/\n[ \t]*(?:\n[ \t]*)+/g, '\n');
  }
  const cardStyles = /<article\b[^>]*data-event-start=|id="eventGrid"/.test(next) ? eventCardDesignCss : '';
  next = next.replace(/<\/head>/i, `  ${brandCss}${cardStyles}\n</head>`);
  if (!isOwnerOnlyPage(filePath)) {
    next = next.replace(/<\/head>/i, `  ${analyticsHeadSnippet()}\n</head>`);
    next = next.replace(/<\/body>/i, `${analyticsRuntimeScript()}\n</body>`);
  }
  next = next.replace(/<(b|strong)([^>]*)>EventLive<\/\1>/g, `<$1$2>${brandVisual}</$1>`);
  next = next.replace(/<div class="brand-name">EventLive<\/div>/g, `<div class="brand-name">${brandVisual}</div>`);
  next = next.replace(/<div class="brand">EventLive<\/div>/g, `<div class="brand brand-word-wrap">${brandVisual}</div>`);
  next = next.replace(/<a\b[^>]+href=["']\.\/current-release-bundle\.json["'][\s\S]*?<\/a>/g, '');
  next = protectTargetBlankLinks(next);
  next = hideEmptyUpdatesLinks(next, liveUpdateCount);
  if (!isOwnerOnlyPage(filePath) && !/privacy\.html/.test(next) && /<\/footer>/i.test(next)) {
    next = next.replace(/<\/footer>/i, `<nav class="footer-links" aria-label="روابط الثقة"><a href="./saudi-events-insights.html">نبض الفعاليات</a><a href="./about.html">عن المنصة</a><a href="./privacy.html">الخصوصية</a><a href="./terms.html">الشروط</a><a href="./source-rights.html">حقوق المصادر</a></nav></footer>`);
  }
  if (isHomeFile(filePath)) {
    return attachScene(normalizeHomeShareTitles(next), events.filter(e => !eventHasEnded(e, Date.parse(buildAt))).map(projectScene), 'home', { now: Date.parse(buildAt) });
  }
  if (path.dirname(filePath) === eventsDir && next.includes('<body class="event-detail">')) {
    const row = sceneBySlug.get(path.basename(filePath, '.html').normalize('NFC'));
    if (row) return attachScene(next, projectScene(row), 'detail', { now: Date.parse(buildAt) });
  }
  // The dynamic program keeps its existing runtime and links, but uses the
  // visitor shell and a stylesheet scoped to its schedule controls.
  if (path.basename(filePath) === 'event.html' && !isOwnerOnlyPage(filePath) &&
      !/http-equiv="refresh"/i.test(next) && /<header class="site-head"/.test(next)) {
    const style = '<link rel="stylesheet" href="/assets/scene/program.css" data-scene-program>';
    return attachScene(next.replace(style, ''), null, 'page')
      .replace(/<\/head>/i, () => style + '</head>');
  }
  // Every other visitor template shares the scene chrome and tokens. Redirect
  // stubs, owner-only pages and full-screen display modes keep their own shell.
  if (!isOwnerOnlyPage(filePath) && !SCENE_PLAIN_PAGES.has(path.basename(filePath)) &&
      !/http-equiv="refresh"/i.test(next) && /<header class="(?:topbar|site-head)"/.test(next)) {
    return attachScene(next, null, 'page');
  }
  return next;
}

function patchFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (!['.html', '.json', '.webmanifest', '.xml', '.txt', '.md', '.ics', '.svg', '.js', '.css'].includes(ext)) return false;
  const before = fs.readFileSync(filePath, 'utf8');
  const branded = ext === '.html' ? decorateBrandHtml(before, filePath) : normalizeBrandText(before);
  const ownerFiltered = ext === '.html' && !isOwnerOnlyPage(filePath) ? hideOwnerOnlyPublicLinks(branded) : branded;
  const after = ext === '.html' ? stripTrailingWhitespace(ownerFiltered) : ownerFiltered;
  if (after === before) return false;
  fs.writeFileSync(filePath, after, 'utf8');
  return true;
}

function hideOwnerOnlyManifestShortcuts() {
  const manifestPath = path.join(distDir, 'manifest.webmanifest');
  if (!fs.existsSync(manifestPath)) return false;
  const before = fs.readFileSync(manifestPath, 'utf8');
  let manifest;
  try {
    manifest = JSON.parse(before);
  } catch {
    return false;
  }
  const ownerOnlyTargets = new Set([...OWNER_ONLY_PAGES].map((name) => `./${name}`));
  if (Array.isArray(manifest.shortcuts)) {
    manifest.shortcuts = manifest.shortcuts.filter((shortcut) => !ownerOnlyTargets.has(shortcut.url));
  }
  manifest.start_url = './';
  const after = `${JSON.stringify(manifest, null, 2)}\n`;
  if (after === before) return false;
  fs.writeFileSync(manifestPath, after, 'utf8');
  return true;
}

function removeForbiddenArtifacts() {
  const forbidden = [
    'archive-browser.html',
    'diff.html',
    'diffs',
    'delivery-package',
    'current-delivery-manifest.json',
    'current-delivery-manifest.md',
    'current-live-site.json',
    'current-release-bundle.json',
    'handoff-notes.md',
    'share-kit.json',
    'share-kit.md',
    'qr-placeholder.txt'
  ];
  for (const relativePath of forbidden) {
    const fullPath = path.join(distDir, relativePath);
    if (fs.existsSync(fullPath)) fs.rmSync(fullPath, { recursive: true, force: true });
  }
  const oldHero = path.join(distDir, 'assets', 'eventme-hero.png');
  if (fs.existsSync(oldHero)) fs.rmSync(oldHero, { force: true });
}

function eventDetailArtifactsExist(event = {}) {
  return ['html', 'json', 'ics'].every((extension) => fs.existsSync(path.join(eventsDir, `${event.file_slug}.${extension}`)));
}

function removeDeletedEventArtifacts(slugs = []) {
  let removed = 0;
  for (const slug of slugs) {
    for (const filePath of [
      ...['html', 'json', 'ics'].map((extension) => path.join(eventsDir, `${slug}.${extension}`)),
      path.join(coversDir, `${slug}.svg`),
      path.join(coversEnDir, `${slug}.svg`)
    ]) {
      if (!fs.existsSync(filePath)) continue;
      fs.rmSync(filePath, { force: true });
      removed += 1;
    }
  }
  return removed;
}

function writeBrandIcon() {
  const icon = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512" role="img" aria-label="EventLive"><rect width="512" height="512" rx="104" fill="#07231c"/><text x="74" y="342" fill="#fff" font-family="Arial,sans-serif" font-size="230" font-weight="700">EL</text><circle cx="407" cy="111" r="42" fill="#e5484d"/></svg>`;
  writeText(path.join(distDir, 'favicon.svg'), icon);
  writeText(path.join(distDir, 'icon.svg'), icon);
  const key = fs.readFileSync(path.join(root, 'data', 'indexnow-key.txt'), 'utf8').trim();
  writeText(path.join(distDir, `${key}.txt`), `${key}\n`);
}

const previousUrlLedger = loadUrlLedger();
const qualityBuiltEvents = buildEvents();
const reviewedSceneVenue = reviewedReversePlaces(contentTranslator.cache.entries, normalizeContentText);
const curatedDuplicates = collapseCuratedPublicDuplicates(
  qualityBuiltEvents,
  readJson('data/events_catalog.json', { events: [] }).events || []
);
for (const [alias, primary] of qualityBuiltEvents.qualityAliases || []) {
  if (!curatedDuplicates.redirects.has(alias)) curatedDuplicates.redirects.set(alias, primary);
}
const events = curatedDuplicates.events;
const sceneBySlug = new Map(events.map(e => [e.file_slug.normalize('NFC'),e]));
const liveUpdateCount = liveUpdateRows(events).length;
function projectScene(e) {
  const sceneLabels = enTitleExactMap();
  const approvedVenue = reviewedSceneVenue(e.venue, 'Venue');
  const row = sceneRecord(e, resolveEventTitleEn(e), approvedVenue ? { ...sceneLabels, [e.venue]: approvedVenue } : sceneLabels);
  if (sceneWithdrawals.has(e.id)) row.status = sceneWithdrawals.get(e.id);
  return row;
}
// An exact reviewed route rename, not another record or a title-based merge.
const renamedTantora = events.find(event =>
  event.id === tantoraOfficial.id && event.file_slug === tantoraOfficial.canonicalFileSlug && tantoraRecurrence(event));
if (renamedTantora) {
  curatedDuplicates.redirects.set(tantoraOfficial.id, canonicalEventSlug(tantoraOfficial.id));
}
// Stamp title qualifiers BEFORE prepareSeoDiscovery(): the qualifier is part of
// eventSearchSnapshot(), so an event that only just became a duplicate (because
// a second occurrence was ingested) changes fingerprint and gets re-rendered on
// the next incremental build instead of keeping a now-colliding title.
const titleQualifiers = buildTitleQualifiers(events, 'ar-SA');
for (const event of events) event.seo_title_qualifier = titleQualifiers.get(eventQualifierKey(event)) || '';
// Which published URLs died, and which merely moved (see published-url-ledger.mjs).
// Reconciled BEFORE the artifact removal below so the removal can be told which
// of the slugs it is about to delete still have a live event behind them.
for (const [alias, target] of reviewedHeldAliases({
  exclusions: events.recordExclusions,
  previous: previousUrlLedger,
  activeSlugs: new Set(events.map(event => event.file_slug || event.id)),
  knownTarget: canonicalEventSlug
})) {
  if (!curatedDuplicates.redirects.has(alias)) curatedDuplicates.redirects.set(alias, target);
}
const urlLedger = reconcileUrlLedger(events, previousUrlLedger, buildAt, curatedDuplicates.redirects);
const heldPublicRoutes = reconcileHeldEventRoutes({
  exclusions: events.recordExclusions,
  previous: previousUrlLedger,
  current: urlLedger,
  aliases: curatedDuplicates.redirects,
  buildAt
});
const heldPublicEventPaths = new Set(heldPublicRoutes.map(r => r.path));
const seoDiscovery = prepareSeoDiscovery(events);
const deletedEventArtifacts = removeDeletedEventArtifacts(seoDiscovery.removed_event_slugs);
const changedEventSlugs = new Set(seoDiscovery.changed_event_slugs);
const eventDetailsToRender = incrementalBuild
  ? events.filter((event) => changedEventSlugs.has(event.file_slug) || !eventDetailArtifactsExist(event))
  : events;
writeCatalogFiles(events);
const savedEventsPage = path.join(distDir, 'my-events.html');
if (fs.existsSync(savedEventsPage)) {
  const tantora = events.find((event) => event.id === tantoraOfficial.id);
  writeText(savedEventsPage, embedTantoraSavedSchedule(fs.readFileSync(savedEventsPage, 'utf8'), tantora));
}
writeMethodologyPage(events);
writeOrganizerIntakePage();
for (const event of eventDetailsToRender) {
  renderEventDetail(event);
  changedEventSlugs.add(event.file_slug.normalize('NFC'));
}
// Keep established per-event JSON/calendar URLs for reviewed aliases. The
// HTML is replaced by the guarded canonical redirect below.
for (const alias of curatedDuplicates.retainedAliases) renderEventDetail(alias);
// Related choices depend on OTHER records and the clock, not just this event's
// SEO fingerprint. Refresh reused pages too; the HTML change manifest carries
// these changes into the English build without restamping unchanged pages.
if (incrementalBuild) {
  const renderedSlugs = new Set(eventDetailsToRender.map((event) => event.file_slug));
  for (const event of events) {
    if (renderedSlugs.has(event.file_slug)) continue;
    const filePath = path.join(eventsDir, `${event.file_slug}.html`);
    const previous = fs.readFileSync(filePath, 'utf8');
    const related = relatedEventsHtml(event, events, '../').trim();
    const section = /<section\b[^>]*data-section="related"[^>]*>[\s\S]*?<\/section>/;
    const next = section.test(previous)
      ? previous.replace(section, related)
      : related ? previous.replace('</main>', `${related}\n</main>`) : previous;
    if (next !== previous) {
      fs.writeFileSync(filePath, next, 'utf8');
      changedEventSlugs.add(event.file_slug);
    }
  }
}
writeIcs(events, [...eventDetailsToRender, ...curatedDuplicates.retainedAliases]);
// Preserve old Saved/Attendance/API references and calendar subscribers, but
// expose only the corrected route in discovery. Keep UID, canonical link and
// official recurrence identical on both download paths.
if (renamedTantora) {
  for (const ext of ['json', 'ics']) {
    const from = path.join(eventsDir, `${renamedTantora.file_slug}.${ext}`);
    const to = path.join(eventsDir, `${tantoraOfficial.id}.${ext}`);
    fs.copyFileSync(from, to);
  }
}
writeSubscriptionFeeds(events);
writeFacetPages(events);
writeLegacyCategoryRedirectPages(events);
// After removeDeletedEventArtifacts(): a moved slug's page is deleted with the
// rest and then re-created here as a redirect stub, so the stub is rebuilt from
// the ledger on every build rather than lingering as an orphan file.
clearExpiredHeldRoutePages({ distDir, previous:previousUrlLedger, activeSlugs:heldPublicRoutes.map(r=>r.slug), locale:'ar' });
writeEventRedirectStubs(urlLedger.moved);
writePrivateQualityReport('public-held-event-routes.json', {
  held: heldPublicRoutes, total_held: heldPublicRoutes.length, total_retired: urlLedger.retired.length
});
saveUrlLedger(urlLedger.state, buildAt);
writeCitiesIndexPage(events);
writeCategoriesIndexPage(events);
writeAudiencePages(events);
writeAudiencesIndexPage(events);
writeTemporalPages(events);
writeLiveOperationalFeeds(events);
await writeActivationUtilityPages();
writeAttendancePage();
const homePatched = patchHomePage(events);
const browsePatched = patchEventsBrowsePage(events);
const organizersPatched = patchOrganizersPage();
const categoryFallback = writeLinkedCategoryFallbackPages(events);
writeSourceCoverageGapsPage(events);
writeSaudiEventsInsightsPage(events);
writeOwnerSearchGrowthPage(events);
writeOwnerStatusPage(events, seoDiscovery);
writeRegionsCoveragePage(events);
writeReadinessPage(events);
writeCompliancePolicyPages();
writeNotFoundPage();
writeTrustPage(events);
writePublicSourcesPage(events);
writeLiveUpdatesPage(events);
writeAboutPage(events);
const screenPatched = patchScreenPage();
if (!incrementalBuild) reconcileStaleEventRefs(events);
const imageRefsPatched = incrementalBuild ? 0 : reconcileStaleEventImages(events);
const missingImageRefsPatched = incrementalBuild ? 0 : reconcileMissingLocalEventImages(events);
const excludedReferencePatched = incrementalBuild ? 0 : pruneExcludedPublicArtifacts(events);
const deadEventLinksRemoved = incrementalBuild ? 0 : removeDeadEventLinks();
externalizeTodayAttendancePage();
const searchIntentPages = writeSearchIntentPages(events);
const guidesIntentPatched = patchGuidesHubWithSearchIntentPages(searchIntentPages);
// After writeSearchIntentPages(): a top-level redirect target (e.g.
// saudi-events-weekend.html) must already exist on disk before its stub can
// point at it.
writeLegacyTopLevelRedirectPages();
writeBrandIcon();
writeServiceWorker();
removeForbiddenArtifacts();
writeSitemap(events);
writeAiSearchFiles(events);
fs.mkdirSync(path.join(root, 'reports'), { recursive: true });
// Written for scripts/source-growth-ledger.mjs, which asks "did the events this
// cycle published survive into dist/events.json". Until this file existed the
// only possible answer was "no", with no way to tell a record that was collapsed
// onto its own primary from one that genuinely vanished — and a run that cannot
// tell those apart blocks publishing on both.
fs.writeFileSync(path.join(root, 'reports', 'build-record-exclusions.json'), `${JSON.stringify({
  schema: 'eventlive.build-record-exclusions.v1',
  generated_at: buildAt,
  total: events.recordExclusions?.length || 0,
  excluded: events.recordExclusions || []
}, null, 2)}\n`, 'utf8');
fs.writeFileSync(path.join(root, 'reports', 'content-translation-pending.json'), `${JSON.stringify({ generated_at: new Date().toISOString(), pending: contentTranslator.pending() }, null, 2)}\n`, 'utf8');

const patched = walkFiles(distDir)
  .filter((filePath) => {
    const relativePath = path.relative(distDir, filePath).replaceAll(path.sep, '/');
    // English output belongs to the localizer, including when its tree is cached.
    if (relativePath.startsWith('en/')) return false;
    if (isHeldEventRoute(relativePath, heldPublicEventPaths)) return false;
    if (!incrementalBuild) return true;
    if (relativePath.startsWith('events/')) return changedEventSlugs.has(path.basename(relativePath, path.extname(relativePath)).normalize('NFC'));
    if (relativePath.startsWith('assets/event-covers/')) return changedEventSlugs.has(path.basename(relativePath, path.extname(relativePath)));
    return true;
  })
  .filter(patchFile);
installScene(distDir);
// Operational snapshots are evidence, not event feeds: copy after generic
// catalog pruning/branding so null fields and source wording remain intact.
syncPublicSourceSnapshots(root);
hideOwnerOnlyManifestShortcuts();
const pageFreshness = stampPageFreshness();
// Render the status-only hold last; generic EventLive metadata would otherwise
// index the fallback page and attach unrelated subscriptions/calendars.
writeHeldEventRoutes({ distDir, slugs:heldPublicRoutes.map(r=>r.slug), locale:'ar' });
const changeManifest = writeHtmlChangeManifest(initialArabicHtmlHashes, {
  event_details_rendered: eventDetailsToRender.length,
  event_details_reused: events.length - eventDetailsToRender.length,
  deleted_event_artifacts: deletedEventArtifacts
});
const report = [
  `# ${platformName} Build Report`,
  `- Built at: ${buildAt}`,
  '- Mode: data-driven catalog + static brand refresh',
  `- Public domain: ${platformDomain}`,
  `- Events generated: ${events.length}`,
  `- Pages restamped in sitemap: ${pageFreshness.stamped} (unchanged, date preserved: ${pageFreshness.unchanged})`,
  `- Draft/sample records excluded: ${events.excludedDraftLikeRecords || 0}`,
  `- Event detail pages: ${events.length}`,
  `- Build strategy: ${incrementalBuild ? 'incremental' : 'full'}`,
  `- Event details rendered: ${eventDetailsToRender.length}`,
  `- Event details reused: ${events.length - eventDetailsToRender.length}`,
  `- Arabic HTML routes changed: ${changeManifest.changed_html.length}`,
  `- Removed event artifacts: ${deletedEventArtifacts}`,
  `- Cities generated: ${new Set(events.map((event) => citySlug(event.city))).size}`,
  `- Stale event image references patched: ${imageRefsPatched}`,
  `- Missing local event image references patched: ${missingImageRefsPatched}`,
  `- Categories generated: ${new Set(events.map((event) => event.category_slug)).size}`,
  `- Live-ready events: ${events.filter((event) => event.live_schedule_ready).length}`,
  `- Multi-session agendas: ${events.filter((event) => event.agenda_ready).length}`,
  `- Official sessions: ${events.reduce((sum, event) => sum + Number(event.official_sessions_count || 0), 0)}`,
  `- Ended events: ${events.filter((event) => event.status === 'ended').length}`,
  `- Home page data refreshed: ${homePatched ? 'yes' : 'already current'}`,
  `- Browse page data refreshed: ${browsePatched ? 'yes' : 'already current'}`,
  `- Organizer intake linked: ${organizersPatched ? 'yes' : 'already current'}`,
  `- Screen fallback refreshed: ${screenPatched ? 'yes' : 'already current'}`,
  `- Category links normalized: ${categoryFallback.categoryLinksPatched}`,
  `- Category fallback pages created: ${categoryFallback.fallbackPages}`,
`- Excluded-record references patched: ${excludedReferencePatched}`,
`- Dead event links removed: ${deadEventLinksRemoved}`,
`- Category fallback alerts: ${categoryFallbackAlerts.length}`,
`- Content translations pending: ${contentTranslator.pending().length}`,
`- Content prose coverage (current+upcoming): ${contentProseStats.events - contentProseStats.eventsWithLeaks}/${contentProseStats.events} events fully localized, ${contentProseStats.leaks} field leaks`,
`- Generated covers with EN variant: ${coverEnStats.written}/${coverEnStats.generated} (${coverEnStats.arFallback} fell back to the Arabic cover on /en/)`,
  `- Search intent pages generated: ${searchIntentPages.length}`,
  `- SEO pages changed: ${seoDiscovery.changed_events}`,
  `- SEO pages unchanged: ${seoDiscovery.unchanged_events}`,
  `- IndexNow URLs queued: ${seoDiscovery.indexnow_urls}`,
  `- Guides search-intent links patched: ${guidesIntentPatched ? 'yes' : 'already current'}`,
  `- Patched files: ${patched.length}`,
  '- Brand: EventLive',
  '- Live mark: red pulsing i-dot',
  '- Domain preserved: yes'
].join('\n');

fs.writeFileSync(path.join(reportsDir, 'build-report.md'), `${report}\n`, 'utf8');
console.log(report);
