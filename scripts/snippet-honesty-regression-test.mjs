// A search snippet must say what the page IS.
//
// Measured 2026-09-03: 1,160 of 1,602 event pages (72%) described an event that
// had already finished, and NOT ONE said so in its <title> or meta description —
// the only two things a searcher reads before deciding. Google served the site
// 34,600 impressions and got 444 clicks (1.3% CTR). A result that reads like a
// live event, with a 2025 date inside it, does not get clicked.
//
// Google names an "obsolete date" as a reason it discards an author's title
// outright (developers.google.com/search/docs/appearance/title-link), so the
// silence cost authored titles too.
//
// This is the same rule the rest of this repo already enforces — a surface may
// not claim a state it is not in — applied to the one surface that had never
// been checked: the SERP.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getEventRuntime } from './event-kind-utils.mjs';
import { assertEventSeoStatus } from './seo-time-precision-regression-test.mjs';

const root = process.cwd();
// Judge the pages at the instant they were built. An event that ends between the
// build and this check (at midnight, for a date-only end) is not a page defect.
const now = Date.parse(JSON.parse(fs.readFileSync(path.join(process.cwd(), 'dist', 'events.json'), 'utf8')).generated_at);
assert.ok(Number.isFinite(now) && now <= Date.now(), 'dist/events.json must carry the build time');
// JSON-LD uses calendar-only bounds when the source does not publish the
// clock. Interpret those bounds as Riyadh calendar days in this output gate;
// a mixed exact start and date-only end on the same day is not an invalid
// or backwards event. These synthetic boundaries never leave the test.
function schemaRuntimeBoundary(value, end = false) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value || '')
    ? `${value}T${end ? '23:59:59.999' : '00:00:00'}+03:00`
    : value;
}
function schemaRuntimeIsPast(startDate, endDate, precision, at) {
  return getEventRuntime({
    starts_at: schemaRuntimeBoundary(startDate),
    ends_at: schemaRuntimeBoundary(endDate, true),
    time_precision: precision
  }, at).status.key === 'ended';
}
// The dates of the page's own Event, never of a session inside it. When the
// event has no published end of its own, the first "endDate" in the page belongs
// to one of its sessions: on 2026-12-26 the last finished session of a
// programme that is still open was read as the end of the programme, and the site did
// not publish that day.
export function pageEventSchema(html) {
  for (const [, text] of html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    const item = JSON.parse(text);
    if (item['@type'] === 'Event') return item;
  }
  return null;
}
const twoLevels = (own) => `<script type="application/ld+json">${JSON.stringify({ '@type': 'Event', startDate: '2026-07-27', ...own, subEvent: [{ '@type': 'Event', startDate: '2026-12-25T16:30:00+03:00', endDate: '2026-12-25T22:00:00+03:00' }] })}</script>`;
assert.equal(pageEventSchema(twoLevels({})).endDate, undefined, 'a session end must not stand in for an unpublished event end');
assert.equal(pageEventSchema(twoLevels({ endDate: '2026-12-31' })).endDate, '2026-12-31', 'the event keeps its own published end');
// Over or not: by the page's own published end; where it publishes none, by the
// catalog event behind the page, never by the page's own eventStatus (a page
// that calls an open event finished says so consistently everywhere). null = no
// evidence on either side: counted out loud below, not passed in silence.
export function pageIsPast(schema, precision, source, at) {
  if (schema?.endDate) return schemaRuntimeIsPast(schema.startDate, schema.endDate, precision, at);
  return source?.ends_at ? getEventRuntime(source, at).status.key === 'ended' : null;
}
const openUntil31 = { starts_at: '2026-07-27T09:00:00+03:00', ends_at: '2026-12-31T21:00:00+03:00', time_precision: 'unknown' };
const on26 = Date.parse('2026-12-26T12:00:00+03:00');
assert.equal(pageIsPast(pageEventSchema(twoLevels({ eventStatus: 'https://schema.org/EventCompleted' })), 'unknown', openUntil31, on26), false, 'a page that calls an open event finished is not its own witness');
assert.equal(pageIsPast(pageEventSchema(twoLevels({ eventStatus: 'https://schema.org/EventScheduled' })), 'unknown', openUntil31, Date.parse('2027-01-02T00:00:00+03:00')), true, 'nor is a page that calls a finished event open');
assert.equal(pageIsPast(pageEventSchema(twoLevels({})), 'unknown', undefined, on26), null, 'no evidence is not a verdict');
const mixedStart = '2024-10-01T21:00:00+03:00';
const mixedEnd = '2024-10-01';
assert.equal(schemaRuntimeIsPast(mixedStart, mixedEnd, 'exact-start-estimated-end', Date.parse('2024-10-01T23:59:59.999+03:00')), false);
assert.equal(schemaRuntimeIsPast(mixedStart, mixedEnd, 'exact-start-estimated-end', Date.parse('2024-10-02T00:00:00+03:00')), true);
assert.equal(schemaRuntimeIsPast('2024-10-01', mixedEnd, 'date-only', Date.parse('2024-10-02T00:00:00+03:00')), true);
assert.equal(schemaRuntimeIsPast(mixedStart, '2024-10-01T22:00:00+03:00', 'exact', Date.parse('2024-10-01T22:00:01+03:00')), true);
const sourceByFile = new Map(JSON.parse(fs.readFileSync(path.join(root, 'dist', 'events-catalog.json'), 'utf8')).events
  .map((event) => [path.basename(event.detail_url || '').normalize('NFC'), event]));

