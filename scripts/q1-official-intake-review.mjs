import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const read = relative => JSON.parse(readFileSync(new URL(relative, import.meta.url), 'utf8'));
const scope = new Set(['Al-Khobar','AlUla','Dhahran','Diriyah','Jeddah','Madinah','Riyadh']);
const actionTypes = new Set(['candidate','correct','hold','program']);
const heritageTypes = new Set(['exact','probable','distinct','hold']);
const authority = new Set([
  'www.gea.gov.sa','spa.gov.sa','www.spa.gov.sa','riyadhseason.com',
  'www.experiencealula.com','www.ithra.com','medinahmarathon.com',
  'forum.iktva.sa','www.foodexsaudiexpo.com','cityscapeglobal.com',
  'jcsa.sa','sportsforall.com.sa','iu.edu.sa','www.formula1.com',
  'www.jeddahconstruct.com','cityscapewestksa.com','www.diriyah.sa',
  'whc.unesco.org','www.alqassim.gov.sa','heritage.moc.gov.sa','www.visitsaudi.com'
]);
const assert = (test, message) => { if (!test) throw new Error(message); };
const dated = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v;
const clock = v => typeof v === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v);
const normalize = v => String(v ?? '').normalize('NFKC').toLowerCase()
  .replace(/[أإآ]/gu,'ا').replace(/ى/gu,'ي').replace(/[\p{M}ـ]/gu,'')
  .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
// These exact token repairs are for matching historical PDF titles only; never rewrite source text.
const titleKey = v => normalize(v).split(' ').map(x=>({عيل:'علي',يف:'في',االطفال:'الاطفال'})[x]??x).join(' ');
const datePart = value => typeof value==='string'&&dated(value.slice(0,10))?value.slice(0,10):null;
function dateOverlaps(row, existing) {
  const first=datePart(existing.starts_at), last=datePart(existing.ends_at)??first;
  if(!first || !last || last<first)return false;
  if(row.dates?.length)return row.dates.some(day=>first<=day&&day<=last);
  const start=row.dates_calendar_range?.start, end=row.dates_calendar_range?.end;
  return Boolean(start&&end&&first<=end&&last>=start);
}
function matchingTitles(row,catalog) {
  const names=new Set([row.title_ar,...(row.title_aliases??[])].map(titleKey).filter(Boolean));
  return [...catalog.values()].filter(e=>dateOverlaps(row,e)&&
    [e.title,e.title_ar,e.title_original].some(v=>names.has(titleKey(v))))
    .map(e=>({id:e.id,city:e.city,relation:e.city===row.city?'same_city':'cross_city_review'}));
}

function official(value) {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && !u.username && !u.password && !u.port && authority.has(u.hostname);
  } catch { return false; }
}

function uniqueKeys(rows) {
  assert(Array.isArray(rows) && rows.every(r => typeof r.key === 'string' && /^[a-z0-9-]+$/.test(r.key)),
    'review row key missing or invalid');
  assert(new Set(rows.map(r=>r.key)).size === rows.length, 'duplicate review key');
}

