import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { loadReviewInputs, preview } from './q1-official-intake-review.mjs';

function evaluate(change = () => {}) {
  const inputs = loadReviewInputs();
  change(...inputs);
  return preview(...inputs);
}
const current = evaluate();

test('actual CLI previews 33 rows and 28 places without changing inventories', () => {
  const sources=['events_catalog.json','source_candidates.json','source_ended_events.json','city_places.json'];
  const snapshot=()=>sources.map(f=>readFileSync(new URL('../data/'+f,import.meta.url)));
  const before=snapshot();
  const output=JSON.parse(execFileSync(process.execPath,['scripts/q1-official-intake-review.mjs'],{encoding:'utf8'}));
  assert.deepEqual(snapshot(),before);
  assert.equal(output.public_delta,0);
  assert.equal(output.no_writes,true);
  assert.equal(output.observed_at,null);
  assert.deepEqual(output.event_counts,{candidate:9,correct:6,hold:12,program:6});
  assert.deepEqual(output.heritage_counts,{exact:15,probable:1,distinct:8,hold:4});
});
test('CLI has no apply or write mode', () => {
  let exit;
  try {execFileSync(process.execPath,['scripts/q1-official-intake-review.mjs','--apply'],{stdio:'pipe'});}
  catch(e){exit=e;}
  assert.ok(exit?.status);
  assert.match(String(exit.stderr),/Preview only/);
});
test('six corrections are exact existing ids, never candidates',()=>{
  assert.deepEqual(current.events.filter(r=>r.action==='correct').map(r=>r.current.id),[
    'event-hegra-childrens-tour','event-winter-at-tantora','event-عىل-خطى-ابن-بطوطة',
    'event-alula-arts-festival','event-alula-trail-race','event-saudi-cup-2027']);
  const hegra=current.events.find(r=>r.key==='hegra-childrens-tour');
  assert.equal(hegra.current.duration_label,'2 hours');
  assert.equal(hegra.current.session_count,32);
  assert.equal(hegra.proposed_edit.set_display_duration_minutes,90);
});
test('windows stay non-ticketable and uncertain duplicates stay held',()=>{
  const row=k=>current.events.find(r=>r.key===k);
  for (const k of ['winter-at-tantora','alula-arts-festival','alula-trail-race','saudi-cup-2027'])
    assert.equal(row(k).proposed_edit.suppress_catalog_window_as_session,true);
  assert.equal(row('levels-dj-nights').dates.length,4);
  assert.equal(row('levels-dj-nights').dates_calendar_range,null);
  assert.equal(row('cityscape-global-2026-rescheduled').action,'hold');
  assert.equal(row('cityscape-global-2026-rescheduled').match_ids.length,2);
  assert.notEqual(row('foodex-saudi-15').previous_catalog_id,row('foodex-saudi-15').key);
});
test('source URL fails closed for ticket-only or non-HTTPS evidence',()=>{
  for (const url of ['https://webook.com/explore','http://jcsa.sa/en/saudi-cup/','https://evil.test/'])
    assert.throws(()=>evaluate(p=>{p.rows[0].source_url=url}),/invalid action\/evidence/);
});
test('unverified observation timestamps, auto-publish flags and synthetic windows are rejected',()=>{
  assert.throws(()=>evaluate(p=>{p.observed_at='2026-12-21T00:00:00Z'}),/invalid review envelope/);
  assert.throws(()=>evaluate(p=>{p.rows[0].approval_status='published'}),/fields forbidden/);
  assert.throws(()=>evaluate(p=>{p.rows[0].starts_at='2026-12-21T00:00:00Z'}),/fields forbidden/);
});
test('impossible dates, duplicate occurrences and incomplete candidate venue rejected',()=>{
  assert.throws(()=>evaluate(p=>{p.rows[2].dates_calendar_range.end='2027-02-31'}),/invalid range/);
  assert.throws(()=>evaluate(p=>{const a=p.rows.find(r=>r.key==='ithra-farmers-market');a.dates.push(a.dates[0]);}),/invalid exact dates/);
  assert.throws(()=>evaluate(p=>{p.rows.find(r=>r.key==='house-of-incense').venue=null}),/insufficient reviewable candidate/);
});
test('correction refuses context shifts and duplicate candidate keys',()=>{
  assert.throws(()=>evaluate((p,h,r)=>{r.events.events.find(z=>z.id==='event-saudi-cup-2027').city='Jeddah'}),/identity drift/);
  assert.throws(()=>evaluate(p=>p.rows.push({...p.rows[0]})),/duplicate review key/);
  assert.throws(()=>evaluate((p,h,r)=>{r.events.events=r.events.events.filter(z=>z.id!=='event-hegra-childrens-tour')}),/explicit match missing/);
});
test('heritage preserves related-only and guards Hima source field',()=>{
  const h=current.heritage.find(r=>r.key==='hima-cultural-area');
  assert.equal(h.proposed_edit.old_source_url,'https://whc.unesco.org/en/list/1651/');
  assert.equal(h.source_url,'https://whc.unesco.org/en/list/1619/');
  const rain=current.heritage.find(r=>r.key==='hejaz-railway-corridor');
  assert.equal(rain.match_id,null);assert.equal(rain.related_ids.length,2);
  assert.throws(()=>evaluate((p,h,r)=>{r.places.cities.flatMap(c=>c.places).find(x=>x.id==='najran-hima-rock-art').official_link='other'}),/place correction identity drift/);
});

