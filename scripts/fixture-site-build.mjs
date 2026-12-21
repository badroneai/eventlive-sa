// Builds a small site from a FIXED fixture catalog with the real generators
// (generate-site.mjs, then generate-localized-site.mjs), in a temp copy of
// data/ and locales/, on a pinned clock. Blocking gates use it to assert OUR
// writer's output shape without depending on which live third-party records
// exist today (AGENTS.md gate law 2; class found by the 2026-12-20 sync replay,
// run 50671653627). Nothing is written to the real checkout.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

export function buildFixtureSite({ label = 'fixture', events, endedEvents = [], clock = '2026-12-20T18:00:00Z', localize = true }) {
  const root = process.cwd();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `eventlive-${label}-`));
  const rawDir = path.join(root, 'data', 'raw');
  fs.cpSync(path.join(root, 'data'), path.join(tmp, 'data'), { recursive: true, filter: (src) => src !== rawDir && !src.startsWith(rawDir + path.sep) });
  fs.cpSync(path.join(root, 'locales'), path.join(tmp, 'locales'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'data/events_catalog.json'), JSON.stringify({ events }));
  fs.writeFileSync(path.join(tmp, 'data/source_ended_events.json'), JSON.stringify({ ended_events: endedEvents }));
  fs.rmSync(path.join(tmp, 'data/published_url_ledger.json'), { force: true });
  const preload = path.join(tmp, 'clock.cjs');
  const at = Date.parse(clock);
  assert.ok(Number.isFinite(at), `fixture clock must parse: ${clock}`);
  fs.writeFileSync(preload, `const D=Date, t=${at};global.Date=class extends D{constructor(...a){super(...(a.length?a:[t]))}static now(){return t}};`);
  const scripts = localize ? ['generate-site.mjs', 'generate-localized-site.mjs'] : ['generate-site.mjs'];
  for (const script of scripts) {
    const result = spawnSync(process.execPath, ['--require', preload, path.join(root, 'scripts', script)], {
      cwd: tmp, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024,
      env: { ...process.env, EVENTLIVE_INCREMENTAL_BUILD: 'false', EVENTLIVE_FORCE_SEO_REFRESH: 'true', EVENTLIVE_SEO_STATE_PATH: `.eventlive-cache/${label}-seo.json` }
    });
    assert.equal(result.status, 0, `${label}: ${script} fixture build failed:\n${result.stdout}\n${result.stderr}`);
  }
  const dist = path.join(tmp, 'dist');
  return {
    dir: tmp,
    dist,
    events: () => JSON.parse(fs.readFileSync(path.join(dist, 'events.json'), 'utf8')).events || [],
    read: (rel) => fs.readFileSync(path.join(dist, String(rel).replace(/^\.\//, '')), 'utf8'),
    exists: (rel) => fs.existsSync(path.join(dist, String(rel).replace(/^\.\//, ''))),
    cleanup: () => fs.rmSync(tmp, { recursive: true, force: true })
  };
}
