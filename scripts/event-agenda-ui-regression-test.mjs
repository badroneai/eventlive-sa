import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { load } from 'cheerio';
import { buildFixtureSite } from './fixture-site-build.mjs';
import { liveCorpusAdvisory } from './live-corpus-advisory.mjs';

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

// ---------------------------------------------------------------------------
// Part 1 (blocking): OUR agenda writer, on a fixed fixture built by the real
// generators. Until 2026-12-21 every check below was asserted only on seven
// named live records (LEAP 2026, an Ithra recurring programme, Money20/20 2025,
// HRSE, Smart Data, RFF 2026, Global PropTech 2025), so a legitimate change in
// any of those third-party agendas, or the event simply ending, would block
// publishing (AGENTS.md gate law 2; sync replay of run 50671653627). The
// fixture keeps each intent: every official session renders, simultaneous
// sessions are all kept, day selectors carry the visible label and match the
// machine day, room filter and counts are honest, titles render verbatim
// under either escaping, recurring agendas open on today, and an archived
// edition never claims another edition's dates.
const src = 'https://agenda.fixture.test';
const fixtureEvent = (id, extra) => ({ id, organizer: 'Fixture organizer', city: 'Riyadh', venue: 'Fixture Hall',
  category: 'exhibitions-conferences', time_precision: 'official-session-times', source_label: 'Fixture Agenda Official',
  source_url: `${src}/${id}`, evidence_url: `${src}/${id}`, source_confidence: 'approved-source', approval_status: 'published',
  live_schedule_ready: true, ...extra });
const fixtureSession = (day, hhmm, title, room, track) => {
  const [h, m] = hhmm.split(':');
  return { session_type: 'official-session', title, ...(room ? { room } : {}), ...(track ? { track } : {}),
    starts_at: `${day}T${hhmm}:00+03:00`, ends_at: `${day}T${String(+h + 1).padStart(2, '0')}:${m}:00+03:00`,
    source_url: `${src}/session/${encodeURIComponent(title)}` };
};
const conference = fixtureEvent('event-agenda-fixture-conference', {
  title: 'مؤتمر التجربة للأجندة', starts_at: '2026-12-26T09:00:00+03:00', ends_at: '2026-12-28T18:00:00+03:00',
  sessions: [
    fixtureSession('2026-12-26', '09:00', 'جلسة الافتتاح', 'Hall A', 'Main'),
    fixtureSession('2026-12-27', '10:00', 'Panel "quoted" & <more>', 'Hall A', 'Main'),
    fixtureSession('2026-12-27', '10:00', 'Simultaneous workshop', 'Hall B', 'Workshops'),
    fixtureSession('2026-12-27', '13:00', 'حوار التقنية', 'Hall B', 'Workshops'),
    fixtureSession('2026-12-28', '09:30', 'الجلسة الختامية', 'Hall A', 'Main'),
    fixtureSession('2026-12-28', '11:00', 'Closing keynote', 'Hall A', 'Main')
  ] });
