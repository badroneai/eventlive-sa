import assert from 'node:assert/strict';
import fs from 'node:fs';
import { collapseCuratedPublicDuplicates, CURATED_PUBLIC_DUPLICATE_PAIRS } from './curated-public-duplicates.mjs';
import { canonicalEventSlug, EVENT_ALIAS_PAGES } from './event-canonical-aliases.mjs';
import { eventIdentityKey, reconcileUrlLedger } from './published-url-ledger.mjs';

const raw = JSON.parse(fs.readFileSync(new URL('./fixtures/curated-public-duplicate-records.json', import.meta.url), 'utf8'));
const expectedPairs = [
  ['event-بي-إف-إل-مينا-11-نصف-النهائي-في-الرياض', 'event-pfl-mena-11-semi-finals-in-riyadh'],
  ['event-saudi-international-falcons-hunting-exhibition', 'event-saudi-falcons-hunting-exhibition']
];
const buildProjection = (rows) => rows.map((row) => ({
  ...row,
  file_slug: row.id,
  sessions: [{ session_type: 'attendance-window', inferred: true, source: 'event-start-end', starts_at: row.starts_at, ends_at: row.ends_at }]
}));
const publicRows = buildProjection(raw);
publicRows.excludedDraftLikeRecords = 2;
publicRows.excludedPublicSlugs = ['unrelated-draft'];
publicRows.recordExclusions = [{ id: 'unrelated-draft', reason: 'not-public-launch-record' }];
const beforeRaw = JSON.stringify(raw);
const beforePublic = JSON.stringify(publicRows);
const result = collapseCuratedPublicDuplicates(publicRows, raw);
assert.equal(result.events.length, 2);
assert.equal(result.exclusions.length, 2);
assert.equal(result.retainedAliases.length, result.exclusions.length, 'every consolidated alias retains its per-event evidence/calendar record');
assert.deepEqual([...result.redirects], expectedPairs, 'only the two reviewed pairs may collapse');
assert.equal(JSON.stringify(raw), beforeRaw, 'published source records and evidence must remain untouched');
assert.equal(JSON.stringify(publicRows), beforePublic, 'projection must not mutate its input');
assert.equal(result.events.excludedDraftLikeRecords, 2);
assert.deepEqual(result.events.excludedPublicSlugs, ['unrelated-draft']);
assert.equal(result.events.recordExclusions.length, 3);
for (const [alias, primary] of expectedPairs) {
  assert.equal(canonicalEventSlug(alias), '', 'guarded pairs must not have unconditional SEO aliases when their evidence no longer matches');
  assert.equal(EVENT_ALIAS_PAGES.has(`events/${alias}.html`), false, 'guard failure must restore independent sitemap eligibility');
  assert.equal(result.events.find((row) => row.id === primary), publicRows.find((row) => row.id === primary), 'primary fields, dates, precision, venue and evidence must not be synthesized or merged');
  assert.equal(result.retainedAliases.find((row) => row.id === alias), publicRows.find((row) => row.id === alias), 'retained alias fields must remain exactly the normalized original');
  assert.equal(result.exclusions.find((row) => row.id === alias).collapsed_onto, primary);
  assert.equal(result.exclusions.find((row) => row.id === alias).evidence_urls.length, 2);
}
assert.equal(canonicalEventSlug('event-cityscape-global'), 'event-cityscape-global-2026', 'unrelated static aliases must remain unchanged');
assert.deepEqual([...collapseCuratedPublicDuplicates([...publicRows].reverse(), [...raw].reverse()).redirects], expectedPairs, 'catalog order must not choose the canonical');
assert.equal(collapseCuratedPublicDuplicates(result.events, raw).events.length, 2, 'repeated projection must be idempotent');

