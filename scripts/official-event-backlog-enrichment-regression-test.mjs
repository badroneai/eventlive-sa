import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadBuildRecordExclusions } from './published-output-persistence.mjs';

const root = process.cwd();
const catalogPath = process.env.EVENTLIVE_EVENTS_CATALOG_FILE
  ? path.join(root, process.env.EVENTLIVE_EVENTS_CATALOG_FILE)
  : path.join(root, 'data', 'events_catalog.json');
const distEventsPath = process.env.EVENTLIVE_PUBLIC_EVENTS_FILE
  ? path.join(root, process.env.EVENTLIVE_PUBLIC_EVENTS_FILE)
  : path.join(root, 'dist', 'events.json');
const reportPath = process.env.EVENTLIVE_BACKLOG_ENRICHMENT_REPORT
  ? path.join(root, process.env.EVENTLIVE_BACKLOG_ENRICHMENT_REPORT)
  : path.join(root, 'reports', 'official-event-backlog-enrichment-report.json');

assert.equal(fs.existsSync(catalogPath), true, 'data/events_catalog.json must exist');
assert.equal(fs.existsSync(distEventsPath), true, 'dist/events.json must exist; run npm run build first');

const catalogEvents = JSON.parse(fs.readFileSync(catalogPath, 'utf8')).events || [];
const distEvents = JSON.parse(fs.readFileSync(distEventsPath, 'utf8')).events || [];
const published = catalogEvents.filter((event) => event.approval_status === 'published');
const missingOutline = published.filter((event) => !event.program_outline);

assert.equal(missingOutline.length, 0, 'all published catalog events must have program_outline after backlog enrichment');

const requiredSources = [
  'Visit Saudi Seasons',
  "Monsha'at All Events",
  'Saudi Universities and Technical Colleges',
  'Riyadh City Events',
  'Invest Saudi Events',
  'Asharqia Chamber Events',
  'Qassim Chamber Events'
];

for (const source of requiredSources) {
  const sourceEvents = published.filter((event) => event.source_label === source);
  assert.ok(sourceEvents.length > 0, `${source} must exist in catalog`);
  assert.equal(
    sourceEvents.every((event) => event.program_outline?.provider === source),
    true,
    `${source} rows must carry source-scoped program outlines`
  );
}

for (const event of published) {
  assert.ok(event.program_outline.official_description, `${event.id} must include official_description`);
  assert.ok(event.program_outline.features?.length >= 1, `${event.id} must include features`);
  assert.ok(event.program_outline.goals?.length >= 1, `${event.id} must include attendance goals`);
  assert.equal(
    Boolean(event.live_schedule_ready),
    Boolean(Number(event.sessions_count || 0) > 0 && event.live_schedule_ready),
    `${event.id} must not be marked live-ready without sessions`
  );
  assert.doesNotMatch(event.image_url || '', /\.(mp4|mov|webm)(\?|$)/i, `${event.id} must not use video as image`);
  assert.doesNotMatch(event.image_url || '', /(?:whatsapp|social|chat[-_]?icon)/i, `${event.id} must not use a social/contact icon as event artwork`);
  assert.doesNotMatch(event.image_url || '', /(?:safari[-_]?pinned|pinned[-_]?tab|mask[-_]?icon)/i, `${event.id} must not use a browser icon as event artwork`);
}

for (const event of published.filter((row) => requiredSources.includes(row.source_label))) {
  if (event.id === 'event-معرض-وظائف-2026' && event.program_outline.source_method === 'primary-source-date-and-venue-review') {
    // Organizer and partner agree on days, not visitor hours. Require the
    // actual reviewed edition and three proven facts, not a fabricated fourth.
    assert.equal(event.source_url, 'https://www.chamber.org.sa/events/events-news/event-344/');
    assert.equal(event.program_outline.source_url, event.source_url);
    assert.equal(event.city, 'Khobar');
    assert.equal(event.venue, 'Dhahran Expo');
    assert.equal(event.starts_at, '2026-09-27T00:00:00+03:00');
    assert.equal(event.ends_at, '2026-09-29T23:59:00+03:00');
    assert.equal(event.time_precision, 'date-only-defaulted');
    assert.ok(event.program_outline.features?.length >= 3);
    assert.ok(event.program_outline.features.some(item => /27–29 سبتمبر/u.test(item)));
    assert.ok(event.program_outline.features.some(item => /الموقع.*الخبر/u.test(item)));
    assert.ok(event.program_outline.features.some(item => /المنظم.*غرفة الشرقية/u.test(item)));
    assert.match(event.program_outline.duration_text, /وقتًا مختلفًا/u);
  } else {
    assert.ok(event.program_outline.features?.length >= 4, `${event.id} backlog outline must include rich features`);
  }
  assert.ok(event.program_outline.goals?.length >= 2, `${event.id} backlog outline must include attendance goals`);
  assert.ok(event.program_outline.requirements?.length >= 1, `${event.id} backlog outline must include attendance requirements`);
}

