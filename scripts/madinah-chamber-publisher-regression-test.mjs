import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

// All writes are to throwaway fixtures. The real source and catalog are read only.
const dir = fs.mkdtempSync(path.join(process.cwd(), '.mcci-publisher-test-'));
try {
  const badId = 'event-ورشة-عمل-مكافحة-جريمة-الرشوة-الأجنبية';
  const source = 'https://www.mcci.org.sa/Event/eventDetails?circular=516';
  const archived = JSON.parse(fs.readFileSync('data/events_catalog.json')).events.find(row => row.id === badId);
  const persisted = JSON.parse(fs.readFileSync('data/source_candidates.json')).candidates
    .find(row => row.matched_catalog_event_id === badId && row.source_url === source);
  assert.ok(archived && persisted && persisted.review_status === 'approved-for-catalog');
  const start = '2040-12-23T13:00:00+03:00';
  const end = '2040-12-23T14:00:00+03:00';
  const freshTitleOnly = {
    ...persisted, id: 'candidate-madinah-chamber-events-title-only-516',
    starts_at: start, ends_at: end,
    verification_method: 'official-detail-exact-title-mcci',
    madinah_chamber_detail_event_id: '516',
    madinah_chamber_detail_title: persisted.title,
  };
  const wrongTitle = { ...freshTitleOnly, id: 'candidate-madinah-chamber-events-wrong-title', title: archived.title };
  const wrongCircular = { ...freshTitleOnly, id: 'candidate-madinah-chamber-events-wrong-circular', madinah_chamber_detail_event_id: '498' };
  const changedEvidence = { ...freshTitleOnly, id: 'candidate-madinah-chamber-events-wrong-evidence', evidence_url: source.replace('516','498') };
  const legitimate = {
    ...freshTitleOnly,
    id: 'candidate-madinah-chamber-events-distinct-identity-fixture',
    title: 'Independent Madinah Chamber event fixture',
    source_url: source.replace('516', '498'),
    evidence_url: source.replace('516', '498'),
    matched_catalog_event_id: undefined,
    madinah_chamber_detail_event_id: '498',
    madinah_chamber_detail_title: 'Independent Madinah Chamber event fixture'
  };
  const other = {
    ...freshTitleOnly, id: 'candidate-unrelated-safe', title: 'Unrelated official conference',
    source_url: 'https://example.gov.sa/events/distinct-conference', evidence_url: 'https://example.gov.sa/events/distinct-conference',
    source_label: 'Other official source', source_owner: 'Other official entity', city: 'Riyadh', venue: 'Riyadh Test Hall',
    category: 'conference', verification_method: 'official-page-meta', review_status: 'new', publication_gate: 'catalog-review',
    matched_catalog_event_id: undefined, organizer: 'Other official entity',
    registration_url: 'https://example.gov.sa/register/distinct-conference',
    starts_at: '2040-12-25T17:00:00+03:00', ends_at: '2040-12-25T18:00:00+03:00',
    summary: 'An unrelated type of public gathering.'
  };
  const p = name => path.join(dir, name);
  const local = name => path.relative(process.cwd(), p(name));
  const write = (name, value) => fs.writeFileSync(p(name), JSON.stringify(value));
  const read = name => JSON.parse(fs.readFileSync(p(name)));
  write('catalog.json', { events: [archived] });
  write('candidates.json', { candidates: [persisted, wrongTitle, wrongCircular, changedEvidence, freshTitleOnly, legitimate, other] });
  const child = spawnSync(process.execPath, ['scripts/auto-publish-source-candidates.mjs'], {
    encoding: 'utf8', env: { ...process.env, EVENTLIVE_AUTO_PUBLISH_DRY_RUN: 'false',
      EVENTLIVE_EVENTS_CATALOG_FILE: local('catalog.json'), EVENTLIVE_SOURCE_CANDIDATES_FILE: local('candidates.json'),
      EVENTLIVE_AUTO_PUBLISH_REPORT_JSON: local('report.json'), EVENTLIVE_AUTO_PUBLISH_REPORT_MD: local('report.md') }
  });
  assert.equal(child.status, 0, child.stderr);
  const catalog = read('catalog.json').events;
  const report = read('report.json');
  assert.equal(catalog.length, 3, JSON.stringify(report));
  assert.deepEqual(catalog.find(row => row.id === badId), archived);
  assert.deepEqual(read('candidates.json').candidates.find(row => row.id === persisted.id), persisted);
  for (const invalid of [persisted, wrongTitle, wrongCircular, changedEvidence, freshTitleOnly]) {
    assert.equal(report.blocked.some(row => row.candidate_id === invalid.id), true, JSON.stringify(report));
    assert.equal(report.published.some(row => row.candidate_id === invalid.id), false);
    assert.equal(report.linked_existing.some(row => row.candidate_id === invalid.id), false);
  }
  assert.match(report.blocked.find(row => row.candidate_id === freshTitleOnly.id)?.reason || '', /source-time reconciliation/);
  assert.equal(catalog.some(row => row.id !== badId && row.source_url === source), false, 'no #516 replacement or rename');
  for (const valid of [legitimate, other]) {
    const record = report.published.find(row => row.candidate_id === valid.id);
    assert.ok(record && record.event_id !== badId, JSON.stringify(report));
    assert.equal(catalog.find(row => row.id === record.event_id)?.title, valid.title);
  }
  console.log('PASS MCCI publisher: five stale/conflicting/title-only inputs held; distinct-circular and unrelated controls published in isolated store; withdrawn raw unchanged');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
