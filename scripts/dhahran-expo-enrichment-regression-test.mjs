import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { loadBuildRecordExclusions } from './published-output-persistence.mjs';
import { liveCorpusAdvisory } from './live-corpus-advisory.mjs';

const { liveCheck, summary: liveSummary } = liveCorpusAdvisory('DHAHRAN_EXPO');

const root = process.cwd();
const catalogPath = path.join(root, 'data', 'events_catalog.json');
const distEventsPath = path.join(root, 'dist', 'events.json');
const reportPath = path.join(root, 'reports', 'dhahran-expo-enrichment-report.json');

assert.equal(fs.existsSync(catalogPath), true, 'data/events_catalog.json must exist');
assert.equal(fs.existsSync(distEventsPath), true, 'dist/events.json must exist; run npm run build first');

const catalogEvents = JSON.parse(fs.readFileSync(catalogPath, 'utf8')).events || [];
const distEvents = JSON.parse(fs.readFileSync(distEventsPath, 'utf8')).events || [];
const dhahranCatalog = catalogEvents.filter((event) => /Dhahran Expo Calendar/i.test(`${event.source_label || ''} ${event.source_url || ''}`));
const enrichedCatalog = dhahranCatalog.filter((event) => event.program_outline?.provider === 'Dhahran Expo Calendar');

// Third-party volume (AGENTS.md gate law 2, 2026-12-21 sync replay): how many rows a source publishes is advisory.
// The per-row checks below still block for every row that exists.
liveCheck('Dhahran Expo publishes at least ten calendar rows', () => assert.ok(dhahranCatalog.length >= 10, 'catalog must include multiple Dhahran Expo calendar rows'));
assert.equal(enrichedCatalog.length, dhahranCatalog.length, 'Dhahran Expo calendar enrichment must cover every catalog row');

for (const event of enrichedCatalog) {
  if (event.id === 'event-consumer-trade-fair' && event.program_outline.source_method === 'primary-source-date-and-venue-review') {
    // Exact official-source correction; assert evidence and facts, not the
    // superseded generic calendar prose or invented attendance hours.
    assert.equal(event.source_url, 'https://www.dhahranexpo.com.sa/exhibitor.aspx');
    assert.equal(event.program_outline.source_url, event.source_url);
    assert.equal(event.evidence_url, 'https://www.dhahranexpo.com.sa/contact.aspx');
    assert.equal(event.city, 'Khobar');
    assert.equal(event.venue, 'Dhahran Expo');
    assert.equal(event.starts_at, '2026-12-02T00:00:00+03:00');
    assert.equal(event.ends_at, '2026-12-09T23:59:00+03:00');
    assert.equal(event.time_precision, 'date-only-defaulted');
    assert.equal(event.date_precision, 'explicit-range');
    assert.match(event.program_outline.official_description, /الظهران إكسبو|Dhahran Expo/iu);
    assert.ok(event.program_outline.features.some((item) => /الموقع.*الخبر/u.test(item)));
    assert.ok(event.program_outline.features.some((item) => /لا ساعات.*مؤكدة/u.test(item)));
    assert.ok(event.highlights?.length >= 2, 'reviewed card must retain both independently confirmed facts');
    assert.doesNotMatch(`${event.program_outline.duration_text} ${event.highlights.join(' ')}`, /[0-9٠-٩]{1,2}:[0-9٠-٩]{2}/u);
  } else {
    assert.equal(event.program_outline.source_method, 'official-calendar-html', `${event.id} must use official calendar source method`);
    assert.ok(event.program_outline.official_description.includes('Dhahran Expo'), `${event.id} must include official calendar context`);
    assert.ok(event.program_outline.features.some((item) => /المنظم|organizer/i.test(item)), `${event.id} must include organizer metadata`);
    assert.ok(event.program_outline.features.some((item) => /الموقع|venue|Dhahran/i.test(item)), `${event.id} must include venue metadata`);
    assert.ok(event.highlights?.length >= 3, `${event.id} must expose rich card highlights`);
  }
  assert.equal(event.live_schedule_ready, false, `${event.id} enrichment must not mark live_schedule_ready without timed sessions`);
}

// Exercise the actual writer in an isolated fixture, including a stale
// calendar candidate and an unrelated ordinary event. No network or catalog
// writes occur in the real checkout.
const reviewed = enrichedCatalog.find((event) => event.id === 'event-consumer-trade-fair' &&
  event.program_outline?.source_method === 'primary-source-date-and-venue-review');
