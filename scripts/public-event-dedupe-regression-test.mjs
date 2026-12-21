import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { normalizeArabicSearch } from './arabic-normalize.mjs';
import { normalizeSaudiCity } from './city-utils.mjs';
import {
  canonicalDedupeTitle,
  findPublicNearDuplicatePairs
} from './event-dedupe-utils.mjs';
import { buildFixtureSite } from './fixture-site-build.mjs';
import { liveCorpusAdvisory } from './live-corpus-advisory.mjs';

const exactKey = (event) => [
  normalizeArabicSearch(event.title),
  normalizeSaudiCity(event.city, event.city),
  event.starts_at,
  event.ends_at,
  normalizeArabicSearch(event.source_label || event.organizer)
].join('|');
const duplicateGroups = (rows) => {
  const counts = new Map();
  for (const event of rows) counts.set(exactKey(event), (counts.get(exactKey(event)) || 0) + 1);
  return [...counts.entries()].filter(([, count]) => count > 1);
};

// Fixed fixture through the real generators (2026-12-20 sync replay of run
// 50671653627): one listing kept in the catalog with a session that only
// restates it, and again in the ended-events archive as a bare row, published
// twice once both titles were localized. The build must keep one; two real
// intervals of one listing on one day must still stay two. (Differently named
// sessions in one envelope are pinned in public-catalog-quality-audit.mjs.)
{
  const listing = 'https://calendar.fixture.test/dashboard/event-details/517';
  const row = (id, extra) => ({ id, title: 'Fixture Fan Zone Match', organizer: 'Fixture University', city: 'Thuwal',
    venue: 'Discovery Square', category: 'sports-outdoors', starts_at: '2026-07-07T18:00:00+03:00', ends_at: '2026-07-07T21:00:00+03:00',
    time_precision: 'exact', source_label: 'Fixture Universities', source_url: listing, evidence_url: listing,
    source_confidence: 'approved-source', approval_status: 'published', ...extra });
  const kept = row('event-dedupe-fixture-match', { sessions: [{ id: 'event-dedupe-fixture-match-official-session-1', title: 'Fixture Fan Zone Match',
    starts_at: '2026-07-07T18:00:00+03:00', ends_at: '2026-07-07T21:00:00+03:00', session_type: 'official-community-session', room: 'Discovery Square' }] });
  const archived = { ...row('ended-dedupe-fixture-match-20260707'), ended_event_status: 'ended-before-launch' };
  const slot = (id, from, to) => row(id, { title: 'Fixture Programme Day', source_url: `${listing}-programmes`, evidence_url: `${listing}-programmes`,
    starts_at: `2026-12-27T${from}:00+03:00`, ends_at: `2026-12-27T${to}:00+03:00` });
  const site = buildFixtureSite({ label: 'public-dedupe', localize: false,
    events: [kept, slot('event-dedupe-fixture-morning', '10:00', '11:00'), slot('event-dedupe-fixture-afternoon', '14:00', '15:00')], endedEvents: [archived] });
  try {
    const built = site.events();
    const match = built.filter((event) => [kept.id, archived.id].includes(event.id));
    assert.deepEqual(match.map((event) => event.id), [kept.id], 'a bare archive copy of a listing must collapse onto the catalog record that restates it');
    assert.deepEqual(built.filter((event) => event.id.startsWith('event-dedupe-fixture-') && event.title === 'Fixture Programme Day').map((event) => event.id).sort(),
      ['event-dedupe-fixture-afternoon', 'event-dedupe-fixture-morning'], 'two real intervals of one listing on one day must stay distinct');
    assert.deepEqual(duplicateGroups(built), [], 'the fixture public feed must contain no exact duplicate groups');
  } finally {
    site.cleanup();
  }
}
const { liveCheck, summary: liveSummary } = liveCorpusAdvisory('PUBLIC_DEDUPE');

const eventsPath = path.join(process.cwd(), 'dist', 'events.json');
assert.equal(fs.existsSync(eventsPath), true, 'dist/events.json must exist; run npm run build first');
const events = JSON.parse(fs.readFileSync(eventsPath, 'utf8')).events || [];
const duplicates = duplicateGroups(events);
assert.deepEqual(duplicates, [], `public event feed contains ${duplicates.length} exact duplicate groups`);

