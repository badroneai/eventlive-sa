import assert from 'node:assert/strict';
import fs from 'node:fs';
import { canonicalEventSlug } from './event-canonical-aliases.mjs';
import { catalogQualityRegistry, projectPublicCatalogQuality } from './public-catalog-quality.mjs';
import { correctLegacyTantora } from './tantora-source-correction.mjs';
import { collapseCuratedPublicDuplicates } from './curated-public-duplicates.mjs';
import { liveCorpusAdvisory } from './live-corpus-advisory.mjs';

const isPublishedPdf = (event) => event.approval_status === 'published'
  && /\/saudi-calendar-ar\.pdf(?:$|[?#])/i.test(event.source_url || event.evidence_url || '');

const pdfHoldReasons = new Set(['quality-legacy-pdf-needs-event-specific-evidence', 'quality-reviewed-conflict']);
function matchingPdfHold(row, computed, recorded, routeKept) {
  if (!computed || !pdfHoldReasons.has(computed.reason) || computed.id !== row.id
    || computed.source !== (row.source_url || row.evidence_url) || computed.source_group !== 'catalog'
    || computed.collapsed_onto || !routeKept) return false;
  const matches = recorded.filter(entry => entry.id === row.id);
  if (matches.length !== 1) return false;
  const entry = matches[0];
  return !entry.collapsed_onto && Object.entries(computed)
    .every(([key, value]) => JSON.stringify(entry[key]) === JSON.stringify(value));
}
function unrepresentedPdfEvents(catalog, publicEvents, exclusions, isAccountedHold = () => false) {
  const publicIds = new Set(publicEvents.map((event) => event.id));
  // Re-evaluate the exact current facts, not merely a registered ID. A shared
  // PDF URL is never identity evidence and cannot qualify for this exception.
  const guarded = new Map(collapseCuratedPublicDuplicates(catalog, catalog).exclusions
    .map((row) => [row.id, row.collapsed_onto]));
  const recorded = new Map(exclusions
    .filter((row) => row.reason === 'duplicate-curated-alias')
    .map((row) => [row.id, row.collapsed_onto]));
  return catalog.filter(isPublishedPdf).filter((event) => {
    if (publicIds.has(event.id)) return false;
    const primary = guarded.get(event.id);
    return !(primary && recorded.get(event.id) === primary && publicIds.has(primary)) && !isAccountedHold(event);
  });
}

// Both directions: factual changes, absent evidence/canonical, and an arbitrary
// same-PDF event must still be classified as missing. Source records stay intact.
const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/curated-public-duplicate-records.json', import.meta.url), 'utf8'));
const before = JSON.stringify(fixture);
const reviewed = collapseCuratedPublicDuplicates(fixture, fixture);
const pdfAlias = fixture.find(isPublishedPdf);
assert.ok(pdfAlias);
assert.deepEqual(unrepresentedPdfEvents(fixture, reviewed.events, reviewed.exclusions), []);
assert.deepEqual(unrepresentedPdfEvents(fixture, reviewed.events, []).map((row) => row.id), [pdfAlias.id], 'an unrecorded alias is missing');
const primaryId = reviewed.exclusions.find((row) => row.id === pdfAlias.id).collapsed_onto;
assert.deepEqual(unrepresentedPdfEvents(fixture, reviewed.events.filter((row) => row.id !== primaryId), reviewed.exclusions).map((row) => row.id), [pdfAlias.id], 'a missing canonical is data loss');
for (const [field, value] of Object.entries({ title: 'Different event', starts_at: '2027-10-02T00:00:00+03:00', venue: 'A different venue', time_precision: 'exact' })) {
  const changed = fixture.map((row) => row.id === pdfAlias.id ? { ...row, [field]: value } : row);
  assert.deepEqual(unrepresentedPdfEvents(changed, reviewed.events, reviewed.exclusions).map((row) => row.id), [pdfAlias.id], `changed ${field} must disable the exception`);
}
const unrelated = { ...pdfAlias, id: 'distinct-shared-pdf-event', title: 'Another event in the same PDF' };
assert.deepEqual(unrepresentedPdfEvents([...fixture, unrelated], reviewed.events, [...reviewed.exclusions, { id: unrelated.id, reason: 'duplicate-curated-alias', collapsed_onto: primaryId }]).map((row) => row.id), [unrelated.id], 'even a forged report cannot excuse a generic shared-PDF collapse');
assert.equal(JSON.stringify(fixture), before, 'checking representation must preserve source records');

const catalog = JSON.parse(fs.readFileSync('data/events_catalog.json', 'utf8')).events || [];
const publicEvents = JSON.parse(fs.readFileSync('dist/events.json', 'utf8')).events || [];
const exclusions = JSON.parse(fs.readFileSync('reports/build-record-exclusions.json', 'utf8')).excluded || [];
const publicIds = new Set(publicEvents.map((event) => event.id));
const pdfEvents = catalog.filter(isPublishedPdf);
const ended = JSON.parse(fs.readFileSync('data/source_ended_events.json', 'utf8')).ended_events || [];
const projection = projectPublicCatalogQuality([
  ...catalog.map(event => [correctLegacyTantora(event), 'catalog']), ...ended.map(event => [event, 'ended'])
]);
const computedHolds = new Map(projection.holds.filter(row => row.source_group === 'catalog').map(row => [row.id, row]));
const ledger = JSON.parse(fs.readFileSync('data/published_url_ledger.json', 'utf8')).events;
const header = JSON.parse(fs.readFileSync('reports/public-held-event-routes.json', 'utf8'));
const heldRoutes = new Map(header.held.map(row => [row.slug, row]));
const activeEventsBySlug = new Map(publicEvents.map(event => [event.file_slug, event]));
const routeModes = { status: 0, redirects: 0 };
const heldReasons = new Map();
function retainedRoute(hold) {
  const slug = hold.slug.normalize('NFC');
  if (!/^(?:event|ended)-[\p{L}\p{M}\p{N}_،؟-]+$/u.test(slug)) return '';
  const prior = ledger[slug];
  if (!prior || prior.retired_at) return '';
  const moved = prior.moved_to;
  if (moved) {
    const target = activeEventsBySlug.get(moved);
    // Pre-existing ledger alias (2026-10-01): independently constrain its exact
    // official event, city and day because its translated slug predates the
    // curated registry. A similarly named occurrence is not enough.
    const reviewedBilingualPfl = slug === 'event-بي-إف-إل-مينا-11-نصف-النهائي-في-الرياض'
      && prior.moved_at === '2026-10-01' && moved === 'event-pfl-mena-11-semi-finals-in-riyadh'
      && target?.source_url === 'https://www.visitsaudi.com/en/riyadh/events/pfl-mena-11-semi-finals'
      && target.city === 'Riyadh' && target.starts_at.startsWith('2026-10-02T');
    if (!target || (canonicalEventSlug(slug) !== moved && !reviewedBilingualPfl)) return '';
  }
  const held = heldRoutes.get(slug);
  if (!moved && (!prior.quality_hold_since || !prior.quality_hold_reasons?.includes(hold.reason)
    || !held?.reasons.includes(hold.reason) || held.path !== `events/${slug}.html`)) return '';
  for (const prefix of ['', 'en/']) {
    const page = `dist/${prefix}events/${slug}.html`;
    if (!fs.existsSync(page)) return '';
    const html = fs.readFileSync(page, 'utf8');
    if (moved) {
      if (!html.includes(`content="0; url=./${moved}.html"`)
        || !html.includes(`rel="canonical" href="https://eventme.live/${prefix}events/${moved}.html"`)
        || !fs.existsSync(`dist/${prefix}events/${moved}.html`)) return '';
    } else if (!html.includes('name="eventlive-page-type" content="quality-hold"')
      || !html.includes('name="robots" content="noindex,follow"')) return '';
  }
  return moved ? 'redirects' : 'status';
}

const missing = unrepresentedPdfEvents(catalog, publicEvents, exclusions, event => {
  const computed = computedHolds.get(event.id);
  if (!computed || !pdfHoldReasons.has(computed.reason)) return false;
  const mode = retainedRoute(computed);
  if (!matchingPdfHold(event, computed, exclusions, mode)) return false;
  routeModes[mode]++;
  heldReasons.set(computed.reason, (heldReasons.get(computed.reason) || 0) + 1);
  return true;
});

// A valid hold needs current facts, exact report and retained route, not a PDF
// URL alone. A genuinely eligible PDF-backed event still must render.
// Fixed fixture (blocking, 2026-12-21): until then both rules were checked only on
// whichever live PDF row happened to be held and on the live Tantora record, so
// the gate needed those third-party rows to exist (AGENTS.md gate law 2). The
// fixture runs the same projection the build uses: a PDF row registered in our
// provenance exceptions keeps its public page, the same row without that
// evidence is held, and the hold is only accepted with its exact recorded facts.
{
  const exception = catalogQualityRegistry.provenance_exceptions[0];
  assert.ok(exception, 'the provenance exception registry must name at least one reviewed PDF row');
  const pdfUrl = 'https://www.visitsaudi.com/content/dam/documents/saudi-calendar-ar.pdf';
  const pdfRow = (id, extra) => ({ id, file_slug: id, title: `Fixture PDF row ${id}`, approval_status: 'published', source_url: pdfUrl,
    city: exception.city, venue: 'Fixture venue', starts_at: '2026-12-27T18:00:00+03:00', ends_at: '2026-12-27T21:00:00+03:00', ...extra });
  const verified = pdfRow(exception.id, { evidence_url: exception.evidence, program_outline: { source_method: exception.method } });
  const unverified = pdfRow('event-fixture-pdf-without-evidence', { evidence_url: pdfUrl });
  const fixtureProjection = projectPublicCatalogQuality([[verified, 'catalog'], [unverified, 'catalog']]);
  const fixtureHolds = new Map(fixtureProjection.holds.map(row => [row.id, row]));
  assert.ok(isPublishedPdf(verified) && isPublishedPdf(unverified), 'both fixture rows come from the shared multi-event PDF');
  assert.equal(fixtureHolds.has(verified.id), false, 'a PDF row with independent event-specific evidence must remain publicly represented');
  assert.ok(fixtureProjection.records.some(([row]) => row.id === verified.id), 'the verified PDF row must stay in the public projection');
  const fixtureHold = fixtureHolds.get(unverified.id);
  assert.equal(fixtureHold?.reason, 'quality-legacy-pdf-needs-event-specific-evidence', 'a PDF row without event-specific evidence must be held');
  assert.ok(matchingPdfHold(unverified, fixtureHold, [fixtureHold], true));
  assert.equal(matchingPdfHold(unverified, fixtureHold, [], true), false, 'unrecorded hold');
  assert.equal(matchingPdfHold(unverified, fixtureHold, [{ ...fixtureHold, source: 'https://example.test/other.pdf' }], true), false, 'mismatched source');
  assert.equal(matchingPdfHold(unverified, fixtureHold, [{ ...fixtureHold, reason: 'quality-reviewed-conflict' }], true), false, 'mismatched reason');
  assert.equal(matchingPdfHold(unverified, fixtureHold, [fixtureHold, fixtureHold], true), false, 'duplicate evidence');
  assert.equal(matchingPdfHold(unverified, fixtureHold, [fixtureHold], false), false, 'lost route');
  assert.equal(matchingPdfHold(unverified, undefined, [fixtureHold], true), false, 'fabricated projection hold');
  assert.deepEqual(unrepresentedPdfEvents([verified], [], [{ ...fixtureHold, id: verified.id }],
    row => matchingPdfHold(row, fixtureHolds.get(row.id), [{ ...fixtureHold, id: row.id }], true))
    .map(row => row.id), [verified.id], 'a made-up hold must not excuse a missing independently verified occurrence');
}
// Live records (advisory): the same rules on today's held PDF row and on Tantora.
const { liveCheck, summary: liveSummary } = liveCorpusAdvisory('MULTI_EVENT_DOCUMENT');
liveCheck('a live held PDF row matches its recorded hold exactly', () => {
  const auditedHold = pdfEvents.find(row => computedHolds.get(row.id)?.reason === 'quality-legacy-pdf-needs-event-specific-evidence');
  assert.ok(auditedHold, 'no live PDF row is held for missing event-specific evidence today');
  const actualHold = computedHolds.get(auditedHold.id);
  assert.ok(matchingPdfHold(auditedHold, actualHold, exclusions, retainedRoute(actualHold)));
});
liveCheck('Tantora with independent event-specific source stays public', () => {
  const eventSpecific = pdfEvents.find(row => row.id === 'event-منتصف-النهار-يف-طنطورة');
  assert.ok(eventSpecific && publicIds.has(eventSpecific.id) && !computedHolds.has(eventSpecific.id),
    'Tantora with independent event-specific source must remain publicly represented');
});

liveCheck('the live summer PDF still lists several events', () => assert.ok(pdfEvents.length > 1, 'the official summer PDF fixture must contain multiple published events'));
assert.deepEqual(missing.map((event) => event.id), [], 'a shared multi-event PDF URL must not collapse distinct public events');

const pdfPublicEvents = publicEvents.filter((event) => pdfEvents.some((catalogEvent) => catalogEvent.id === event.id));
const detailUrls = pdfPublicEvents.map((event) => event.detail_url);
assert.equal(new Set(detailUrls).size, detailUrls.length, 'events from one multi-event document must retain unique detail URLs');
const representedAliases = pdfEvents.length - pdfPublicEvents.length - routeModes.status - routeModes.redirects;
console.log(`MULTI_EVENT_DOCUMENT_BUILD_OK catalog=${pdfEvents.length} public=${pdfPublicEvents.length} guarded_aliases=${representedAliases} quality_status=${routeModes.status} quality_reviewed_redirects=${routeModes.redirects} hold_reasons=${JSON.stringify(Object.fromEntries(heldReasons))} missing=${missing.length} ${liveSummary()}`);
