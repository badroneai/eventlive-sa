// The 18th Kleija festival is one event: the organizer's record. The Visit Saudi
// listing of the same edition must link to it, and another edition must not.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { collapseCuratedPublicDuplicates } from './curated-public-duplicates.mjs';

const primaryId = 'event-kleija-festival-18';
const listingId = 'event-18th-kleija-international-festival';
const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/kleija-18-one-event-records.json', import.meta.url), 'utf8'));

const workdir = path.join('workspaces', '_kleija-one-event-regression');
const files = {
  candidates: path.join(workdir, 'source_candidates.json'),
  catalog: path.join(workdir, 'events_catalog.json'),
  report: path.join(workdir, 'report.json')
};
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const write = (file, value) => fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);

function setup(candidate) {
  fs.rmSync(workdir, { recursive: true, force: true });
  fs.mkdirSync(workdir, { recursive: true });
  write(files.catalog, { events: structuredClone(fixture.events) });
  write(files.candidates, { candidates: [candidate] });
}

function collect() {
  // The collector refuses past events, so its clock is pinned before the festival.
  const clock = 'data:text/javascript,Date.now=()=>Date.parse("2026-12-27T00:00:00Z")';
  const run = spawnSync(process.execPath, ['--import', clock, 'scripts/auto-publish-source-candidates.mjs'], {
    encoding: 'utf8',
    env: {
      ...process.env,
      EVENTLIVE_SOURCE_CANDIDATES_FILE: files.candidates,
      EVENTLIVE_EVENTS_CATALOG_FILE: files.catalog,
      EVENTLIVE_AUTO_PUBLISH_REPORT_JSON: files.report,
      EVENTLIVE_AUTO_PUBLISH_REPORT_MD: path.join(workdir, 'report.md')
    }
  });
  assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);
  return { events: read(files.catalog).events, candidate: read(files.candidates).candidates[0], report: read(files.report) };
}

const ids = (events) => events.map((event) => event.id).sort();
const organizerFields = ['title', 'organizer', 'city', 'venue', 'starts_at', 'ends_at', 'time_precision', 'source_url', 'evidence_url', 'source_label'];
const pick = (events, id) => Object.fromEntries(organizerFields.map((key) => [key, events.find((event) => event.id === id)[key]]));
const { matched_catalog_event_id: _matched, reviewed_at: _at, reviewed_by: _by, ...unreviewed } = fixture.candidate;

// The stored candidate (linked to the listing row) and a freshly collected one.
for (const candidate of [fixture.candidate, { ...unreviewed, review_status: 'ready-for-review' }]) {
  setup(candidate);
  for (const pass of [1, 2]) {
    const result = collect();
    assert.equal(result.candidate.matched_catalog_event_id, primaryId, `pass ${pass}: the listing links to the organizer's event`);
    assert.equal(result.report.totals.published, 0, `pass ${pass}: no new event`);
    assert.equal(result.report.totals.duplicate_review_alerts, 0);
    assert.deepEqual(ids(result.events), ids(fixture.events), `pass ${pass}: no new row and no new calendar id`);
    const reviewed = result.events.find((event) => event.id === primaryId);
    assert.deepEqual(pick(result.events, primaryId), pick(fixture.events, primaryId), `pass ${pass}: the organizer's facts stay`);
    assert.deepEqual(reviewed.audiences, fixture.events[0].audiences);
    assert.equal(reviewed.image_url, undefined, 'the listing does not rewrite the reviewed record');
    assert.deepEqual(pick(result.events, listingId), pick(fixture.events, listingId), `pass ${pass}: the listing record stays`);

    const projected = collapseCuratedPublicDuplicates(result.events.map((event) => ({ ...event, file_slug: event.id })), result.events);
    assert.deepEqual(ids(projected.events), [primaryId], 'one public event');
    assert.deepEqual([...projected.redirects], [[listingId, primaryId]], 'the second address leads to the first');
    const [alias] = projected.retainedAliases;
    assert.equal(alias.id, listingId, 'the old calendar file keeps its UID');
    assert.equal(alias.ends_at, projected.events[0].ends_at);
    assert.equal(projected.events[0].organizer, 'غرفة القصيم');
    assert.equal(projected.events[0].source_url, fixture.events[0].source_url);
    assert.equal(projected.events[0].evidence_url, fixture.candidate.source_url);
  }
}

