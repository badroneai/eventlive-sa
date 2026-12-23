// Regression for source-sync run 461 (2026-12-23): one university page stated both «remote» and «in person», the collector
// rightly left its city empty, and the validator refused the whole file: 249 sound rows and the site waited with it.
// Fixed fixtures only. Sound rows pass, the malformed one is held with its reasons, and real breakage still stops the write.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { withFirstHeldAt, writeValidatedCandidateEnvelope } from './collect-source-candidates.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const target = path.join(root, 'data', '.row-isolation-test-candidates.json');
const row = (n, over = {}) => ({
  id: `candidate-fixture-${n}`, title: `Fixture ${n}`, organizer: 'Fixture Org', city: 'Riyadh', venue: 'Fixture Venue', category: 'فعاليات',
  summary: 'fixture', starts_at: '2099-03-10T00:00:00+03:00', ends_at: '2099-03-11T00:00:00+03:00', source_type: 'official-site',
  source_url: `https://calendar.example/${n}`, source_label: 'Fixture Calendar', source_owner: 'Fixture Org', evidence_url: `https://calendar.example/${n}`,
  discovered_at: '2099-01-01T00:00:00.000Z', discovery_method: 'official-calendar', confidence: 'official',
  review_status: 'ready-for-review', publication_gate: 'human-review', ...over
});
const unclear = (n) => row(n, { city: '', venue: '', attendance_mode: 'unknown' });
const generated_for = JSON.parse(fs.readFileSync(path.join(root, 'data', 'source_candidates.json'), 'utf8')).generated_for;
function write(candidates) {
  const held = []; let replaced = 0;
  const envelope = { generated_for, notes: 'fixture', candidates };
  try {
    writeValidatedCandidateEnvelope(envelope, target, () => { replaced += 1; }, held);
    return { held, replaced, kept: candidates.map((r) => r.id), saved: JSON.parse(fs.readFileSync(target, 'utf8')).candidates };
  } catch (error) { return { held, replaced, error: String(error.message) }; }
}
const sound = (count) => Array.from({ length: count }, (_, i) => row(i + 1));
try {
  fs.rmSync(target, { force: true });
  // the reported case: a mixed batch
  let r = write([...sound(40), unclear('uqu')]);
  assert.equal(r.error, undefined);
  assert.equal(r.saved.length, 40, 'every sound row is written');
  assert.deepEqual(r.kept, r.saved.map((x) => x.id), 'the caller counts what was written');
  assert.equal(r.held.length, 1);
  assert.equal(r.held[0].candidate.id, 'candidate-fixture-uqu');
  assert.ok(r.held[0].errors.some((e) => /city/.test(e)) && r.held[0].errors.some((e) => /attendance_mode/.test(e)), 'held with its reasons');
  assert.equal(r.held[0].candidate.publication_gate, 'source-evidence', 'a held row cannot reach the catalog');
  // the page was clear yesterday and is unclear today: yesterday's clean row stays
  r = write([...sound(40), row('uqu')]); assert.equal(r.saved.length, 41); assert.equal(r.held.length, 0);
  r = write([...sound(40), unclear('uqu')]);
  assert.equal(r.saved.find((x) => x.id === 'candidate-fixture-uqu').city, 'Riyadh');
  assert.equal(r.held[0].prior_candidate_id, 'candidate-fixture-uqu');
  assert.deepEqual([r.held[0].source_rows, r.held[0].source_rows_refused], [41, 1], 'how much of its source was refused is recorded');
  // a different broken event on an address that carries several: nothing old comes back in its name
  r = write([...sound(40), row('old', { source_url: 'https://calendar.example/all' })]);
  r = write([...sound(40), { ...unclear('n1'), source_url: 'https://calendar.example/all' }, { ...unclear('n2'), source_url: 'https://calendar.example/all' }]);
  assert.equal(r.error, undefined); assert.deepEqual([r.saved.length, r.held.length], [40, 2]);
  assert.ok(!r.saved.some((x) => x.id === 'candidate-fixture-old') && !r.held.some((h) => h.prior_candidate_id));
  // the first day of a hold is kept from run to run
  const [again] = withFirstHeldAt(r.held, [{ ...r.held[0], first_held_at: '2099-01-02' }], '2099-01-05'); assert.equal(again.first_held_at, '2099-01-02');
  assert.equal(withFirstHeldAt(r.held, [], '2099-01-05')[0].first_held_at, '2099-01-05');
  // a source that failed or was not due keeps its hold and its days; one that answered without the row ends it
  const waiting = [{ ...r.held[0], first_held_at: '2099-01-02' }];
  const silent = new Set(['Fixture Calendar']);
  assert.equal(withFirstHeldAt([], waiting, '2099-01-05', silent)[0].first_held_at, '2099-01-02');
  assert.deepEqual(withFirstHeldAt([], waiting, '2099-01-05', new Set()), [], 'it answered, or left the registry');
  const past = { ...waiting[0], candidate: { ...waiting[0].candidate, starts_at: '2020-01-01T00:00:00+03:00', ends_at: '2020-01-02T00:00:00+03:00' } };
  assert.deepEqual(withFirstHeldAt([], [past], '2099-01-05', silent), [], 'an event that has passed waits for nobody');
  // reviewed rows kept by the merge do not hide a source that lost every row it gave today
  const reviewed = (n) => row(n, { review_status: 'approved-for-catalog', publication_gate: 'catalog-review', source_label: 'Small', matched_catalog_event_id: undefined });
  r = write([...sound(60), reviewed('kept'), ...['b1', 'b2', 'b3'].map((n) => ({ ...unclear(n), source_label: 'Small' }))]);
  assert.deepEqual([r.held[0].source_rows, r.held[0].source_rows_refused], [3, 3]);
  // a page that states one thing clearly is untouched
  r = write([...sound(40), row('online', { city: 'Online', venue: 'Online', attendance_mode: 'online' })]); assert.equal(r.held.length, 0); assert.equal(r.saved.length, 41);
  // real breakage still refuses the write and leaves the queue as it was
  const before = fs.readFileSync(target, 'utf8');
  for (const [name, batch] of Object.entries({
    'many rows broken at once (an extractor broke)': [...sound(200), ...Array.from({ length: 11 }, (_, i) => unclear(`x${i}`))],
    'more than one row in twenty': [...sound(30), unclear('a'), unclear('b')],
    'a value that imitates an error line': [...sound(40), { ...unclear('forged'), attendance_mode: "unknown' is outside enum\n- source candidate 3: field 'x" }],
    'duplicate id': [...sound(40), row(1, { source_url: 'https://calendar.example/other' })],
    'a reviewed row is malformed': [...sound(40), { ...unclear('reviewed'), review_status: 'approved-for-catalog', publication_gate: 'catalog-review' }]
  })) {
    r = write(batch);
    assert.match(r.error || '', /refused by validator/, name); assert.equal(r.replaced, 0, name); assert.equal(r.held.length, 0, name);
    assert.equal(fs.readFileSync(target, 'utf8'), before, `${name}: the queue is unchanged`);
  }
} finally { fs.rmSync(target, { force: true }); }
console.log('SOURCE_CANDIDATE_ROW_ISOLATION_OK');