test('real wrong-city records match across cities by repaired title and date overlap',()=>{
  const ibn=current.events.find(r=>r.key==='ibn-battuta-alula');
  assert.equal(ibn.action,'correct');
  assert.deepEqual(ibn.title_overlap_matches,[{id:'event-عىل-خطى-ابن-بطوطة',city:'Jeddah',relation:'cross_city_review'}]);
  assert.equal(ibn.current.city,'Jeddah');
  assert.equal(ibn.proposed_edit.set_city,'AlUla');
  assert.equal(ibn.proposed_edit.set_venue,'AlUla Oasis Farm');
  const child=current.events.find(r=>r.key==='old-town-childrens-tour');
  assert.equal(child.action,'hold');
  assert.deepEqual(child.title_overlap_matches,[{id:'event-ُجولة-األطفال-يف-البلدة-القديمة',city:'Jeddah',relation:'cross_city_review'}]);
  assert.equal(child.current.end_date,'2027-03-27');
  assert.equal(child.source_comparison.organizer_end,'2027-01-30');
  for(const r of [ibn,child]) assert.equal(r.public_surface_review.promote_with_this_review,false);
  assert.throws(()=>evaluate(p=>{p.rows.find(r=>r.key==='ibn-battuta-alula').public_surface_review.must_preserve_hold=false}),/held public surface must remain noindex/);
});
test('cross-city overlap rejects new candidates, but not different editions or unrelated titles',()=>{
  const row=(p)=>p.rows.find(r=>r.key==='foodex-saudi-15');
  const add=(r,id,city,title,starts_at,ends_at)=>r.events.events.push({id,city,title,starts_at,ends_at});
  assert.throws(()=>evaluate((p,h,r)=>add(r,'event-duplicate-other-city','Jeddah',row(p).title_ar,
    '2027-01-27T09:00:00+03:00','2027-01-27T10:00:00+03:00')),/possible existing overlap/);
  assert.doesNotThrow(()=>evaluate((p,h,r)=>{
    add(r,'event-old-edition-other-city','Abha',row(p).title_ar,'2026-01-27T09:00:00+03:00','2026-01-27T10:00:00+03:00');
    add(r,'event-unrelated-title-other-city','Jeddah','فوديكس: فعالية مختلفة في موضوع آخر','2027-01-27T09:00:00+03:00','2027-01-27T10:00:00+03:00');
  }));
  assert.throws(()=>evaluate((p,h,r)=>{
    r.events.events.find(z=>z.id==='event-عىل-خطى-ابن-بطوطة').ends_at='2027-03-01T00:00:00+03:00';
  }),/explicit former identity drift/);
});
test('unconfirmed official dates and venues are held, not inferred',()=>{
  const iktva=current.events.find(r=>r.key==='iktva-forum');
  assert.equal(iktva.action,'hold'); assert.equal(iktva.dates_calendar_range,null); assert.equal(iktva.venue,null);
  const race=current.events.find(r=>r.key==='riyadh-marathon-6');
  assert.equal(race.action,'hold'); assert.equal(race.venue,null);
  assert.deepEqual(race.dates_calendar_range,{start:'2027-02-06',end:'2027-02-06'});
});
