import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadBuildRecordExclusions } from './published-output-persistence.mjs';

import { enrichSwaEvent } from './enrich-saudi-water-authority-details.mjs';

const eventUrl = 'https://www.swa.gov.sa/en/events/Event-12345';
const base = {
  id: 'test-event', title: 'Test Conference', source_label: 'Saudi Water Authority Events',
  source_url: eventUrl, evidence_url: eventUrl,
  starts_at: '2026-12-07T09:00:00+03:00', ends_at: '2026-12-09T16:00:00+03:00',
  description: 'Already approved event description', summary: 'Already approved summary',
  image_url: 'https://swa-cdn.swa.gov.sa/Events/example.png',
  organizer: 'Saudi Water Authority', city: 'Jeddah', venue: 'Approved venue', category: 'conference',
  highlights: ['الموعد الرسمي: ١٤ ديسمبر ٢٠٢٦', 'Approved highlight']
};
const approved = {
  id: 'approved-candidate', matched_catalog_event_id: base.id, source_label: base.source_label,
  source_url: eventUrl, evidence_url: eventUrl, starts_at: base.starts_at, ends_at: base.ends_at,
  confidence: 'official', review_status: 'approved-for-catalog', publication_gate: 'catalog-review',
  summary: 'New candidate prose about a different phase on 14–16 December'
};
const matchingPage = {
  sourceUrl: eventUrl, title: 'Different phase on 14 December', description: 'Unapproved new text for 14–16 December',
  image: 'https://swa-cdn.swa.gov.sa/Events/unapproved.png',
  calendar: { dates: '20261207T060000Z/20261209T130000Z', location: 'Different venue' }
};
const original = structuredClone(base);
const positive = await enrichSwaEvent(original, [approved], async () => matchingPage);
assert.equal(positive.held, undefined);
for (const key of ['title', 'description', 'summary', 'venue', 'image_url', 'starts_at', 'ends_at', 'source_url']) {
  assert.equal(original[key], base[key], 'unreviewed live/candidate fields must not replace canonical values: ' + key);
}
assert.equal(original.program_outline.official_description, base.description);
assert.match(original.program_outline.duration_text, /٧ ديسمبر/);
assert.match(original.program_outline.duration_text, /٩ ديسمبر/);
assert.equal(original.highlights.filter(value => /^الموعد الرسمي:/.test(value)).length, 1);
assert.ok(!JSON.stringify(original.program_outline).includes('١٤ ديسمبر'));
assert.ok(!JSON.stringify(original.program_outline).includes('14–16'));

const cases = [
  ['candidate-date-mismatch', [{...approved, starts_at:'2026-12-14T09:00:00+03:00', ends_at:'2026-12-16T16:00:00+03:00'}], matchingPage],
  ['ambiguous-linked-candidates', [approved, {...approved, id: 'duplicate-phase'}], matchingPage],
  ['ambiguous-source-identity', [approved, {...approved, id: 'other-phase', matched_catalog_event_id:'other-event'}], matchingPage],
  ['no-linked-candidate', [{...approved, matched_catalog_event_id:'other-event', title:base.title}], matchingPage],
  ['candidate-not-approved', [{...approved, publication_gate:'source-evidence'}], matchingPage],
  ['source-identity-mismatch', [{...approved, source_url:'https://www.swa.gov.sa/en/events/Event-5678'}], matchingPage],
  ['page-date-mismatch', [approved], {...matchingPage, calendar:{dates:'20261214T060000Z/20261216T130000Z'}}],
  ['page-date-evidence-missing', [approved], {...matchingPage, calendar:{dates:'20261207/20261209'}}],
  ['page-source-mismatch', [approved], {...matchingPage, sourceUrl:'https://www.swa.gov.sa/en/events/Event-5678'}],
];
for (const [reason, candidates, page] of cases) {
  const event = structuredClone(base);
  let fetched = false;
  const result = await enrichSwaEvent(event, candidates, async () => { fetched = true; return page; });
  assert.deepEqual(result, { held:true, reason });
  assert.deepEqual(event, base, reason + ' must preserve event unchanged');
  assert.equal(fetched, reason.startsWith('page-'), reason + ' must not fetch when evidence fails before lookup');
}
const failedEvent = structuredClone(base);
const failed = await enrichSwaEvent(failedEvent, [approved], async () => { throw Error('offline fixture'); });
assert.equal(failed.reason, 'source-fetch-failed');
assert.deepEqual(failedEvent, base);
console.log('SWA identity/date evidence fixtures: 1 accepted, 10 held, no canonical fields changed');

