import { isStrictPublicDateTime } from './event-session-window.mjs';
import { compareAttendancePriority, isLiveMoment } from './event-priority.mjs';
import { canClaimLiveNowFor } from './event-kind-utils.mjs';
import { isLikelyImageAssetUrl, isRejectedImageAssetUrl } from './image-asset-utils.mjs';
import { riyadhDateKey } from './riyadh-date-utils.mjs';

const localeAR = new Intl.NumberFormat('ar-SA', { numberingSystem: 'latn', useGrouping: false });
const localeEN = new Intl.NumberFormat('en-SA', { numberingSystem: 'latn', useGrouping: false });
const pluralAR = new Intl.PluralRules('ar');
const endings = {
  today: ['اليوم', 'today'], tomorrow: ['غدًا', 'tomorrow'],
  week: ['هذا الأسبوع', 'this week'], month: ['هذا الشهر', 'this month']
};

export function homeShelfCount(count, windowName, lang = 'ar') {
  const n = Math.max(0, Number.isSafeInteger(count) ? count : 0);
  const [ar, en] = endings[windowName] || endings.today;
  if (lang === 'en') return n === 0 ? `No events ${en}` : `${localeEN.format(n)} ${n === 1 ? 'event' : 'events'} ${en}`;
  switch (pluralAR.select(n)) {
    case 'zero': return `لا فعاليات ${ar}`;
    case 'one': return `فعالية واحدة ${ar}`;
    case 'two': return `فعاليتان ${ar}`;
    case 'few': return `${localeAR.format(n)} فعاليات ${ar}`;
    default: return `${localeAR.format(n)} فعالية ${ar}`;
  }
}

export function latinDisplayDigits(value = '') {
  return String(value).replace(/[٠-٩۰-۹]/gu, digit => {
    const point = digit.codePointAt(0);
    return String(point - (point < 0x6f0 ? 0x660 : 0x6f0));
  });
}

function sourceURL(value) {
  try {
    const u = new URL(value);
    return /^(?:http|https):$/.test(u.protocol) && !u.username && !u.password ? u : null;
  } catch { return null; }
}

export function sourceImageIndex(images = {}) {
  return new Map(Object.entries(images).map(([url, row]) => [row.public_path, { ...row, origin: row.source_url || url }]));
}

