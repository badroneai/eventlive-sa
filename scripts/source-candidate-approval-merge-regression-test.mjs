// Regression for the 2026-12-17..20 source-sync outage (runs 50010963631 ... 50600888870).
// A fresh collection met persisted APPROVED candidates and wrote a queue the validator rejects:
//   class 1: `duplicate id` - an approved row whose source_url was corrected after approval kept its
//            id; the re-collected listing minted the same id with a different identity.
//   class 2: `approved-for-catalog cannot use confidence='unverified'` - the freshly collected
//            row's confidence overwrote an approved row's.
//   class 3: two approved rows for ONE event (same merge key) aborted the whole collection.
// Fixed fixtures only: asserts OUR merge output shape, never what any third party publishes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mergeCandidates, writeValidatedCandidateEnvelope } from './collect-source-candidates.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LABEL = 'Fixture Calendar';
const base = (over) => ({
  title: 'Fixture Event', organizer: 'Fixture Org', city: 'Riyadh', venue: 'Fixture Venue', category: 'فعاليات',
  summary: 'fixture', starts_at: '2099-03-10T00:00:00+03:00', ends_at: '2099-03-11T00:00:00+03:00',
  source_type: 'official-site', source_label: LABEL, source_owner: 'Fixture Org',
  discovered_at: '2099-01-01T00:00:00.000Z', discovery_method: 'official-calendar',
  confidence: 'official', review_status: 'approved-for-catalog', publication_gate: 'catalog-review',
  reviewed_at: '2099-01-02T00:00:00.000Z', ...over
});
const approved = (over) => base({ evidence_url: over.source_url, ...over });
const collected = (over) => base({
  confidence: 'unverified', review_status: 'ready-for-review', publication_gate: 'source-evidence',
  evidence_url: over.source_url, discovered_at: '2099-02-01T00:00:00.000Z', reviewed_at: undefined, ...over
});

const existing = [
  // class 1: source_url corrected to the organizer page after approval; id still carries the old hash
  approved({ id: 'candidate-fixture-race-20990310-aaaa1111', title: 'Race Season', source_url: 'https://organizer.example/race', matched_catalog_event_id: 'event-race' }),
  // class 2: approved from a PDF row; the PDF is re-collected as unverified evidence every run
  approved({ id: 'candidate-fixture-pdf-20990312-bbbb2222', title: 'Pdf Event', source_url: 'https://calendar.example/calendar.pdf', matched_catalog_event_id: 'event-pdf' }),
  // class 3: one event approved twice from two listings (same url + title + day)
  approved({ id: 'candidate-fixture-gala-20990315-cccc3333', title: 'New Years Gala', source_url: 'https://organizer.example/gala', matched_catalog_event_id: 'event-gala', reviewed_at: '2099-01-05T00:00:00.000Z' }),
  approved({ id: 'candidate-fixture-gala-20990315-dddd4444', title: 'New Years Gala', source_url: 'https://organizer.example/gala', matched_catalog_event_id: 'event-gala', reviewed_at: '2099-01-03T00:00:00.000Z' }),
  // untouched control: still a plain unapproved lead
  base({ id: 'candidate-fixture-lead-20990320-eeee5555', title: 'Plain Lead', source_url: 'https://calendar.example/lead', review_status: 'ready-for-review', publication_gate: 'human-review' })
];
const discovered = [
  collected({ id: 'candidate-fixture-race-20990310-aaaa1111', title: 'Race Season', source_url: 'https://calendar.example/race-season', starts_at: '2099-03-10T15:30:00+03:00' }),
  collected({ id: 'candidate-fixture-pdf-20990312-bbbb2222', title: 'Pdf Event', source_url: 'https://calendar.example/calendar.pdf' }),
  collected({ id: 'candidate-fixture-gala-20990315-cccc3333', title: 'New Years Gala', source_url: 'https://organizer.example/gala' }),
  collected({ id: 'candidate-fixture-lead-20990320-eeee5555', title: 'Plain Lead', source_url: 'https://calendar.example/lead', confidence: 'official', review_status: 'ready-for-review', publication_gate: 'human-review' })
];

