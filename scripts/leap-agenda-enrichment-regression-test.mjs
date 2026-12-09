import assert from 'node:assert/strict';
import { assertLeapAgendaEvidence, canonicalLeapSessionUrl, parseLeapAgendaHtml } from './leap-agenda-utils.mjs';

function box({ title, start, end, room = '', track = '', speaker = '', url = '' }) {
  return `<div class="agenda-box">
    <div class="location-row"><ul>${room ? `<li><img src="map-pin.png"> ${room}</li>` : ''}<li><img src="clock.png"> date</li></ul></div>
    <h3><a href="${url || `https://onegiantleap.com/session/${title.toLowerCase().replace(/\s+/g, '-')}?utm_source=test`}">${title}</a></h3>
    <div class="tag-row"><ul><li>${track}</li></ul></div>
    <div class="agenda-team-row">${speaker ? `<div class="agenda-speaker"><div class="label"><span>${speaker}</span></div></div>` : ''}</div>
    <div class="button-row"><script type="application/ld+json">${JSON.stringify({ '@type': 'Event', name: title, startDate: start, endDate: end })}</script></div>
  </div>`;
}

const html = [
  box({ title: 'Stale April Session', start: '2026-04-13T12:00:00+02:00', end: '2026-04-13T12:30:00+02:00' }),
  box({ title: 'Welcome to LEAP', start: '2026-08-31T12:00:00+02:00', end: '2026-08-31T12:20:00+02:00', room: 'Leap Connect Hall 4', track: 'Opening Remarks', speaker: 'Aisha Example' }),
  box({ title: 'AI at Scale', start: '2026-09-01T14:00:00+02:00', end: '2026-09-01T14:45:00+02:00', room: 'DeepFest - Hall 5', track: 'Panel', speaker: 'Speaker One' }),
  box({ title: 'AI at Scale copy', start: '2026-09-01T14:00:00+02:00', end: '2026-09-01T14:45:00+02:00', room: 'DeepFest - Hall 5', track: 'Panel', speaker: 'Speaker One' }),
  box({ title: 'Zero Duration', start: '2026-09-02T15:00:00+02:00', end: '2026-09-02T15:00:00+02:00' }),
  box({ title: 'Closing Session', start: '2026-09-03T18:00:00+02:00', end: '2026-09-03T18:30:00+02:00', room: 'Main Stage', track: 'Closing Remarks' })
].join('\n');

const sessions = parseLeapAgendaHtml(html);
assert.equal(sessions.length, 3, 'only complete sessions inside the official LEAP 2026 window may be retained');
assert.equal(sessions[0].starts_at, '2026-08-31T12:00:00+03:00', 'published wall-clock time must be interpreted in Asia/Riyadh');
assert.equal(sessions[0].room, 'LEAP Connect - Hall 4');
assert.equal(sessions[0].track, 'Opening Remarks');
assert.equal(sessions[0].speaker, 'Aisha Example');
assert.equal(sessions[0].source_url, 'https://onegiantleap.com/session/welcome-to-leap');
assert.ok(sessions.every((session) => session.session_type === 'official-program-session'));
assert.ok(!sessions.some((session) => session.title.includes('April') || session.title.includes('Zero') || session.title.endsWith(' copy')));

console.log(`LEAP_AGENDA_ENRICHMENT_OK sessions=${sessions.length} stale_rejected=1 invalid_rejected=1 duplicate_rejected=1`);

// Official Drupal agenda headings may switch from absolute URLs to relative
// paths. Preserve the actual source path and do not infer a path from a title.
const base = 'https://onegiantleap.com/session/';
const accepted = [
  ['/session/relative-one?utm_medium=fixture#schedule', base + 'relative-one'],
  ['session/relative-two', base + 'relative-two'],
  ['//onegiantleap.com/session/protocol-relative', base + 'protocol-relative'],
  [base + 'absolute-3?utm_source=fixture', base + 'absolute-3']
];
for (const [href, expected] of accepted) assert.equal(canonicalLeapSessionUrl(href), expected);
const rejected = ['', '#schedule', '/our-2026-agenda', '/session/', '/session/abc/extra',
  '/session/%2Fabc', 'http://onegiantleap.com/session/unsafe', 'https://other.example/session/abc',
  'https://onegiantleap.com.evil.example/session/abc', '//other.example/session/abc',
  'https://onegiantleap.com:8443/session/abc', 'https://user@onegiantleap.com/session/abc',
  'javascript:alert(1)', '&#9999999999;'];
for (const href of rejected) assert.equal(canonicalLeapSessionUrl(href), '', href || '(empty)');

const fixture = (title, url) => box({
  title, url, start: '2026-09-01T10:00:00+03:00', end: '2026-09-01T10:20:00+03:00'
});
const relative = parseLeapAgendaHtml(accepted.map(([href], i) => fixture('Relative fixture ' + i, href)).join('\n'));
assert.equal(relative.length, accepted.length);
assert.deepEqual(relative.map((session) => session.source_url), accepted.map(([, expected]) => expected));
assert.doesNotThrow(() => assertLeapAgendaEvidence(relative));
const invalid = parseLeapAgendaHtml(fixture('Invalid evidence', '/not-a-session'));
const missing = parseLeapAgendaHtml(fixture('Missing evidence', '/session/placeholder').replace(/<a href="[^"]+">/, '<a>'));
assert.equal(invalid.length, 1);
assert.equal(missing.length, 1);
for (const session of [...invalid, ...missing]) assert.equal(Object.hasOwn(session, 'source_url'), false, 'no fabricated source URL');
for (const broken of [...invalid, ...missing]) {
  assert.throws(() => assertLeapAgendaEvidence([...relative, broken]), /LEAP_AGENDA_EVIDENCE_HOLD 1\/5/);
}
assert.throws(() => assertLeapAgendaEvidence(relative.slice(0, 2)), /only 2 valid sessions/);
console.log(`LEAP_RELATIVE_EVIDENCE_OK accepted=${accepted.length} rejected=${rejected.length} missing_held=1 invalid_held=1`);
