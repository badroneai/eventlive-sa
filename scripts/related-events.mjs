// Which records are never offered as «related events»: a job advert or a traineeship is not something a visitor attends.
// The record stays published; only the recommendation leaves it out. The page writer and its check share this rule.
const ADVERT_TITLE = /\btrainee(?:ship)?\b|\binternship\b|\binvestigator\b|\bvacanc(?:y|ies)\b|على رأس العمل|وظيف[ةه] شاغر/iu;
// Misk Hub publishes its partner placements (traineeships, fellowships and entry jobs) as «misk-x-<employer>» programmes.
const ADVERT_SOURCE = /hub\.misk\.org\.sa\/programs\/skills\/misk-x-/i;

export function isJobOrTraineeshipAdvert(event = {}) {
  return ADVERT_SOURCE.test(String(event.source_url || ''))
    || [event.title, event.title_original, event.title_en].some((title) => ADVERT_TITLE.test(String(title || '')));
}