const held = [];
const merged = mergeCandidates(structuredClone(existing), structuredClone(discovered), new Set([LABEL]), held);

const counts = new Map();
for (const row of merged) counts.set(row.id, (counts.get(row.id) || 0) + 1);
assert.deepEqual([...counts].filter(([, n]) => n > 1), [], 'no duplicate candidate ids after a merge');
assert.deepEqual(merged.filter((row) => row.review_status === 'approved-for-catalog' && row.confidence === 'unverified').map((row) => row.id), [],
  'an approved candidate keeps verified confidence or is not approved');

// Approved rows survive untouched; the duplicate approval collapses to the earliest review.
const byId = new Map(merged.map((row) => [row.id, row]));
assert.equal(byId.get('candidate-fixture-race-20990310-aaaa1111').source_url, 'https://organizer.example/race');
assert.equal(byId.get('candidate-fixture-pdf-20990312-bbbb2222').confidence, 'official');
assert.ok(byId.has('candidate-fixture-gala-20990315-dddd4444'), 'earliest approval wins the shared key');
assert.ok(!byId.has('candidate-fixture-gala-20990315-cccc3333'));
assert.ok(held.some((hold) => hold.reason === 'duplicate-approval-superseded' && hold.candidate.id === 'candidate-fixture-gala-20990315-cccc3333'));
assert.ok(held.some((hold) => hold.reason === 'candidate-id-conflicts-with-distinct-identity'), 'conflicting re-collection is held, not queued');
assert.equal(byId.get('candidate-fixture-lead-20990320-eeee5555').confidence, 'official', 'unapproved leads still refresh');

// The real validator accepts what the collector would write (same check the sync's validate step runs).
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'approval-merge-'));
try {
  const target = path.join(root, 'data', '.approval-merge-test-candidates.json');
  const catalog = JSON.parse(fs.readFileSync(path.join(root, 'data', 'source_candidates.json'), 'utf8'));
  writeValidatedCandidateEnvelope({ generated_for: catalog.generated_for, notes: 'fixture', candidates: merged.map((row) => ({ ...row, matched_catalog_event_id: undefined })) }, target);
  assert.ok(fs.existsSync(target));
  fs.rmSync(target);
} finally {
  fs.rmSync(scratch, { recursive: true, force: true });
  fs.rmSync(path.join(root, 'data', '.approval-merge-test-candidates.json'), { force: true });
}
// Negative check: the validator still rejects the shape the old merge produced.
const bad = spawnSync(process.execPath, [path.join(root, 'scripts', 'validate-data.mjs')], {
  cwd: root, encoding: 'utf8',
  env: { ...process.env, EVENTLIVE_SOURCE_CANDIDATES_FILE: path.relative(root, writeBad()), EVENTLIVE_VALIDATION_REPORT_FILE: 'reports/.approval-merge-negative.md' }
});
fs.rmSync(path.join(root, 'reports', '.approval-merge-negative.md'), { force: true });
fs.rmSync(path.join(root, 'data', '.approval-merge-bad.json'), { force: true });
assert.notEqual(bad.status, 0, 'validator must still reject duplicate ids / approved+unverified');
assert.match(bad.stdout, /duplicate id/);
assert.match(bad.stdout, /approved-for-catalog cannot use confidence='unverified'/);

function writeBad() {
  const file = path.join(root, 'data', '.approval-merge-bad.json');
  const rows = [existing[0], { ...existing[0] }, { ...existing[1], confidence: 'unverified' }];
  fs.writeFileSync(file, JSON.stringify({ generated_for: 'x', notes: 'x', candidates: rows.map((row) => ({ ...row, matched_catalog_event_id: undefined })) }));
  return file;
}
console.log('SOURCE_CANDIDATE_APPROVAL_MERGE_OK');
