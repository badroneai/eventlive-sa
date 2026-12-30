import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadBuildRecordExclusions } from './published-output-persistence.mjs';
import { liveCorpusAdvisory } from './live-corpus-advisory.mjs';
import { selectVisitSaudiTargets, hasCompleteVisitSaudiOutline } from './visit-saudi-target-selection.mjs';

const { liveCheck, summary: liveSummary } = liveCorpusAdvisory('VISIT_SAUDI');

const root = process.cwd();
const catalogPath = path.join(root, 'data', 'events_catalog.json');
const distEventsPath = path.join(root, 'dist', 'events.json');
const reportPath = path.join(root, 'reports', 'visit-saudi-enrichment-report.json');

assert.equal(fs.existsSync(catalogPath), true, 'data/events_catalog.json must exist');
assert.equal(fs.existsSync(distEventsPath), true, 'dist/events.json must exist; run npm run build first');

const catalogEvents = JSON.parse(fs.readFileSync(catalogPath, 'utf8')).events || [];
const distEvents = JSON.parse(fs.readFileSync(distEventsPath, 'utf8')).events || [];
// A new late catalog row must receive priority without widening the request cap.
const completeFixture = () => ({ provider: 'Visit Saudi Calendar', official_description: 'fixture', features: ['a', 'b', 'c', 'd'] });
const selectionFixture = Array.from({ length: 62 }, (_, i) => ({
  id: `fixture-${i}`, source_label: 'Visit Saudi Calendar',
  program_outline: i === 61 ? undefined : completeFixture(),
  highlights: ['a', 'b', 'c'], live_schedule_ready: false
}));
selectionFixture[60].program_outline.official_description = '';
const selectedFixture = selectVisitSaudiTargets(selectionFixture, 50);
assert.equal(selectedFixture.length, 50);
assert.deepEqual(selectedFixture.slice(0, 2).map(row => row.id), ['fixture-60', 'fixture-61']);
assert.equal(selectVisitSaudiTargets([{ source_label: 'Other' }], 50).length, 0);
const excessFixture = selectionFixture.map(row => ({ ...row, program_outline: { provider: 'Visit Saudi Calendar' } }));
const boundedFixture = selectVisitSaudiTargets(excessFixture, 50);
assert.equal(boundedFixture.length, 50);
assert.equal(new Set(boundedFixture.map(row => row.id)).size, 50);
assert.equal(excessFixture.filter(row => !hasCompleteVisitSaudiOutline(row)).length, 62);
assert.equal(excessFixture.filter(row => !boundedFixture.includes(row) && !hasCompleteVisitSaudiOutline(row)).length, 12);
const visitSaudiCatalog = catalogEvents.filter((event) => event.source_label === 'Visit Saudi Calendar');
const enrichedCatalog = visitSaudiCatalog.filter((event) => event.program_outline?.provider === 'Visit Saudi Calendar');

// Third-party volume (AGENTS.md gate law 2, 2026-12-21 sync replay): how many rows a source publishes is advisory.
// The per-row checks below still block for every row that exists.
liveCheck('Visit Saudi publishes at least eight calendar rows', () => assert.ok(visitSaudiCatalog.length >= 8, 'catalog must include multiple Visit Saudi Calendar rows'));
const missingOutlines = visitSaudiCatalog.filter(event => !hasCompleteVisitSaudiOutline(event));
assert.equal(missingOutlines.length, 0,
  `Visit Saudi enrichment must cover every catalog row: missing ${missingOutlines.map(event => event.id).join(', ')}`);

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
