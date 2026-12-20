// Presentation overlay for one legacy PDF row. The acquired row and its source
// files are intentionally unchanged. Reviewed official programme 2026-12-20.
const id = 'event-منتصف-النهار-يف-طنطورة';
const slug = 'منتصف-النهار-يف-طنطورة';
const canonicalFileSlug = 'event-منتصف-النهار-في-طنطورة';
const legacy = 'https://www.visitsaudi.com/content/dam/documents/saudi-calendar-ar.pdf';
const ar = 'https://www.experiencealula.com/ar/whats-on/midday-at-tantora';
const en = 'https://www.experiencealula.com/en/whats-on/midday-at-tantora';
const map = 'https://maps.app.goo.gl/rGmXVcaRNtWr9deZ8';
const title = 'الطنطورة – عندما يرشدنا الظل';
const titleEn = 'Midday at Tantora';
const venue = 'ساحة الطنطورة، البلدة القديمة، العلا';
const venueEn = 'Tantora Square, AlUla Old Town';
const summary = 'زيارة إلى الساعة الشمسية في العلا. الموعد المعلن يوميًا من 20 إلى 27 ديسمبر، من 12:00 إلى 12:15 ظهرًا بتوقيت الرياض. الدخول مجاني والحجز مسبق.';
const summaryEn = 'Visit the sundial in AlUla. Scheduled daily from 20 to 27 December, 12:00–12:15 PM Riyadh time. Free entry; advance booking required.';
const day = n => `2026-12-${n+20}`;
const start = n => day(n)+'T12:00:00+03:00';
const end = n => day(n)+'T12:15:00+03:00';
export const tantoraEnglish = Object.freeze({[title]:titleEn,[venue]:venueEn,[summary]:summaryEn,'زيارة الساعة الشمسية':'Sundial visit','لم يُذكر المنظم في المصدر':'Organizer not named by the source'});
export const tantoraOfficial = Object.freeze({ id, slug, canonicalFileSlug, legacy, ar, en, map, title, titleEn, venue, venueEn, summary, summaryEn });
export function correctLegacyTantora(row) {
  if (row?.id!==id || row.slug!==slug || row.source_url!==legacy || row.city!=='Jeddah'
    || row.starts_at!=='2026-12-20T00:00:00+03:00' || row.ends_at!=='2026-12-27T23:59:00+03:00') return row;
  const sessions = Array.from({length:8}, (_,n)=>({
    id: id+'-'+day(n), title:'زيارة الساعة الشمسية', starts_at:start(n), ends_at:end(n),
    room:venue, source_url:ar, session_type:'official-program-session', inferred:false
  }));
  const updated = {
    ...row, file_slug:canonicalFileSlug, title, title_original:titleEn, city:'AlUla', organizer:'لم يُذكر المنظم في المصدر', venue, venue_address:venue, summary,
    description:summary, rich_summary:summary, summary_original:summaryEn, image_alt:title,
    starts_at:start(0), ends_at:end(7), event_kind:'program', time_precision:'official-session-times',
    verification_method:'primary-source-factual-review', verified_at:'2026-12-20T02:52:00+03:00',
    source_label:'Experience AlUla', source_url:ar, evidence_url:ar, source_confidence:'approved-source',
    maps_url:map, directions_url:map, registration_url:ar, sessions, sessions_count:8,
    highlights:[], tags:[...(row.tags||[]),'منتصف النهار في طنطورة','Midday at Tantora'],
    source_correction:{id:'tantora-2026-12-20', reviewed_on:'2026-12-20', previous_source_url:legacy, official_ar:ar, official_en:en,
      schedule_source:'official-programme-both-locales; prose duration conflict not used'},
    program_outline:{provider:'Experience AlUla',source_method:'primary-source-factual-review',source_url:ar,official_description:summary}
  };
  return updated;
}
export function tantoraRecurrence(event) {
  if(event?.id!==id || event.slug!==slug || event.source_url!==ar
    || event.source_correction?.id!=='tantora-2026-12-20' || event.city!=='AlUla' || event.venue!==venue
    || event.starts_at!==start(0) || event.ends_at!==end(7) || event.sessions?.length!==8
    || event.sessions.some((s,n)=>s.id!==id+'-'+day(n)||s.starts_at!==start(n)||s.ends_at!==end(n)
      ||s.inferred!==false||s.session_type!=='official-program-session'||s.source_url!==ar)) return null;
  return {start:start(0),end:end(0),source:ar,rule:'FREQ=DAILY;COUNT=8'};
}

const savedScheduleTag = /(<template id="tantoraSavedSchedule" data-schedule=")[^"]*("><\/template>)/;

export function embedTantoraSavedSchedule(html, event) {
  // Direct ICS and saved export must share the same validated source evidence.
  const recurrence = tantoraRecurrence(event);
  const schedule = recurrence ? {
    ...recurrence, id, city: event.city,
    ar: { title, venue },
    en: { title: titleEn, venue: venueEn }
  } : null;
  const json = JSON.stringify(schedule)
    .replace(/&/g, '&amp;').replace(/"/g, '&quot;')
    .replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return html.replace(savedScheduleTag, (_, open, close) => open + json + close);
}