const root = process.cwd();
const catalogPath = path.join(root, 'data', 'events_catalog.json');
const distEventsPath = path.join(root, 'dist', 'events.json');
const reportPath = path.join(root, 'reports', 'saudi-water-authority-enrichment-report.json');

assert.equal(fs.existsSync(catalogPath), true, 'data/events_catalog.json must exist');
assert.equal(fs.existsSync(distEventsPath), true, 'dist/events.json must exist; run npm run build first');

const catalogEvents = JSON.parse(fs.readFileSync(catalogPath, 'utf8')).events || [];
const distEvents = JSON.parse(fs.readFileSync(distEventsPath, 'utf8')).events || [];
const swaCatalog = catalogEvents.filter((event) => event.source_label === 'Saudi Water Authority Events');
const enrichedCatalog = swaCatalog.filter((event) => event.program_outline?.provider === 'Saudi Water Authority');

assert.ok(swaCatalog.length >= 7, 'catalog must include multiple Saudi Water Authority event rows');
const report = fs.existsSync(reportPath) ? JSON.parse(fs.readFileSync(reportPath, 'utf8')) : undefined;
const heldIds = new Set((report?.held || []).map(row => row.id));
// A newly discovered event with conflicting or missing source evidence can be
// held without forcing live source-sync offline. Unexplained omissions fail.
assert.ok(swaCatalog.every(event => event.program_outline?.provider === 'Saudi Water Authority' || heldIds.has(event.id)),
  'SWA catalog rows must be enriched or explicitly recorded HOLD');

for (const event of enrichedCatalog) {
  assert.ok(event.program_outline.official_description, `${event.id} must include official description`);
  assert.ok(event.program_outline.source_url.includes('swa.gov.sa'), `${event.id} must keep official SWA source URL`);
  assert.ok(event.program_outline.features.length >= 5, `${event.id} must include rich attendance metadata`);
  assert.ok(event.highlights?.length >= 3, `${event.id} must expose card highlights`);
  assert.match(event.image_url || '', /swa-cdn\.swa\.gov\.sa\/Events\//, `${event.id} must preserve official SWA CDN image`);
  assert.equal(event.live_schedule_ready, false, `${event.id} enrichment must not mark live_schedule_ready without timed sessions`);
}

const distEnriched = distEvents.filter((event) => event.program_outline?.provider === 'Saudi Water Authority');
// The catalog and dist/events.json are NOT one-to-one: the build collapses duplicates onto a
// primary and refuses non-public rows, and records every such drop in
// reports/build-record-exclusions.json. Rows it recorded as dropped are excused by id; anything
// else missing still fails and names the row (class fix 2026-09-19, three sync outages).
const buildExclusions = loadBuildRecordExclusions(root, fs, path);
const excusedEnriched = enrichedCatalog.filter((event) => buildExclusions.has(String(event.id || '').normalize('NFC')));
assert.ok(
  distEnriched.length >= enrichedCatalog.length - excusedEnriched.length,
  `build must carry SWA program outlines into dist/events.json: ${distEnriched.length} in dist, ${enrichedCatalog.length} enriched in the catalog, ${excusedEnriched.length} recorded as dropped by the build (${excusedEnriched.map((event) => `${event.id}:${buildExclusions.get(String(event.id).normalize('NFC'))?.reason}`).join(', ') || 'none'})`
);

const sample = distEnriched[0];
const detailPath = path.join(root, 'dist', String(sample.detail_url || '').replace(/^\.\//, ''));
assert.equal(fs.existsSync(detailPath), true, `${sample.detail_url} must exist`);
const html = fs.readFileSync(detailPath, 'utf8');
assert.match(html, /محاور البرنامج/, 'event detail page must render SWA outline');
assert.ok(html.includes('Saudi Water Authority'), 'event detail page must include SWA provider');

if (report) {
  assert.equal(report.totals.enriched, report.enriched.length, 'SWA enrichment report totals must match rows');
  assert.equal(report.totals.fetch_failures, report.failed.length, 'SWA enrichment failure totals must match rows');
  if (Array.isArray(report.held)) {
    assert.equal(report.totals.held, report.held.length);
    assert.equal(report.totals.targets, report.enriched.length + report.held.length);
  }
}

console.log(`saudi-water-authority-enrichment-regression-test: ok enriched=${enrichedCatalog.length}`);