function eventReview(row, catalog) {
  const k = row.key;
  assert(actionTypes.has(row.action) && official(row.source_url) && scope.has(row.city) &&
    typeof row.title_ar === 'string' && /[\u0600-\u06ff]/u.test(row.title_ar) &&
    typeof row.reason === 'string' && row.reason.length > 0, k + ': invalid action/evidence/city/title/reason');
  assert(!Object.hasOwn(row,'starts_at') && !Object.hasOwn(row,'ends_at') &&
    !Object.hasOwn(row,'observed_at') && !Object.hasOwn(row,'approval_status'), k+': intake/release fields forbidden');
  const range = row.dates_calendar_range;
  if (range !== null) {
    assert((range.start === null || dated(range.start)) && (range.end === null || dated(range.end)) &&
      (range.start || range.end) && !(range.start && range.end && range.start > range.end), k + ': invalid range');
  }
  if (row.dates) {
    assert(range === null && row.dates.length > 0 && row.dates.every(dated) &&
      new Set(row.dates).size === row.dates.length && row.dates.every((d,i)=>i===0 || d>row.dates[i-1]), k+': invalid exact dates');
  }
  if (row.weekly) {
    const w=row.weekly;
    assert(range?.start && range.end && Array.isArray(w.days) && w.days.length && new Set(w.days).size===w.days.length &&
      w.days.every(d=>Number.isInteger(d)&&d>=0&&d<=6) &&
      ((Array.isArray(w.starts)&&w.starts.length&&w.starts.every(clock)&&Number.isInteger(w.duration_minutes)&&w.duration_minutes>0)
        || (clock(w.opens)&&clock(w.closes)&&w.opens<w.closes)), k+': invalid recurrence');
  }
  if (row.daily_hours) assert(clock(row.daily_hours.opens) && clock(row.daily_hours.closes) &&
    row.daily_hours.opens<row.daily_hours.closes && row.action==='hold', k+': invalid unapproved daily hours');
  if (row.scheduled_start || row.scheduled_end) {
    assert(range?.start && range.end && [row.scheduled_start,row.scheduled_end].every(v=>
      /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d\+03:00$/.test(v) && dated(v.slice(0,10))) &&
      row.scheduled_start.slice(0,10)===range.start && row.scheduled_end.slice(0,10)===range.end &&
      Date.parse(row.scheduled_start)<Date.parse(row.scheduled_end), k+': invalid sourced times');
  }
  assert(Array.isArray(row.match_ids) && new Set(row.match_ids).size===row.match_ids.length &&
    row.match_ids.every(id=>catalog.has(id)), k+': explicit match missing or ambiguous');
  if (row.previous_catalog_id) assert(catalog.has(row.previous_catalog_id) &&
    !row.match_ids.includes(row.previous_catalog_id), k+': missing/distinct previous edition required');
  if (row.opening_date || row.race_night_date) assert(range?.start===row.opening_date &&
    range?.end===row.race_night_date && row.opening_date<row.race_night_date, k+': incorrect day split');

  if(row.title_aliases)assert(Array.isArray(row.title_aliases)&&row.title_aliases.every(x=>typeof x==='string'&&x.trim()),k+': invalid title alias');
  const title_overlap_matches=matchingTitles(row,catalog);
  const current = row.match_ids.length===1?catalog.get(row.match_ids[0]):null;
  if(row.match_guard){
    const g=row.match_guard;
    assert(current&&current.city===g.city&&current.venue===g.venue&&current.source_url===g.source_url&&
      datePart(current.starts_at)===g.start&&datePart(current.ends_at)===g.end&&
      title_overlap_matches.some(x=>x.id===current.id),k+': explicit former identity drift');
  }
  if(row.public_surface_review)assert(current&&row.match_guard&&row.public_surface_review.status==='held_noindex_both_locales'&&
    row.public_surface_review.must_preserve_hold===true&&row.public_surface_review.promote_with_this_review===false,
    k+': held public surface must remain noindex');
  const shape = current?{id:current.id,city:current.city,source_url:current.source_url,venue:current.venue,
    start_date:datePart(current.starts_at),end_date:datePart(current.ends_at),
    time_precision:current.time_precision??null,session_count:current.sessions?.length??0,
    duration_label:current.duration_label??null}:null;
  if (row.action === 'correct') {
    assert(current&&row.proposed_edit?.calendar_mode&&range?.start&&range.end,k+': missing exact correction');
    if(row.match_guard) assert(row.proposed_edit.set_city===row.city&&row.proposed_edit.set_venue===row.venue&&
      row.proposed_edit.set_source_url===row.source_url,k+': proposed location correction disagrees with evidence');
    else assert(current.city===row.city&&datePart(current.starts_at)===range.start&&datePart(current.ends_at)===range.end&&
      current.source_url===row.source_url&&(!row.proposed_edit.assert_venue||row.proposed_edit.assert_venue===current.venue),
      k+': existing identity drift');
    return {...row,current:shape,title_overlap_matches};
  }
  assert(!row.proposed_edit,k+': only exact existing matches can propose correction');
  if(row.source_comparison)assert(row.action==='hold'&&current&&row.match_guard&&
    row.source_comparison.current_catalog_end===shape.end_date&&row.source_comparison.organizer_end===range.end&&
    official(row.source_comparison.organizer_ar_url),k+': invalid hold comparison');
  if(row.action==='candidate') {
    assert(row.match_ids.length===0&&row.venue&&(range?.start&&range.end||row.dates?.length),k+': insufficient reviewable candidate');
    assert(title_overlap_matches.length===0,k+': possible existing overlap, hold and reconcile rather than add');
  }
  return {...row,...(shape?{current:shape}:{}),title_overlap_matches};
}