const ithraEvents = published.filter((event) => event.source_label === 'Ithra Events');

// A source-reviewed exhibition range is a stronger factual reference than
// the index's stale outer window. Keep a narrow, exact alternate invariant.
const isReviewedIthraExhibition = (event) => event.id === 'event-tafasahu-make-room' &&
  event.program_outline?.source_method === 'primary-source-review';
const isReviewedIthraBridge = (event) => event.id === 'event-bridge-to-the-chinese-language' &&
  event.program_outline?.source_method === 'official-page-session-list';
// Exact source-reviewed rows override the index only while their reviewed
// method is present. Other Ithra rows retain the existing index contract.
const REVIEWED_ITHRA = new Map([
  ['event-workshop-at-the-library', ['primary-source-review', 'workshop-library',
    'Two unsupported Dec 12 sessions removed; complete latest schedule still under review.', 'free']],
  ['event-ithra-readers-club', ['primary-source-review', 'ithra-readers-club-arabic',
    'Last listed historical session; no future schedule announced.', '230 SAR']],
  ['event-in-praise-of-the-artisan', ['primary-source-factual-review', 'ithra-museum/praise-artisan',
    'Existing official sessions retained; availability not verified.', 'Requires a prerequisite admission ticket']],
  ['event-imagination-oasis', ['primary-source-factual-review', 'childrens-museum/imagination-oasis',
    'Existing official sessions retained; availability not verified.', 'Requires a prerequisite admission ticket']],
  ['event-childrens-museum', ['primary-source-factual-review', 'childrens-museum',
    'Existing official sessions retained; availability not verified.', 'Admission varies by age and membership']]
]);
function reviewedIthra(event) {
  const row=REVIEWED_ITHRA.get(event.id);
  return row && event.program_outline?.source_method === row[0] ? row : null;
}
for (const event of ithraEvents) {
  if (isReviewedIthraBridge(event)) {
    const source = 'https://www.ithra.com/en/programme/2026/bridges-world/bridge-chinese-language?open-popup=true';
    assert.equal(event.source_url, source);
    assert.equal(event.evidence_url, source);
    assert.equal(event.program_outline.source_url, source);
    assert.equal(event.city, 'Dhahran');
    assert.equal(event.venue, 'Ithra - Library - Level 3');
    assert.equal(event.starts_at, '2026-11-30T18:30:00+03:00');
    assert.equal(event.ends_at, '2026-12-16T20:00:00+03:00');
    const days = new Set(['2026-11-30','2026-12-02','2026-12-07','2026-12-09','2026-12-14','2026-12-16']);
    const sessions = event.sessions || [];
    assert.equal(sessions.length, Number(event.sessions_count || 0));
    assert.equal(new Set(sessions.map(s => s.starts_at)).size, sessions.length);
    for (const session of sessions) {
      const day = session.starts_at.slice(0,10);
      assert.ok(days.has(day), 'a session from a different edition must not be included');
      assert.equal(session.starts_at, day + 'T18:30:00+03:00');
      assert.equal(session.ends_at, day + 'T20:00:00+03:00');
      assert.equal(session.source_url, source);
    }
    continue;
  }
  const reviewed = reviewedIthra(event);
  if (reviewed) {
    const source = 'https://www.ithra.com/en/programme/2026/' + reviewed[1];
    assert.equal(event.source_url, source);
    assert.equal(event.evidence_url, source);
    assert.equal(event.program_outline.source_url, source);
    assert.equal(event.program_outline.provider, 'Ithra Events');
    assert.equal(event.city, 'Dhahran');
    assert.equal(event.price_label, reviewed[3]);
    assert.equal(event.program_outline.faqs.live_schedule_status, reviewed[2]);
    continue;
  }
  if (!isReviewedIthraExhibition(event)) {
    assert.equal(event.program_outline?.source_method, 'official-public-algolia-index', `${event.id}: Ithra index provenance`);
    continue;
  }
  assert.equal(event.source_url, 'https://www.ithra.com/en/programme/2026/ithra-museum/tafasahu-make-room');
  assert.equal(event.evidence_url, event.source_url);
  assert.equal(event.program_outline.source_url, event.source_url);
  assert.equal(event.city, 'Dhahran');
  assert.equal(event.venue, 'Ithra - Museum - Gallery 0');
  assert.equal(event.starts_at, '2026-05-18T00:00:00+03:00');
  assert.equal(event.ends_at, '2027-03-20T23:59:00+03:00');
  assert.equal(event.time_precision, 'date-only-defaulted');
  assert.ok(event.program_outline.features.some(item => /separate visit sessions/i.test(item)));
}
// Class ban for sync 31016172861/31041912300/31069254407: this used to demand the
// literal "official timed sessions" wording on EVERY Ithra row, which silently
// asserted that every Ithra listing must carry a timed agenda. Ithra publishes
// genuine event-level-only entries (e.g. the open-run exhibition
// "Manal Mohei Eldin and Oriental Strokes", sessions_count=0), so one ordinary
// third-party listing turned a code-regression gate red and froze publishing for
// three consecutive scheduled runs. The gate now checks what it actually owns:
// that the status is one of the two sentences scripts/enrich-official-event-backlog-details.mjs
// is allowed to write, so a writer regression (missing field, drifted wording) is
// still caught while third-party programming choices are not treated as defects.
//
// It matches the writer's output SHAPE, not the live sessions_count: the outline
// is a snapshot stamped at collected_at (many Ithra rows still carry their
// 2026-07-10 stamp) while sessions_count keeps moving as past sessions are pruned,
// so `event-water-challenges` legitimately reads 19 live against a "33 official
// timed sessions" snapshot. Asserting equality there would only install a second
// lying gate that reddens on ordinary calendar drift.
const SESSION_STATUS_SHAPES = [
  /^\d+ official timed sessions were extracted from the official source\.$/,
  /^Event-level source only; no timed session agenda was extracted\.$/
];
const describesSessionSchedule = (event) => isReviewedIthraExhibition(event)
  ? event.program_outline?.faqs?.live_schedule_status === 'Existing official sessions retained.'
  : isReviewedIthraBridge(event)
    ? event.program_outline?.faqs?.live_schedule_status === 'Six specific official timed sessions; no continuous attendance window.'
    : reviewedIthra(event)
      ? event.program_outline?.faqs?.live_schedule_status === reviewedIthra(event)[2]
      : SESSION_STATUS_SHAPES.some((shape) => shape.test(event.program_outline?.faqs?.live_schedule_status || ''));
