import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const eventsEnvelope = JSON.parse(fs.readFileSync('dist/events.json', 'utf8'));
const events = Array.isArray(eventsEnvelope) ? eventsEnvelope : eventsEnvelope.events;
const target = events.find((event) => event.status !== 'ended' && event.detail_url && event.file_slug && event.ics_url);
assert.ok(target, 'build must contain an upcoming event suitable for attendance mode');

const htmlPath = `dist/${target.detail_url.replace(/^\.\//, '')}`;
const html = fs.readFileSync(htmlPath, 'utf8');
const serviceWorker = fs.readFileSync('dist/sw.js', 'utf8');
const attendancePage = fs.readFileSync('dist/attendance.html', 'utf8');

assert.match(attendancePage, /<h1>محفوظاتي للحضور<\/h1>/, 'attendance dashboard must use a user-facing name that explains the saved content');
assert.match(attendancePage, /احفظ الفعالية التي تنوي حضورها/, 'attendance dashboard must explain how and why events appear here');
assert.match(html, /data-attendance-save/, 'upcoming event pages must expose the attendance-save control');
assert.match(html, /eventlive-attendance-events/, 'attendance mode must persist saved events locally');
assert.match(html, /CACHE_EVENT_ASSETS/, 'attendance mode must request an explicit offline event bundle');
assert.match(html, /attendance_mode_saved/, 'attendance mode use must be measurable');
assert.match(serviceWorker, /self\.addEventListener\('message'/, 'service worker must accept event-bundle cache messages');
assert.match(serviceWorker, /CACHE_EVENT_ASSETS_RESULT/, 'service worker must acknowledge the number of cached assets');
await verifyWorkerOfflineBehavior(serviceWorker);
assert.match(attendancePage, /eventlive-attendance-events/, 'attendance dashboard must read the same local saved-event store');
assert.match(attendancePage, /data-attendance-list/, 'attendance dashboard must expose the saved-event list');
assert.match(attendancePage, /data-network-state/, 'attendance dashboard must explain its current online/offline state');
assert.match(attendancePage, /attendance_mode_removed/, 'attendance dashboard removals must be measurable');
assert.ok(serviceWorker.includes(JSON.stringify('./attendance.html')), 'attendance dashboard must be available offline');
assert.doesNotMatch(fs.readFileSync('dist/sitemap.xml', 'utf8'), /attendance\.html/, 'personal attendance dashboard must not be indexed');

console.log(`ATTENDANCE_MODE_OFFLINE_OK event=${target.id}`);

// Execute the emitted worker rather than matching one spelling of its regex or
// treating root HTML at a nested URL as a valid offline page.
async function verifyWorkerOfflineBehavior(workerSource) {
  for (const scope of ['https://local.invalid/', 'https://local.invalid/site/']) {
    const handlers = new Map();
    const stores = new Map();
    const requests = [];
    const network = new Map();
    let online = true;
    let activeName;
    const href = (relative) => new URL(relative, scope).href;
    const key = (request) => typeof request === 'string' ? request : request.url;
    const page = (body) => new Response(body, { headers: { 'content-type': 'text/html; charset=utf-8' } });
    const calendar = () => new Response('BEGIN:VCALENDAR', { headers: { 'content-type': 'text/calendar' } });
    const json = () => new Response('{"confirmed":true}', { headers: { 'content-type': 'application/json' } });
    const cache = (name) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const entries = stores.get(name);
      return {
        addAll: async () => { activeName = name; },
        put: async (request, response) => { entries.set(key(request), response.clone()); },
        match: async (request) => entries.get(key(request))?.clone(),
        delete: async (request) => entries.delete(key(request)),
      };
    };
    vm.runInNewContext(workerSource, {
      Response, URL,
      self: {
        registration: { scope },
        location: new URL(href('sw.js')),
        addEventListener: (type, handler) => { handlers.set(type, handler); },
        skipWaiting: async () => {},
        clients: { claim: async () => {} },
      },
      caches: {
        open: async (name) => cache(name),
        keys: async () => [...stores.keys()],
        delete: async (name) => stores.delete(name),
        match: async () => assert.fail('offline lookup must not search an older worker cache'),
      },
      fetch: async (request, options) => {
        const url = key(request);
        requests.push({ url, cache: options?.cache });
        if (!online) throw new TypeError('offline fixture');
        return (network.get(url) || new Response(null, { status: 404 })).clone();
      },
    }, { filename: 'dist/sw.js', timeout: 1000 });
    const lifecycle = async (type, event = {}) => {
      let awaited;
      handlers.get(type)({ ...event, waitUntil(promise) { awaited = promise; } });
      assert.ok(awaited, type + ' must extend the event lifecycle');
      await awaited;
    };
    const get = async (relative, mode = 'navigate') => {
      let awaited;
      handlers.get('fetch')({
        request: { url: href(relative), method: 'GET', mode, headers: new Headers({ accept: mode === 'navigate' ? 'text/html' : '*/*' }) },
        respondWith(promise) { awaited = promise; },
      });
      assert.ok(awaited, relative + ' must be handled by service worker');
      return awaited;
    };

    const validDetail = 'events/confirmed.html';
    const calendarPath = 'events/confirmed.ics';
    const jsonPath = 'events/confirmed.json';
    const directIcs = 'events/opened-directly.ics';
    const directJson = 'events/opened-directly.json';
    const revokedPath = 'events/withdrawn.ics';
    const bogusPath = 'events/soft-404.ics';
    await cache('previous-generation').put(href(revokedPath), calendar());
    await lifecycle('install');
    assert.ok(activeName);
    await lifecycle('activate');
    assert.deepEqual([...stores.keys()], [activeName], 'previous worker cache must not survive activation');

    network.set(href(validDetail), page('<h1>Confirmed detail</h1>'));
    network.set(href(calendarPath), calendar());
    network.set(href(jsonPath), json());
    assert.equal((await get(validDetail)).status, 200);
    let receipt;
    await lifecycle('message', {
      data: { type: 'CACHE_EVENT_ASSETS', assets: [href(calendarPath), href(jsonPath)] },
      ports: [{ postMessage(result) { receipt = result; } }],
    });
    assert.equal(receipt?.type, 'CACHE_EVENT_ASSETS_RESULT');
    assert.equal(receipt?.cached, 2, 'the attendance bundle should download and cache both working formats');
    assert.equal((await get(calendarPath)).status, 200, 'an online direct calendar navigation returns the real file');
    assert.equal(requests.at(-1).cache, 'no-store', 'current network must remain authoritative');
    network.set(href(directIcs), calendar());
    network.set(href(directJson), json());
    assert.equal((await get(directIcs)).status, 200);
    assert.equal((await get(directJson, 'cors')).status, 200);
    online = false;
    assert.match(await (await get(validDetail)).text(), /Confirmed detail/);
    assert.equal(await (await get(calendarPath)).text(), 'BEGIN:VCALENDAR', 'confirmed ICS available offline');
    assert.equal((await (await get(jsonPath, 'cors')).json()).confirmed, true, 'confirmed event JSON available offline');
    assert.equal(await (await get(directIcs)).text(), 'BEGIN:VCALENDAR', 'an ICS not in the bundle must be runtime-cached');
    assert.equal((await (await get(directJson, 'cors')).json()).confirmed, true, 'direct JSON runtime cache');
    for (const held of [revokedPath, 'events/unknown.json']) {
      const unavailable = await get(held);
      assert.equal(unavailable.status, 503, held + ' must not return the landing page or a prior stale file');
      assert.equal(await unavailable.text(), '');
    }
    await cache(activeName).put(href('index.html'), page('<h1>Cached root AR</h1>'));
    await cache(activeName).put(href('en/index.html'), page('<h1>Cached root EN</h1>'));
    assert.match(await (await get('')).text(), /Cached root AR/);
    assert.match(await (await get('en/')).text(), /Cached root EN/);
    for (const [wanted, expected, home] of [
      ['events/unavailable.html', /الصفحة غير متاحة دون اتصال/, href('')],
      ['en/events/unavailable.html', /Page unavailable offline/, href('en/')],
    ]) {
      const fallback = await get(wanted);
      assert.equal(fallback.status, 503);
      assert.equal(fallback.headers.get('cache-control'), 'no-store');
      const body = await fallback.text();
      assert.match(body, expected);
      assert.deepEqual([...body.matchAll(/href="([^"]+)"/g)].map((m) => m[1]), [home, href('attendance.html')]);
      assert.doesNotMatch(body, /Cached root|[.]ics|maps|[.]json/);
    }

    online = true;
    await cache(activeName).put(href(revokedPath), calendar());
    assert.equal((await get(revokedPath)).status, 404, 'an online 404 overrides cached ICS');
    network.set(href(calendarPath), new Response(null, { status: 410 }));
    assert.equal((await get(calendarPath)).status, 410, 'an online 410 overrides cached ICS');
    network.set(href(bogusPath), page('<h1>Not a real calendar</h1>'));
    assert.equal((await get(bogusPath)).status, 404, 'a successful HTML response is not a calendar download');
    online = false;
    for (const withdrawn of [revokedPath, calendarPath, bogusPath]) {
      assert.equal((await get(withdrawn)).status, 503, withdrawn + ' cannot reappear after going offline');
      assert.equal(await cache(activeName).match(href(withdrawn)), undefined);
    }
  }
}
