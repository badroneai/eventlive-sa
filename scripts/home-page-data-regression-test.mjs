import './home-program-precision-regression-test.mjs';
// The real, bilateral contract tests visible labels, exact slots/links and
// excludes illustrated/uncertain cards. Do not demand fabricated filler when
// the full day catalog contains more entries than the sourced home shelf.
import './home-shelf-rendered-regression-test.mjs';
import { getEventRuntime } from './event-kind-utils.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import path from 'node:path';
import { compareAttendancePriority } from './event-priority.mjs';
import { selectFeaturedHomeShelves, sourceImageIndex } from './home-shelf-quality.mjs';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const indexPath = path.join(distDir, 'index.html');
const eventsPath = path.join(distDir, 'events.json');
const todayEventsPath = path.join(distDir, 'today-events.json');

assert.equal(fs.existsSync(indexPath), true, 'dist/index.html must exist; run npm run build first');
assert.equal(fs.existsSync(eventsPath), true, 'dist/events.json must exist; run npm run build first');
assert.equal(fs.existsSync(todayEventsPath), true, 'dist/today-events.json must exist; run npm run build first');

const html = fs.readFileSync(indexPath, 'utf8');
const eventsIndex = JSON.parse(fs.readFileSync(eventsPath, 'utf8'));
const todayEventsIndex = JSON.parse(fs.readFileSync(todayEventsPath, 'utf8'));
const events = Array.isArray(eventsIndex.events) ? eventsIndex.events : [];
const todayEvents = Array.isArray(todayEventsIndex.events) ? todayEventsIndex.events : [];
const upcoming = events.filter((event) => event.status !== 'ended');
const cityCount = new Set(events.map((event) => event.city).filter(Boolean)).size;
const liveReadyCount = events.filter((event) => event.live_schedule_ready).length;

assert.ok(events.length >= 20, 'home page data test expects a useful public catalog');
assert.match(html, new RegExp(`تصفح\\s+${events.length}\\s+فعالية`), 'home CTA must reflect events.json count');
assert.match(html, new RegExp(`<span><b>${cityCount}</b>مدينة</span>`), 'home board must reflect distinct city count');
assert.match(html, new RegExp(`<span><b>${liveReadyCount}</b>فعالية بوقت رسمي</span>`), 'home board must reflect official schedule count');
assert.match(html, new RegExp(`${events.length}\\s+فعالية من\\s+\\d+\\s+مصدرًا مسجلًا`), 'home trust band must reflect catalog size');

// Assert the built snapshot, not the runner wall clock: a build/test pair
// can cross a Riyadh midnight or a live-event boundary.
const now = Date.parse(eventsIndex.generated_at || '');
assert.ok(Number.isFinite(now), 'dist/events.json must report a valid build timestamp');
const dateKey = (value) => new Intl.DateTimeFormat('en-CA', {
  year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Riyadh'
}).format(new Date(value));
const todayKey = dateKey(now);
const tomorrowKey = dateKey(now + 86400000);
const weekLimit = now + (7 * 86400000);
const expectedToday = upcoming.filter((event) => {
  const start = new Date(event.starts_at).getTime();
  const end = new Date(event.ends_at || event.starts_at).getTime();
  return dateKey(start) === todayKey || (event.event_kind !== 'program' && start <= now && end >= now);
});
const used = new Set(expectedToday.map((event) => event.id));
const expectedTomorrow = upcoming.filter((event) => !used.has(event.id) && dateKey(event.starts_at) === tomorrowKey);
expectedTomorrow.forEach((event) => used.add(event.id));
const expectedWeek = upcoming.filter((event) => {
  const start = new Date(event.starts_at).getTime();
  return !used.has(event.id) && start > now && start <= weekLimit;
});