assert.equal(
  ithraEvents.every(describesSessionSchedule),
  true,
  `Ithra outlines must describe the extracted official session schedule (offenders: ${
    ithraEvents.filter((event) => !describesSessionSchedule(event))
      .slice(0, 5)
      .map((event) => `${event.id} sessions_count=${Number(event.sessions_count || 0)} status="${event.program_outline?.faqs?.live_schedule_status || ''}"`)
      .join('; ')
  })`
);

const normalizeIdentityPart = (value = '') => String(value)
  .normalize('NFKC')
  .toLowerCase()
  .replace(/[\p{P}\p{S}]+/gu, ' ')
  .replace(/\s+/g, ' ')
  .trim();
const publicIdentity = (event) => [
  normalizeIdentityPart(event.title),
  normalizeIdentityPart(event.city),
  event.starts_at || '',
  event.ends_at || '',
  normalizeIdentityPart(event.source_label || event.organizer)
].join('|');
const distById = new Map(distEvents.map((event) => [event.id, event]));
const distByIdentity = new Map(distEvents.map((event) => [publicIdentity(event), event]));

// The catalog and dist/events.json are NOT one-to-one: the build collapses duplicates onto a
// primary and refuses non-public rows, and records every such drop in
// reports/build-record-exclusions.json. A row the build recorded as dropped is excused by id;
// anything else missing still fails and names the row (class fix 2026-09-19: this exact
// assertion turned sync run 35431434502 red on a row the build had collapsed).
const buildExclusions = loadBuildRecordExclusions(root, fs, path);
let excusedByBuild = 0;
for (const event of published) {
  const publicEvent = distById.get(event.id) || distByIdentity.get(publicIdentity(event));
  if (!publicEvent && buildExclusions.has(String(event.id || '').normalize('NFC'))) { excusedByBuild++; continue; }
  assert.ok(publicEvent, `${event.id} must have a public representative in dist/events.json (build recorded no exclusion for it)`);
  assert.ok(publicEvent.program_outline, `${event.id} public representative must retain program_outline`);
}

if (fs.existsSync(reportPath)) {
  const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  assert.equal(report.totals.enriched, report.enriched.length, 'backlog report enriched total must match rows');
  assert.equal(report.totals.fetch_failures, report.failed.length, 'backlog report failure total must match rows');
}

console.log(`official-event-backlog-enrichment-regression-test: ok published=${published.length} excused_by_build=${excusedByBuild}`);
