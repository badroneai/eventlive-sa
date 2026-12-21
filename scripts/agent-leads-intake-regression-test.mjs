// Run by: npm run test:agent-leads-intake (wired into ci:site-gates).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../', import.meta.url));
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'q2-cli-test-'));
const outputTrees = new Set();
const file = name => path.join(scratch, name);
const write = (name, doc) => fs.writeFileSync(file(name), JSON.stringify(doc));
const json = name => JSON.parse(fs.readFileSync(file(name), 'utf8'));
const shaInput = () => ['leads.json', 'catalog.json', 'candidates.json', 'reviews.json'].map(n => fs.readFileSync(file(n), 'utf8'));
const lead = {
  title: 'ندوةُ الإبداع ٢٠٩٩', city: 'Buraidah', starts_at: '2099-12-21T21:30:00Z', ends_at: '2099-12-21T22:30:00Z',
  venue: 'مختبر التجربة', organizer: 'جهة الاختبار', url: 'https://webook.com/en/events/synthetic',
  agent: 'Gemini', observed_at: '2099-11-12T13:00:00+03:00'
};
const session = (start, end, extra = {}) => ({ ...lead, starts_at: start, ends_at: end, ...extra });
const approvedReview = (row, extra = {}) => ({
  title: row.title, city: row.city, starts_at: row.starts_at, ends_at: row.ends_at, venue: row.venue, organizer: row.organizer,
  organizer_url: 'https://official.example.com/calendar/synthetic', source_label: 'Synthetic organizer source',
  reviewer: 'Independent Test Reviewer', reviewed_at: '2099-11-13T13:00:00+03:00', evidence_kind: 'organizer-event-page',
  ...extra
});
const sameDay = session('2099-12-22T19:00:00+03:00', '2099-12-22T20:00:00+03:00', { agent: 'Muse' });
const nextDay = session('2099-12-23T19:00:00+03:00', '2099-12-23T20:00:00+03:00');
const previousDay = session('2099-12-21T19:00:00+03:00', '2099-12-21T20:00:00+03:00');
const bogusTicket = { ...sameDay, title: 'Ticket claim only' };
const falseReview = { ...sameDay, title: 'Agent review only' };
const distant = session('2099-12-26T18:00:00+03:00', '2099-12-26T19:00:00+03:00', {
  title: 'Independent calendar trial', organizer_url: 'https://untrusted.example.com/claim', official: true
});
const catalog = { events: [{
  id: 'existing', title: 'ندوة الابداع 2099', city: 'بريدة', venue: 'Original published venue',
  starts_at: '2099-12-22T00:30:00+03:00', ends_at: '2099-12-22T01:30:00+03:00',
  slug: 'published-control', approval_status: 'published', category: 'exhibitions-conferences', raw_category: 'exhibitions-conferences',
  source_url: 'https://official.example.com/calendar/synthetic'
}] };
const candidates = { generated_for: 'offline-regression', candidates: [] };
function cli(...flags) {
  return spawnSync(process.execPath, ['scripts/agent-leads-intake.mjs', '--leads', file('leads.json'), '--catalog', file('catalog.json'),
    '--candidates', file('candidates.json'), ...flags], { cwd: repo, encoding: 'utf8', env: { ...process.env, TZ: 'America/Los_Angeles' } });
}
function ok(result) {
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  if (report.test_copy) outputTrees.add(path.dirname(path.dirname(report.test_copy)));
  return report;
}
function publisher(candidate, events, label) {
  write('publisher-candidates.json', { candidates: [candidate] });
  write('publisher-catalog.json', { events });
  const local = n => path.relative(repo, file(n));
  const r = spawnSync(process.execPath, ['scripts/auto-publish-source-candidates.mjs'], {
    cwd: repo, encoding: 'utf8', env: { ...process.env, EVENTLIVE_AUTO_PUBLISH_DRY_RUN: '0',
      EVENTLIVE_SOURCE_CANDIDATES_FILE: local('publisher-candidates.json'), EVENTLIVE_EVENTS_CATALOG_FILE: local('publisher-catalog.json'),
      EVENTLIVE_AUTO_PUBLISH_REPORT_JSON: local('publisher-report.json'), EVENTLIVE_AUTO_PUBLISH_REPORT_MD: local('publisher-report.md') }
  });
  assert.equal(r.status, 0, r.stderr);
  const summary = json('publisher-report.json');
  assert.equal(summary.published.length, 0, label);
  assert.equal(summary.linked_existing.length, 0, label);
  assert.equal(summary.blocked.length, 1, label);
  assert.deepEqual(json('publisher-catalog.json').events, events, label);
  console.log('PASS real publisher: ' + label);
}

