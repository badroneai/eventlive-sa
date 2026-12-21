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
  assert.deepEqual(output.event_counts,{candidate:12,correct:5,hold:10,program:6});
  assert.deepEqual(output.heritage_counts,{exact:15,probable:1,distinct:8,hold:4});
});
test('CLI has no apply or write mode', () => {
  let exit;
  try {execFileSync(process.execPath,['scripts/q1-official-intake-review.mjs','--apply'],{stdio:'pipe'});}
  catch(e){exit=e;}
  assert.ok(exit?.status);
  assert.match(String(exit.stderr),/Preview only/);
});
test('five corrections are exact existing ids, never candidates',()=>{
  assert.deepEqual(current.events.filter(r=>r.action==='correct').map(r=>r.current.id),[
    'event-hegra-childrens-tour','event-winter-at-tantora','event-alula-arts-festival','event-alula-trail-race','event-saudi-cup-2027']);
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
