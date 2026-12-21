import { riyadhDateKey } from './riyadh-date-utils.mjs';
import { hasSourcedClock } from './event-kind-utils.mjs';

const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_ONLY_PRECISIONS = new Set(['date-only', 'date-only-defaulted']);
const ZONED_INSTANT = /T\d{2}:\d{2}[\d:.]*(?:Z|[+-]\d{2}:\d{2})$/i;

export const weekendPage = 'saudi-events-weekend.html';

// A stamp with a clock but no offset is Riyadh wall time. Date.parse would
// read it in the machine's time zone, so CI (UTC) and a Riyadh laptop would
// place the same event on different days.
function riyadhMs(value) {
  const text = String(value);
  const unzoned = /T\d{2}:\d{2}/.test(text) && !ZONED_INSTANT.test(text);
  return Date.parse(unzoned ? `${text}+03:00` : text);
}

// Work in calendar keys, not rolling 24h offsets from the time of day.
export function nearestRiyadhWeekend(now) {
  const today = riyadhDateKey(now);
  if (!today) throw new TypeError('A valid weekend reference time is required');
  const day = new Date(`${today}T00:00:00Z`);
  const weekday = day.getUTCDay();
  day.setUTCDate(day.getUTCDate() + (weekday === 6 ? -1 : (5 - weekday + 7) % 7));
  const friday = day.toISOString().slice(0, 10);
  day.setUTCDate(day.getUTCDate() + 1);
  return { friday, saturday: day.toISOString().slice(0, 10) };
}

export function weekendOccurrenceDays(event, window, sessions = []) {
  if (event.status === 'ended') return [];
  const fallsOnWeekend = key => key === window.friday || key === window.saturday;
  const startMs = riyadhMs(event.starts_at);
  const endMs = riyadhMs(event.ends_at);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) return [];
  const dateOnly = DATE_ONLY_PRECISIONS.has(event.time_precision);
  const exact = hasSourcedClock(event) && ZONED_INSTANT.test(event.starts_at) && ZONED_INSTANT.test(event.ends_at);
  // Unknown source precision is not a verified clock. Its stored, zoned
  // interval can establish weekend placement without upgrading time trust.
  const timedPlacement = exact || (event.time_precision === 'unknown' && endMs - startMs < DAY_MS
    && ZONED_INSTANT.test(event.starts_at) && ZONED_INSTANT.test(event.ends_at));
  // A date-only source states civil dates, not the UTC placeholder clocks
  // added by collectors. Timed intervals are half-open: end at Riyadh 00:00
  // does not make the following day an attendance date.
  const start = dateOnly ? event.starts_at.slice(0, 10) : riyadhDateKey(startMs);
  const end = dateOnly ? event.ends_at.slice(0, 10) : riyadhDateKey(timedPlacement && endMs > startMs ? endMs - 1 : endMs);
  if (!start || !end) return [];
  if (start === end || (timedPlacement && endMs - startMs < DAY_MS)) {
    return fallsOnWeekend(start) ? [start] : [];
  }
  // A programme's date envelope does not establish a visitor occurrence.
  // The caller supplies only established sessions, never synthetic windows.
  return [...new Set(sessions.flatMap(session => {
    const ms = riyadhMs(session.starts_at);
    if (!Number.isFinite(ms) || (timedPlacement && (ms < startMs || ms >= endMs))) return [];
    const key = riyadhDateKey(ms);
    return fallsOnWeekend(key) && key >= start && key <= end ? [key] : [];
  }))].sort();
}

