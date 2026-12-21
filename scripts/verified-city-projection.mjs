// Reviewed occurrence evidence for ROOM-204: this is not a region-to-city map.
// Leave dates, venue, status and source provenance untouched; never change raw data.
const corrections = new Map([
  ['event-ithra-winter-at-dhahran-expo', {
    from: ['المنطقة الشرقية', 'Eastern Province'], city: 'Khobar', day: '2026-11-12', endDay: '2026-11-28',
    source: 'https://www.visitsaudi.com/en/eastern-province/events/ithra-winter-season',
    evidence: 'https://www.spa.gov.sa/N2717255'
  }],
  ['event-ai-exhibition', {
    from: ['المنطقة الشرقية', 'Eastern Province'], city: 'Khobar', day: '2026-12-01', endDay: '2026-12-31',
    source: 'https://www.visitsaudi.com/en/eastern-province/events/ai-exhibition',
    evidence: 'https://www.visitsaudi.com/ar/eastern-province/events/ai-exhibition'
  }],
  ['event-hbqh', {
    from: ['المنطقة الشرقية', 'Eastern Province'], city: 'Khobar', day: '2026-11-01', endDay: '2027-04-01',
    source: 'https://www.visitsaudi.com/en/eastern-province/events/hbqh',
    evidence: 'https://www.visitsaudi.com/ar/eastern-province/events/hbqh'
  }],
  ['event-food-experience-at-bayfront', {
    from: ['المنطقة الشرقية', 'Eastern Province'], city: 'Khobar', day: '2026-11-12', endDay: '2027-01-31',
    source: 'https://www.visitsaudi.com/en/eastern-province/events/food-experience-at-bayfront',
    evidence: 'https://www.visitsaudi.com/ar/eastern-province/events/food-experience-at-bayfront'
  }],
  ['event-dana-bay-winter', {
    from: ['المنطقة الشرقية', 'Eastern Province'], city: 'Khobar', day: '2026-11-12', endDay: '2027-01-31',
    source: 'https://www.visitsaudi.com/en/eastern-province/events/dana-bay-winter',
    evidence: 'https://www.visitsaudi.com/ar/eastern-province/events/dana-bay-winter'
  }],
  ['event-live-show-at-salt-al-bahar', {
    from: ['المنطقة الشرقية', 'Eastern Province'], city: 'Khobar', day: '2026-11-12', endDay: '2027-02-05',
    source: 'https://www.visitsaudi.com/en/eastern-province/events/live-show-at-salt-al-bahar',
    evidence: 'https://www.visitsaudi.com/ar/eastern-province/events/live-show-at-salt-al-bahar'
  }],
  ['event-global-city', {
    from: ['المنطقة الشرقية', 'Eastern Province'], city: 'Dammam', day: '2026-12-01', endDay: '2026-12-31',
    source: 'https://www.visitsaudi.com/en/eastern-province/events/global-city',
    evidence: 'https://www.visitsaudi.com/ar/eastern-province/events/global-city'
  }],
  ['event-candlelight-queen-vs-abba', {
    from: ['المنطقة الشرقية', 'Eastern Province'], city: 'Khobar', day: '2027-01-15', endDay: '2027-01-15',
    source: 'https://www.visitsaudi.com/en/eastern-province/events/candlelight-queen-vs-abba',
    evidence: 'https://www.visitsaudi.com/ar/eastern-province/events/candlelight-queen-vs-abba'
  }],
  ['event-candlelight-the-best-of-fairuz', {
    from: ['المنطقة الشرقية', 'Eastern Province'], city: 'Khobar', day: '2027-01-15',
    source: 'https://www.visitsaudi.com/en/eastern-province/events/candlelight-the-best-of-fairuz',
    evidence: 'https://feverup.com/m/671963/en'
  }],
  ['event-pfl-martial-arts-championship-in-al-khobar', {
    from: ['المنطقة الشرقية', 'Eastern Province'], city: 'Khobar', day: '2026-12-11',
    source: 'https://www.visitsaudi.com/en/eastern-province/events/pfl-martial-arts-championship-in-al-khobar',
    evidence: 'https://pflmma.com/mena-season/2026'
  }],
  ['event-20th-al-jouf-international-olive-festival', {
    from: ['الجوف', 'Al Jouf'], city: 'Sakaka', day: '2027-01-07',
    source: 'https://www.visitsaudi.com/en/al-jouf/events/al-jouf-international-olive-festival',
    evidence: 'https://www.mewa.gov.sa/ar/MediaCenter/PressReleases/PressFiles/2026-11-27.pdf#page=51'
  }]
]);
const riyadhDay = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'});

export function applyVerifiedCityProjection(raw) {
  const rule = corrections.get(raw?.id);
  if (!rule || !rule.from.includes(raw.city) || raw.source_url !== rule.source
      || typeof raw.starts_at !== 'string' || !/(?:Z|[+-]\d{2}:\d{2})$/.test(raw.starts_at)) return raw;
  const start = new Date(raw.starts_at);
  if (!Number.isFinite(+start) || riyadhDay.format(start) !== rule.day) return raw;
  if (rule.endDay) {
    if (typeof raw.ends_at !== 'string' || !/(?:Z|[+-]\d{2}:\d{2})$/.test(raw.ends_at)) return raw;
    const end = new Date(raw.ends_at);
    if (!Number.isFinite(+end) || end <= start || riyadhDay.format(end) !== rule.endDay) return raw;
  }
  return { ...raw, city: rule.city };
}
