// Reviewed SAME-event pairs (including explicit organizer reschedules), not a fuzzy matcher. Keep catalog/candidate
// records untouched; only the public discovery projection is consolidated.
// Exact factual guards make this reversible when either source improves or
// changes its schedule, venue, edition, or identity. Unknown hours stay unknown.
const visitSaudi = 'https://www.visitsaudi.com';
function record(fields, url) {
  return { ...fields, city: 'Riyadh', source_url: url, evidence_url: url };
}

export const CURATED_PUBLIC_DUPLICATE_PAIRS = [
  {
    // Both summaries identify edition 11, the semi-finals, and the third
    // Mostafa Nada / Osama El-Saeidy bout in Riyadh on 2026-10-02.
    alias: record({
      id: 'event-بي-إف-إل-مينا-11-نصف-النهائي-في-الرياض',
      title: 'بي إف إل مينا 11 - نصف النهائي في الرياض',
      organizer: 'Saudi Tourism Authority',
      venue: 'الرياض',
      starts_at: '2026-10-02T00:00:00+03:00',
      ends_at: '2026-10-02T23:59:00+03:00',
      time_precision: 'date-only-defaulted',
      date_precision: 'explicit-range'
    }, `${visitSaudi}/content/dam/documents/saudi-calendar-ar.pdf`),
    primary: record({
      id: 'event-pfl-mena-11-semi-finals-in-riyadh',
      title: 'PFL MENA 11 - Semi Finals in Riyadh',
      organizer: 'Saudi Tourism Authority',
      venue: 'Riyadh',
      starts_at: '2026-10-02T16:00:00+03:00',
      ends_at: '2026-10-02T22:00:00+03:00',
      time_precision: 'unknown'
    }, `${visitSaudi}/en/riyadh/events/pfl-mena-11-semi-finals`)
  },
  {
    // The Riyadh.sa summary names International Saudi Falcons and Hunting
    // Exhibition 2026 and the same Oct 1-10 window. Its Malham venue and
    // Saudi Falcons Club organizer are more specific than the tourism row.
    // The one-hour disagreement is NOT resolved or described as corroborated.
    alias: record({
      id: 'event-saudi-international-falcons-hunting-exhibition',
      title: 'Saudi International Falcons & Hunting Exhibition',
      organizer: 'Saudi Tourism Authority',
      venue: 'Riyadh',
      starts_at: '2026-10-01T14:00:00+03:00',
      ends_at: '2026-10-10T22:00:00+03:00',
      time_precision: 'unknown'
    }, `${visitSaudi}/en/riyadh/events/international-saudi-falcons-hunting-exhibition`),
    primary: record({
      id: 'event-saudi-falcons-hunting-exhibition',
      title: 'Saudi Falcons & Hunting Exhibition',
      organizer: 'Saudi Falcons Club',
      venue: 'Riyadh Exhibition & Convention Center - Malham',
      starts_at: '2026-10-01T15:00:00+03:00',
      ends_at: '2026-10-10T23:00:00+03:00',
      time_precision: 'unknown'
    }, 'https://riyadh.sa/en/moment/events/item/event/30835')
  },
  {
    // Explicit organizer reschedule reviewed 2026-12-09: the official
    // Informa page says the forum "will now take place" 28–29 September
    // 2027 at The Arena. This is not evidence of a new edition or exact
    // opening hours. Keep both source records, but only the new schedule
    // in public discovery and legacy compatibility artifacts.
    kind: 'confirmed-reschedule',
    alias: record({
      id: 'event-education-investment-saudi',
      title: 'Education Investment Saudi',
      organizer: 'Informa Group PLC',
      venue: 'Voco Hotel',
      starts_at: '2026-12-08T08:00:00+03:00',
      ends_at: '2026-12-09T16:30:00+03:00',
      time_precision: 'exact',
      date_precision: 'explicit-range',
      source_label: 'Informa Connect Saudi Event Portfolio',
      source_confidence: 'approved-source',
      approval_status: 'published'
    }, 'https://informaconnect.com/education-investment-saudi.com/'),
    primary: record({
      id: 'event-education-investment-saudi-2',
      title: 'Education Investment Saudi',
      organizer: 'Informa Group PLC',
      venue: 'The Arena',
      starts_at: '2027-09-28T00:00:00+03:00',
      ends_at: '2027-09-29T23:59:00+03:00',
      time_precision: 'date-only-defaulted',
      date_precision: 'explicit-range',
      source_label: 'Informa Connect Saudi Event Portfolio',
      source_confidence: 'approved-source',
      approval_status: 'published'
    }, 'https://informaconnect.com/education-investment-saudi.com/')
  },
  // Exact reviewed AlUla programme identities: preserve the PDF discovery records,
  // but compatibility artifacts must use the more specific official programme.
  {
    "kind": "confirmed-same-event-authoritative-primary",
    "alias": {
      "id": "event-قصة-بقصة",
      "title": "قصة بقصة",
      "organizer": "Royal Commission for AlUla / Experience AlUla",
      "city": "AlUla",
      "venue": "Huna Space, AlUla Old Town",
      "starts_at": "2026-09-24T00:00:00+03:00",
      "ends_at": "2026-12-31T23:59:00+03:00",
      "time_precision": "date-only-defaulted",
      "date_precision": "explicit-range",
      "source_label": "Visit Saudi Summer Calendar PDF",
      "source_url": "https://www.visitsaudi.com/content/dam/documents/saudi-calendar-ar.pdf",
      "evidence_url": "https://www.experiencealula.com/en/whats-on/events/qissa-bi-qissa",
      "approval_status": "published"
    },
    "primary": {
      "id": "event-qissa-bi-qissa-swap-a-story",
      "title": "Qissa bi Qissa (Swap a Story)",
      "organizer": "Royal Commission for AlUla / Experience AlUla",
      "city": "AlUla",
      "venue": "Huna Space, AlUla Old Town",
      "starts_at": "2026-09-24T00:00:00+03:00",
      "ends_at": "2026-12-31T23:59:00+03:00",
      "time_precision": "date-only-defaulted",
      "date_precision": "explicit-range",
      "source_label": "Experience AlUla Events",
      "source_url": "https://www.experiencealula.com/en/whats-on/events/qissa-bi-qissa",
      "evidence_url": "https://www.experiencealula.com/en/whats-on/events/qissa-bi-qissa",
      "approval_status": "published"
    }
  },
  {
    "kind": "confirmed-same-event-authoritative-primary",
    "alias": {
      "id": "event-ُجولة-األطفال-يف-الحِ-جر",
      "title": "جولة الأطفال في الحِجر",
      "organizer": "Royal Commission for AlUla / Experience AlUla",
      "city": "AlUla",
      "venue": "Hegra Visitor Centre",
      "starts_at": "2026-11-27T00:00:00+03:00",
      "ends_at": "2027-01-16T23:59:00+03:00",
      "time_precision": "date-only-defaulted",
      "date_precision": "explicit-range",
      "source_label": "Visit Saudi Summer Calendar PDF",
      "source_url": "https://www.visitsaudi.com/content/dam/documents/saudi-calendar-ar.pdf",
      "evidence_url": "https://www.experiencealula.com/en/whats-on/hegra-childrens-tour",
      "approval_status": "published"
    },
    "primary": {
      "id": "event-hegra-childrens-tour",
      "title": "Hegra Children's Tour",
      "organizer": "Royal Commission for AlUla / Experience AlUla",
      "city": "AlUla",
      "venue": "Hegra Visitor Centre",
      "starts_at": "2026-11-27T00:00:00+03:00",
      "ends_at": "2027-01-16T23:59:00+03:00",
      "time_precision": "date-only-defaulted",
      "date_precision": "explicit-range",
      "source_label": "Experience AlUla Events",
      "source_url": "https://www.experiencealula.com/en/whats-on/hegra-childrens-tour",
      "evidence_url": "https://www.experiencealula.com/en/whats-on/hegra-childrens-tour",
      "approval_status": "published"
    }
  }
  ,
  // The 18th Kleija festival: the organizer's reviewed record, and the Visit
  // Saudi listing of the same edition. `linkCollector` also makes the daily
  // collector link that listing to the organizer's record.
  {
    "kind": "confirmed-same-event-authoritative-primary",
    "linkCollector": true,
    "note": "Reviewed same-event identity (2026-12-27): 18th Kleija festival; listing retained, its public address leads to the organizer's record.",
    "alias": {
      "id": "event-18th-kleija-international-festival",
      "title": "18th Kleija International Festival",
      "organizer": "Saudi Tourism Authority",
      "city": "Qassim",
      "venue": "Qassim",
      "starts_at": "2027-01-07T16:00:00+03:00",
      "ends_at": "2027-01-21T22:00:00+03:00",
      "time_precision": "unknown",
      "source_label": "Visit Saudi Seasons",
      "source_url": "https://www.visitsaudi.com/en/qassim/events/18th-kleija-international-festival",
      "evidence_url": "https://www.visitsaudi.com/en/qassim/events/18th-kleija-international-festival",
      "approval_status": "published"
    },
    "primary": {
      "id": "event-kleija-festival-18",
      "title": "مهرجان الكليجا الدولي، النسخة الثامنة عشرة",
      "organizer": "غرفة القصيم",
      "city": "Buraydah",
      "venue": "مركز الملك خالد الحضاري",
      "starts_at": "2027-01-07T00:00:00+03:00",
      "ends_at": "2027-01-21T23:59:59+03:00",
      "time_precision": "date-only",
      "date_precision": "explicit-range",
      "source_label": "Kleija Festival (Qassim Chamber)",
      "source_url": "https://klija.qcc.org.sa/ar/launching",
      "evidence_url": "https://www.visitsaudi.com/en/qassim/events/18th-kleija-international-festival",
      "approval_status": "published"
    }
  }
  ,
  // «بيت البخور» (Experience AlUla) and the Visit Saudi listing «The House of Incense»: the same Old Town programme over the
  // same window and hours. Both pages took one English title and stopped the daily run on 2027-01-02 (53346262976).
  {
    "note": "Reviewed same-event identity (2027-01-02); listing retained, its public address leads to the programme page with the published days.",
    "alias": {
      "id": "event-the-house-of-incense",
      "title": "The House of Incense",
      "organizer": "Saudi Tourism Authority",
      "city": "AlUla",
      "venue": "AlUla",
      "starts_at": "2026-11-26T18:30:00+03:00",
      "ends_at": "2027-01-30T22:30:00+03:00",
      "time_precision": "unknown",
      "source_label": "Visit Saudi Calendar",
      "source_url": "https://www.visitsaudi.com/en/alula/events/the-house-of-incense",
      "evidence_url": "https://www.visitsaudi.com/en/alula/events/the-house-of-incense",
      "approval_status": "published"
    },
    "primary": {
      "id": "event-house-of-incense-2026",
      "title": "بيت البخور",
      "city": "AlUla",
      "venue": "البلدة القديمة، مسار أبو الحسن",
      "starts_at": "2026-11-26T18:30:00+03:00",
      "ends_at": "2027-01-30T22:30:00+03:00",
      "time_precision": "official-session-times",
      "date_precision": "explicit-range",
      "source_label": "Experience AlUla",
      "source_url": "https://www.experiencealula.com/ar/whats-on/the-house-of-incense",
      "evidence_url": "https://www.experiencealula.com/ar/whats-on/the-house-of-incense",
      "approval_status": "published"
    }
  }
];

