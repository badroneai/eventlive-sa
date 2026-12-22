// Fixed fixture for the class that blocked the 2026-12-20 sync: an Arabic title
// whose digits are Arabic-Indic in the source ("١٤٤٨هـ"). The first localizer pass
// rewrites them to Western ("1448هـ") in the Arabic page; the sync's final build
// runs the localizer again over that dist, so the English <h1> looked the title
// up in the translation cache by the Western spelling, missed, and stayed Arabic, while
// <title>, JSON-LD and the meta description used the cached English — so the
// description named a subject the page heading did not. Uses the real generators
// and the shared snippet checker, so it asserts OUR writer's output only.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { load } from 'cheerio';
import { assertEventSeoStatus } from './seo-time-precision-regression-test.mjs';

const root = process.cwd();
// A reviewed English name is used under both digit spellings; an automatic one is not used under either, and then the
// heading, the title and the description all name the source title.
for (const [method, expectedHeading] of [
  ['primary-source-name-review', 'Approval of the student club formation for the academic year 1448H'],
  ['argos-mt', 'اعتماد تشكيل النادي الطلابي للعام الجامعي 1448هـ']
]) {
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eventlive-snippet-honesty-'));
const id = 'event-snippet-honesty-hijri-digits';
const titleAr = 'اعتماد تشكيل النادي الطلابي للعام الجامعي ١٤٤٨هـ';
const titleEn = 'Approval of the student club formation for the academic year 1448H';
try {
  fs.cpSync(path.join(root, 'data'), path.join(tmp, 'data'), { recursive: true });
  fs.cpSync(path.join(root, 'locales'), path.join(tmp, 'locales'), { recursive: true });
  const event = {
    id, title: titleAr, organizer: 'Fixture organizer', city: 'Makkah', venue: 'Fixture venue',
    category: 'education', starts_at: '2026-11-12T18:57:00+03:00', ends_at: '2026-11-18T18:00:00+03:00',
    time_precision: 'exact', source_label: 'Fixture source', source_url: 'https://example.com/hijri-digits',
    evidence_url: 'https://example.com/hijri-digits', source_confidence: 'approved-source', approval_status: 'published'
  };
  const trPath = path.join(tmp, 'data/content_translations.json');
  const tr = JSON.parse(fs.readFileSync(trPath, 'utf8'));
  tr.entries['fixture-hijri-digits-title'] = { source: titleAr, source_lang: 'ar', target_lang: 'en', text: titleEn, method };
  fs.writeFileSync(trPath, JSON.stringify(tr));
  fs.writeFileSync(path.join(tmp, 'data/events_catalog.json'), JSON.stringify({ events: [event] }));
  fs.writeFileSync(path.join(tmp, 'data/source_ended_events.json'), JSON.stringify({ ended_events: [] }));
  fs.rmSync(path.join(tmp, 'data/published_url_ledger.json'), { force: true });
  const preload = path.join(tmp, 'clock.cjs');
  fs.writeFileSync(preload, "const D=Date, t=D.parse('2026-12-20T18:00:00Z'); global.Date=class extends D{constructor(...a){super(...(a.length?a:[t]))}static now(){return t}};");
  for (const script of ['generate-site.mjs', 'generate-localized-site.mjs', 'generate-localized-site.mjs']) {
    const result = spawnSync(process.execPath, ['--require', preload, path.join(root, 'scripts', script)], {
      cwd: tmp, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024,
      env: { ...process.env, EVENTLIVE_INCREMENTAL_BUILD: 'false', EVENTLIVE_FORCE_SEO_REFRESH: 'true', EVENTLIVE_SEO_STATE_PATH: '.eventlive-cache/snippet-honesty-fixture.json' }
    });
    assert.equal(result.status, 0, `${script} fixture build failed:\n${result.stdout}\n${result.stderr}`);
  }
  const html = fs.readFileSync(path.join(tmp, 'dist/en/events', `${id}.html`), 'utf8');
  const h1 = load(html)('main h1').first().text().trim();
  assert.equal(h1, expectedHeading, `the English heading for a ${method} name must not depend on how the source spells its digits`);
  assertEventSeoStatus(html, true, 'en', `en/${id}`, { title: titleAr });
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
}
console.log('SNIPPET_HONESTY_FIXTURE_OK 2/2 (Arabic-Indic digits in title: heading, title, description agree)');
