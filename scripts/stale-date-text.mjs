// A source page sometimes keeps last season's wording in its meta description
// while its summary already gives the new dates. When one field of a record names
// only months outside the event window and another field of the same record names
// a month inside it, the outside text is replaced by the consistent one.
const MONTHS = [
  ['January', 'يناير'], ['February', 'فبراير'], ['March', 'مارس'], ['April', 'أبريل'], ['May', 'مايو'], ['June', 'يونيو'],
  ['July', 'يوليو'], ['August', 'أغسطس'], ['September', 'سبتمبر'], ['October', 'أكتوبر'], ['November', 'نوفمبر'], ['December', 'ديسمبر']
];
// A month counts only beside a day number, so «may» or «march» as words do not.
const PATTERNS = MONTHS.map(([en, ar]) => new RegExp(`\\b${en}\\s+\\d{1,2}(?!\\d)|\\d{1,2}\\s+(?:${en}\\b|${ar})`));

const monthsNamed = (text) => PATTERNS.flatMap((pattern, month) => pattern.test(String(text || '')) ? [month] : []);
const riyadhMonth = (ms) => new Date(ms + 3 * 3600000);

function windowMonths(event) {
  const start = Date.parse(event.starts_at), end = Date.parse(event.ends_at || event.starts_at);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  const months = new Set();
  const last = riyadhMonth(end);
  for (let day = riyadhMonth(start); day <= last && months.size < 12; day = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth() + 1, 1))) months.add(day.getUTCMonth());
  months.add(last.getUTCMonth());
  return months;
}

export function dropStaleDateText(event) {
  const months = windowMonths(event);
  if (!months) return event;
  const inside = (text) => monthsNamed(text).some((month) => months.has(month));
  const outside = (text) => monthsNamed(text).length > 0 && !inside(text);
  const good = [event.summary, event.description, event.rich_summary].find(inside);
  if (!good) return event;
  const fix = (record, keys) => {
    const next = { ...record };
    for (const key of keys) if (outside(next[key])) next[key] = good;
    return next;
  };
  const next = fix(event, ['summary', 'description', 'rich_summary']);
  if (event.program_outline) next.program_outline = fix(event.program_outline, ['official_description']);
  return next;
}
