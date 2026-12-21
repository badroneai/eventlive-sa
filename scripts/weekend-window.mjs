import { riyadhDateKey } from './riyadh-date-utils.mjs';

export const weekendPage = 'saudi-events-weekend.html';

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
  const start = event.starts_at ? riyadhDateKey(event.starts_at) : '';
  const end = event.ends_at ? riyadhDateKey(event.ends_at) : '';
  if (!start || !end || Date.parse(event.ends_at) < Date.parse(event.starts_at)) return [];
  if (start === end) return fallsOnWeekend(start) ? [start] : [];
  // A programme's date envelope does not establish a visitor occurrence.
  // The caller supplies only established sessions, never synthetic windows.
  return [...new Set(sessions.map(session => session.starts_at ? riyadhDateKey(session.starts_at) : '')
    .filter(key => fallsOnWeekend(key) && key >= start && key <= end))].sort();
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
      ['هل تمتد الفعالية طوال اليوم؟', 'تحقق من تفاصيل الحضور والمصدر. لا نعدّ فترة البرنامج الممتد موعدًا للحضور ما لم تُحدّد جلسة خلال نهاية الأسبوع.']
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
      ['Does an event run all day?', 'Check the attendance details and official source. A multi-day programme does not count unless a session is scheduled during the weekend.']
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