// The class: whatever the listing no longer says as reviewed is held, never
// linked, written or published. Unchanged links; another edition does not join.
const otherPage = 'https://www.visitsaudi.com/en/qassim/events/19th-kleija-international-festival';
const edition19 = {
  id: 'candidate-visit-saudi-seasons-19th-kleija-international-festival-20280106',
  title: '19th Kleija International Festival',
  starts_at: '2028-01-06T16:00:00+03:00',
  ends_at: '2028-01-20T22:00:00+03:00'
};
const table = [
  // case, candidate change, expected outcome
  ['unchanged', {}, 'linked'],
  ['end moved to 20 January', { ends_at: '2027-01-20T22:00:00+03:00' }, 'held'],
  ['start moved', { starts_at: '2027-01-08T16:00:00+03:00' }, 'held'],
  ['daily hours changed', { starts_at: '2027-01-07T17:00:00+03:00' }, 'held'],
  ['place changed', { venue: 'Another hall' }, 'held'],
  ['title changed', { title: 'Kleija Festival closing night' }, 'held'],
  ['agenda added', { sessions: [{ id: 's1', title: 'Opening', starts_at: '2027-01-07T17:00:00+03:00', ends_at: '2027-01-07T18:00:00+03:00' }] }, 'held'],
  ['agenda counted', { extracted_sessions_count: 3 }, 'held'],
  ['19th on the reused address', { ...edition19 }, 'held'],
  ['19th on its own address', { ...edition19, source_url: otherPage, evidence_url: otherPage, image_source_url: otherPage }, 'new event']
];
for (const [name, change, expected] of table) {
  setup({ ...fixture.candidate, ...change });
  for (const pass of [1, 2]) {
    const result = collect();
    const matched = result.candidate.matched_catalog_event_id;
    const outcome = matched === primaryId ? 'linked'
      : result.candidate.publication_gate === 'duplicate-review' && !matched ? 'held'
        : matched && !fixture.events.some((event) => event.id === matched) ? 'new event' : `matched ${matched}`;
    const at = `${name}, pass ${pass}`;
    assert.equal(outcome, expected, at);
    assert.equal(result.events.length, fixture.events.length + (expected === 'new event' ? 1 : 0), `${at}: rows`);
    for (const id of [primaryId, listingId]) assert.deepEqual(pick(result.events, id), pick(fixture.events, id), `${at}: ${id} not written`);
    if (expected === 'held') assert.equal(result.report.totals.duplicate_review_alerts, 1, `${at}: listed for review`);
  }
  console.log(`  ${name.padEnd(28)} ${expected}`);
}

// The daily check reads what the collector wrote: the linked listing is no open duplicate, a link that is wrong or facts that moved still are.
function duplicateWarnings(change, arrange = (events) => events) {
  write(files.catalog, { events: arrange(structuredClone(fixture.events)) });
  write(files.candidates, { candidates: [{ ...fixture.candidate, matched_catalog_event_id: primaryId, ...change }] });
  const run = spawnSync(process.execPath, ['scripts/validate-data.mjs'], {
    encoding: 'utf8',
    env: {
      ...process.env,
      EVENTLIVE_SOURCE_CANDIDATES_FILE: files.candidates,
      EVENTLIVE_EVENTS_CATALOG_FILE: files.catalog,
      EVENTLIVE_VALIDATION_REPORT_FILE: path.join(workdir, 'validation.md')
    }
  });
  assert.match(run.stdout, /# EventLive Validation Report/, run.stderr);
  return (run.stdout.match(/possible duplicate of catalog event/g) || []).length;
}
assert.equal(duplicateWarnings({}), 0, 'linked to the organizer: handled');
assert.equal(duplicateWarnings({ matched_catalog_event_id: undefined }), 1, 'no link: still reported');
assert.equal(duplicateWarnings({ matched_catalog_event_id: 'event-other' }), 1, 'a wrong link: still reported');
assert.equal(duplicateWarnings({ ends_at: '2027-01-20T22:00:00+03:00' }), 1, 'the end moved: still reported');
const third = { ...pick(fixture.events, listingId), id: 'event-third-record', organizer: 'Another organizer', source_url: otherPage, evidence_url: otherPage };
assert.equal(duplicateWarnings({}, (events) => [third, ...events]), 1, 'a third record before the listing: still reported');
assert.equal(duplicateWarnings({}, (events) => [...events, third]), 1, 'a third record after the listing: still reported');

fs.rmSync(workdir, { recursive: true, force: true });
console.log(`KLEIJA_ONE_EVENT_OK passes=2 cases=${table.length} other_edition_joined=0`);
