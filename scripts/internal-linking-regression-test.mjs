// Event pages must lead somewhere.
//
// Measured 2026-09-03, before this gate existed: of 1,603 Arabic event pages,
// every single one linked to ZERO other event pages, and 1,146 of them (71%) had
// no inbound internal link at all — a crawler could reach them only from the
// sitemap and a visitor could not reach them from another event at all. City and
// category hubs cap at 19 links each; events.html renders its list from a JSON
// file robots.txt disallows, so it contributes none.
//
// It matters twice over. Google's link guidance asks for descriptive anchor text
// and reads it when choosing a title link, and 72% of indexed pages are archives
// that still draw impressions — one dead page drew 1,135 in three months. A page
// that dead-ends wastes them; a page that offers what is on now does not.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getEventRuntime } from './event-kind-utils.mjs';
import { isJobOrTraineeshipAdvert } from './related-events.mjs';

const root = process.cwd();
const dir = path.join(root, 'dist', 'events');
assert.equal(fs.existsSync(dir), true, 'dist/events must exist; run npm run build first');

const pages = fs.readdirSync(dir).filter((name) => name.endsWith('.html'));
assert.ok(pages.length > 100, `expected a real corpus of event pages, found ${pages.length}`);

const withoutSection = [];
const emptySections = [];
const genericAnchors = [];
const inbound = new Map();
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'dist', 'events.json'), 'utf8'));
const currentEvents = catalog.events || [];
const currentBySlug = new Map(currentEvents.map((event) => [event.file_slug, event]));
// The pages were written at the build's one clock, so judge them at that instant. Run 52720988337 (2026-12-30) built at
// 09:59, an event ended at 10:00, this check ran at 10:01 and froze the site over a page that was right when written.
const referenceMs = Date.parse(catalog.generated_at);
assert.ok(Number.isFinite(referenceMs), 'dist/events.json must say when it was built');
// An end counts to the minute only when the source published it; otherwise the last Riyadh day counts in full. A later
// session extends the end. An unreadable time is no evidence that an event is still open.
function isCurrent(event, now = referenceMs) {
  const ends = [event?.ends_at || event?.starts_at, ...(event?.sessions || []).map((session) => session.ends_at || session.starts_at)];
  const last = ends.reduce((a, b) => (Date.parse(b) > Date.parse(a) ? b : a));
  return Boolean(event) && event.status !== 'ended'
    && ['upcoming', 'ongoing', 'live'].includes(getEventRuntime({ ...event, ends_at: last }, now).status.key);
}
const day = { starts_at: '2026-12-30T10:00:00+03:00', ends_at: '2026-12-30T13:00:00+03:00', time_precision: 'exact' };
const at = (clock) => Date.parse(`2026-12-${clock}+03:00`);
assert.equal(isCurrent(day, at('30T12:59:00')), true);
assert.equal(isCurrent(day, at('30T13:01:00')), false, 'a published end is the end');
assert.equal(isCurrent({ ...day, time_precision: 'unknown' }, at('30T13:01:00')), true, 'a defaulted hour is only a date');
assert.equal(isCurrent({ ...day, time_precision: 'unknown' }, at('31T00:00:00')), false, 'and the day ends at midnight in Riyadh');
assert.equal(isCurrent({ ...day, sessions: [{ ends_at: '2026-12-30T20:00:00+03:00' }] }, at('30T13:01:00')), true, 'a later session extends the end');
assert.equal(isCurrent({ ...day, status: 'ended' }, at('30T11:00:00')), false);
assert.equal(isCurrent({ ...day, ends_at: 'not-a-date' }, at('30T11:00:00')), false);
const ledger = JSON.parse(fs.readFileSync(path.join(root, 'data', 'published_url_ledger.json'), 'utf8')).events;
const heldReport = JSON.parse(fs.readFileSync(path.join(root, 'reports', 'public-held-event-routes.json'), 'utf8')).held;
const reportedHolds = new Map(heldReport.map(row => [row.slug.normalize('NFC'), row]));
assert.equal(reportedHolds.size, heldReport.length, 'one hold report per real historical URL');
function verifiedStatusOnly(slug, html, report, history, publicBySlug) {
  return !publicBySlug.has(slug) && report?.path === `events/${slug}.html`
    && Array.isArray(report.reasons) && report.reasons.length > 0
    && history?.quality_hold_since && !history.retired_at && !history.moved_to
    && report.reasons.every(reason => history.quality_hold_reasons?.includes(reason))
    && /<meta name="eventlive-page-type" content="quality-hold">/i.test(html)
    && /<meta name="robots" content="noindex,follow">/i.test(html)
    && /<a href="\/events\.html">/i.test(html)
    && !/data-section="related"/.test(html);
}
// Mirrors the writer's choice (relatedEventsHtml): another edition, or a published
// unfinished event sharing the city or the category. A section may be absent only
// when there is none. A page with no current record cannot be judged, so it counts.
function hasSomethingToOffer(event) {
  if (!event) return true;
  return currentEvents.some((row) => row.file_slug !== event.file_slug && row.approval_status === 'published' && (
    !isJobOrTraineeshipAdvert(row) && (row.title === event.title || (
      isCurrent(row)
      && (row.city === event.city || row.category === event.category)))));
}
// What is offered: no job or traineeship advert; what has not started comes first; a running event never shows a bare past date.
assert.equal(isJobOrTraineeshipAdvert({ title: 'Associate Fraud investigator' }), true);
assert.equal(isJobOrTraineeshipAdvert({ title: 'برنامج مسك × ميسر التدريبي', title_original: 'Misk x Moyasar Traineeship Program' }), true);
assert.equal(isJobOrTraineeshipAdvert({ title: 'معرض التوظيف' }), false, 'a career fair is an event');
const offered = { adverts: [], order: [], undated: [] };
function judgeOffered(name, html) {
  // The «other editions» list under its own heading is history on purpose, so only the first list is judged.
  const list = (/<section\b[^>]*data-section="related"[\s\S]*?<\/section>/.exec(html)?.[0] || '').split('<h3>')[0];
  let running = false;
  for (const [, slug, item] of list.matchAll(/<li><a href="\.\.\/events\/([^"]+)\.html">([\s\S]*?)<\/a><\/li>/g)) {
    const row = currentBySlug.get(slug);
    if (!row) continue;
    if (isJobOrTraineeshipAdvert(row)) offered.adverts.push(`${name}: ${slug}`);
    if (Date.parse(row.starts_at) <= referenceMs) {
      running = true;
      if (!/مستمرة حتى|بدأت في/.test(item)) offered.undated.push(`${name}: ${slug}`);
    } else if (running) offered.order.push(`${name}: ${slug}`);
  }
}
const seenStatusOnly = new Set();
let ordinaryPages = 0;

