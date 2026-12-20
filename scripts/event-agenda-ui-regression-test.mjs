import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { load } from 'cheerio';

// Mirrors escapeHtml() in scripts/generate-site.mjs / scripts/home-board-
// live.mjs, so a structural "does this session title render verbatim"
// check still matches once the renderer HTML-escapes the title text.
function escapeHtmlForTest(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// A session title renders as ELEMENT TEXT (<b>…</b>), where `"` needs no
// escaping — and the localizer's cheerio pass re-serializes it as a bare
// quote. Only &, < and > are mandatory there, so a title containing a quote
// legitimately appears in two forms depending on which pass wrote it last.
//
// 2026-08-09: this check passed for the wrong reason until then. A session
// title arrived from its source still HTML-escaped (`&quot; سادسا &quot;`),
// the renderer escaped it a second time into `&amp;quot;`, and this test —
// escaping the same broken value from the same feed — matched the same
// corruption on both sides. Once the entity was decoded at ingestion the
// title became a real quote and only this stricter form went red. Accept
// either escaping, so the check tests rendering rather than a byte pattern.
function escapeTextForTest(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function rendersTitle(html, title) {
  return html.includes(escapeHtmlForTest(title)) || html.includes(escapeTextForTest(title));
}

// The related-events section intentionally recommends other editions/current
// events. Their dated links do not describe this page's agenda. Keep the
// check on every other section and metadata, not just the schedule, and
// exercise the rule with a deliberate conflicting date in the schedule.
function editionClaimSurface(html) {
  const $ = load(html);
  $('main section[data-section="related"]').remove();
  return $.html();
}
function assertEditionDates(html, forbidden, message) {
  assert.doesNotMatch(editionClaimSurface(html), forbidden, message);
}

const events = JSON.parse(fs.readFileSync('dist/events.json', 'utf8')).events || [];
// Class lesson: display titles are mutable by the autonomous MT queue (this
// event's display title was rewritten to "ليب 2026" mid-flight, breaking a
// title-regex lookup here for days) — tests must select events by stable id
// or title_original, never by display title.
const leap = events.find((event) => event.id === 'event-leap-2026');
assert.ok(leap, 'LEAP 2026 must be present in the public build');
assert.ok(leap.sessions.length >= 100, 'LEAP must retain its full official multi-track agenda');
assert.equal(
  ['conference', 'exhibitions-conferences'].includes(leap.category),
  true,
  'LEAP must remain classified as a conference-like category'
);
// venue is a translatable display field (WO-10 MT registry — see
// CONTENT_PROSE_FIELDS.scalars in scripts/content-translation-cache.mjs);
// a fresh build after a sync may Arabic-translate it, same class ban as
// the LEAP title lesson above. The official-venue identity is already
// pinned by the directions_url assertion below (URLs are never translated).
assert.ok(leap.venue, 'LEAP must retain a venue');
assert.match(leap.directions_url, /Convention%20Centre%20Malham/, 'LEAP directions must target the official venue');
assert.equal(leap.source_label, 'LEAP 2026 Official', 'LEAP must expose its first-party source');

const filePath = path.join('dist', leap.detail_url.replace(/^\.\//, ''));
const html = fs.readFileSync(filePath, 'utf8');
const sessionItems = html.match(/<article class="session"[^>]+data-session-item/g) || [];
const dayButtons = html.match(/data-agenda-day=/g) || [];

assert.equal(sessionItems.length, leap.sessions.length, 'every official session must render as one agenda item');
assert.ok(dayButtons.length >= 5, 'agenda must expose all-days plus one button per event day');
assert.match(html, /data-agenda-search/, 'agenda must include session and speaker search');
assert.match(html, /data-agenda-room/, 'agenda must include room filtering');
assert.match(html, /data-agenda-now/, 'agenda must include a live now summary');
assert.match(html, /data-agenda-next/, 'agenda must include a next-session summary');
assert.match(html, /window\.EventLiveAgenda/, 'agenda controls must expose a testable runtime API');
assert.match(html, /\.agenda-head \.eyebrow\{color:#72530a\}/, 'agenda eyebrow must use a WCAG AA color on the light page background');
assert.match(html, /\.agenda-head p\{margin:0;color:#5f6e68\}/, 'agenda summary must use a WCAG AA color on the light page background');
assert.match(html, /\.agenda-count\{color:#5f6e68;font-weight:700\}/, 'agenda count must use a WCAG AA color on the light page background');
assert.match(html, /https:\/\/onegiantleap\.com\/session\//, 'official session evidence links must remain visible');
assert.doesNotMatch(html, /2026-04-1[3-6]T/, 'stale April sessions must never enter the LEAP 2026 public agenda');
assert.doesNotMatch(html, /Exhibition \/ Families|Riyadh Riyadh/, 'stale Visit Saudi classification and venue text must not leak into the public page');

const recurringIthra = events.find((event) => event.id === 'event-childrens-museum-story-time');
assert.ok(recurringIthra, 'a long-running recurring Ithra program must remain present');
const recurringIthraHtml = fs.readFileSync(path.join('dist', recurringIthra.detail_url.replace(/^\.\//, '')), 'utf8');
assert.match(
  recurringIthraHtml,
  /days\.find\(function \(day\) \{ return day >= today; \}\)/,
  'recurring agendas must open on today or the nearest upcoming session day instead of the oldest ended day'
);

const money = events.find((event) => event.id === 'ended-money2020-middle-east-2025');
assert.ok(money, 'Money20/20 Middle East 2025 must be retained as a normal ended event');
assert.equal(money.sessions.length, 242, 'Money20/20 must retain all official agenda cards, including simultaneous sessions');
assert.equal(money.rooms_count, 11, 'Money20/20 must retain every official stage');
const moneyHtml = fs.readFileSync(path.join('dist', money.detail_url.replace(/^\.\//, '')), 'utf8');
assert.equal((moneyHtml.match(/<article class="session"[^>]+data-session-item/g) || []).length, 242, 'Money20/20 detail page must render every official session');
// The public agenda display deliberately normalizes digits to Latin glyphs.
const moneyPage = load(moneyHtml);
const officialProgrammeDay = '2025-09-14';
const preEventDay = moneyPage(`button[data-agenda-day="${officialProgrammeDay}"]`);
assert.equal(preEventDay.length, 1, 'Money20/20 needs one official pre-event day selector');
assert.equal(preEventDay.text().trim(), 'الأحد، 14 سبتمبر', 'Money20/20 must label the day accurately in Arabic using the visible agenda digit convention');
const officialSessionsThatDay = money.sessions.filter(session =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(session.starts_at)) === officialProgrammeDay);
assert.ok(officialSessionsThatDay.length > 0, 'the official programme must contain sessions on its pre-event day');
assert.equal(moneyPage(`article.session[data-session-item][data-day="${officialProgrammeDay}"]`).length,
  officialSessionsThatDay.length, 'the machine day selector must match every official pre-event session');
assert.doesNotMatch(moneyHtml, /Future of Money copy/, 'CMS duplicate sessions must never reach the public agenda');

const hrse = events.find((event) => event.id === 'event-hrse-ksa');
assert.ok(hrse, 'HRSE KSA must remain present in the public build');
assert.ok(hrse.sessions.length >= 20, 'HRSE KSA must retain the official four-day agenda');
assert.equal(hrse.source_label, 'HRSE KSA Official', 'HRSE KSA must expose its first-party agenda source');
assert.equal(hrse.live_schedule_ready, true, 'HRSE KSA must activate the live agenda experience');
const hrseHtml = fs.readFileSync(path.join('dist', hrse.detail_url.replace(/^\.\//, '')), 'utf8');
assert.equal((hrseHtml.match(/<article class="session"[^>]+data-session-item/g) || []).length, hrse.sessions.length, 'HRSE detail page must render every official session');
// session room/track are translatable display fields (WO-10 MT registry —
// session_scalars in scripts/content-translation-cache.mjs), so pin the
// multi-stream structure by distinct-value count instead of hardcoded
// English stream label text (same class ban as the LEAP title lesson).
const hrseStreams = new Set(hrse.sessions.map((session) => session.track || session.room).filter(Boolean));
assert.ok(hrseStreams.size >= 2, `HRSE agenda must retain its official multi-stream structure (found ${hrseStreams.size} distinct streams)`);
assert.match(hrseHtml, /https:\/\/informaconnect\.com\/hrse-saudi\/agenda\//, 'HRSE sessions must retain first-party evidence links');

const smartData = events.find((event) => event.id === 'event-smart-data-ai-summit');
assert.ok(smartData, 'Smart Data & AI Summit must remain present in the public build');
assert.ok(smartData.sessions.length >= 20, 'Smart Data & AI Summit must retain both official agenda days');
assert.equal(smartData.source_label, 'Smart Data & AI Summit Official');
assert.equal(smartData.live_schedule_ready, true);
const smartDataHtml = fs.readFileSync(path.join('dist', smartData.detail_url.replace(/^\.\//, '')), 'utf8');
assert.equal((smartDataHtml.match(/<article class="session"[^>]+data-session-item/g) || []).length, smartData.sessions.length, 'Smart Data detail page must render every official agenda item');
// session.title is a translatable display field (WO-10 MT registry) — pin
// structurally against the build's own session data instead of hardcoded
// English title fragments (same class ban as the LEAP title lesson).
assert.ok(
  smartData.sessions.length > 0 && smartData.sessions.every((session) => rendersTitle(smartDataHtml, session.title)),
  'Smart Data agenda must render every official session title verbatim'
);
assert.match(smartDataHtml, /https:\/\/saudi\.smartdataseries\.com\/agenda/, 'Smart Data sessions must retain first-party evidence links');
assert.doesNotMatch(smartDataHtml, /0 قاعات|٠ قاعات/, 'agendas without published room names must not display a misleading zero-room count');
assert.doesNotMatch(smartDataHtml, /<select[^>]+data-agenda-room/, 'agendas without published room names must not display an empty room filter');

const rff2026 = events.find((event) => event.id === 'ended-real-estate-future-forum-2026');
assert.ok(rff2026, 'RFF 2026 must be preserved as a normal ended event');
assert.ok(rff2026.sessions.length >= 20, 'RFF 2026 must retain its official three-day agenda');
assert.equal(rff2026.source_label, 'Real Estate Future Forum Official');
const rffHtml = fs.readFileSync(path.join('dist', rff2026.detail_url.replace(/^\.\//, '')), 'utf8');
assert.equal((rffHtml.match(/<article class="session"[^>]+data-session-item/g) || []).length, rff2026.sessions.length, 'RFF 2026 page must render every official session');
// session.title is a translatable display field (WO-10 MT registry) — pin
// structurally against the build's own session data instead of hardcoded
// English title fragments (same class ban as the LEAP title lesson).
assert.ok(
  rff2026.sessions.length > 0 && rff2026.sessions.every((session) => rendersTitle(rffHtml, session.title)),
  'RFF 2026 must render every official session title verbatim'
);
const rffForeignEdition = /25.*27.*2027|٢٠٢٧/;
assertEditionDates(rffHtml, rffForeignEdition, 'RFF 2027 dates must not leak into the RFF 2026 agenda page');
// A related event on another date is legitimate; a date injected into the
// same edition's schedule or source section must still trip this gate.
const rffRelatedControl = load(rffHtml);
rffRelatedControl('main section[data-section="related"]').append('<p>٢٥ يناير ٢٠٢٧</p>');
assertEditionDates(rffRelatedControl.html(), rffForeignEdition, 'unrelated recommendation dates are not the archive agenda');
for (const section of ['schedule', 'source']) {
  const conflict = load(rffHtml);
  assert.equal(conflict(`main section[data-section="${section}"]`).length, 1);
  conflict(`main section[data-section="${section}"]`).append('<p>٢٥ يناير ٢٠٢٧</p>');
  assert.throws(() => assertEditionDates(conflict.html(), rffForeignEdition, 'foreign edition date'), /foreign edition date/);
}

const proptech2025 = events.find((event) => event.id === 'ended-global-proptech-summit-2025');
assert.ok(proptech2025, 'Global PropTech Summit 2025 must be preserved as a normal ended event');
assert.ok(proptech2025.sessions.length >= 25, 'Global PropTech Summit 2025 must retain the official two-day PDF agenda');
assert.equal(proptech2025.source_label, 'Global PropTech Summit Official');
const proptechHtml = fs.readFileSync(path.join('dist', proptech2025.detail_url.replace(/^\.\//, '')), 'utf8');
assert.equal((proptechHtml.match(/<article class="session"[^>]+data-session-item/g) || []).length, proptech2025.sessions.length, 'Global PropTech 2025 page must render every official session');
// session.title is a translatable display field (WO-10 MT registry) — pin
// structurally against the build's own session data instead of hardcoded
// English title fragments (same class ban as the LEAP title lesson).
assert.ok(
  proptech2025.sessions.length > 0 && proptech2025.sessions.every((session) => rendersTitle(proptechHtml, session.title)),
  'Global PropTech 2025 must render every official session title verbatim'
);
assertEditionDates(proptechHtml, /25\s*(?:-|–)\s*26\s+(?:October|Oct)\s+2026|٢٥\s*(?:-|–)\s*٢٦[^\n]{0,30}٢٠٢٦/i, 'Global PropTech 2026 dates must not leak into the 2025 agenda page');

console.log(`EVENT_AGENDA_UI_OK leap_sessions=${sessionItems.length} money2020_sessions=${money.sessions.length} hrse_sessions=${hrse.sessions.length} smart_data_sessions=${smartData.sessions.length} rff2026_sessions=${rff2026.sessions.length} proptech2025_sessions=${proptech2025.sessions.length} day_controls=${dayButtons.length}`);