const LOCALES = [
  { dir: path.join(root, 'dist', 'events'), label: 'ar' },
  { dir: path.join(root, 'dist', 'en', 'events'), label: 'en' }
];

let checkedTotal = 0;
let endedTotal = 0;
const archivedArabicTitles = [];
const unjudged = [];
const lost = [];
for (const locale of LOCALES) {
  assert.equal(fs.existsSync(locale.dir), true, `${locale.dir} must exist; run npm run build first`);
  let ended = 0;
  let checked = 0;
  for (const name of fs.readdirSync(locale.dir)) {
    if (!name.endsWith('.html')) continue;
    const html = fs.readFileSync(path.join(locale.dir, name), 'utf8');
    const schema = pageEventSchema(html);
    const source = sourceByFile.get(name.normalize('NFC'));
    if (!schema) {
      // A redirect or a non-event page has none. A page of a catalog event must.
      if (source) lost.push(`${locale.label}/${name}`);
      continue;
    }
    const precision = html.match(/data-time-precision="([^"]*)"/)?.[1];
    const isPast = pageIsPast(schema, precision, source, now);
    if (isPast === null) { unjudged.push(`${locale.label}/${name}`); continue; }
    checked += 1;
    const { authoredTitle } = assertEventSeoStatus(html, isPast, locale.label, `${locale.label}/${name}`, source);
    // The TITLE specifically, not merely the description. The title is what a
    // searcher reads first, and an out-of-date title is the exact condition
    // Google names when it discards an author's title and writes its own.
    if (isPast) {
      ended += 1;
      if (locale.label === 'ar') archivedArabicTitles.push(authoredTitle);
    }
  }
  assert.ok(checked > 0, `${locale.label}: no event pages carried an endDate — the check would pass vacuously`);
  checkedTotal += checked;
  endedTotal += ended;
}

assert.deepEqual(lost, [], 'a catalog event page lost its Event data, so nothing says whether it is over');

// The archive marker has to carry the edition, or "ended" tells a searcher
// nothing about which year's event they are looking at.
const arSample = archivedArabicTitles;
assert.ok(arSample.length > 0, 'expected at least one archived Arabic event page');
const withMonth = arSample.filter((title) => /—\s*منتهية\s+\S+\s+[٠-٩0-9]{4}/.test(title));
assert.ok(
  withMonth.length / arSample.length >= 0.9,
  `only ${withMonth.length}/${arSample.length} archived titles name the edition month and year`
);

console.log(`SNIPPET_HONESTY_OK pages=${checkedTotal} archived=${endedTotal} silent=0 mislabelled=0 unjudged=${unjudged.length}${unjudged.length ? ` (${unjudged.slice(0, 5).join(', ')})` : ''}`);
