// Reviewed display overlays, not updates to the source data or to city/venue.
// The Riyadh Season booklet proves identity and title for these two plays
// (Arabic title, date, plot); its Boulevard City venue conflicts with the
// imported Aseer location. Location/directions must be resolved separately.
const visitSaudi = 'https://www.visitsaudi.com/content/dam/documents/saudi-calendar-ar.pdf';
const booklet = 'https://r2.riyadhseason.com/RS%2026-27%20BOOKLET.pdf';
const rows = new Map([
  ['event-العمدة', ['العمدة', '2026-12-24', visitSaudi, 'AL OMMIDA', booklet + '#page=164']],
  ['event-الديفا', ['الديفا', '2026-12-31', visitSaudi, 'THE DIVA', booklet + '#page=172']],
  ['event-استضافة-مؤتمر-ieee-mecom-2027', [
    'استضافة مؤتمر IEEE MECOM 2027', '2027-11-01',
    'https://www.qu.edu.sa/events/%D8%A7%D8%B3%D8%AA%D8%B6%D8%A7%D9%81%D8%A9-%D9%85%D8%A4%D8%AA%D9%85%D8%B1-ieee-mecom-2027/',
    'Hosting the IEEE MECOM 2027 Conference', 'https://www.qu.edu.sa/en/events/?jsf=jet-engine&pagenum=1'
  ]]
]);
const riyadhDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit' });
export function officialEventTitleReview(event, sourceUrl) {
  const record = rows.get(event.id);
  if (!record) return null;
  const [original, day, source, title, evidence] = record;
  const starts = new Date(event.starts_at);
  if ((event.title_original || event.title) !== original || sourceUrl !== source ||
      !Number.isFinite(starts.valueOf()) || riyadhDay.format(starts) !== day) return null;
  return { title, source, evidence, date: day, method: 'primary-source-name-review' };
}
