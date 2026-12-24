// What today-events.html must show at a phone width, by the number of events today.
// One event is the lead and leaves no card grid; a day with none has no lead either.
export function todayPageProblems(layout, count) {
  const { primaryFacet: lead, firstFacetCard: card, subscription } = layout;
  if (!subscription) return ['subscription controls are missing'];
  if (count === 0) return lead ? ['an empty day must not present a lead event'] : [];
  const problems = [];
  if (!(lead?.top <= 430)) problems.push('today page must lead with the nearest event');
  if (count > 1 && !card) problems.push('the other events of the day must be listed');
  if (!((card || lead)?.top < subscription.top)) problems.push('subscription controls must follow event results');
  return problems;
}
