import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadBuildRecordExclusions } from './published-output-persistence.mjs';

import { enrichSwaEvent, assessSwaCandidate, swaRemoteEvidenceFingerprint, hasCurrentSwaRemoteHold } from './enrich-saudi-water-authority-details.mjs';
import { liveCorpusAdvisory } from './live-corpus-advisory.mjs';

const { liveCheck, summary: liveSummary } = liveCorpusAdvisory('SWA');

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

// Test identical identity in current vs stale workflow attempt. Copying a
// HOLD id, changing approval/date, or relying on a PR checkout cannot waive
// the coverage gate even if the saved report claims a recent generated_at.
const currentEnv = { GITHUB_RUN_ID:'123', GITHUB_RUN_ATTEMPT:'2', GITHUB_JOB:'sync', GITHUB_EVENT_NAME:'schedule' };
const currentReport = { source:'Saudi Water Authority Events',
  workflow_attempt:{run_id:'123',attempt:'2',job:'sync',event:'schedule'},
  held:[{ id:base.id, source_url:eventUrl, reason:'source-fetch-failed',
    evidence_fingerprint:swaRemoteEvidenceFingerprint(base, [approved]) }] };
assert.equal(hasCurrentSwaRemoteHold(base, [approved], currentReport, currentEnv), true);
for (const badEnv of [{}, {...currentEnv,GITHUB_RUN_ID:'122'}, {...currentEnv,GITHUB_RUN_ATTEMPT:'1'},
  {...currentEnv,GITHUB_JOB:'other'}, {...currentEnv,GITHUB_EVENT_NAME:'pull_request'}]) {
  assert.equal(hasCurrentSwaRemoteHold(base, [approved], currentReport, badEnv), false);
}
for (const badReport of [{...currentReport,workflow_attempt:undefined},
  {...currentReport,held:[{...currentReport.held[0],evidence_fingerprint:''}]},
  {...currentReport,held:[currentReport.held[0],currentReport.held[0]]},
  {...currentReport,held:[{...currentReport.held[0],reason:'unexplained'}]}]) {
  assert.equal(hasCurrentSwaRemoteHold(base, [approved], badReport, currentEnv), false);
}
assert.equal(hasCurrentSwaRemoteHold({...base,starts_at:'2026-12-08T09:00:00+03:00'}, [approved], currentReport, currentEnv), false);
assert.equal(hasCurrentSwaRemoteHold(base, [{...approved,publication_gate:'source-evidence'}], currentReport, currentEnv), false);
assert.equal(hasCurrentSwaRemoteHold(base, [{...approved,id:'new-candidate'}], currentReport, currentEnv), false);
console.log('SWA current-attempt HOLD: 1 accepted, 12 stale/changed/unexplained denied');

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

// Third-party volume (AGENTS.md gate law 2, 2026-12-21 sync replay): how many rows a source publishes is advisory.
// The per-row checks below still block for every row that exists.
liveCheck('Saudi Water Authority publishes at least seven rows', () => assert.ok(swaCatalog.length >= 7, 'catalog must include multiple Saudi Water Authority event rows'));
const report = fs.existsSync(reportPath) ? JSON.parse(fs.readFileSync(reportPath, 'utf8')) : undefined;
const catalogCandidates = JSON.parse(fs.readFileSync(path.join(root, 'data', 'source_candidates.json'), 'utf8')).candidates || [];
const swaCandidates = catalogCandidates.filter(candidate => candidate.source_label === 'Saudi Water Authority Events');
// Coverage is derived from the CURRENT catalog/candidate assessment. A
// remotely held eligible row may only use current job evidence, never a
// committed report on a PR or a previous attempt with the same event ID.
const preflightHeld = [];
const currentRemoteHeld = [];
for (const event of swaCatalog) {
  if (event.program_outline?.provider === 'Saudi Water Authority') continue;
  const assessment = assessSwaCandidate(event, swaCandidates);
  if (assessment.reason) { preflightHeld.push({ id: event.id, reason: assessment.reason }); continue; }
  assert.ok(hasCurrentSwaRemoteHold(event, swaCandidates, report), `${event.id}: eligible but not enriched; no current workflow-attempt remote HOLD evidence`);
  currentRemoteHeld.push(event.id);
}
console.log(`SWA current coverage: enriched=${enrichedCatalog.length} preflight-held=${preflightHeld.length} remote-held=${currentRemoteHeld.length}`);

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

console.log(`saudi-water-authority-enrichment-regression-test: ok enriched=${enrichedCatalog.length} ${liveSummary()}`);
