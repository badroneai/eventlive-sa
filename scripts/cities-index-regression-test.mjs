import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const htmlPath = path.join(distDir, 'cities.html');
const jsonPath = path.join(distDir, 'cities.json');
const eventsPath = path.join(distDir, 'events.json');
const sitemapPath = path.join(distDir, 'sitemap.xml');

assert.equal(fs.existsSync(htmlPath), true, 'dist/cities.html must exist; run npm run build first');
assert.equal(fs.existsSync(jsonPath), true, 'dist/cities.json must exist; run npm run build first');
assert.equal(fs.existsSync(eventsPath), true, 'dist/events.json must exist; run npm run build first');
assert.equal(fs.existsSync(sitemapPath), true, 'dist/sitemap.xml must exist; run npm run build first');

const html = fs.readFileSync(htmlPath, 'utf8');
const sitemap = fs.readFileSync(sitemapPath, 'utf8');
const payload = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
const events = JSON.parse(fs.readFileSync(eventsPath, 'utf8')).events;

assert.match(sitemap, /https:\/\/eventme\.live\/cities\.html/, 'cities.html must be listed in sitemap');
assert.match(html, /فعاليات مدن السعودية/, 'cities page must carry a city-directory heading');
assert.match(html, /تغطية المدن/, 'cities page must explain city coverage');
assert.match(html, /feeds\/city-[a-z0-9-]+\.ics/, 'cities page must expose city calendar feeds');
assert.ok(payload.cities_count >= 10, 'cities index must cover a useful number of cities');
assert.equal(payload.cities_count, payload.cities.length, 'cities_count must match cities array length');
assert.equal(payload.totals.events, events.length, 'cities totals must match public catalog count');

for (const city of payload.cities) {
  assert.ok(city.slug, 'city row must include slug');
  assert.ok(city.label, 'city row must include label');
  assert.ok(city.url?.startsWith('./cities/'), `${city.label} must link to a city page`);
  assert.equal(fs.existsSync(path.join(distDir, city.url.replace(/^\.\//, ''))), true, `${city.label} city page must exist`);
  assert.equal(city.total_events, city.upcoming_or_active + city.ended, `${city.label} totals must balance`);
  // National-rollout unlock: a places-only city (destination places, zero
  // events — see scripts/generate-site.mjs's placesOnlyCitySlugs()) is a
  // legitimate all-zero row, not a data bug. Every city WITH events must
  // still report a real source; a city with none must honestly report zero,
  // never a fabricated source to satisfy this check.
  if (city.total_events > 0) {
    assert.ok(city.sources_count >= 1, `${city.label} must include at least one source`);
  } else {
    assert.equal(city.sources_count, 0, `${city.label} has zero events and must report zero sources honestly, not omit or fabricate one`);
  }
}

const jsonLd = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .map((match) => JSON.parse(match[1]));
assert.ok(jsonLd.some((item) => item['@type'] === 'CollectionPage'), 'cities page must include CollectionPage JSON-LD');
assert.ok(jsonLd.some((item) => item['@type'] === 'Dataset' && item.url === 'https://eventme.live/cities.json'), 'cities page must include Dataset JSON-LD');
const itemList = jsonLd.find((item) => item['@type'] === 'ItemList');
assert.equal(itemList?.numberOfItems, payload.cities_count, 'cities ItemList must advertise all city entries');

// Display labels (Badr, 2026-12-21): an Arabic page never shows a Latin-only city
// label, and «السعودية» + «على مستوى المملكة» are ONE row (counts summed), as are
// «Saudi Arabia» + «Nationwide» on the English pages. «عن بعد» stays its own row.
const hasArabic = (text) => /[\u0600-\u06ff]/.test(text);
const stripTags = (value) => value.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').trim();
const cityLabelsOn = (page) => [...page.matchAll(/<a\b[^>]*href="(?:\.\/|\/)?cities\/[^"#?]+\.html"[^>]*>([\s\S]*?)<\/a>/g)]
  .map((match) => stripTags(match[1])).filter(Boolean);
const arabicListingPages = ['cities.html', 'saudi-events-insights.html', 'events.html', 'index.html'];
for (const page of arabicListingPages) {
  const text = fs.readFileSync(path.join(distDir, page), 'utf8');
  for (const label of cityLabelsOn(text)) {
    // City links whose text is a card title are longer sentences; the rule is for
    // bare city labels, i.e. a pure Latin string.
    assert.ok(hasArabic(label) || !/^[A-Za-z][A-Za-z .'-]*$/.test(label), `${page}: Arabic page shows Latin-only city label "${label}"`);
  }
  assert.ok(!/>\s*(?:Eastern Province|Al Jouf)\s*</.test(text), `${page}: Arabic page shows a Latin region key as visible text`);
}
for (const city of payload.cities) {
  assert.ok(hasArabic(city.label), `cities.json: label "${city.label}" must be Arabic`);
}
assert.ok(!payload.cities.some((city) => city.slug === 'saudi-arabia'), 'cities.json: «السعودية» must be merged into the nationwide row');
assert.equal(payload.cities.filter((city) => city.label === 'على مستوى المملكة').length, 1, 'cities.json: one nationwide row');
assert.ok(payload.cities.some((city) => city.slug === 'online'), 'عن بعد stays its own row');
const insights = JSON.parse(fs.readFileSync(path.join(distDir, 'saudi-events-insights.json'), 'utf8'));
const topCities = insights.top_cities || insights.insights?.top_cities || [];
assert.equal(topCities.filter((row) => row.label === 'على مستوى المملكة').length, 1, 'insights: one nationwide row');
assert.ok(!topCities.some((row) => /saudi-arabia/.test(row.url)), 'insights: no separate «السعودية» row');
assert.ok(topCities.every((row) => hasArabic(row.label)), 'insights: every city label is Arabic');
const nationwide = payload.cities.find((city) => city.slug === 'nationwide');
const nationwideActive = events.filter((event) => ['nationwide', 'saudi-arabia'].includes(event.city_slug || '') && event.status !== 'ended').length;
if (nationwide && nationwideActive) assert.equal(nationwide.upcoming_or_active, nationwideActive, 'nationwide row sums both national keys');
const enCities = path.join(distDir, 'en', 'cities.html');
if (fs.existsSync(enCities)) {
  const labels = cityLabelsOn(fs.readFileSync(enCities, 'utf8'));
  assert.equal(labels.filter((label) => /^Nationwide$/i.test(label)).length, 1, 'en/cities.html: one Nationwide row');
  assert.ok(!labels.some((label) => /^Saudi Arabia$/i.test(label)), 'en/cities.html: no separate Saudi Arabia row');
}

console.log(`cities-index-regression-test: ok cities=${payload.cities_count}`);
