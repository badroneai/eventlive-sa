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

export function translateFixedLine(value, language) {
  if (language !== 'en' && language !== 'ar') return null;
  const text = normalize(String(value ?? ''));
  const [from, to] = language === 'en' ? [0, 1] : [1, 0];
  const label = labels.find(pair => text === pair[from] || text.startsWith(pair[from] + ':'));
  if (label && text === label[from]) return label[to];
  const body = label ? text.slice(label[from].length + 1).trim() : text;
  if (label?.[0] === 'رابط المصدر' && /^https?:\/\/[^\s]+$/iu.test(body)) return label[to] + ': ' + body;
  if (label?.[0] === 'الفعالية' && body) return label[to] + ': ' + body;
  const parts = body.split(language === 'en' ? ' إلى ' : ' to ');
  if (parts.length > 2) return null;
  const result = parts.map(part => point(part, language));
  if (result.every(Boolean)) {
    return (label ? label[to] + ': ' : '') + result.join(language === 'en' ? ' to ' : ' إلى ');
  }
  return null;
}

// Keep the entire source string when automated output cannot be trusted to
// preserve an Arabic name. Verified spellings require explicit source review.
export const hasProtectedArabicName = (value) => /(?<!\p{L})(?:[وفبكل])?(?:ابن|أبو|ابو|آل)\s+[\p{Script=Arabic}\p{M}]+/u
  .test(String(value).replace(/[\u0640\u064b-\u065f\u0670]/gu, ''));
export function fixedLineCacheText(source, candidate, language, method) {
  return translateFixedLine(source, language) ?? (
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