for (const [aliasId, primaryId] of expectedPairs) {
  for (const id of [aliasId, primaryId]) {
    for (const [field, replacement] of [
      ['title', 'A similar-looking but different event'],
      ['city', 'Jeddah'],
      ['venue', 'Newly confirmed specific arena'],
      ['organizer', 'Different organizer'],
      ['starts_at', '2027-10-02T16:00:00+03:00'],
      ['ends_at', '2027-10-03T22:00:00+03:00'],
      ['source_url', 'https://example.invalid/different-event'],
      ['evidence_url', 'https://example.invalid/different-evidence'],
      ['time_precision', 'explicit'],
    ]) {
      const changed = structuredClone(raw);
      changed.find((row) => row.id === id)[field] = replacement;
      const guarded = collapseCuratedPublicDuplicates(buildProjection(changed), changed);
      assert.equal(guarded.redirects.has(aliasId), false, `${id}: changed ${field} must require review instead of discarding better/different evidence`);
      assert.equal(guarded.retainedAliases.some((row) => row.id === aliasId), false, 'inactive guards must not retain an obsolete compatibility alias');
      assert.ok(guarded.events.some((row) => row.id === aliasId));
      assert.ok(guarded.events.some((row) => row.id === primaryId));
    }
  }
  const rawWithAgenda = structuredClone(raw);
  rawWithAgenda.find((row) => row.id === aliasId).live_schedule_ready = true;
  assert.equal(collapseCuratedPublicDuplicates(buildProjection(rawWithAgenda), rawWithAgenda).redirects.has(aliasId), false, 'newly detailed agenda must remain visible');
  const publicWithAgenda = buildProjection(raw);
  publicWithAgenda.find((row) => row.id === aliasId).sessions.push({ title: 'Newly sourced session', session_type: 'session', inferred: false });
  assert.equal(collapseCuratedPublicDuplicates(publicWithAgenda, raw).redirects.has(aliasId), false, 'real new normalized agenda must not be confused with the inferred attendance window');
  const rawWithoutPrimary = raw.filter((row) => row.id !== primaryId);
  assert.equal(collapseCuratedPublicDuplicates(buildProjection(rawWithoutPrimary), rawWithoutPrimary).redirects.has(aliasId), false);
  const publicWithoutPrimary = publicRows.filter((row) => row.id !== primaryId);
  assert.ok(collapseCuratedPublicDuplicates(publicWithoutPrimary, raw).events.some((row) => row.id === aliasId), 'an ineligible primary must not erase a public alias');
}

const previous = { events: Object.fromEntries(raw.map((row) => [row.id, { identity: eventIdentityKey(row), first_seen: '2026-09-01', last_seen: '2026-09-29' }])) };
const ledger = reconcileUrlLedger(result.events, previous, '2026-09-30T12:00:00Z', result.redirects);
assert.deepEqual([...ledger.moved].sort(), [...result.redirects].sort());
assert.equal(ledger.retired.length, 0, 'a reviewed duplicate URL must move, never silently retire');
for (const [alias, primary] of expectedPairs) {
  assert.equal(ledger.state.events[alias].moved_to, primary);
  assert.equal(ledger.state.events[alias].first_seen, '2026-09-01');
}
const initialLedger = reconcileUrlLedger(result.events, { events: {} }, '2026-09-30T12:00:00Z', result.redirects);
assert.equal(initialLedger.moved.size, 2, 'old URLs must resolve even before a previous ledger exists');
const restoredLedger = reconcileUrlLedger(publicRows, ledger.state, '2026-10-01T12:00:00Z', new Map());
assert.equal(restoredLedger.moved.size, 0, 'restoring the alias reverses consolidation and removes its redirect');
const missingTargetLedger = reconcileUrlLedger([], previous, '2026-09-30T12:00:00Z', result.redirects);
assert.equal(missingTargetLedger.moved.size, 0, 'redirects must never point to missing primaries');

