// Translate only the EventLive-owned labels and exact date/time grammar.
// Any unmatched name or prose is left to its existing policy, not guessed here.
const labels = [
  ['الموعد', 'Date'], ['التاريخ', 'Date'], ['النافذة الزمنية', 'Time window'],
  ['النافذة الزمنية المعلنة', 'Announced time window'],
  ['الوقت', 'Time'], ['المصدر', 'Source'], ['المنظم', 'Organizer'],
  ['رابط المصدر', 'Source link'], ['الفعالية', 'Event'], ['الموقع', 'Venue'], ['المدينة', 'City'], ['التسجيل والدخول', 'Registration and admission']
];
const arMonths = 'يناير فبراير مارس أبريل مايو يونيو يوليو أغسطس سبتمبر أكتوبر نوفمبر ديسمبر'.split(' ');
const enMonths = 'January February March April May June July August September October November December'.split(' ');
const normalize = (s) => s.replace(/[٠-٩۰-۹]/gu, (d) => String(d.codePointAt(0) % 16))
  .replace(/[\u200e\u200f\u061c]/gu, '').trim();
const arPoint = new RegExp(`^(\\d{1,2}) (${arMonths.join('|')}) (\\d{4})(?: في (\\d{1,2}):(\\d{2})(?: ([صم]))?)?$`, 'u');
const enPoint = new RegExp(`^(\\d{1,2}) (${enMonths.join('|')}) (\\d{4})(?: at (\\d{1,2}):(\\d{2})(?: (AM|PM))?)?$`, 'iu');

export function hasMalformedClock(value) {
  // Do not match URL syntax or timezone offsets; the final clock bound anyway
  // handles embedded bad text such as "2026:00" as well as "207:00".
  return [...normalize(String(value)).matchAll(/(?<![\d+\-])([0-9]+):([0-9]{2})(?!\d)/gu)]
    .some(([, h, m]) => Number(h) > 23 || Number(m) > 59);
}

function point(value, direction) {
  const isEn = direction === 'en';
  const months = isEn ? arMonths : enMonths;
  const match = value.match(isEn ? arPoint : enPoint);
  if (!match) return null;
  const [, day, month, year, h, m, meridiem] = match;
  const index = months.findIndex(name => name.toLowerCase() === month.toLowerCase());
  const date = new Date(Date.UTC(Number(year), index, Number(day)));
  if (date.getUTCFullYear() !== Number(year) || date.getUTCMonth() !== index || date.getUTCDate() !== Number(day)) return null;
  const dateText = `${Number(day)} ${(isEn ? enMonths : arMonths)[index]} ${year}`;
  if (h === undefined) return dateText;
  let hour = Number(h);
  if (Number(m) > 59 || hour > 23 || (meridiem && (hour < 1 || hour > 12))) return null;
  if (meridiem) hour = hour % 12 + (/^(م|PM)$/iu.test(meridiem) ? 12 : 0);
  return `${dateText}${isEn ? ' at ' : ' في '}${String(hour).padStart(2, '0')}:${m}`;
}

const dateLabels = new Set(['الموعد', 'التاريخ', 'النافذة الزمنية', 'النافذة الزمنية المعلنة', 'الوقت']);
const labelsForValue = [...labels].sort((a, b) => Math.max(b[0].length, b[1].length) - Math.max(a[0].length, a[1].length));

function splitLabel(value) {
  const text = String(value ?? '').trim();
  const colon = text.indexOf(':');
  const rawPrefix = (colon < 0 ? text : text.slice(0, colon)).trim().toLowerCase();
  const prefix = rawPrefix === 'المكان' ? 'الموقع' : rawPrefix;
  const pair = labelsForValue.find(([ar, en]) => prefix === ar || prefix === en.toLowerCase());
  return pair ? { pair, body: colon < 0 ? null : text.slice(colon + 1).trim() } : null;
}

export function translateFixedLine(value, language, reviewedValue = () => null) {
  if (language !== 'en' && language !== 'ar') return null;
  const label = splitLabel(value);
  const target = language === 'en' ? 1 : 0;
  const prefix = label?.pair[target];
  if (label && label.body === null) return prefix;
  if (label && !label.body) return prefix + ':';
  const sourceBody = label?.body ?? String(value ?? '').trim();
  // The label, not the unreviewed proper name or URL, is owned by the UI.
  if (label && !dateLabels.has(label.pair[0])) {
    const reviewed = label.pair[0] === 'رابط المصدر' ? null : reviewedValue(sourceBody, label.pair);
    return prefix + ': ' + (reviewed || sourceBody);
  }
  const body = normalize(sourceBody);
  const parts = body.split(language === 'en' ? ' إلى ' : ' to ');
  if (parts.length <= 2) {
    const result = parts.map(part => point(part, language));
    if (result.every(Boolean)) {
      return (prefix ? prefix + ': ' : '') + result.join(language === 'en' ? ' to ' : ' إلى ');
    }
  }
  // Do not send a fixed label to MT just because its date is not parseable.
  // Keep the ENTIRE remainder; never emit a half-translated range.
  return label ? prefix + ': ' + sourceBody : null;
}