function uniqueById(rows) {
  const index = new Map();
  for (const row of rows) {
    if (!row?.id) continue;
    index.set(row.id, index.has(row.id) ? null : row);
  }
  return index;
}

function matchesRecord(row, guard) {
  return Boolean(row) && Object.entries(guard).every(([key, value]) => row[key] === value);
}

function hasOwnAgenda(row) {
  return Boolean(row?.live_schedule_ready || Number(row?.sessions_count || 0) > 0
    || Number(row?.extracted_sessions_count || 0) > 0 || row?.sessions?.length);
}

// The one guard of a reviewed pair, used by the public build and the collector:
// which reviewed facts a record no longer states. A new agenda counts too.
function changedFacts(row, guard, fields = Object.keys(guard)) {
  const changed = fields.filter((field) => row?.[field] !== guard[field]);
  if (hasOwnAgenda(row)) changed.push('agenda');
  return changed;
}

// What a collected candidate states about its event.
const CANDIDATE_FIELDS = ['title', 'organizer', 'city', 'venue', 'starts_at', 'ends_at', 'source_url', 'evidence_url'];

// The collector's side of a `linkCollector` pair, found by the listing's page
// address. `changed` is empty when the candidate and both records still say what
// was reviewed; anything else must be held, not linked and not written.
export function reviewedCollectorPair(candidate, catalogEvents = [], samePage = (a, b) => a === b) {
  const pair = CURATED_PUBLIC_DUPLICATE_PAIRS.find((item) => item.linkCollector
    && samePage(candidate.source_url, item.alias.source_url));
  if (!pair) return null;
  const listing = catalogEvents.find((event) => event.id === pair.alias.id);
  const primary = catalogEvents.find((event) => event.id === pair.primary.id);
  if (!listing || !primary) return null;
  const changed = [
    ...changedFacts(candidate, pair.alias, CANDIDATE_FIELDS),
    ...changedFacts(listing, pair.alias).map((field) => `listing.${field}`),
    // A primary with its own agenda is the better record, not a conflict.
    ...changedFacts(primary, pair.primary).filter((field) => field !== 'agenda').map((field) => `primary.${field}`)
  ];
  return { listing, primary, changed };
}

