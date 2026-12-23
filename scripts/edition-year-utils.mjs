// Which four-digit numbers in a slug or title are the EVENT's year?
//
// A title may carry any year it likes: "Mapping the Arts in KSA (1940-2000)", "Vision 2030",
// "since 1932". Reading the first or last such number as the event's year stopped the daily
// update (2026-12-23, runs #462). A year is read as the publisher's own statement of the edition
// only when a month name sits right before it ("july-2026", "april2026", "يوليو-2026").

const MONTHS = new Set((
  'january february march april may june july august september october november december '
  + 'jan feb mar apr jun jul aug sep sept oct nov dec '
  + 'يناير فبراير مارس أبريل ابريل مايو يونيو يوليو أغسطس اغسطس سبتمبر أكتوبر اكتوبر نوفمبر ديسمبر'
).split(' '));
const NOT_AN_EDITION = new Set(['vision', 'رؤية', 'since', 'منذ']);
const YEAR = /^20\d{2}$/;

function words(value = '') {
  let text = String(value || '');
  if (/^https?:\/\//i.test(text)) text = text.replace(/^https?:\/\/[^/]*/i, '').split(/[?#]/)[0];
  try { text = decodeURIComponent(text); } catch { /* keep the raw text */ }
  return text
    .toLowerCase()
    .replace(/(\p{L})(?=\d)|(\d)(?=\p{L})/gu, '$& ')
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean);
}

/** Years a month name points at: strong enough to block publishing when the window disagrees. */
export function monthStatedYears(value = '') {
  const list = words(value);
  return list
    .filter((word, i) => YEAR.test(word) && MONTHS.has(list[i - 1]) && !NOT_AN_EDITION.has(list[i - 2]))
    .map(Number);
}

/**
 * The year a writer may use to complete a date the page printed without one: a month-stated year
 * first, otherwise a bare year that could plausibly be an edition (not "Vision 2030", not a
 * historical year).
 */
export function editionYear(value = '', { minYear = 2018, maxYear = new Date().getUTCFullYear() + 1 } = {}) {
  const [stated] = monthStatedYears(value);
  if (stated) return stated;
  const list = words(value);
  const bare = list.find((word, i) => YEAR.test(word) && !NOT_AN_EDITION.has(list[i - 1])
    && Number(word) >= minYear && Number(word) <= maxYear);
  return bare ? Number(bare) : null;
}
