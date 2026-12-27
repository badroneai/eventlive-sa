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

// Another edition is another event, even if Visit Saudi reused the page address.
for (const url of ['https://www.visitsaudi.com/en/qassim/events/19th-kleija-international-festival', fixture.candidate.source_url]) {
  setup({
    ...unreviewed,
    review_status: 'ready-for-review',
    id: 'candidate-visit-saudi-seasons-19th-kleija-international-festival-20280106',
    title: '19th Kleija International Festival',
    starts_at: '2028-01-06T16:00:00+03:00',
    ends_at: '2028-01-20T22:00:00+03:00',
    source_url: url,
    evidence_url: url,
    image_source_url: url
  });
  const result = collect();
  assert.notEqual(result.candidate.matched_catalog_event_id, primaryId, `the 19th edition is not joined (${url})`);
  assert.deepEqual(pick(result.events, primaryId), pick(fixture.events, primaryId));
}

fs.rmSync(workdir, { recursive: true, force: true });
console.log('KLEIJA_ONE_EVENT_OK passes=2 new_rows=0 other_edition_joined=0');