function placesReview(row, places) {
  assert(heritageTypes.has(row.status) && official(row.source_url) &&
    Array.isArray(row.related_ids) && row.related_ids.every(id=>places.has(id)), row.key+': invalid place review');
  const direct = /^(?:exact|probable)$/.test(row.status);
  assert(direct ? places.has(row.match_id) : row.match_id===null, row.key+': invalid place match');
  if (row.proposed_edit) {
    const {field,old_source_url,new_source_url} = row.proposed_edit;
    assert(row.status==='exact' && field==='official_link' &&
      places.get(row.match_id)?.official_link===old_source_url && row.source_url===new_source_url &&
      old_source_url!==new_source_url, row.key+': place correction identity drift');
  }
  return row;
}

const index = (rows, label, tolerateUnrelatedDuplicates = false) => {
  assert(Array.isArray(rows) && rows.every(r=>typeof r.id==='string'), label+': invalid inventory rows');
  const m=new Map(rows.map(r=>[r.id,r]));
  if (!tolerateUnrelatedDuplicates) assert(m.size===rows.length,label+': duplicate inventory id');
  return m;
};
const counts=(rows,field,groups)=>Object.fromEntries([...groups].map(g=>[g,rows.filter(r=>r[field]===g).length]));

export function preview(pack, heritage, roots) {
  assert(pack.schema==='eventlive.q1-2027-official-intake-review.v1' &&
    pack.status==='review-only' && pack.observed_at===null && dated(pack.source_read_date) &&
    pack.timezone==='Asia/Riyadh', 'invalid review envelope');
  assert(heritage.schema==='eventlive.heritage-official-review.v1' &&
    heritage.status==='review-only' && dated(heritage.source_read_date), 'invalid heritage envelope');
  uniqueKeys(pack.rows); uniqueKeys(heritage.rows);
  const currentRaw=index(roots.events.events,'catalog'), ended=index(roots.archive.ended_events,'archive', true);
  const catalog = new Map([...ended, ...currentRaw]);
  const places = index(roots.places.cities.flatMap(c=>c.places), 'places');
  const scopedIds=new Set(pack.rows.flatMap(r=>[...r.match_ids, r.previous_catalog_id].filter(Boolean)));
  for (const id of scopedIds) assert(roots.archive.ended_events.filter(r=>r.id===id).length<=1,
    id+': duplicate referenced archive identity');
  const events = pack.rows.map(r=>eventReview(r,catalog));
  const heritageRows=heritage.rows.map(r=>placesReview(r,places));
  return {schema:'eventlive.intake-review-preview.v1',no_writes:true,public_delta:0,
    observed_at:null,catalog_counts:{current:currentRaw.size,archive_unique:ended.size,archive_rows:roots.archive.ended_events.length,places:places.size},
    event_counts:counts(events,'action',actionTypes),heritage_counts:counts(heritageRows,'status',heritageTypes),
    events,heritage:heritageRows};
}

export function loadReviewInputs() {
  return [
    read('../data/intake/q1-2027-official-review.json'),
    read('../data/intake/heritage-official-review-2026-12-21.json'),
    {events:read('../data/events_catalog.json'),archive:read('../data/source_ended_events.json'),places:read('../data/city_places.json')}
  ];
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  if (process.argv.length!==2) throw new Error('Preview only; no apply, output-file or publish mode');
  console.log(JSON.stringify(preview(...loadReviewInputs()),null,2));
}