// The synthetic corruption was a range, not arbitrary prose: at least one
// side must be an entire calendar endpoint. Plain prose such as “a course
// starts 7 January 2027 to improve its reach” cannot pass that boundary.
export function isMalformedFixedRange(value, language) {
  if (language !== 'ar' && language !== 'en') return false;
  if (splitLabel(value)) return false; // handled atomically by translateFixedLine
  const enSource = language === 'ar';
  const parts = normalize(String(value ?? '')).split(enSource ? /\s+to\s+/iu : /\s+إلى\s+/u);
  if (parts.length !== 2 || !parts[0] || !parts[1]) return false;
  const [first, last] = parts;
  if (enSource && /^(?:improve|help|support|ensure|learn|explore|build|develop|enable|register|attend|apply|join|start|finish)\b/iu.test(last)) return false;
  const shape = enSource ? enPoint : arPoint;
  return (shape.test(first) || shape.test(last)) &&
    !(point(first, language) && point(last, language));
}

// Keep the entire source string when automated output cannot be trusted to
// preserve an Arabic name. Verified spellings require explicit source review.
export const hasProtectedArabicName = (value) => /(?<!\p{L})(?:[وفبكل])?(?:ابن|أبو|ابو|آل)\s+[\p{Script=Arabic}\p{M}]+/u
  .test(String(value).replace(/[\u0640\u064b-\u065f\u0670]/gu, ''));
export function fixedLineCacheText(source, candidate, language, method) {
  const candidateLine = isReviewedTitleMethod(method) ? splitLabel(candidate) : null;
  if (isMalformedFixedRange(source, language) && !isReviewedTitleMethod(method)) return null;
  return translateFixedLine(source, language, (_value, pair) =>
    candidateLine?.pair === pair ? candidateLine.body : null) ?? (
    hasMalformedClock(candidate) || (language === 'en' && hasProtectedArabicName(source) &&
    !['primary-source-factual-review', 'primary-source-name-review'].includes(method)) ? null : candidate);
}
export const isReviewedTitleMethod = (method) =>
  ['primary-source-factual-review', 'primary-source-name-review'].includes(method);

export function reviewedTitleMap(entries, normalizeContent) {
  const map = new Map();
  for (const entry of Object.values(entries || {})) {
    if (entry?.source && entry?.text && entry.source_lang === 'ar' &&
        entry.target_lang === 'en' && isReviewedTitleMethod(entry.method)) {
      map.set(normalizeContent(entry.source), normalizeContent(entry.text));
    }
  }
  return map;
}

// Legacy EN→AR place entries can have an Arabic UI prefix glued to the
// official English value. Recover only the exact, explicitly reviewed
// AR value; never add these aliases to the generic prose/title dictionary.
export function reviewedReversePlaces(entries, normalizeContent) {
  const aliases = new Map();
  for (const entry of Object.values(entries || {})) {
    if (entry?.source_lang !== 'en' || entry.target_lang !== 'ar' || !isReviewedTitleMethod(entry.method)) continue;
    const source = splitLabel(normalizeContent(entry.source));
    if (!source?.body || !['الموقع', 'المنظم'].includes(source.pair[0]) || hasMalformedClock(source.body)) continue;
    const target = normalizeContent(entry.text);
    const targetLine = splitLabel(target);
    if (targetLine && targetLine.pair !== source.pair) continue;
    const value = targetLine?.body ?? target;
    if (!value || !/\p{Script=Arabic}/u.test(value)) continue;
    const key = source.pair[1] + ':' + value;
    const previous = aliases.get(key);
    aliases.set(key, previous === undefined || previous === source.body ? source.body : null);
  }
  return (value, label) => {
    const normalized = normalizeContent(value);
    const line = splitLabel(normalized);
    if (line && line.pair[1] !== label) return null;
    return aliases.get(label + ':' + (line?.body ?? normalized)) ?? null;
  };
}

// Index only explicitly reviewed, independent value translations. A generic
// cache hit or successful Argos output is not provenance for an entity.
export function reviewedFixedValues(entries, normalizeContent) {
  const map = new Map();
  for (const entry of Object.values(entries || {})) {
    if (!entry?.source || !entry?.text || !isReviewedTitleMethod(entry.method)) continue;
    const source = normalizeContent(entry.source), text = normalizeContent(entry.text);
    if (source && text && !splitLabel(source) && !hasMalformedClock(text)) {
      map.set(entry.target_lang + ':' + source, text);
    }
  }
  return (value, language) => map.get(language + ':' + normalizeContent(value)) ?? null;
}
