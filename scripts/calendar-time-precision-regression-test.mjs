import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eventlive-calendar-clock-'));
const fixtures = [
  ['date-only-defaulted', '2026-12-09T21:00:00Z', '2026-12-19T20:59:00Z', ['DTSTART;VALUE=DATE:20261210', 'DTEND;VALUE=DATE:20261220']],
  ['date-only', '2026-12-12T00:00:00+03:00', '2026-12-12T23:59:00+03:00', ['DTSTART;VALUE=DATE:20261212', 'DTEND;VALUE=DATE:20261213']],
  ['day-range', '2026-12-30T00:00:00+03:00', '2027-01-04T23:59:00+03:00', ['DTSTART;VALUE=DATE:20261230', 'DTEND;VALUE=DATE:20270105']],
  ['unknown', '2026-12-12T05:00:00+03:00', '2026-12-12T23:59:00+03:00', ['DTSTART;VALUE=DATE:20261212', 'DTEND;VALUE=DATE:20261213']],
  [undefined, '2026-12-12T05:00:00+03:00', '2026-12-12T23:59:00+03:00', ['DTSTART;VALUE=DATE:20261212', 'DTEND;VALUE=DATE:20261213']],
  ['exact-start-estimated-end', '2026-12-12T05:00:00+03:00', '2026-12-12T23:59:00+03:00', ['DTSTART:20261212T020000Z']],
  ['exact', '2026-12-12T05:00:00+03:00', '2026-12-12T06:15:00+03:00', ['DTSTART:20261212T020000Z', 'DTEND:20261212T031500Z']],
  ['official-session-times', '2026-12-12T05:00:00+03:00', '2026-12-12T06:15:00+03:00', ['DTSTART:20261212T020000Z', 'DTEND:20261212T031500Z']]
];
function calendarBoundaries(text, id) {
  const row = text.split('BEGIN:VEVENT').find(item => item.includes(`UID:${id}@eventme.live`));
  assert.ok(row, `Missing calendar event: ${id}`);
  return row.split(/\r?\n/).filter(line => /^DT(?:START|END)(?:;|:)/.test(line));
}
try {
  fs.cpSync(path.join(root, 'data'), path.join(tmp, 'data'), { recursive: true });
  fs.cpSync(path.join(root, 'locales'), path.join(tmp, 'locales'), { recursive: true });
  const data = fixtures.map(([time_precision, starts_at, ends_at], i) => ({
    id: `calendar-clock-${i}`, title: `Calendar clock fixture ${i}`, title_en: `Calendar clock fixture ${i}`,
    organizer: 'Calendar fixture organizer', city: 'Riyadh', venue: 'Calendar fixture venue',
    category: 'technology', starts_at, ends_at, time_precision,
    source_label: 'Calendar fixture source', source_url: `https://example.com/calendar/${i}`,
    evidence_url: `https://example.com/calendar/${i}`, source_confidence: 'approved-source', approval_status: 'published'
  }));
  fs.writeFileSync(path.join(tmp, 'data', 'events_catalog.json'), JSON.stringify({ events: data }));
  fs.writeFileSync(path.join(tmp, 'data', 'source_ended_events.json'), JSON.stringify({ ended_events: [] }));
  fs.rmSync(path.join(tmp, 'data', 'published_url_ledger.json'), { force: true });
  const preload = path.join(tmp, 'clock.cjs');
  fs.writeFileSync(preload, "const NativeDate = Date; const now = NativeDate.parse('2026-12-09T09:00:00Z'); global.Date = class extends NativeDate { constructor(...args) { super(...(args.length ? args : [now])); } static now() { return now; } };\n");
  const result = spawnSync(process.execPath, ['--require', preload, path.join(root, 'scripts', 'generate-site.mjs')], {
    cwd: tmp, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024, env: {
      ...process.env, EVENTLIVE_INCREMENTAL_BUILD: 'false', EVENTLIVE_FORCE_SEO_REFRESH: 'true',
      EVENTLIVE_SEO_STATE_PATH: '.eventlive-cache/calendar-test.json'
    }
  });
  assert.equal(result.status, 0, `Calendar fixture build failed:\n${result.stdout}\n${result.stderr}`);
  for (const [i, fixture] of fixtures.entries()) {
    const id = data[i].id;
    for (const file of [`events/${id}.ics`, 'events.ics', 'feeds/all.ics', 'feeds/city-riyadh.ics', 'feeds/category-technology-innovation.ics']) {
      const text = fs.readFileSync(path.join(tmp, 'dist', file), 'utf8');
      assert.deepEqual(calendarBoundaries(text, id), fixture[3], `${file}: ${id}`);
    }
    const html = fs.readFileSync(path.join(tmp, 'dist', 'events', `${id}.html`), 'utf8');
    assert.ok(html.includes(`href="./${id}.ics"`), 'event detail calendar route must match generated file');
  }
  console.log(`CALENDAR_TIME_PRECISION_OK fixtures=${fixtures.length} calendar_surfaces=${fixtures.length * 5} detail_links=${fixtures.length}`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
