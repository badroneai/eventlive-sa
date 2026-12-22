import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { eventIdentityKey } from './published-url-ledger.mjs';

const root = process.cwd();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eventlive-calendar-clock-'));
const fixtures = [
  ['date-only-defaulted', '2026-12-09T21:00:00Z', '2026-12-19T20:59:00Z', ['DTSTART;VALUE=DATE:20261210', 'DTEND;VALUE=DATE:20261220']],
  ['date-only', '2026-12-12T00:00:00+03:00', '2026-12-12T23:59:00+03:00', ['DTSTART;VALUE=DATE:20261212', 'DTEND;VALUE=DATE:20261213']],
  ['day-range', '2026-12-30T00:00:00+03:00', '2027-01-04T23:59:00+03:00', ['DTSTART;VALUE=DATE:20261230', 'DTEND;VALUE=DATE:20270105']],
  ['unknown', '2026-12-12T05:00:00+03:00', '2026-12-12T23:59:00+03:00', []],
  [undefined, '2026-12-12T05:00:00+03:00', '2026-12-12T23:59:00+03:00', []],
  ['exact-start-estimated-end', '2026-12-12T05:00:00+03:00', '2026-12-12T23:59:00+03:00', ['DTSTART:20261212T020000Z']],
  ['exact', '2026-12-12T05:00:00+03:00', '2026-12-12T06:15:00+03:00', ['DTSTART:20261212T020000Z', 'DTEND:20261212T031500Z']],
  ['official-session-times', '2026-12-12T05:00:00+03:00', '2026-12-12T06:15:00+03:00', ['DTSTART:20261212T020000Z', 'DTEND:20261212T031500Z']],
  ['date-only-defaulted', '2026-12-12T12:11:00+03:00', '2026-12-12T12:11:00+03:00', []],
  ['date-only', '2026-12-12T12:11:00+03:00', '2026-12-12T12:11:00+03:00', ['DTSTART;VALUE=DATE:20261212']],
  ['exact-start-unknown-end', '2026-12-12T12:11:00+03:00', '2026-12-12T12:11:00+03:00', ['DTSTART:20261212T091100Z']]
];
function calendarBoundaries(text, id) {
  const row = text.split('BEGIN:VEVENT').find(item => item.includes(`UID:${id}@eventme.live`));
  if (!row) return [];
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
    evidence_url: `https://example.com/calendar/${i}`, ...([3, 4, 8].includes(i) ? {date_precision:'unknown'} : i === 0 ? {date_precision:'explicit-range'} : i >= 9 ? {date_precision:'explicit-start-only',attendance_mode:'unknown',end_precision:'unknown'} : {}), source_confidence: 'approved-source', approval_status: 'published'
  }));
  const catalog = JSON.parse(fs.readFileSync(path.join(root, 'data/events_catalog.json'), 'utf8')).events;
  const uqu = catalog.find(row => row.source_url === 'https://uqu.edu.sa/App/Events/41485');
  const rff = catalog.find(row => row.id === 'event-real-estate-future-forum');
  assert.ok(uqu && rff);
  // Two actual #163 legacy rows with a public day but no reliable clock/end.
  const legacyDayRows = [
    ['event-skill-development-initiative', 'unknown', '2021-07-14'],
    ['event-the-saudi-music-hub', 'date-only-defaulted', '2025-01-01']
  ].map(([id, time, date]) => {
    const actual = catalog.find(row => row.id === id);
    assert.equal(actual?.time_precision, time);
    assert.equal(actual?.date_precision, undefined);
    return { actual, date };
  });

  fs.writeFileSync(path.join(tmp, 'data', 'events_catalog.json'), JSON.stringify({ events: [...data, uqu, rff, ...legacyDayRows.map(row => row.actual)] }));
  const historical = [
    ['ledger-matched', '', true, 'https://example.com/calendar/archive'],
    ['month-window', 'official-month-window', true, 'https://example.com/calendar/archive'],
    ['date-conflict', 'unknown', true, 'https://example.com/calendar/archive'],
    ['never-published', '', false, 'https://example.com/calendar/archive'],
    ['missing-source', '', true, ''],
    ['day-mismatch', '', true, 'https://example.com/calendar/archive']
  ].map(([kind, precision, hasLedger, evidence]) => {
    const id = `calendar-${kind}`;
    return { kind, hasLedger, event: {
      id, title: `Calendar ${kind}`, title_en: `Calendar ${kind}`, city: 'Riyadh', venue: 'Calendar fixture venue',
      organizer: 'Calendar fixture organizer', category: 'technology',
      starts_at: '2026-11-01T07:22:00+03:00', ends_at: '2026-11-30T11:43:00+03:00',
      ...(precision ? {date_precision: precision} : {}), confidence: 'official', review_status: 'ready-for-review',
      source_label: 'Calendar fixture source', source_url: `https://example.com/calendar/${id}`, evidence_url: evidence
    }};
  });
  const ledger = Object.fromEntries(historical.filter(x => x.hasLedger).map(({kind,event}) => [event.id,{
    identity: eventIdentityKey(kind === 'day-mismatch' ? {...event, starts_at: '2026-11-02T07:22:00+03:00'} : event),
    first_seen: '2026-11-01', last_seen: '2026-11-02'
  }]));
  fs.writeFileSync(path.join(tmp, 'data', 'source_ended_events.json'), JSON.stringify({ ended_events: historical.map(x => x.event) }));
  fs.writeFileSync(path.join(tmp, 'data', 'published_url_ledger.json'), JSON.stringify({ events: ledger }));
  const preload = path.join(tmp, 'clock.cjs');
  fs.writeFileSync(preload, "const NativeDate = Date; const now = NativeDate.parse('2026-12-09T09:00:00Z'); global.Date = class extends NativeDate { constructor(...args) { super(...(args.length ? args : [now])); } static now() { return now; } };\n");
  for (const script of ['generate-site.mjs', 'generate-localized-site.mjs']) {
  const result = spawnSync(process.execPath, ['--require', preload, path.join(root, 'scripts', script)], {
    cwd: tmp, encoding: 'utf8', maxBuffer: 10 * 1024 * 1024, env: {
      ...process.env, EVENTLIVE_INCREMENTAL_BUILD: 'false', EVENTLIVE_FORCE_SEO_REFRESH: 'true',
      EVENTLIVE_SEO_STATE_PATH: '.eventlive-cache/calendar-test.json'
    }
  });
  assert.equal(result.status, 0, `Calendar fixture build failed:\n${result.stdout}\n${result.stderr}`);
  }
  const context = vm.createContext({ Intl });
  vm.runInContext(fs.readFileSync(path.join(root, 'dist/assets/eventlive-calendar-precision.js'), 'utf8'), context);
  const browserInstant = value => Number.isFinite(Date.parse(value)) ? new Date(value).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z') : '';
  for (const [i, fixture] of fixtures.entries()) {
    const id = data[i].id;
    for (const file of [`events/${id}.ics`, 'events.ics', 'feeds/all.ics', 'feeds/city-riyadh.ics', 'feeds/category-technology-innovation.ics']) {
      const text = fs.readFileSync(path.join(tmp, 'dist', file), 'utf8');
      assert.deepEqual(calendarBoundaries(text, id), fixture[3], `${file}: ${id}`);
    }
    const html = fs.readFileSync(path.join(tmp, 'dist', 'events', `${id}.html`), 'utf8');
    assert.equal(html.includes(`href="./${id}.ics"`), Boolean(fixture[3].length), 'calendar link only when a publishable time or date exists');
    assert.deepEqual(Array.from(context.eventLiveCalendarBoundaries(data[i], browserInstant)), fixture[3], 'browser saved calendar parity');
    const saved = JSON.parse(fs.readFileSync(path.join(tmp, 'dist', 'events', id+'.json'), 'utf8'));
    const english = fs.readFileSync(path.join(tmp, 'dist', 'en', 'events', id+'.html'), 'utf8');
    if (i === 0 || i >= 8) {
      for (const detail of [html, english]) {
      const agenda = detail.match(/<time class="session-time" datetime="[^"]*">([^<]*)<\/time>/)?.[1] || '';
      assert.doesNotMatch(agenda, /[:：]/, 'no guessed attendance clock');
      if (i === 0) assert.ok(agenda.includes('2026-12-10'), 'AR and EN show the proven Riyadh day');
      if (i >= 9) {
        assert.doesNotMatch(detail, /\bOfflineEventAttendanceMode\b|data-section="schedule"/, 'no physical mode or guessed attendance window');
      }
      }
      if (i >= 9) {
        assert.equal(saved.schema_org.endDate, undefined, 'no placeholder end in event schema');
        assert.equal(saved.schema_org.eventAttendanceMode, undefined, 'do not assert in-person mode');
      }
    }
  }
  // Saved records: one kept from before the precision fields, one whose event file is gone, and one of unknown attendance.
  const readFixtureJson = async (url) => JSON.parse(fs.readFileSync(path.join(tmp, 'dist', url), 'utf8'));
  for (const [i, fixture] of fixtures.entries()) {
    const { id, title, city, venue, starts_at, ends_at } = data[i];
    const legacy = { id, title, city, venue, starts_at, ends_at, detail_url: `./events/${id}.html` };
    const refreshed = await context.eventLiveRefreshSavedRecord(legacy, readFixtureJson);
    assert.deepEqual(Array.from(context.eventLiveCalendarBoundaries(refreshed, browserInstant)), fixture[3], `an old saved record exports as its event does: ${id}`);
    assert.equal(await context.eventLiveRefreshSavedRecord(refreshed, () => assert.fail('a complete record is not read again')), refreshed);
  }
  const gone = { id: 'gone', title: 'Gone', detail_url: './events/gone.html', starts_at: data[0].starts_at };
  assert.equal(await context.eventLiveRefreshSavedRecord(gone, readFixtureJson), gone, 'an unreadable record is returned, so the export can name it');
  assert.equal(context.eventLiveCalendarLocation({ city: 'Saudi Arabia', venue: '', attendance_mode: 'unknown' }), '');
  const eventsPage = fs.readFileSync(path.join(root, 'dist/events.html'), 'utf8');
  const saveRecord = vm.runInNewContext(`(${eventsPage.match(/function eventSaveRecord\(event\) \{[\s\S]*?\n    \}/)[0]})`);
  assert.equal(saveRecord({ id: 'x', attendance_mode: 'unknown' }).attendance_mode, 'unknown', 'a saved record keeps the unknown attendance');
  const ics = fs.readFileSync(path.join(tmp, 'dist/events.ics'), 'utf8');
  const compact = JSON.parse(fs.readFileSync(path.join(tmp, 'dist/events-catalog.json'), 'utf8')).events;
  for (const { actual, date } of legacyDayRows) {
    const { id } = actual;
    const expected = [`DTSTART;VALUE=DATE:${date.replaceAll('-', '')}`];
    assert.deepEqual(calendarBoundaries(ics, id), expected, 'confirmed legacy dates are not dropped');
    assert.deepEqual(calendarBoundaries(fs.readFileSync(path.join(tmp, 'dist/events', id+'.ics'), 'utf8'), id), expected);
    const saved = JSON.parse(fs.readFileSync(path.join(tmp, 'dist/events', id+'.json'), 'utf8'));
    assert.equal(saved.schema_org.startDate, date);
    assert.equal(saved.schema_org.endDate, undefined);
    for (const lang of ['', 'en']) {
      const html = fs.readFileSync(path.join(tmp, 'dist', lang, 'events', id+'.html'), 'utf8');
      assert.match(html, new RegExp(`"startDate"\\s*:\\s*"${date}"`), `${lang || 'ar'} schema`);
    }
    const cached = compact.find(row => row.id === id);
    assert.equal(cached.public_calendar_start_date, date);
    assert.deepEqual(Array.from(context.eventLiveCalendarBoundaries(cached, browserInstant)), expected);
  }
  for (const i of [3, 4, 8]) {
    const saved = JSON.parse(fs.readFileSync(path.join(tmp, 'dist/events', data[i].id+'.json'), 'utf8'));
    assert.equal(saved.schema_org.startDate, undefined, 'explicitly unverified date remains unproved');
  }
  for (const {kind,event} of historical) {
    const saved = JSON.parse(fs.readFileSync(path.join(tmp, 'dist/events', event.id+'.json'), 'utf8'));
    assert.equal(saved.schema_org.startDate, kind === 'ledger-matched' ? '2026-11-01' : undefined, kind);
    assert.equal(saved.schema_org.endDate, undefined, kind);
    const detail = fs.readFileSync(path.join(tmp, 'dist/events', event.id+'.html'), 'utf8');
    assert.equal(detail.includes(`href="./${event.id}.ics"`), kind === 'ledger-matched', kind);
    const file = path.join(tmp, 'dist/events', event.id+'.ics');
    const calendar = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    assert.deepEqual(calendarBoundaries(calendar, event.id), kind === 'ledger-matched' ? ['DTSTART;VALUE=DATE:20261101'] : [], kind);
    assert.deepEqual(calendarBoundaries(ics, event.id), [], 'ended records stay out of aggregate ICS');
  }
  const location = (id) => ics.split('BEGIN:VEVENT').find(item => item.includes(`UID:${id}@eventme.live`))
    ?.split(/\r?\n/).find(line => line.startsWith('LOCATION:'));
  assert.deepEqual(calendarBoundaries(ics, uqu.id), ['DTSTART;VALUE=DATE:20270131']);
  assert.equal(location(uqu.id), undefined, 'real online UQU event cannot emit a travel location');
  assert.deepEqual(calendarBoundaries(ics, rff.id), ['DTSTART;VALUE=DATE:20270125', 'DTEND;VALUE=DATE:20270128']);
  assert.match(location(rff.id) || '', /^LOCATION:.+/, 'real in-person RFF retains its location');
  assert.equal(context.eventLiveCalendarLocation({ attendance_mode: 'online', city: 'Saudi Arabia' }), '');
  assert.equal(context.eventLiveCalendarLocation({ attendance_mode: 'unknown', city: 'Riyadh', venue: 'Stale location' }), '');
  assert.equal(context.eventLiveCalendarLocation({ attendance_mode: 'in_person', city: 'Riyadh', venue: 'On-site control' }), 'On-site control - Riyadh');
  assert.equal(location(data[9].id), undefined, 'unresolved attendance cannot expose stale venue');
  assert.match(location(data[6].id) || '', /^LOCATION:.+/, 'confirmed physical control retains location');
  console.log(`CALENDAR_TIME_PRECISION_OK fixtures=${fixtures.length} calendar_surfaces=${fixtures.length * 5} detail_links=${fixtures.length}`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
