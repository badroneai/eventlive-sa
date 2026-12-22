// Official English names for two Arabic organizer names that reach English
// pages. Keyed by the exact Arabic alias AND the source host; a name is never
// restored from the general translation cache, and an alias on any other host
// is not mapped.
//
// Evidence in this repository:
// - uqu.edu.sa rows carry the source label «Umm Al-Qura University Events
//   Center» and the venue «Umm Al-Qura University» in English (data/events_catalog.json).
// - www.ithra.com rows carry the organizer «King Abdulaziz Center for World
//   Culture / Ithra» in English on every row of that host (data/events_catalog.json).
const OFFICIAL_ORGANIZERS = [
  { alias: 'جامعة أم القرى', host: 'uqu.edu.sa', english: 'Umm Al-Qura University' },
  { alias: 'مركز الملك عبدالعزيز الثقافي العالمي / إثراء', host: 'www.ithra.com', english: 'King Abdulaziz Center for World Culture / Ithra' }
];

export function officialOrganizerName(organizer, sourceUrl) {
  const alias = String(organizer ?? '').trim();
  let host;
  try {
    host = new URL(String(sourceUrl ?? '')).hostname.toLowerCase();
  } catch {
    return null;
  }
  const match = OFFICIAL_ORGANIZERS.find((entry) => entry.alias === alias && entry.host === host);
  return match ? match.english : null;
}