for (const name of pages) {
  const html = fs.readFileSync(path.join(dir, name), 'utf8');
  const slug = path.basename(name, '.html').normalize('NFC');
  judgeOffered(name, html);
  if (reportedHolds.has(slug) || /<meta name="eventlive-page-type" content="quality-hold">/i.test(html)) {
    assert.ok(verifiedStatusOnly(slug, html, reportedHolds.get(slug), ledger[slug], currentBySlug),
      `${name}: only an evidenced historical HOLD page may replace the related block with a browse link`);
    // Negative controls: neither a forged marker, an accidentally indexed page
    // nor an ordinary published occurrence may bypass the event-detail criterion.
    assert.ok(!verifiedStatusOnly(slug, html, undefined, ledger[slug], currentBySlug));
    assert.ok(!verifiedStatusOnly(slug, html, reportedHolds.get(slug), undefined, currentBySlug));
    assert.ok(!verifiedStatusOnly(slug, html.replace('noindex,follow', 'index,follow'), reportedHolds.get(slug), ledger[slug], currentBySlug));
    assert.ok(!verifiedStatusOnly(slug, html, reportedHolds.get(slug), ledger[slug], new Map([[slug, true]])));
    seenStatusOnly.add(slug);
    continue;
  }
  // Redirect stubs are intentionally bare.
  if (/http-equiv="refresh"/i.test(html)) continue;
  ordinaryPages++;
  const parts = html.split('data-section="related"');
  if (parts.length < 2) {
    if (hasSomethingToOffer(currentBySlug.get(path.basename(name, '.html')))) withoutSection.push(name);
    continue;
  }
  const block = parts[1].split('</section>')[0];
  // Other editions intentionally include archives, but the first list is the
  // current recommendation list and must never advertise an expired event.
  const currentList = block.split('<h3>')[0];
  for (const match of currentList.matchAll(/href="\.\.\/events\/([^"#]+)\.html"/g)) {
    const event = currentBySlug.get(match[1]);
    assert.ok(isCurrent(event),
      `${name}: related current recommendation ${match[1]} must not be expired`);
  }
  const links = [...block.matchAll(/href="\.\.\/events\/([^"]+)\.html"/g)].map((match) => match[1]);
  if (!links.length) { emptySections.push(name); continue; }
  for (const target of links) inbound.set(target, (inbound.get(target) || 0) + 1);
  // Anchor text must be the event's own name. "اقرأ المزيد" / "Read more" is what
  // Google's own docs give as the bad example.
  if (/>\s*(اقرأ المزيد|المزيد|اضغط هنا|Read more|Click here)\s*</i.test(block)) genericAnchors.push(name);
}

assert.equal(seenStatusOnly.size, reportedHolds.size, 'every reported status route must exist, not disappear');
assert.ok(ordinaryPages > 100, 'expected a full corpus of actual event detail pages');
assert.ok(
  withoutSection.length <= 1,
  `${withoutSection.length} event pages ship no related-events section although there is something to offer: ${withoutSection.slice(0, 5).join(', ')}`
);
assert.deepEqual(emptySections.slice(0, 5), [], `${emptySections.length} event pages render a related section with no links in it`);
assert.deepEqual(
  genericAnchors.slice(0, 10),
  [],
  'related-event links must use the event name as anchor text, never a generic "read more"'
);
// The links must actually resolve. A related block pointing at pages that do not
// exist would manufacture the very 404s this repo already fought once.
const missing = [...inbound.keys()].filter((slug) => !fs.existsSync(path.join(dir, `${slug}.html`)));
assert.deepEqual(missing.slice(0, 10), [], `${missing.length} related-event links point at pages that do not exist`);

const totalLinks = [...inbound.values()].reduce((sum, n) => sum + n, 0);
for (const [kind, rows] of Object.entries(offered)) {
  assert.deepEqual(rows.slice(0, 10), [], `related events: ${rows.length} offending link(s) (${kind})`);
}

console.log(`INTERNAL_LINKING_OK pages=${ordinaryPages} status_only=${seenStatusOnly.size} links=${totalLinks} targets=${inbound.size}`);
