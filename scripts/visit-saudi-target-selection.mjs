// The same completeness the blocking check asks for (visit-saudi-enrichment-regression-test.mjs).
export function hasCompleteVisitSaudiOutline(event = {}) {
  const outline = event.program_outline;
  return outline?.provider === 'Visit Saudi Calendar'
    && Boolean(String(outline.official_description || '').trim())
    && Array.isArray(outline.features) && outline.features.length >= 4
    && Array.isArray(event.highlights) && event.highlights.length >= 3
    && event.live_schedule_ready === false;
}

// Bare rows first, then the row checked longest ago, so every row gets its turn. `maxPages` bounds the requests to the
// source: a bare row beyond it is still written, from its approved catalogue row, because how many rows the source adds
// in a day is not ours to choose (AGENTS.md law 2).
export function planVisitSaudiEnrichment(events, maxPages) {
  const turn = (event) => (hasCompleteVisitSaudiOutline(event) ? Date.parse(event.program_outline.collected_at) || 1 : 0);
  return events
    .filter((event) => event.source_label === 'Visit Saudi Calendar')
    .sort((a, b) => turn(a) - turn(b))
    .map((event, index) => ({ event, fetchPage: index < maxPages }))
    .filter(({ event, fetchPage }) => fetchPage || !hasCompleteVisitSaudiOutline(event));
}