export const weekendCopy = {
  ar: {
    faqTitle: 'أسئلة شائعة', faqIntro: 'إجابات مختصرة',
    range: 'الجمعة والسبت', cardDays: 'الموعد ضمن نهاية الأسبوع:', results: 'فعاليات نهاية الأسبوع',
    city: 'تصفية حسب المدينة', all: 'جميع المدن', none: 'لا توجد فعاليات موثقة مطابقة في هذه الفترة.',
    stale: 'قائمة نهاية الأسبوع بانتظار التحديث. تصفّح دليل الفعاليات للتحقق من المواعيد القادمة.',
    noScript: 'تصفية المدينة من هذا الرابط تتطلب تشغيل جافاسكربت.',
    faq: [
      ['ما المقصود بنهاية الأسبوع؟', 'نعرض أقرب جمعة وسبت بتوقيت الرياض. وفي يوم السبت تبقى نافذة نهاية الأسبوع الحالية.'],
      ['كيف أختار مدينة؟', 'اختر المدينة من قائمة التصفية. رابط الصفحة يحتفظ بالمدينة المختارة عند مشاركته.'],
      ['هل تمتد الفعالية طوال اليوم؟', 'نعرض الموعد القصير الذي يمتد بعد منتصف الليل في يوم بدايته. البرنامج الممتد يحتاج جلسة محددة خلال نهاية الأسبوع.']
    ]
  },
  en: {
    faqTitle: 'Frequently asked questions', faqIntro: 'Quick answers',
    range: 'Friday and Saturday', cardDays: 'Weekend dates:', results: 'Weekend events',
    city: 'Filter by city', all: 'All cities', none: 'No verified events match this date range.',
    stale: 'This weekend listing is awaiting an update. Check the event directory for upcoming dates.',
    noScript: 'City filtering from this link requires JavaScript.',
    faq: [
      ['Which dates count as the weekend?', 'We show the nearest Friday and Saturday in Riyadh time. On Saturday, the current weekend still applies.'],
      ['How do I choose a city?', 'Choose a city in the filter. The page link keeps your selection when shared.'],
      ['Does an event run all day?', 'A short event ending after midnight is listed on the day it starts. A longer programme needs a scheduled weekend session.']
    ]
  }
};

// Serialized into the static page. Shared calendar functions are passed in.
export function activateWeekendFilter(nearestWeekend) {
  const root = document.querySelector('[data-weekend-results]');
  if (!root) return;
  const select = root.querySelector('select');
  const cards = Array.from(root.querySelectorAll('[data-weekend-city]'));
  const empty = root.querySelector('[data-weekend-empty]');
  const stale = root.querySelector('[data-weekend-stale]');
  const count = document.querySelector('[data-weekend-count]');
  const switcher = document.querySelector('a.language-switch');
  const validCities = new Set(Array.from(select.options, option => option.value));
  const current = nearestWeekend(new Date());
  const isStale = current.friday !== root.dataset.friday;
  if (isStale) {
    // A previous successful build can remain served after Sunday rollover.
    // Never present its cards or their machine-readable list as this weekend.
    for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
      if (JSON.parse(script.textContent)['@type'] === 'ItemList') script.remove();
    }
    for (const [slot, key] of [['friday', current.friday], ['saturday', current.saturday]]) {
      const date = document.querySelector(`time[data-weekend-day="${slot}"]`);
      date.dateTime = key;
      date.textContent = key;
    }
  }
  function apply(city) {
    const filter = validCities.has(city) ? city : '';
    select.value = filter;
    let visible = 0;
    for (const card of cards) {
      card.hidden = isStale || Boolean(filter && filter !== card.dataset.weekendCity);
      if (!card.hidden) visible++;
    }
    count.textContent = String(visible);
    stale.hidden = !isStale;
    empty.hidden = isStale || visible !== 0;
    if (switcher) {
      const target = new URL(switcher.href);
      if (filter) target.searchParams.set('city', filter);
      else target.searchParams.delete('city');
      switcher.href = target.href;
    }
  }
  function restore() {
    apply(new URL(location.href).searchParams.get('city'));
  }
  select.addEventListener('change', () => {
    const url = new URL(location.href);
    if (select.value) url.searchParams.set('city', select.value);
    else url.searchParams.delete('city');
    history.pushState(null, '', url);
    apply(select.value);
  });
  window.addEventListener('popstate', restore);
  restore();
}