if (reviewed) {
  const ordinary = enrichedCatalog.find((event) => event.id !== reviewed.id);
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'dhahran-reviewed-'));
  try {
    fs.mkdirSync(path.join(fixture, 'data'), { recursive: true });
    const ordinaryBefore = structuredClone(ordinary);
    const stale = { matched_catalog_event_id: reviewed.id, id: 'fixture-stale', title: reviewed.title,
      source_label: 'Dhahran Expo Calendar', city: 'Dhahran', venue: 'Dhahran Expo',
      starts_at: '2026-12-02T09:00:00+03:00', ends_at: '2026-12-09T18:00:00+03:00' };
    // A different identity with copied review metadata must not be preserved.
    const negative = { ...structuredClone(reviewed), id: 'fixture-other-edition' };
    const catalog = path.join(fixture, 'data', 'events_catalog.json');
    fs.writeFileSync(catalog, JSON.stringify({ events: [reviewed, ordinaryBefore, negative] }));
    fs.writeFileSync(path.join(fixture, 'data', 'source_candidates.json'), JSON.stringify({ candidates: [stale] }));
    const result = spawnSync(process.execPath, [path.join(root, 'scripts', 'enrich-dhahran-expo-calendar-details.mjs')],
      { cwd: fixture, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    const [preserved, regeneratedOrdinary, regeneratedNegative] = JSON.parse(fs.readFileSync(catalog, 'utf8')).events;
    assert.deepEqual(preserved, reviewed, 'reviewed edition must survive stale candidate enrichment byte-for-byte in value');
    assert.equal(regeneratedOrdinary.program_outline.source_method, 'official-calendar-html');
    assert.equal(regeneratedNegative.program_outline.source_method, 'official-calendar-html',
      'unrelated identity may not bypass calendar enrichment');
    const report = JSON.parse(fs.readFileSync(path.join(fixture, 'reports', 'dhahran-expo-enrichment-report.json'), 'utf8'));
    assert.equal(report.totals.enriched, 2);
    assert.equal(report.totals.skipped, 1);
    assert.equal(report.skipped[0].id, reviewed.id);
  } finally { fs.rmSync(fixture, { recursive: true, force: true }); }
}

const distEnriched = distEvents.filter((event) => event.program_outline?.provider === 'Dhahran Expo Calendar');
// The catalog and dist/events.json are NOT one-to-one: the build collapses duplicates onto a
// primary and refuses non-public rows, and records every such drop in
// reports/build-record-exclusions.json. Rows it recorded as dropped are excused by id; anything
// else missing still fails and names the row (class fix 2026-09-19, three sync outages).
const buildExclusions = loadBuildRecordExclusions(root, fs, path);
const excusedEnriched = enrichedCatalog.filter((event) => buildExclusions.has(String(event.id || '').normalize('NFC')));
assert.ok(
  distEnriched.length >= enrichedCatalog.length - excusedEnriched.length,
  `build must carry Dhahran Expo program outlines into dist/events.json: ${distEnriched.length} in dist, ${enrichedCatalog.length} enriched in the catalog, ${excusedEnriched.length} recorded as dropped by the build (${excusedEnriched.map((event) => `${event.id}:${buildExclusions.get(String(event.id).normalize('NFC'))?.reason}`).join(', ') || 'none'})`
);

const sample = distEnriched[0];
const detailPath = path.join(root, 'dist', String(sample.detail_url || '').replace(/^\.\//, ''));
assert.equal(fs.existsSync(detailPath), true, `${sample.detail_url} must exist`);
const html = fs.readFileSync(detailPath, 'utf8');
assert.match(html, /محاور البرنامج/, 'event detail page must render Dhahran Expo outline');
assert.ok(html.includes('Dhahran Expo Calendar'), 'event detail page must include Dhahran Expo provider');

if (fs.existsSync(reportPath)) {
  const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  assert.equal(report.totals.enriched, report.enriched.length, 'Dhahran enrichment report totals must match rows');
  assert.equal(report.totals.skipped, report.skipped.length, 'Dhahran enrichment skipped totals must match rows');
}

console.log(`dhahran-expo-enrichment-regression-test: ok enriched=${enrichedCatalog.length} ${liveSummary()}`);
