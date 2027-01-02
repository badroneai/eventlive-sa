import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadBuildRecordExclusions } from './published-output-persistence.mjs';
import { liveCorpusAdvisory } from './live-corpus-advisory.mjs';
import { hasCompleteVisitSaudiOutline, planVisitSaudiEnrichment } from './visit-saudi-target-selection.mjs';

const { liveCheck, summary: liveSummary } = liveCorpusAdvisory('VISIT_SAUDI');

const root = process.cwd();
const catalogPath = path.join(root, 'data', 'events_catalog.json');
const distEventsPath = path.join(root, 'dist', 'events.json');
const reportPath = path.join(root, 'reports', 'visit-saudi-enrichment-report.json');

assert.equal(fs.existsSync(catalogPath), true, 'data/events_catalog.json must exist');
assert.equal(fs.existsSync(distEventsPath), true, 'dist/events.json must exist; run npm run build first');

const catalogEvents = JSON.parse(fs.readFileSync(catalogPath, 'utf8')).events || [];
const distEvents = JSON.parse(fs.readFileSync(distEventsPath, 'utf8')).events || [];
// Publishing outage 2026-12-30 (run 52720988337): the writer took the first 50 of 62 rows every day, so a new row at the
// end never got an outline. The cap bounds page requests; it must never leave a row bare.
const row = (id, collected_at, over = {}) => ({
  id, source_label: 'Visit Saudi Calendar', live_schedule_ready: false, highlights: ['a', 'b', 'c'],
  program_outline: { provider: 'Visit Saudi Calendar', official_description: 'fixture', features: ['a', 'b', 'c', 'd'], collected_at }, ...over
});
const bare = (id) => row(id, '', { program_outline: undefined });
const ids = (plan) => plan.map(({ event, fetchPage }) => `${event.id}${fetchPage ? '+page' : ''}`);
assert.deepEqual(
  ids(planVisitSaudiEnrichment([row('new', '2026-12-30'), row('old', '2026-12-01'), { id: 'x', source_label: 'Other' }, row('mid', '2026-12-15'), bare('bare')], 2)),
  ['bare+page', 'old+page'], 'bare rows first, then the row checked longest ago, within the request cap');
assert.deepEqual(ids(planVisitSaudiEnrichment([bare('a'), bare('b'), bare('c'), row('done', '2026-12-01')], 2)),
  ['a+page', 'b+page', 'c'], 'a wave of new rows is written from the approved catalogue row, without extra requests');
assert.equal(hasCompleteVisitSaudiOutline(row('a', '')), true);
for (const broken of [{ highlights: ['a'] }, { live_schedule_ready: true }, { program_outline: { ...row('a', '').program_outline, official_description: ' ' } }, { program_outline: { ...row('a', '').program_outline, features: ['a'] } }]) {
  assert.equal(hasCompleteVisitSaudiOutline(row('a', '', broken)), false, `not complete: ${JSON.stringify(broken)}`);
}

const visitSaudiCatalog = catalogEvents.filter((event) => event.source_label === 'Visit Saudi Calendar');
const enrichedCatalog = visitSaudiCatalog.filter((event) => event.program_outline?.provider === 'Visit Saudi Calendar');

// Third-party volume (AGENTS.md gate law 2, 2026-12-21 sync replay): how many rows a source publishes is advisory.
// The per-row checks below still block for every row that exists.
liveCheck('Visit Saudi publishes at least eight calendar rows', () => assert.ok(visitSaudiCatalog.length >= 8, 'catalog must include multiple Visit Saudi Calendar rows'));
const missingOutlines = visitSaudiCatalog.filter((event) => !hasCompleteVisitSaudiOutline(event)).map((event) => event.id);
assert.deepEqual(missingOutlines, [], 'Visit Saudi enrichment must cover every catalog row');

for (const event of enrichedCatalog) {
  assert.ok(event.program_outline.official_description, `${event.id} must include official description`);
  assert.ok(event.program_outline.features.length >= 4, `${event.id} must include rich attendance metadata`);
  assert.ok(event.highlights?.length >= 3, `${event.id} must expose card highlights`);
  assert.equal(event.live_schedule_ready, false, `${event.id} enrichment must not mark live_schedule_ready without timed sessions`);
}

const imageRichRows = enrichedCatalog.filter((event) => /scene7\.com\/is\/image\/scth/i.test(event.image_url || ''));
liveCheck('Visit Saudi rows carry at least five official Scene7 images', () => assert.ok(imageRichRows.length >= 5, 'Visit Saudi enrichment must preserve or discover high quality official Scene7 images'));

const distEnriched = distEvents.filter((event) => event.program_outline?.provider === 'Visit Saudi Calendar');
// The catalog and dist/events.json are NOT one-to-one: the build collapses duplicates onto a
// primary and refuses non-public rows, and records every such drop in
// reports/build-record-exclusions.json. Rows it recorded as dropped are excused by id; anything
// else missing still fails and names the row (class fix 2026-09-19, three sync outages).
const buildExclusions = loadBuildRecordExclusions(root, fs, path);
const excusedEnriched = enrichedCatalog.filter((event) => buildExclusions.has(String(event.id || '').normalize('NFC')));
assert.ok(
  distEnriched.length >= enrichedCatalog.length - excusedEnriched.length,
  `build must carry Visit Saudi program outlines into dist/events.json: ${distEnriched.length} in dist, ${enrichedCatalog.length} enriched in the catalog, ${excusedEnriched.length} recorded as dropped by the build (${excusedEnriched.map((event) => `${event.id}:${buildExclusions.get(String(event.id).normalize('NFC'))?.reason}`).join(', ') || 'none'})`
);

const sample = distEnriched.find((event) => event.id === 'event-leap-2026') || distEnriched[0];
if (sample) {
  const detailPath = path.join(root, 'dist', String(sample.detail_url || '').replace(/^\.\//, ''));
  assert.equal(fs.existsSync(detailPath), true, `${sample.detail_url} must exist`);
  const html = fs.readFileSync(detailPath, 'utf8');
  assert.match(html, /محاور البرنامج/, 'event detail page must render Visit Saudi outline');
  assert.ok(html.includes('Visit Saudi Calendar'), 'event detail page must include Visit Saudi provider');
} else {
  // cannot-evaluate is not evaluated-and-bad (AGENTS.md law 6): no published Visit Saudi row today.
  console.warn('VISIT_SAUDI_LIVE_CORPUS_DEBT (non-blocking): no published Visit Saudi row to render-check today');
}

if (fs.existsSync(reportPath)) {
  const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  assert.equal(report.totals.enriched, report.enriched.length, 'Visit Saudi enrichment report totals must match rows');
  assert.equal(report.totals.fetch_failures, report.failed.length, 'Visit Saudi enrichment failure totals must match rows');
}

console.log(`visit-saudi-enrichment-regression-test: ok enriched=${enrichedCatalog.length} images=${imageRichRows.length} ${liveSummary()}`);