try {
  write('leads.json', { leads: [lead, sameDay, nextDay, previousDay, distant, bogusTicket,
    falseReview, { ...lead, starts_at: '2099-02-30T03:00:00Z' }, { ...lead, starts_at: '2099-12-23T02:00:00' }] });
  write('catalog.json', catalog);
  write('candidates.json', candidates);
  write('reviews.json', { reviews: [approvedReview(sameDay), approvedReview(nextDay), approvedReview(bogusTicket, {
    organizer_url: 'https://tickets.webook.com/en/events/synthetic'
  }), approvedReview(falseReview, { reviewer: 'Gemini' })] });
  const before = shaInput();
  const preview = ok(cli());
  assert.equal(preview.test_copy, null);
  assert.deepEqual(preview.known.map(r => r.index), [0]);
  assert.equal(preview.known[0].riyadh_date, '2099-12-22');
  assert.deepEqual(preview.similar_review.map(r => r.index), [1, 2, 3]);
  assert.deepEqual(preview.new.map(r => r.index), [4, 5, 6]);
  assert.deepEqual(preview.invalid.map(r => r.index), [7, 8]);
  assert.notEqual(cli('--write-test-copy').status, 0);
  assert.notEqual(cli('--reviews', file('leads.json')).status, 0);
  assert.equal(ok(cli('--reviews', file('reviews.json'))).test_copy, null);
  const applied = ok(cli('--reviews', file('reviews.json'), '--write-test-copy'));
  assert.deepEqual(applied.similar_review.map(r => r.index), [3]);
  assert.equal(applied.new.filter(r => r.candidate_id).length, 2);
  assert.equal(path.basename(applied.test_copy), 'source_candidates.json');
  const stored = JSON.parse(fs.readFileSync(applied.test_copy));
  assert.equal(stored.generated_for, candidates.generated_for);
  assert.equal(stored.candidates.length, 2);
  assert.notEqual(stored.candidates[0].id, stored.candidates[1].id);
  const [candidate] = stored.candidates;
  assert.equal(candidate.source_type, 'manual-lead');
  assert.equal(candidate.source_url, 'https://official.example.com/calendar/synthetic');
  assert.equal(candidate.discovery_source_url, lead.url);
  assert.equal(candidate.discovered_at, lead.observed_at);
  assert.equal(JSON.parse(candidate.discovery_notes).agent, 'muse');
  assert.deepEqual([candidate.confidence, candidate.review_status, candidate.publication_gate],
    ['unverified','new','source-evidence']);
  const schema = jsonFrom('data/source-candidates.schema.json').properties.candidates.items;
  for (const row of stored.candidates) {
    for (const key of schema.required) assert.ok(Object.hasOwn(row, key), key);
    for (const [key, value] of Object.entries(row)) {
      const spec = schema.properties[key];
      assert.ok(spec, key);
      assert.equal(typeof value, spec.type, key);
      if (spec.enum) assert.ok(spec.enum.includes(value), key);
    }
  }
  assert.deepEqual(shaInput(), before);
  console.log('PASS intake CLI: Riyadh boundary, normalization, reviewed neighboring and same-day occurrences, invalid dates, evidence isolation, tickets, preview, schema fields, and unchanged inputs');
  // Provide a known category to force the real publisher past its earlier category guard.
  // This is an unrelated in-memory test enrichment; the emitted row's trust fields remain unchanged.
  publisher({ ...candidate, category: 'exhibitions-conferences' }, [], 'cannot create');
  const exact = { ...catalog.events[0], title: candidate.title, city: candidate.city,
    starts_at: candidate.starts_at, ends_at: candidate.ends_at };
  publisher({ ...candidate, category: 'exhibitions-conferences' }, [exact], 'cannot mutate or link an existing exact occurrence');
} finally {
  for (const temp of outputTrees) fs.rmSync(temp, { recursive: true, force: true });
  fs.rmSync(scratch, { recursive: true, force: true });
}
function jsonFrom(relative) { return JSON.parse(fs.readFileSync(path.join(repo, relative), 'utf8')); }