const imageCache = JSON.parse(fs.readFileSync(path.join(root, 'data/event_image_cache_manifest.json'), 'utf8'));
const sourced = selectFeaturedHomeShelves(upcoming, now, sourceImageIndex(imageCache.images));
const promoted = new Set([...sourced.today.keys(), ...sourced.tomorrow.keys()]);
const windows = [
  ['soon', 'today', 'اليوم في السعودية', sourced.today.size],
  ['tomorrow', 'tomorrow', 'غدًا', sourced.tomorrow.size],
  ['week', 'week', 'هذا الأسبوع', expectedWeek.filter((event) => !promoted.has(event.id)).length]
];
const allVisibleLinks = [];
for (const [id, windowName, heading, expectedShown] of windows) {
  const match = html.match(new RegExp(`<section class="h-section" id="${id}"[^>]*data-home-window="${windowName}"[^>]*>([\\s\\S]*?)<\/section>`));
  assert.ok(match, `home page must expose the ${windowName} timeline section`);
  assert.match(match[1], new RegExp(`<h2>${heading}<\/h2>`), `${windowName} section must have a clear public heading`);
  const links = [...match[1].matchAll(/<article class="card"[\s\S]*?<a class="cover" href="([^"]+)"/g)].map((card) => card[1]);
  assert.equal(links.length, Math.min(8, expectedShown), `${windowName} visible cards must match its distinct projection`);
  if (windowName === 'week') {
    assert.match(match[1], new RegExp(`data-shelf-count="${expectedWeek.length}" data-shelf-window="week" data-shelf-scope="catalog"`), 'week must disclose its catalog count before deduplication');
  }
  allVisibleLinks.push(...links);
}
assert.equal(new Set(allVisibleLinks).size, allVisibleLinks.length, 'home timeline sections must not repeat the same event');

function extractAssignedJson(variableName) {
  const pattern = new RegExp(`var ${variableName} = ([\\s\\S]*?);\\n\\s*var `);
  const match = html.match(pattern);
  assert.ok(match, `home page must define ${variableName}`);
  return JSON.parse(match[1]);
}

const ticker = extractAssignedJson('ticker');
const searchData = JSON.parse(fs.readFileSync(path.join(distDir, 'home-search.json'), 'utf8'));

assert.equal(searchData.length, events.length, 'home search data must cover the full catalog');
assert.equal(ticker.length, Math.min(120, upcoming.length), 'home ticker must be derived from upcoming events');
assert.equal(searchData[0].t, events[0].title, 'home search order must follow events.json');
assert.equal(searchData[0].k, events[0].city, 'home search rows must preserve the canonical city key');
assert.match(html, /function cityIntent\(v\)/, 'home search must recognize exact city intent');
if (ticker.length) {
  // WO-3: display order derives from the unified attendance-priority rule
  // in scripts/event-priority.mjs (generate-site.mjs's patchHomePage sorts
  // `upcoming` with compareAttendancePriority(a, b, now) before slicing the
  // ticker to its first 120 rows) — tests must never re-derive ordering
  // with an ad-hoc sort (e.g. raw events.json order) or they silently rot
  // the moment the site's ordering rule changes out from under them.
  const prioritizedUpcoming = [...upcoming].sort((a, b) => compareAttendancePriority(a, b, now));
  assert.equal(ticker[0].id, prioritizedUpcoming[0].id, 'home ticker order must follow the unified attendance-priority rule (event-priority.mjs)');
  assert.ok(String(ticker[0].u || '').startsWith('./events/') || ticker[0].u === './event.html', 'home ticker URLs must be public event URLs');
}

const jsonLd = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .map((match) => JSON.parse(match[1]));
const itemList = jsonLd.find((entry) => entry['@type'] === 'ItemList');
assert.ok(itemList, 'home page must include ItemList JSON-LD');
assert.equal(itemList.numberOfItems, upcoming.length, 'home ItemList JSON-LD must reflect upcoming count');
assert.ok(itemList.itemListElement.every((item) => String(item.url || '').startsWith('https://eventme.live/')), 'home ItemList URLs must be canonical');