export function hasSourceShelfImage(event, imageIndex = new Map()) {
  const display = String(event.image_url || '');
  if (!display || isRejectedImageAssetUrl(display) || !sourceURL(event.image_source_url || event.evidence_url)) return false;
  if (display.startsWith('/assets/event-images/')) {
    const cached = imageIndex.get(display);
    return !!cached && !cached.stale && /^image\/(?:avif|gif|jpeg|png|webp)$/i.test(cached.content_type || '') &&
      cached.bytes > 0 && isLikelyImageAssetUrl(cached.origin) &&
      (cached.event_ids?.includes(event.id) || cached.origin === event.original_image_url);
  }
  const image = sourceURL(display);
  const page = sourceURL(event.image_source_url || event.evidence_url);
  return !!image && isLikelyImageAssetUrl(image.href) && image.href === event.original_image_url &&
    image.hostname.replace(/^www\./i, '') === page.hostname.replace(/^www\./i, '') &&
    !/\.svg(?:[?#]|$)/i.test(image.href);
}

export function homeShelfSlot(event, windowName, now, imageIndex) {
  if (event.status === 'ended' || !hasSourceShelfImage(event, imageIndex)) return null;
  const eventSource = sourceURL(event.evidence_url) || sourceURL(event.source_url);
  const wanted = riyadhDateKey(now + (windowName === 'tomorrow' ? 86400000 : 0));
  const slot = (start, end, source, kind) => {
    if (!source || !isStrictPublicDateTime(start) || !isStrictPublicDateTime(end || start) ||
      Date.parse(end || start) < Date.parse(start)) return null;
    return { start, end: end || start, source: source.href, kind };
  };
  const exact = event.time_precision === 'exact' && slot(event.starts_at, event.ends_at, eventSource, 'event');
  if (exact && riyadhDateKey(exact.start) === wanted) return exact;
  const daySession = (Array.isArray(event.sessions) ? event.sessions : []).flatMap(session => {
    if (!String(session.session_type || '').startsWith('official-') || riyadhDateKey(session.starts_at) !== wanted) return [];
    const candidate = slot(session.starts_at, session.ends_at, sourceURL(session.evidence_url) || sourceURL(session.source_url) || eventSource, 'session');
    return candidate ? [candidate] : [];
  }).sort((a, b) => Date.parse(a.start) - Date.parse(b.start))[0] || null;
  // A whole multi-day programme window (even with sourced endpoints) is not
  // today's clock. Prefer today's official session, otherwise require a real
  // short currently-running event before carrying over an earlier start.
  if (daySession) return daySession;
  return exact && windowName === 'today' && isLiveMoment(event, now) && canClaimLiveNowFor(event) ? exact : null;
}

export function selectFeaturedHomeShelves(events, now, imageIndex) {
  const today = new Map(), tomorrow = new Map();
  for (const event of events) {
    const daytime = homeShelfSlot(event, 'today', now, imageIndex);
    if (daytime) { today.set(event.id, daytime); continue; }
    const next = homeShelfSlot(event, 'tomorrow', now, imageIndex);
    if (next) tomorrow.set(event.id, next);
  }
  return { today, tomorrow };
}

// The one order of a featured shelf, shared by the writer (generate-site.mjs)
// and its rendered-output test. Sorted by the confirmed slot start, then by the
// attendance-priority rule, then by id, so it is a total order: it does not
// depend on the order the events arrive in. Before 2026-12-21 the writer broke
// equal-start ties by attendance priority and the test by dist/events.json
// order, so the sync of 2026-12-20 went red the first time three sourced
// sessions shared the same 09:00 slot (run 50671653627).
export function orderHomeShelf(events, slots, now) {
  return events.filter(event => slots.has(event.id)).sort((a, b) =>
    (Date.parse(slots.get(a.id).start) - Date.parse(slots.get(b.id).start)) ||
    compareAttendancePriority(a, b, now) ||
    (String(a.id) < String(b.id) ? -1 : String(a.id) > String(b.id) ? 1 : 0));
}

// Full day surface: ordinary catalog dates plus independently sourced sessions.
// Unlike the curated card shelf, this collection intentionally retains uncertain
// artwork and legacy date-only rows. Event IDs are unique within each day.
export function homeDayCatalogIds(events, windowName, now) {
  const wanted = riyadhDateKey(now + (windowName === 'tomorrow' ? 86400000 : 0));
  return new Set(events.filter(event => event.status !== 'ended' && (
    riyadhDateKey(event.starts_at) === wanted ||
    windowName === 'today' && isLiveMoment(event, now) ||
    (Array.isArray(event.sessions) && event.sessions.some(session =>
      String(session.session_type || '').startsWith('official-') && isStrictPublicDateTime(session.starts_at) &&
      riyadhDateKey(session.starts_at) === wanted &&
      (sourceURL(session.evidence_url) || sourceURL(session.source_url) || sourceURL(event.evidence_url) || sourceURL(event.source_url))
    ))
  )).map(event => event.id));
}

export function homeShelfSummary(count, windowName, scope, lang = 'ar') {
  const clockShelf = windowName === 'today' || windowName === 'tomorrow';
  const label = lang === 'en'
    ? scope === 'catalog' ? 'In the catalog' : clockShelf ? 'Shown with a sourced image and confirmed time' : 'Shown here'
    : scope === 'catalog' ? 'في الكتالوج' : clockShelf ? 'المعروض بصور وأوقات موثقة' : 'المعروض هنا';
  return label + ': ' + homeShelfCount(count, windowName, lang);
}