const noRooms = fixtureEvent('event-agenda-fixture-no-rooms', {
  title: 'ملتقى بلا قاعات معلنة', starts_at: '2026-12-29T09:00:00+03:00', ends_at: '2026-12-29T17:00:00+03:00',
  sessions: ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00'].map((t, i) => fixtureSession('2026-12-29', t, `جلسة بلا قاعة ${i + 1}`)) });
const recurringDays = ['2026-12-14', '2026-12-17', '2026-12-21', '2026-12-24', '2026-12-28', '2026-12-31'];
const recurring = fixtureEvent('event-agenda-fixture-recurring', {
  title: 'برنامج القراءة الأسبوعي', event_kind: 'program', category: 'education-training',
  starts_at: '2026-12-14T16:00:00+03:00', ends_at: '2026-12-31T17:00:00+03:00',
  sessions: recurringDays.map((day) => fixtureSession(day, '16:00', `قراءة ${day}`, 'Library', 'Readers')) });
const archive = { ...fixtureEvent('ended-agenda-fixture-forum-2025', {
  title: 'Fixture Future Forum 2025', category: 'conference', starts_at: '2025-10-07T09:00:00+03:00', ends_at: '2025-10-09T18:00:00+03:00',
  sessions: ['2025-10-07', '2025-10-08', '2025-10-09'].flatMap((day) => [
    fixtureSession(day, '09:00', `Forum opening ${day}`, 'Main Hall', 'Plenary'),
    fixtureSession(day, '14:00', `Forum panel ${day}`, 'Main Hall', 'Plenary')]) }),
  ended_event_status: 'ended-before-launch', historical_year: 2025 };
const nextEdition = fixtureEvent('event-agenda-fixture-forum-2029', {
  title: 'Fixture Future Forum 2029', category: 'conference', starts_at: '2029-01-25T09:00:00+03:00', ends_at: '2029-01-27T18:00:00+03:00' });

const fixtureSite = buildFixtureSite({ label: 'agenda-ui', events: [conference, noRooms, recurring, nextEdition], endedEvents: [archive] });
try {
  const built = new Map(fixtureSite.events().map((event) => [event.id, event]));
  const sessionCards = (page) => page.match(/<article class="session"[^>]+data-session-item/g) || [];

  const conf = built.get(conference.id);
  assert.ok(conf, 'fixture conference must be published');
  assert.equal(conf.sessions.length, conference.sessions.length, 'the build must keep every official session, simultaneous ones included');
  assert.equal(conf.rooms_count, 2, 'the build must count every published room');
  assert.equal(conf.live_schedule_ready, true, 'an official agenda must keep the live agenda experience');
  assert.equal(new Set(conf.sessions.map((session) => session.track)).size, 2, 'the build must keep the multi-stream structure');
  const html = fixtureSite.read(conf.detail_url);
  assert.equal(sessionCards(html).length, conference.sessions.length, 'every official session must render as one agenda item');
  const days = [...new Set(conference.sessions.map((session) => session.starts_at.slice(0, 10)))];
  assert.equal((html.match(/data-agenda-day=/g) || []).length, days.length + 1, 'agenda must expose all-days plus one button per event day');
  assert.match(html, /data-agenda-search/, 'agenda must include session and speaker search');
  assert.match(html, /data-agenda-room/, 'agenda must include room filtering');
  assert.match(html, /data-agenda-now/, 'agenda must include a live now summary');
  assert.match(html, /data-agenda-next/, 'agenda must include a next-session summary');
  assert.match(html, /window\.EventLiveAgenda/, 'agenda controls must expose a testable runtime API');
  assert.match(html, /\.agenda-head \.eyebrow\{color:#72530a\}/, 'agenda eyebrow must use a WCAG AA color on the light page background');
  assert.match(html, /\.agenda-head p\{margin:0;color:#5f6e68\}/, 'agenda summary must use a WCAG AA color on the light page background');
  assert.match(html, /\.agenda-count\{color:#5f6e68;font-weight:700\}/, 'agenda count must use a WCAG AA color on the light page background');
  assert.ok(html.includes(`${src}/session/`), 'official session evidence links must remain visible');
  assert.ok(conference.sessions.every((session) => rendersTitle(html, session.title)), 'every official session title must render verbatim');
  assert.doesNotMatch(html, /Riyadh Riyadh/, 'city and venue must not be doubled into the agenda page');
  const page = load(html);
  const simultaneousDay = '2026-12-27';
  const dayButton = page(`button[data-agenda-day="${simultaneousDay}"]`);
  assert.equal(dayButton.length, 1, 'each programme day needs exactly one day selector');
  assert.equal(dayButton.text().trim(), 'الأحد، 27 ديسمبر', 'the day selector must label the day in Arabic with the visible agenda digit convention');
  assert.equal(page(`article.session[data-session-item][data-day="${simultaneousDay}"]`).length,
    conference.sessions.filter((session) => session.starts_at.startsWith(simultaneousDay)).length,
    'the machine day selector must match every session of that day, simultaneous sessions included');

  const bare = built.get(noRooms.id);
  assert.ok(bare, 'fixture agenda without rooms must be published');
  const bareHtml = fixtureSite.read(bare.detail_url);
  assert.equal(sessionCards(bareHtml).length, noRooms.sessions.length, 'an agenda without rooms must still render every session');
  assert.doesNotMatch(bareHtml, /0 قاعات|٠ قاعات/, 'agendas without published room names must not display a misleading zero-room count');
  assert.doesNotMatch(bareHtml, /<select[^>]+data-agenda-room/, 'agendas without published room names must not display an empty room filter');

  const repeat = built.get(recurring.id);
  assert.ok(repeat, 'fixture recurring programme must be published');
  assert.match(fixtureSite.read(repeat.detail_url), /days\.find\(function \(day\) \{ return day >= today; \}\)/,
    'recurring agendas must open on today or the nearest upcoming session day instead of the oldest ended day');

  const old = built.get(archive.id);
  assert.ok(old, 'an archived edition must be kept as a normal ended event');
  assert.equal(old.status, 'ended', 'the archived edition must be marked ended');
  const oldHtml = fixtureSite.read(old.detail_url);
  assert.equal(sessionCards(oldHtml).length, archive.sessions.length, 'an archived edition must render every official session');
  assert.ok(archive.sessions.every((session) => rendersTitle(oldHtml, session.title)), 'an archived edition must render every session title verbatim');
  const foreignEdition = /2029|٢٠٢٩/;
  assertEditionDates(oldHtml, foreignEdition, 'another edition\'s dates must not leak into the archived agenda page');
  // A related event on another date is legitimate; a date injected into the
  // same edition's schedule or source section must still trip this gate.
  const relatedControl = load(oldHtml);
  relatedControl('main section[data-section="related"]').append('<p>٢٥ يناير ٢٠٢٩</p>');
  assertEditionDates(relatedControl.html(), foreignEdition, 'unrelated recommendation dates are not the archive agenda');
  for (const section of ['schedule', 'source']) {
    const conflict = load(oldHtml);
    assert.equal(conflict(`main section[data-section="${section}"]`).length, 1, `archived page must have one ${section} section`);
    conflict(`main section[data-section="${section}"]`).append('<p>٢٥ يناير ٢٠٢٩</p>');
    assert.throws(() => assertEditionDates(conflict.html(), foreignEdition, 'foreign edition date'), /foreign edition date/);
  }
} finally {
  fixtureSite.cleanup();
}

// ---------------------------------------------------------------------------
// Part 2 (advisory): the same checks on today's named live records. Third
// parties may reschedule, reword or end these at any time, so a miss here is
// reported as EVENT_AGENDA_LIVE_CORPUS_DEBT (non-blocking) and never blocks publishing.
const { liveCheck, summary } = liveCorpusAdvisory('EVENT_AGENDA');
const events = JSON.parse(fs.readFileSync('dist/events.json', 'utf8')).events || [];
liveCheck('LEAP 2026 multi-track agenda', () => {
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
});
liveCheck('Ithra recurring programme opens on today', () => {
  const recurringIthra = events.find((event) => event.id === 'event-childrens-museum-story-time');
  assert.ok(recurringIthra, 'a long-running recurring Ithra program must remain present');
  const recurringIthraHtml = fs.readFileSync(path.join('dist', recurringIthra.detail_url.replace(/^\.\//, '')), 'utf8');
  assert.match(
    recurringIthraHtml,
    /days\.find\(function \(day\) \{ return day >= today; \}\)/,
    'recurring agendas must open on today or the nearest upcoming session day instead of the oldest ended day'
  );
});
liveCheck('Money20/20 2025 archived agenda', () => {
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
});
liveCheck('HRSE KSA four-day agenda', () => {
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
});
liveCheck('Smart Data & AI Summit agenda', () => {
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
});
liveCheck('RFF 2026 archived agenda', () => {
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
});
liveCheck('Global PropTech 2025 archived agenda', () => {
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
});

console.log(`EVENT_AGENDA_UI_OK fixture: every session, simultaneous day selector, honest rooms, verbatim titles, recurring open-day, archive edition isolation; ${summary()}`);
