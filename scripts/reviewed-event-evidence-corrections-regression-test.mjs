// Local-only: tests the immutable catalog fixture on exact source identities.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { applyReviewedEventEvidenceCorrection, suppressSourceAttendanceConflict, suppressDefaultedScheduleClock } from './reviewed-event-evidence-corrections.mjs';

const { events } = JSON.parse(fs.readFileSync(new URL('../data/events_catalog.json', import.meta.url), 'utf8'));
const uqu = events.find(x => x.source_url === 'https://uqu.edu.sa/App/Events/41485');
const rff = events.find(x => x.id === 'event-real-estate-future-forum');
assert.ok(uqu && rff);
const preserved = structuredClone([uqu, rff]);
const input = { ...uqu, maps_url: 'https://maps.example.invalid/place', directions_url: 'https://directions.example.invalid/' };
const a = applyReviewedEventEvidenceCorrection(input), b = applyReviewedEventEvidenceCorrection(rff);
assert.deepEqual([uqu, rff], preserved);
assert.equal(input.maps_url, 'https://maps.example.invalid/place');
assert.equal(a.date_precision, 'explicit-start-only');
assert.equal(a.time_precision, 'date-only');
assert.equal(a.starts_at, '2027-01-31T00:00:00+03:00');
assert.equal(a.ends_at, a.starts_at);
assert.equal(a.attendance_mode, 'online');
for (const k of ['city', 'venue', 'venue_address']) assert.equal(a[k], '');
for (const k of ['maps_url', 'directions_url']) assert.equal(a[k], undefined);
for (const k of ['city', 'venue']) assert.equal(a.program_outline.faqs[k], undefined);
assert.equal(b.time_precision, 'date-only');
assert.equal(b.starts_at.slice(0, 10), '2027-01-25');
assert.equal(b.ends_at.slice(0, 10), '2027-01-27');
assert.equal(b.venue, rff.venue);
assert.equal(b.reviewed_source_evidence.url, 'https://www.therff.com/ar/registration-rff2027');
assert.equal(a.reviewed_source_evidence.url, uqu.source_url);
assert.equal(a.reviewed_source_evidence.checked_on, '2026-12-22');
for (const [before, after] of [[uqu, a], [rff, b]]) {
  for (const k of ['id', 'slug', 'source_url', 'evidence_url', 'source_file', 'description']) assert.equal(after[k], before[k]);
  assert.equal(after.program_outline.official_description, before.program_outline.official_description);
  assert.equal(after.program_outline.duration_text, undefined);
  assert.doesNotMatch(JSON.stringify([after.highlights, after.program_outline.features]), /(?:١٢:١١|٠٩:٠٠|٠٦:٠٠|12:11|09:00|18:00)/);
  assert.equal(applyReviewedEventEvidenceCorrection(after), after);
  for (const [field, value] of [
    ['id', 'event-lookalike'],
    ['slug', 'copied-slug'],
    ['source_url', 'https://example.invalid/'],
    ['evidence_url', 'https://example.invalid/official'],
    ['source_confidence', 'untrusted'],
    ['source_label', 'Unverified observer'],
    ['time_precision', 'exact'],
    ['starts_at', '2027-01-24T12:00:00+03:00']
  ]) {
    const mismatch = { ...before, [field]: value };
    assert.equal(applyReviewedEventEvidenceCorrection(mismatch), mismatch, field);
  }
}
console.log('PASS reviewed corrections: two exact identities, 16 negative identity/evidence checks, no raw edits');

