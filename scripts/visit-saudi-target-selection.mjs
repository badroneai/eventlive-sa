// Match the existing completeness gate, not merely the provider label.
export function hasCompleteVisitSaudiOutline(row) {
  const o = row.program_outline;
  return o?.provider === 'Visit Saudi Calendar' &&
    typeof o.official_description === 'string' && Boolean(o.official_description.trim()) &&
    Array.isArray(o.features) && o.features.length >= 4 &&
    Array.isArray(row.highlights) && row.highlights.length >= 3 &&
    row.live_schedule_ready === false;
}
// Preserve the configured fetch budget; incomplete rows receive priority.
export function selectVisitSaudiTargets(rows, maxTargets) {
  const visitRows = rows.filter(row => row.source_label === 'Visit Saudi Calendar');
  const missing = visitRows.filter(row => !hasCompleteVisitSaudiOutline(row));
  const existing = visitRows.filter(hasCompleteVisitSaudiOutline);
  return [...missing, ...existing].slice(0, maxTargets);
}