// One specifically reviewed organizer reschedule; a generic same-source or
// same-title pair is NOT sufficient. Guarded projection also fixes legacy
// JSON/ICS schedule fields, rather than replaying the superseded times.
const oldId = 'event-education-investment-saudi';
const newId = 'event-education-investment-saudi-2';
const informaUrl = 'https://informaconnect.com/education-investment-saudi.com/';
const common = {
  title: 'Education Investment Saudi', organizer: 'Informa Group PLC', city: 'Riyadh',
  source_url: informaUrl, evidence_url: informaUrl, source_label: 'Informa Connect Saudi Event Portfolio',
  source_confidence: 'approved-source', approval_status: 'published', date_precision: 'explicit-range',
  sessions_count: 0, live_schedule_ready: false
};
const rescheduleRaw = [
  {...common, id: oldId, venue: 'Voco Hotel', starts_at: '2026-12-08T08:00:00+03:00',
    ends_at: '2026-12-09T16:30:00+03:00', time_precision: 'exact', registration_url: 'https://example.invalid/old-registration'},
  {...common, id: newId, venue: 'The Arena', starts_at: '2027-09-28T00:00:00+03:00',
    ends_at: '2027-09-29T23:59:00+03:00', time_precision: 'date-only-defaulted'}
];
function rescheduleProjection(rows) {
  return buildProjection(rows).map(event => ({
    ...event, status: event.id === oldId ? 'ongoing' : 'upcoming',
    detail_url: `./events/${event.id}.html`,
    url: `./events/${event.id}.html`,
    share_url: `./events/${event.id}.html`,
    print_url: `./print.html?event=${event.id}`,
    ics_url: `./events/${event.id}.ics`
  }));
}
const reschedulePublic = rescheduleProjection(rescheduleRaw);
// Actual Arabic public projection shape observed in the full-build output.
reschedulePublic[0].venue = 'فندق فوكو';
reschedulePublic[0].venue_original = 'Voco Hotel';
reschedulePublic[0].sessions[0] = {...reschedulePublic[0].sessions[0], title:'نافذة الحضور', room:'فندق فوكو', room_original:'Voco Hotel'};
reschedulePublic[1].venue = 'الحلبة';
reschedulePublic[1].venue_original = 'The Arena';
reschedulePublic[1].sessions[0] = {...reschedulePublic[1].sessions[0], title:'نافذة الحضور', room:'الحلبة', room_original:'The Arena'};
const beforeRescheduleRaw = structuredClone(rescheduleRaw);
const beforeReschedulePublic = structuredClone(reschedulePublic);
const moved = collapseCuratedPublicDuplicates(reschedulePublic, rescheduleRaw);
assert.deepEqual(moved.events.map(event => event.id), [newId]);
assert.deepEqual([...moved.redirects], [[oldId, newId]]);
assert.equal(moved.exclusions[0].reason, 'duplicate-curated-alias');
assert.equal(moved.exclusions[0].collapsed_onto, newId);
assert.match(moved.exclusions[0].note, /Organizer-confirmed reschedule/);
assert.deepEqual(rescheduleRaw, beforeRescheduleRaw);
assert.deepEqual(reschedulePublic, beforeReschedulePublic);
assert.equal(moved.events[0], reschedulePublic[1], 'no primary synthesis');
const compatibility = moved.retainedAliases[0];
assert.equal(compatibility.id, oldId, 'old ICS UID stays stable');
for (const key of ['file_slug','detail_url','url','share_url','print_url','ics_url']) {
  assert.equal(compatibility[key], reschedulePublic[0][key], `legacy path preserved: ${key}`);
}
for (const key of ['starts_at','ends_at','time_precision','venue','status','sessions']) {
  assert.deepEqual(compatibility[key], reschedulePublic[1][key], `legacy artifacts use only current schedule: ${key}`);
}
assert.equal(compatibility.registration_url, undefined, 'stale booking URL must not survive');
assert.equal(canonicalEventSlug(oldId), '', 'exact guarded reschedule is never a static canonical alias');
assert.equal(EVENT_ALIAS_PAGES.has(`events/${oldId}.html`), false);
const rescheduleLedger = reconcileUrlLedger(moved.events, {events: {}}, '2026-12-09T13:30:00Z', moved.redirects);
assert.equal(rescheduleLedger.moved.get(oldId), newId);
assert.equal(rescheduleLedger.retired.length, 0);
assert.equal(rescheduleLedger.state.events[oldId].moved_to, newId);
const restored = reconcileUrlLedger(reschedulePublic, rescheduleLedger.state, '2026-12-10T00:00:00Z', new Map());
assert.equal(restored.moved.size, 0, 'guarded reschedule can be reversed');