const ongoingStrip = html.match(/<section class="ongoing-strip"[^>]*>[\s\S]*?<\/section>/)?.[0] || '';
assert.ok(ongoingStrip, 'home must keep an ongoing-program strip that can be refreshed');
const ongoingLinks = [...ongoingStrip.matchAll(/href="\.\/events\/([^"#]+)\.html"/g)].map((match) => match[1]);
const bySlug = new Map(events.map((event) => [event.file_slug, event]));
for (const slug of ongoingLinks) {
  const event = bySlug.get(slug);
  assert.ok(event && event.event_kind === 'program' && getEventRuntime(event, now).status.key === 'ongoing',
    `${slug}: ongoing-program strip must only offer current program windows`);
}
assert.equal(ongoingLinks.length, Math.min(5, upcoming.filter((event) => event.event_kind === 'program' && getEventRuntime(event, now).status.key === 'ongoing').length), 'ongoing strip must refresh its membership from current events');

// Assert what navigation delivers, not the syntax of the query builder. Serve
// the built pages and their catalogs locally; the full-search fallback and
// Enter must preserve the same scope, including filters without a query.
const localePrefixes = ['', '/en'];
const assets = new Map();
for (const prefix of localePrefixes) {
  for (const file of ['index.html', 'events.html', 'events-catalog.json', 'home-search.json']) {
    const route = `${prefix}/${file}`;
    assets.set(route, fs.readFileSync(path.join(distDir, route.slice(1))));
  }
}
const server = createServer((request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1');
  const asset = assets.get(url.pathname);
  if (!asset) return response.writeHead(404).end();
  const contentType = url.pathname.endsWith('.json') ? 'application/json' : 'text/html';
  response.writeHead(200, { 'content-type': `${contentType}; charset=utf-8` }).end(asset);
});
const cases = [
  { action: 'Enter', query: '  طنطورة  & + / ? # %  ' },
  { action: 'Enter', query: '  طنطورة  & + / ? # %  ', city: 'AlUla', day: '2026-12-20' },
  { action: 'click', query: '  غير موجود QA & + / ? # %  ', city: 'AlUla', day: '2026-12-20' },
  { action: 'Enter', query: '   ', city: 'AlUla', day: '2026-12-20' },
  { action: 'click', query: '', city: 'AlUla', day: '2099-01-31' },
  { action: 'Enter', query: '' },
];
let browser;
let browserChecks = 0;
try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}`;
  // CI uses its installed Playwright Chromium; local runs may choose Chrome.
  browser = await chromium.launch({ headless: true, channel: process.env.EVENTLIVE_PLAYWRIGHT_CHANNEL || undefined });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    timezoneId: 'America/Los_Angeles',
    serviceWorkers: 'block'
  });
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    return url.origin === origin ? route.continue() : route.abort();
  });
  const page = await context.newPage();
  for (const prefix of localePrefixes) {
    for (const { action, query, city = '', day = '' } of cases) {
      const label = `${prefix || '/ar'} ${action} ${JSON.stringify({ query, city, day })}`;
      await page.goto(`${origin}${prefix}/index.html`);
      const search = page.locator('#homeSearch');
      await search.fill(query);
      if (city) await page.locator('#homeSearchCity').selectOption(city);
      if (day) await page.locator('#homeSearchDate').fill(day);
      const destination = `${prefix}/events.html`;
      await Promise.all([
        page.waitForURL((url) => url.pathname === destination),
        action === 'Enter' ? search.press('Enter') : page.locator('#searchResults a[href^="./events.html?"]').click()
      ]);
      const url = new URL(page.url());
      const expected = { ...(query.trim() && { q: query.trim() }), ...(city && { city }), ...(day && { day }) };
      assert.equal(url.origin, origin, `${label}: stays on the same origin`);
      assert.equal(url.hash, '', `${label}: query characters must not escape into a fragment`);
      assert.deepEqual([...url.searchParams].sort(), Object.entries(expected).sort(), `${label}: decoded search parameters`);
      await page.waitForFunction(({ q, c, d }) => (
        document.querySelector('#eventSearch')?.value === q &&
        document.querySelector('#cityFilter')?.value === c &&
        document.querySelector('#eventSearchDate')?.value === d
      ), { q: query.trim(), c: city, d: day });
      browserChecks += 1;
    }
  }
} finally {
  await browser?.close();
  if (server.listening) await new Promise((resolve) => server.close(resolve));
}
console.log(`home-page-data-regression-test: ok (${browserChecks} Arabic/English browser navigation checks)`);
