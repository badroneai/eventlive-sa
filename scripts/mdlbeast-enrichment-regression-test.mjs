import './mdlbeast-fallback-regression-test.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadBuildRecordExclusions } from './published-output-persistence.mjs';
import { applyMdlbeastDetails } from './enrich-mdlbeast-events-details.mjs';
import { CATEGORY_TAXONOMY, normalizeEventCategory } from './category-taxonomy.mjs';
import { liveCorpusAdvisory } from './live-corpus-advisory.mjs';

// Fixed fixture (blocking): OUR writer carries an official MDLBEAST ticket CTA
// and the music category resolves to the canonical Arabic entertainment label.
// These were asserted only on the live Soundstorm 26 record and on "some live
// MDLBEAST row is music" until 2026-12-21 (AGENTS.md gate law 2).
{
  const event = { id: 'event-mdlbeast-fixture', source_label: 'MDLBEAST Events', source_url: 'https://mdlbeast.com/events/fixture',
    title: 'Fixture concert', city: 'Riyadh', venue: 'Fixture venue', starts_at: '2026-12-27T18:00:00+03:00', ends_at: '2026-12-27T23:00:00+03:00',
    image_url: 'https://www.datocms-assets.com/123/fixture.jpg' };
  applyMdlbeastDetails(event, {}, { ticket_url: 'https://nofomo.com/fixture-concert', sections: ['Official section'] });
  assert.equal(event.ticket_url, 'https://nofomo.com/fixture-concert', 'the official MDLBEAST ticket CTA must reach the event');
  assert.equal(event.registration_url, event.ticket_url, 'the ticket CTA must also be the registration action');
  const music = normalizeEventCategory({ id: 'mdlbeast-music-fixture', category: 'music' });
  assert.equal(music.category, 'family-entertainment', 'MDLBEAST music must map to the entertainment category');
  assert.equal(CATEGORY_TAXONOMY.find((item) => item.key === music.category)?.label_ar, 'الترفيه والعائلات',
    'MDLBEAST music category must render as the canonical Arabic entertainment label');
}
const { liveCheck, summary } = liveCorpusAdvisory('MDLBEAST');

const root = process.cwd();
const catalogPath = path.join(root, 'data', 'events_catalog.json');
const distEventsPath = path.join(root, 'dist', 'events.json');
const reportPath = path.join(root, 'reports', 'mdlbeast-enrichment-report.json');

assert.equal(fs.existsSync(catalogPath), true, 'data/events_catalog.json must exist');
assert.equal(fs.existsSync(distEventsPath), true, 'dist/events.json must exist; run npm run build first');

const catalogEvents = JSON.parse(fs.readFileSync(catalogPath, 'utf8')).events || [];
const distEvents = JSON.parse(fs.readFileSync(distEventsPath, 'utf8')).events || [];
const mdlbeastCatalog = catalogEvents.filter((event) => event.source_label === 'MDLBEAST Events');
const enrichedCatalog = mdlbeastCatalog.filter((event) => event.program_outline?.provider === 'MDLBEAST');

liveCheck('MDLBEAST publishes at least five rows', () => assert.ok(mdlbeastCatalog.length >= 5, 'catalog must include multiple MDLBEAST rows'));
assert.equal(enrichedCatalog.length, mdlbeastCatalog.length, 'MDLBEAST enrichment must cover every catalog row');

for (const event of enrichedCatalog) {
  assert.ok(event.program_outline.official_description, `${event.id} must include official description`);
  assert.ok(event.program_outline.source_url.includes('mdlbeast.com'), `${event.id} must keep official MDLBEAST source URL`);
  assert.ok(event.program_outline.features.length >= 5, `${event.id} must include rich attendance metadata`);
  assert.ok(event.highlights?.length >= 3, `${event.id} must expose card highlights`);
  assert.match(event.image_url || '', /datocms-assets\.com/, `${event.id} must use an official DatoCMS image`);
  assert.match(event.image_url || '', /\.(jpe?g|png|webp|avif)(\?|$)/i, `${event.id} must use a still image, not a video asset`);
  assert.ok(!/1751801189-mdlbeast\.png/.test(event.image_url || ''), `${event.id} must not keep the generic MDLBEAST logo image as event cover`);
  if (event.live_schedule_ready) {
    assert.equal(event.sessions?.length, 1, `${event.id} live-ready MDLBEAST event must expose one official session`);
    assert.match(event.sessions[0].session_type, /^official-/, `${event.id} live-ready session must be official`);
  }
}

const soundstorm = enrichedCatalog.find((event) => event.id === 'event-soundstorm-26');
liveCheck('Soundstorm 26 carries its ticket CTA', () => assert.ok(soundstorm?.ticket_url?.includes('nofomo.com'), 'Soundstorm must carry the official ticket CTA when published on MDLBEAST'));

const distEnriched = distEvents.filter((event) => event.program_outline?.provider === 'MDLBEAST');
// The catalog and dist/events.json are NOT one-to-one: the build collapses duplicates onto a
// primary and refuses non-public rows, and records every such drop in
// reports/build-record-exclusions.json. Rows it recorded as dropped are excused by id; anything
// else missing still fails and names the row (class fix 2026-09-19, three sync outages).
const buildExclusions = loadBuildRecordExclusions(root, fs, path);
const excusedEnriched = enrichedCatalog.filter((event) => buildExclusions.has(String(event.id || '').normalize('NFC')));
assert.ok(
  distEnriched.length >= enrichedCatalog.length - excusedEnriched.length,
  `build must carry MDLBEAST program outlines into dist/events.json: ${distEnriched.length} in dist, ${enrichedCatalog.length} enriched in the catalog, ${excusedEnriched.length} recorded as dropped by the build (${excusedEnriched.map((event) => `${event.id}:${buildExclusions.get(String(event.id).normalize('NFC'))?.reason}`).join(', ') || 'none'})`
);
liveCheck('a live MDLBEAST row is music', () => assert.ok(distEnriched.some((event) => event.category_label === 'الترفيه والعائلات'), 'MDLBEAST music category must render as the canonical Arabic entertainment label'));

const sample = distEnriched.find((event) => event.id === 'event-soundstorm-26') || distEnriched[0];
if (sample) {
const detailPath = path.join(root, 'dist', String(sample.detail_url || '').replace(/^\.\//, ''));
assert.equal(fs.existsSync(detailPath), true, `${sample.detail_url} must exist`);
const html = fs.readFileSync(detailPath, 'utf8');
assert.match(html, /محاور البرنامج/, 'event detail page must render MDLBEAST outline');
assert.ok(html.includes('MDLBEAST'), 'event detail page must include MDLBEAST provider');
} else {
  // cannot-evaluate is not evaluated-and-bad (AGENTS.md law 6): no live MDLBEAST row today.
  console.warn('MDLBEAST_LIVE_CORPUS_DEBT (non-blocking): no published MDLBEAST row to render-check today');
}

if (fs.existsSync(reportPath)) {
  const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  assert.equal(report.totals.enriched, report.enriched.length, 'MDLBEAST enrichment report totals must match rows');
  assert.equal((report.totals.fetch_failures || 0) + (report.totals.enrichment_failures || 0), report.failed.length, 'MDLBEAST enrichment failure totals must match rows');
}

console.log(`mdlbeast-enrichment-regression-test: ok enriched=${enrichedCatalog.length} ${summary()}`);