const attributed = (text, patch = {}) => ({
  ...uqu, description: text, summary: text, maps_url: 'https://example.invalid/map',
  program_outline: { ...uqu.program_outline, official_description: text }, ...patch
});
for (const text of ['تُقدّم الدورة عن بُعد.', 'طريقة الحضور: عن بُعد.', 'The workshop will be held online.']) {
  const input = attributed(text);
  const output = suppressSourceAttendanceConflict(input);
  assert.equal(output.attendance_mode, 'unknown');
  assert.equal(output.venue, '');
  assert.equal(output.city, '');
  assert.equal(output.maps_url, undefined);
  assert.equal(output.starts_at, input.starts_at);
  assert.equal(input.attendance_mode, 'in-person');
}
for (const input of [
  attributed('الدورة عن العمل عن بُعد.'),
  attributed('لا تقام الدورة عن بُعد.'),
  attributed('التسجيل متاح عبر الإنترنت.'),
  attributed('The workshop discusses remote work.'),
  attributed('Hybrid event: in-person or online.'),
  attributed('The workshop will be held online.', { attendance_mode: 'hybrid' }),
  attributed('The workshop will be held online.', { summary: 'Other text', description: 'Other prose' }),
  attributed('The workshop will be held online.', { source_confidence: 'untrusted' }),
  attributed('The workshop will be held online.', { source_url: 'https://another.invalid' })
]) assert.equal(suppressSourceAttendanceConflict(input), input);
assert.equal(applyReviewedEventEvidenceCorrection(suppressSourceAttendanceConflict(attributed('تُقدّم الدورة عن بُعد.'))).attendance_mode, 'online');
console.log('PASS scoped source-owned conflict: 3 positive, 9 negatives; reviewed case wins');

const keepSessions = [{ starts_at: '2027-01-25T14:30:00+03:00', source_url: 'https://example.invalid/official-session' }];
const sampleRff = {
  ...rff, sessions: keepSessions,
  highlights: [...rff.highlights, 'الموعد: 25–27 يناير', 'المصدر: نشرت الصفحة 10:30 لمجرد الإشارة'],
  program_outline: { ...rff.program_outline, official_description: 'The organizer independently confirms a session at 14:30.' }
};
const projectedRff = suppressDefaultedScheduleClock(sampleRff);
assert.equal(projectedRff.starts_at, sampleRff.starts_at);
assert.equal(projectedRff.ends_at, sampleRff.ends_at);
assert.equal(projectedRff.sessions, keepSessions);
assert.equal(projectedRff.program_outline.official_description, sampleRff.program_outline.official_description);
assert.equal(projectedRff.program_outline.duration_text, undefined);
assert.ok(sampleRff.program_outline.duration_text);
assert.ok(projectedRff.highlights.includes('الموعد: 25–27 يناير'));
assert.ok(projectedRff.highlights.includes('المصدر: نشرت الصفحة 10:30 لمجرد الإشارة'));
assert.ok(!projectedRff.highlights.some(line => line.includes('٠٩:٠٠')));
assert.ok(!projectedRff.program_outline.features.some(line => line.includes('٠٩:٠٠')));
assert.equal(suppressDefaultedScheduleClock(projectedRff), projectedRff);
for (const input of [
  { ...sampleRff, time_precision: 'exact' },
  { ...sampleRff, time_precision: 'date-only' },
  { ...sampleRff, program_outline: { ...sampleRff.program_outline, source_method: 'organizer' } }
]) assert.equal(suppressDefaultedScheduleClock(input), input);
const englishClock = { ...sampleRff, highlights: ['Time window: 09:00–18:00', 'Date: 25 January'] };
assert.deepEqual(suppressDefaultedScheduleClock(englishClock).highlights, ['Date: 25 January']);
console.log('PASS generated defaulted clocks removed; no loss of confirmed dates, sourced prose, provenance or sessions');

