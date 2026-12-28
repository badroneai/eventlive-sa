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
assert.equal(events.some((event) => /ملتقى التحول الرقمي في القطاع الحكومي 2026/.test(event.title || '')), false, 'public catalog must exclude the demo title');
assert.equal(/UPD-00[1-4]/.test(publicPayload), false, 'public operational feeds must exclude demo live updates');
assert.equal(fs.existsSync(path.join(distDir, 'events', 'demo-event.html')), false, 'public build must not emit the demo detail page');
assert.equal(fs.existsSync(path.join(distDir, 'events', 'demo-event.json')), false, 'public build must not emit the demo JSON page');
assert.equal(fs.existsSync(path.join(distDir, 'events', 'demo-event.ics')), false, 'public build must not emit the demo calendar file');

// The one place the sample may be shown is a page that says so: banded, noindex, out of the sitemap.
const demo = JSON.parse(fs.readFileSync(path.join(root, 'data', 'demo_program.json'), 'utf8'));
// A record is known by all of its own words together. One common phrase, such as an update title a real
// organizer may also write, is not proof that the sample leaked, and must not stop publishing.
const demoRecords = [
  [demo.program.program_title],
  ...(demo.sessions || []).map((row) => [row.id, row.title || row.session_title]),
  ...(demo.live_updates || []).map((row) => [row.title, row.message])
].map((words) => words.filter(Boolean));
const carriesSample = (text) => demoRecords.some((words) => words.every((word) => text.includes(word)));
assert.ok(demoRecords.every((words) => words.length), 'every sample record needs words to be known by');
assert.equal(carriesSample(demo.live_updates.map((row) => row.title).join(' ')), false, 'sample update titles alone must not count as the sample');
assert.equal(demo.live_updates.every((row) => carriesSample(`${row.title} ${row.message}`)), true, 'a whole sample update must count as the sample');
const sitemap = fs.readFileSync(path.join(distDir, 'sitemap.xml'), 'utf8');
const shown = [];
for (const entry of fs.readdirSync(distDir, { recursive: true })) {
  const relative = String(entry).replace(/\\/g, '/');
  if (!/\.(?:html|json|ics|xml|txt|md)$/.test(relative) || relative.startsWith('assets/')) continue;
  const text = fs.readFileSync(path.join(distDir, relative), 'utf8');
  if (!carriesSample(text)) continue;
  assert.ok(relative.endsWith('.html'), `${relative}: sample records must not enter a public feed`);
  assert.match(text, /<div class="sample-band"[^>]*>[\s\S]*?This is not a real event\./, `${relative}: sample shown without the band`);
  assert.match(text, /<meta name="robots" content="noindex[,"]/, `${relative}: sample page is indexable`);
  assert.equal(sitemap.includes(`/${relative}<`), false, `${relative}: sample page is in the sitemap`);
  shown.push(relative);
}
assert.ok(shown.includes('event.html'), 'the sample page must carry the current sample program');

console.log(`PUBLIC_DEMO_ISOLATION_OK events=${events.length} updates=${updates.length} sample_pages=${shown.length}`);
