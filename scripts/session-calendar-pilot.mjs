// Narrow, sourced pilot on two published recurrence schedules reviewed 2026-12-09.
// No general assumption that every detailed row is an independently bookable session.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const PILOTS = {
  'event-qissa-bi-qissa-swap-a-story': {
    source: 'https://www.experiencealula.com/en/whats-on/events/qissa-bi-qissa',
    first: '2026-09-24', last: '2026-12-31', weekdays: [4],
    clocks: { en: ['17:00:00', '18:00:00'], ar: ['18:30:00', '19:30:00'] },
    title: 'قصة بقصة | Qissa bi Qissa', venue: 'مساحة هُنا، البلدة القديمة في العلا | Huna Space, AlUla Old Town'
  },
  'event-hegra-childrens-tour': {
    source: 'https://www.experiencealula.com/en/whats-on/hegra-childrens-tour',
    first: '2026-11-27', last: '2027-01-16', weekdays: [5, 6],
    clocks: { en: ['09:00:00', '10:30:00'], ar: ['11:00:00', '12:30:00'] },
    title: 'جولة الأطفال في الحِجر | Hegra Children’s Tour', venue: 'مركز زوّار الحِجر | Hegra Visitor Centre'
  }
};

export function sessionCalendarInfo(event, session) {
  const p = Object.hasOwn(PILOTS, event?.id) ? PILOTS[event.id] : null;
  if (!p || event.source_url !== p.source || session?.source_url !== p.source ||
      session.session_type !== 'official-program-session' || session.inferred === true ||
      session.source === 'event-start-end' || typeof session.id !== 'string' ||
      !Array.isArray(event.sessions) || event.sessions.filter(s => s.id === session.id).length !== 1)
    return null;
  const prefix = event.id + '-';
  if (!session.id.startsWith(prefix)) return null;
  const match = /^(\d{4}-\d{2}-\d{2})-(en|ar)$/.exec(session.id.slice(prefix.length));
  if (!match) return null;
  const [, day, lang] = match;
  const date = new Date(day + 'T00:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== day ||
      day < p.first || day > p.last || !p.weekdays.includes(date.getUTCDay())) return null;
  const [begin, finish] = p.clocks[lang];
  const start = day + 'T' + begin + '+03:00';
  const end = day + 'T' + finish + '+03:00';
  if (session.starts_at !== start || session.ends_at !== end) return null;
  const first = Date.parse(event.starts_at), last = Date.parse(event.ends_at);
  if (!Number.isFinite(first) || !Number.isFinite(last) || Date.parse(start) < first || Date.parse(end) > last)
    return null;
  const key = crypto.createHash('sha256').update(JSON.stringify([event.id, session.id])).digest('hex');
  return { key, start, end, lang, eventId: event.id, sessionId: session.id,
    summary: p.title + (lang === 'en' ? ' — الإنجليزية / English' : ' — العربية / Arabic'),
    venue: p.venue, source: p.source };
}

function text(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n')
    .replace(/,/g, '\\,').replace(/;/g, '\\;');
}
function instant(value) {
  return new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}
// RFC 5545 §3.1: content lines use CRLF and should be folded at <=75 octets.
// Count bytes (not JS UTF-16 code units) and never split a Unicode code point.
function fold(line) {
  const rows = [];
  let part = '';
  for (const char of line) {
    if (Buffer.byteLength(part + char, 'utf8') > 75) { rows.push(part); part = ' '; }
    part += char;
  }
  rows.push(part);
  return rows.join('\r\n');
}

export function sessionCalendarText(info, buildAt, canonical) {
  // Use one bilingual, stable occurrence calendar. No availability claim or booking action.
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//EventLive//Session calendar//AR',
    'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    'UID:session-' + info.key + '@eventme.live', 'DTSTAMP:' + instant(buildAt),
    'DTSTART:' + instant(info.start), 'DTEND:' + instant(info.end),
    'SUMMARY:' + text(info.summary), 'LOCATION:' + text(info.venue),
    'DESCRIPTION:' + text('إضافة الموعد للتقويم فقط وليست حجزًا. تأكد من المصدر الرسمي. / Calendar reminder only, not a booking. Check the official source.\n' + info.source),
    'URL:' + canonical, 'END:VEVENT', 'END:VCALENDAR'];
  return lines.map(fold).join('\r\n') + '\r\n';
}

// Generated output only: reconcile all pilot files on each build, independent
// of incremental detail-page reuse. Never remove other files or parent calendars.
export function writeSessionCalendarFolder(folder, events, buildAt, canonicalFor) {
  const expected = new Map();
  for (const event of events) for (const [index, session] of (event.sessions || []).entries()) {
    const info = sessionCalendarInfo(event, session);
    if (!info) continue;
    expected.set(info.key + '.ics', sessionCalendarText(info, buildAt, canonicalFor(event, session, index)));
  }
  fs.mkdirSync(folder, { recursive: true });
  for (const [name, value] of expected) {
    const file = path.join(folder, name);
    if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== value) fs.writeFileSync(file, value);
  }
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    if (entry.isFile() && /^[a-f0-9]{64}\.ics$/.test(entry.name) && !expected.has(entry.name))
      fs.unlinkSync(path.join(folder, entry.name));
  }
  return expected.size;
}