let rescheduleNegatives = 0;
for (const id of [oldId, newId]) {
  for (const [field, value] of [
    ['id', 'event-another-edition'], ['title', 'Education Investment Saudi 2028'],
    ['starts_at', '2028-09-28T00:00:00+03:00'], ['ends_at','2028-09-29T23:59:00+03:00'],
    ['venue','Different venue'], ['city','Jeddah'], ['organizer','Different organizer'],
    ['source_url','https://example.invalid/new-event'], ['evidence_url','https://example.invalid/new-evidence'],
    ['source_label','Other Source'], ['source_confidence','unverified'],
    ['approval_status','draft'], ['date_precision','unknown'], ['time_precision','unknown']
  ]) {
    const changed = structuredClone(rescheduleRaw);
    changed.find(row => row.id === id)[field] = value;
    const held = collapseCuratedPublicDuplicates(rescheduleProjection(changed), changed);
    assert.equal(held.redirects.size, 0, `changed reviewed ${id} ${field} must not collapse`);
    assert.equal(held.events.length, 2, 'no source identity guess');
    assert.equal(held.retainedAliases.length, 0);
    rescheduleNegatives++;
  }
}
const publicChanged = rescheduleProjection(rescheduleRaw);
publicChanged[1].time_precision = 'exact';
assert.equal(collapseCuratedPublicDuplicates(publicChanged, rescheduleRaw).redirects.size, 0, 'projection must not claim unsupported hours');
rescheduleNegatives++;
for (const [venue, venue_original] of [
  ['الحلبة', 'Different arena'],
  ['الحلبة', undefined],
  ['مكان آخر', 'The Arena']
]) {
  const publicVenueChanged = structuredClone(reschedulePublic);
  Object.assign(publicVenueChanged[1], {venue, venue_original});
  assert.equal(collapseCuratedPublicDuplicates(publicVenueChanged, rescheduleRaw).redirects.size, 0, 'unreviewed/missing translated venue proof cannot collapse');
  rescheduleNegatives++;
}
const duplicate = [...rescheduleRaw, {...rescheduleRaw[1]}];
assert.equal(collapseCuratedPublicDuplicates(rescheduleProjection(duplicate), duplicate).redirects.size, 0, 'ambiguous identity cannot collapse');
rescheduleNegatives++;
// Build-artifact assertion, not an external-content requirement: activate
// only while the two exact reviewed raw records and the eligible normalized
// primary still exist. A new edition/source/date automatically disarms it.
const rawPath = new URL('../data/events_catalog.json', import.meta.url);
const publicPath = new URL('../dist/events.json', import.meta.url);
if (fs.existsSync(rawPath) && fs.existsSync(publicPath)) {
  const currentRaw = JSON.parse(fs.readFileSync(rawPath, 'utf8')).events || [];
  const currentPublic = JSON.parse(fs.readFileSync(publicPath, 'utf8')).events || [];
  const exactPair = CURATED_PUBLIC_DUPLICATE_PAIRS.find(pair => pair.kind === 'confirmed-reschedule');
  const exactRaw = [exactPair.alias, exactPair.primary].every(guard => {
    const matches = currentRaw.filter(row => row.id === guard.id);
    return matches.length === 1 && Object.entries(guard).every(([k,v]) => matches[0][k] === v);
  });
  const currentPrimary = currentPublic.find(row => row.id === newId);
  const historical = currentRaw.find(row => row.id === oldId);
  const visibleOld = currentPublic.find(row => row.id === oldId);
  const newAgenda = historical?.live_schedule_ready || Number(historical?.sessions_count || 0) > 0
    || historical?.sessions?.length || (visibleOld?.sessions || []).some(row =>
      row.session_type !== 'attendance-window' || row.inferred !== true || row.source !== 'event-start-end');
  if (exactRaw && !newAgenda && currentPrimary
      && currentPrimary.starts_at === exactPair.primary.starts_at && currentPrimary.ends_at === exactPair.primary.ends_at
      && currentPrimary.time_precision === exactPair.primary.time_precision
      && (currentPrimary.venue === exactPair.primary.venue ||
      (currentPrimary.venue === 'الحلبة' && currentPrimary.venue_original === exactPair.primary.venue))) {
    assert.ok(!currentPublic.some(row => row.id === oldId), 'reviewed superseded date must be absent from the built aggregate');
    const oldHtml = fs.readFileSync(new URL(`../dist/events/${oldId}.html`, import.meta.url), 'utf8');
    assert.ok(oldHtml.includes(`content="0; url=./${newId}.html"`), 'legacy HTML route must be a real redirect');
    const oldEnglishPath = new URL(`../dist/en/events/${oldId}.html`, import.meta.url);
    if (fs.existsSync(oldEnglishPath)) {
      const oldEnglish = fs.readFileSync(oldEnglishPath, 'utf8');
      assert.ok(oldEnglish.includes(`content="0; url=./${newId}.html"`), 'English legacy HTML route must also redirect');
    }
    const oldJson = JSON.parse(fs.readFileSync(new URL(`../dist/events/${oldId}.json`, import.meta.url), 'utf8'));
    assert.equal(oldJson.starts_at, currentPrimary.starts_at);
    assert.equal(oldJson.ends_at, currentPrimary.ends_at);
    assert.equal(oldJson.time_precision, currentPrimary.time_precision);
    const oldIcs = fs.readFileSync(new URL(`../dist/events/${oldId}.ics`, import.meta.url), 'utf8');
    assert.ok(oldIcs.includes(`UID:${oldId}@eventme.live`), 'legacy calendar UID remains stable');
    assert.match(oldIcs, /DTSTART;VALUE=DATE:20270928/);
    assert.match(oldIcs, /DTEND;VALUE=DATE:20270930/);
    assert.doesNotMatch(oldIcs, /DTSTART:|DTEND:|20261208/);
    console.log('CURATED_RESCHEDULE_ACTUAL_BUILD_OK one_visible=1 legacy_redirect=1 legacy_calendar=date-only');
  }
}
console.log(`CURATED_RESCHEDULE_OK pairs=1 negative_controls=${rescheduleNegatives} legacy_uid=stable legacy_schedule=current dates=only`);

console.log('CURATED_PUBLIC_DUPLICATES_OK pairs=2 exact_guards=36 source_records=unchanged redirects=reversible');