export function collapseCuratedPublicDuplicates(publicEvents = [], rawCatalogEvents = []) {
  const publicById = uniqueById(publicEvents);
  const rawById = uniqueById(rawCatalogEvents);
  const excludedIds = new Set();
  const exclusions = [];
  const redirects = new Map();
  const retainedAliases = [];
  for (const pair of CURATED_PUBLIC_DUPLICATE_PAIRS) {
    const alias = publicById.get(pair.alias.id);
    const primary = publicById.get(pair.primary.id);
    const rawAlias = rawById.get(pair.alias.id);
    const rawPrimary = rawById.get(pair.primary.id);
    if (!alias || !primary || changedFacts(rawAlias, pair.alias).length || !matchesRecord(rawPrimary, pair.primary)) continue;
    // A newly detailed agenda is stronger evidence than this reviewed snapshot.
    // Leave both visible for a new review rather than silently dropping it.
    const hasNewAgenda = (alias.sessions || []).some((session) => !(
      session.session_type === 'attendance-window'
      && session.inferred === true
      && session.source === 'event-start-end'
    ));
    if (hasNewAgenda) continue;
    const rescheduled = pair.kind === 'confirmed-reschedule';
    const authoritativePrimary = pair.kind === 'confirmed-same-event-authoritative-primary';
    if (authoritativePrimary) {
      if (['starts_at', 'ends_at', 'time_precision', 'city', 'source_url', 'evidence_url']
        .some(key => primary[key] !== pair.primary[key])) continue;
      if (primary.venue !== pair.primary.venue && primary.venue_original !== pair.primary.venue) continue;
    }
    // Do not collapse a newly enriched or changed public schedule merely
    // because the raw guard still matches a previous snapshot.
    if (rescheduled) {
      if (['starts_at', 'ends_at', 'time_precision'].some(key => primary[key] !== pair.primary[key])) continue;
      // The Arabic build deliberately localizes the reviewed venue name.
      // Match only the exact reviewed raw venue or this exact translated
      // equivalent, and require the retained original identity on translation.
      const sameVenue = primary.venue === pair.primary.venue
        || (primary.venue === 'الحلبة' && primary.venue_original === pair.primary.venue);
      if (!sameVenue) continue;
    }
    const aliasSlug = alias.file_slug || alias.id;
    const primarySlug = primary.file_slug || primary.id;
    if (aliasSlug === primarySlug) continue;
    excludedIds.add(alias.id);
    redirects.set(aliasSlug, primarySlug);
    // Regenerate per-event JSON/ICS compatibility artifacts from the original
    // normalized alias, without putting a duplicate back in aggregate feeds.
    // For a reschedule the historical calendar is no longer current. Keep
    // the established old UID and route for subscribers, but generate JSON
    // and ICS from the new normalized dates/venue/precision, not the stale
    // schedule. The original source record remains untouched in the catalog.
    retainedAliases.push((rescheduled || authoritativePrimary) ? {
      ...primary,
      id: alias.id,
      file_slug: aliasSlug,
      detail_url: alias.detail_url,
      url: alias.url,
      share_url: alias.share_url,
      print_url: alias.print_url,
      ics_url: alias.ics_url
    } : alias);
    exclusions.push({
      id: alias.id,
      slug: aliasSlug,
      title: rawAlias.title,
      reason: 'duplicate-curated-alias',
      collapsed_onto: primary.id,
      source_group: 'catalog',
      evidence_urls: [rawAlias.evidence_url, rawPrimary.evidence_url],
      note: pair.note || (rescheduled
        ? 'Organizer-confirmed reschedule (2026-12-09); historical source retained, legacy public artifacts use the new date-only schedule.'
        : authoritativePrimary
          ? 'Reviewed same-event AlUla programme identity (2026-12-09); PDF discovery retained, legacy public artifacts use the authoritative primary schedule and venue.'
          : 'Reviewed same-event identity; both source records retained; primary schedule and precision unchanged.')
    });
  }
  const events = publicEvents.filter((event) => !excludedIds.has(event.id));
  // Preserve the builder's existing exclusion accounting on the projection.
  events.excludedDraftLikeRecords = publicEvents.excludedDraftLikeRecords || 0;
  events.excludedPublicSlugs = [...(publicEvents.excludedPublicSlugs || [])];
  events.recordExclusions = [...(publicEvents.recordExclusions || []), ...exclusions];
  return { events, exclusions, redirects, retainedAliases };
}