const catalogPath = path.join(process.cwd(), 'data', 'events_catalog.json');
const catalogEvents = JSON.parse(fs.readFileSync(catalogPath, 'utf8')).events || [];
const publicCatalogEvents = catalogEvents.filter((event) => event.approval_status === 'published');
// Live record (advisory): the fuzzy-dedupe writer itself is pinned on a fixed
// fixture by test:source-auto-publish-fuzzy-dedupe (blocking, Regression checks).
const saudiIndustrialTitleKey = canonicalDedupeTitle('Saudi Industrial Series');
const saudiIndustrialEvents = catalogEvents.filter((event) => canonicalDedupeTitle(event.title) === saudiIndustrialTitleKey);
liveCheck('Saudi Industrial Series is one public record', () => {
  assert.equal(
    saudiIndustrialEvents.length,
    1,
    `full catalog must contain one Saudi Industrial Series record, found ${saudiIndustrialEvents.length}`
  );
  assert.equal(saudiIndustrialEvents[0].approval_status, 'published', 'the sole Saudi Industrial Series record must be public');
});

const nearDuplicates = findPublicNearDuplicatePairs(publicCatalogEvents);
assert.equal(
  nearDuplicates.length,
  0,
  `published catalog contains normalized title + venue duplicates within the ±3-day window: ${JSON.stringify(nearDuplicates.map((pair) => [pair.first_event_id, pair.second_event_id]))}`
);

const endedPath = path.join(process.cwd(), 'data', 'source_ended_events.json');
const endedEvents = JSON.parse(fs.readFileSync(endedPath, 'utf8')).ended_events || [];
const isChamberDetail = (event) => /mcci\.org\.sa\/Event\/eventDetails\?[^#]*\bcircular=/i.test(String(event.source_url || event.evidence_url || ''));
const semanticKey = (event) => [
  normalizeArabicSearch(event.title),
  normalizeSaudiCity(event.city, event.city),
  event.starts_at,
  event.ends_at,
  normalizeArabicSearch(event.source_label || event.organizer)
].join('|');
const collectedChamberKeys = [...new Set(endedEvents.filter(isChamberDetail).map(semanticKey))].sort();
const publicChamberKeys = new Set(events.filter(isChamberDetail).map(semanticKey));
// SUBSET, not equality. `source_ended_events.json` records only circulars that have
// ENDED, while the public feed carries live and upcoming ones too — so the two sets
// coincide exactly only while every Madinah circular happens to be in the past. On
// 2026-08-31 the chamber published a workshop dated 2026-09-01 and this equality
// went red for four consecutive runs (33323362370 → 33400355073), freezing the
// publish, over a future-dated event that was not a defect at all. What the WO
// actually bought is the direction below: a distinct circular the collector
// recorded must never be silently swallowed by the dedupe pass (or, per AGENTS.md
// law 10, quietly lose its published page). The other half of the intent — exact
// duplicates STAY deduplicated — is the duplicate-group assertion at the top of
// this file, which already covers the whole public feed.
const missingChamberKeys = collectedChamberKeys.filter((key) => !publicChamberKeys.has(key));
assert.deepEqual(
  missingChamberKeys,
  [],
  'Madinah Chamber detail pages must remain distinct while exact duplicate circulars stay deduplicated — ' +
    'these collected circulars have no public page left'
);
const notYetEnded = [...publicChamberKeys].filter((key) => !collectedChamberKeys.includes(key)).length;

console.log(`PUBLIC_DEDUPE_TEST_OK events=${events.length} catalog_published=${publicCatalogEvents.length} duplicate_groups=0 near_duplicate_pairs=0 saudi_industrial_records=${saudiIndustrialEvents.length} chamber_collected=${collectedChamberKeys.length} chamber_public=${publicChamberKeys.size} chamber_not_yet_ended=${notYetEnded} ${liveSummary()}`);
