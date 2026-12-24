// A run downloads at most EVENTLIVE_IMAGE_CACHE_LIMIT pictures. Everything past that,
// and every catalogue picture with no public page, must still be on record.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { promisify } from 'node:util';
import { discoveredCatalogImages, isImageRecorded } from './event-image-cache-ledger.mjs';

const root = process.cwd();
const workspace = path.join(root, 'workspaces', '_image-cache-cap-regression');
const file = (name) => path.join(workspace, name);
const relative = (name) => path.relative(root, file(name));
fs.rmSync(workspace, { recursive: true, force: true });
fs.mkdirSync(workspace, { recursive: true });

const server = http.createServer((_request, response) => {
  response.writeHead(200, { 'content-type': 'image/jpeg' });
  response.end(Buffer.alloc(300, 1));
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

try {
  const base = `http://127.0.0.1:${server.address().port}/poster`;
  const row = (name) => ({
    id: `event-${name}`,
    title: name,
    image_url: `${base}-${name}.jpg`,
    original_image_url: `${base}-${name}.jpg`,
    image_discovered_at: '2026-01-01T00:00:00.000Z'
  });
  const built = Array.from({ length: 520 }, (_, index) => row(`n${index}`));
  const unpublished = row('held-row');
  const catalog = [...built, unpublished];
  fs.writeFileSync(file('events.json'), JSON.stringify({ events: built }));
  fs.writeFileSync(file('catalog.json'), JSON.stringify({ events: catalog }));

  const run = async () => {
    await promisify(execFile)(process.execPath, ['scripts/cache-event-images.mjs'], {
      cwd: root,
      env: {
        ...process.env,
        EVENTLIVE_EVENTS_DIST_FILE: relative('events.json'),
        EVENTLIVE_EVENTS_CATALOG_FILE: relative('catalog.json'),
        EVENTLIVE_IMAGE_CACHE_MANIFEST_FILE: relative('manifest.json'),
        EVENTLIVE_IMAGE_CACHE_DIR: relative('images'),
        EVENTLIVE_IMAGE_CACHE_REPORT_JSON_FILE: relative('report.json'),
        EVENTLIVE_IMAGE_CACHE_REPORT_MD_FILE: relative('report.md'),
        EVENTLIVE_IMAGE_CACHE_LIMIT: '500'
      },
      maxBuffer: 4 * 1024 * 1024
    });
    return JSON.parse(fs.readFileSync(file('manifest.json'), 'utf8'));
  };
  const unrecorded = (manifest) => discoveredCatalogImages(catalog).filter(({ url }) => !isImageRecorded(url, manifest));

  const first = await run();
  assert.equal(unrecorded(first).length, 0, 'every discovered picture must be cached, failed with a reason, or deferred');
  assert.equal(first.totals.fetched, 500, 'the per-run download cap must hold');
  assert.equal(first.totals.deferred, 20);
  assert.equal(first.failures[`${base}-n519.jpg`].reason, 'deferred: per-run limit');
  assert.equal(first.failures[unpublished.image_url].failure_kind, 'not-published');
  assert.equal(isImageRecorded(`${base}-n519.jpg`, { ...first, generated_at: 'a later run' }), false, 'a deferral from an earlier run does not count');
  assert.equal(isImageRecorded(`${base}-never-seen.jpg`, first), false, 'an unmentioned picture stays a failure');

  const second = await run();
  assert.equal(second.totals.fetched, 20, 'deferred pictures must be downloaded by the next run');
  assert.equal(second.totals.deferred, 0);
  assert.equal(unrecorded(second).length, 0);

  // A picture that leaves the site and comes back must return to the home shelves.
  const [back] = built;
  fs.writeFileSync(file('events.json'), JSON.stringify({ events: built.slice(1) }));
  assert.equal((await run()).images[back.image_url].stale, true);
  fs.writeFileSync(file('events.json'), JSON.stringify({ events: built }));
  assert.equal((await run()).images[back.image_url].stale, undefined, 'a picture in use again must not stay stale');
  assert.equal(JSON.parse(fs.readFileSync(file('report.json'), 'utf8')).requires_rebuild, true);
} finally {
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(workspace, { recursive: true, force: true });
}

console.log('event-image-cache-cap-regression-test: ok');