// Synthetic fixtures reproducing the metadata shapes of the two named sources.
for (const [title, method] of [['Saudi Music Hub', 'approved-source-row'], ['Dirayah', 'official-calendar-html']]) {
  const sample = { ...sampleRff, title, program_outline: { ...sampleRff.program_outline, source_method: method } };
  const output = suppressDefaultedScheduleClock(sample);
  assert.equal(output.program_outline.duration_text, undefined);
  assert.ok(!output.program_outline.features.some(x => x.includes('٠٩:٠٠')));
  assert.equal(output.program_outline.official_description, sample.program_outline.official_description);
  assert.equal(output.sessions, keepSessions);
}
const loc = { attendance_mode: 'in-person', city: 'Online', venue: 'Private event hall', maps_url: 'https://map.example.invalid/' };
const fixedLoc = suppressSourceAttendanceConflict(loc);
assert.equal(fixedLoc.attendance_mode, 'unknown');
assert.equal(fixedLoc.city, '');
assert.equal(fixedLoc.venue, '');
assert.equal(fixedLoc.maps_url, undefined);
for (const input of [
  { ...loc, venue: '', venue_address: '' },
  { ...loc, venue: 'Online' },
  { ...loc, venue: 'Unknown' },
  { ...loc, attendance_mode: 'hybrid' }
]) assert.equal(suppressSourceAttendanceConflict(input), input);
console.log('PASS additional provenance and contradictory structured location; no inference from Online alone');

const officialWindow = rff.program_outline.duration_text;
for (const method of ['official-next-data', 'official-page-html-jsonld', 'official-page-html']) {
  const source = {
    ...sampleRff,
    highlights: [`الموعد الرسمي: ${officialWindow}`, 'الموعد الرسمي: ٢٥ يناير الساعة ١٤:٣٠'],
    program_outline: { ...sampleRff.program_outline, source_method: method, features: [`النافذة الزمنية: ${officialWindow}`, 'المصدر: الساعة ١٤:٣٠'] }
  };
  const projected = suppressDefaultedScheduleClock(source);
  assert.deepEqual(projected.highlights, ['الموعد الرسمي: ٢٥ يناير الساعة ١٤:٣٠']);
  assert.deepEqual(projected.program_outline.features, ['المصدر: الساعة ١٤:٣٠']);
  assert.equal(projected.program_outline.duration_text, undefined);
  assert.equal(projected.sessions, keepSessions);
  assert.equal(projected.program_outline.official_description, source.program_outline.official_description);
}
for (const source_method of ['official-html', 'primary-source-review']) {
  const untouched = { ...sampleRff, program_outline: { ...sampleRff.program_outline, source_method } };
  assert.equal(suppressDefaultedScheduleClock(untouched), untouched);
}
console.log('PASS three known enrichment methods: exact Riyadh window only; unknown and manually reviewed methods unchanged');

const ithra = events.find(x => x.id === 'event-the-art-of-public-speaking');
const tuwaiq = events.find(x => x.id === 'event-معسكر-الذكاء-الاصطناعي-للقادة');
assert.ok(ithra && tuwaiq);
for (const verifiedConflict of [ithra, tuwaiq]) {
  const output = suppressSourceAttendanceConflict(verifiedConflict);
  assert.equal(output.attendance_mode, 'unknown');
  assert.equal(output.city, '');
  assert.equal(output.venue, '');
  assert.equal(output.venue_address, '');
  assert.equal(output.maps_url, undefined);
  assert.equal(output.description, verifiedConflict.description);
  assert.equal(verifiedConflict.attendance_mode, 'in-person');
}
for (const input of [
  { ...ithra, venue: 'Ithra - Virtual Reality Lab', venue_address: 'Ithra - Virtual Reality Lab' },
  { ...ithra, venue: 'Unrelated Name - Virtual', venue_address: 'Unrelated Name - Virtual' },
  { ...ithra, attendance_mode: 'hybrid' },
  { ...ithra, source_confidence: 'untrusted' },
  { ...tuwaiq, program_outline: { ...tuwaiq.program_outline, source_url: 'https://tuwaiq.edu.sa/api/GetInitiativePublishBySlug/Unrelated' } }
]) assert.equal(suppressSourceAttendanceConflict(input), input);
console.log('PASS two exact historical conflict rows, five VR/hybrid/misattribution negatives; neither row asserted online');
