import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const readJson = (name) => JSON.parse(fs.readFileSync(path.join(distDir, name), 'utf8'));

const events = readJson('events.json').events || [];
const updates = readJson('updates.json').updates || [];
const liveStatus = readJson('live-status.json');
const publicPayload = JSON.stringify({ events, updates, liveStatus });

assert.equal(events.some((event) => event.id === 'demo-event'), false, 'public catalog must exclude the internal demo event');
assert.equal(events.some((event) => /ملتقى الأفق 2026|ملتقى التحول الرقمي في القطاع الحكومي 2026/.test(event.title || '')), false, 'public catalog must exclude the demo title');
assert.equal(/UPD-00[1-4]/.test(publicPayload), false, 'public operational feeds must exclude demo live updates');
assert.equal(fs.existsSync(path.join(distDir, 'events', 'demo-event.html')), false, 'public build must not emit the demo detail page');
assert.equal(fs.existsSync(path.join(distDir, 'events', 'demo-event.json')), false, 'public build must not emit the demo JSON page');
assert.equal(fs.existsSync(path.join(distDir, 'events', 'demo-event.ics')), false, 'public build must not emit the demo calendar file');

// The sample page a visitor can still open (from the organisers page only) must
// never pass for a real event: labelled, unindexed, no Event markup, unlisted.
const read = (name) => fs.readFileSync(path.join(distDir, name), 'utf8');
for (const [page, label] of [['event.html', 'ليست فعالية حقيقية'], ['en/event.html', 'not a real event']]) {
  const html = read(page);
  assert.ok(html.includes(label), `${page} must say the sample is not a real event`);
  assert.match(html, /<meta name="robots" content="noindex/, `${page} must be noindex`);
  assert.equal(/"@type":"Event"/.test(html), false, `${page} must carry no Event markup`);
}
assert.equal(/البرنامج الرسمي|المعتمد من الجهة المنظمة|الحكومي/.test(read('event.html')), false, 'the sample must not claim to be official or governmental');
assert.equal(/\/event\.html</.test(read('sitemap.xml')), false, 'sitemap must not list the sample');
const linking = ['', 'en/'].flatMap((dir) => fs.readdirSync(path.join(distDir, dir))
  .filter((name) => name.endsWith('.html') && !['event.html', 'organizers.html'].includes(name))
  .filter((name) => /href="(?:\.\/|\.\.\/|\/)?(?:en\/)?event\.html["?#]/.test(read(dir + name)))
  .map((name) => dir + name));
assert.deepEqual(linking, [], 'only the organisers page may link to the sample');

console.log(`PUBLIC_DEMO_ISOLATION_OK events=${events.length} updates=${updates.length}`);
