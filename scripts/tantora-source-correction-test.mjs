import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {correctLegacyTantora,embedTantoraSavedSchedule,tantoraOfficial as f,tantoraRecurrence} from './tantora-source-correction.mjs';
import {getEventRuntime} from './event-kind-utils.mjs';
const raw = JSON.parse(fs.readFileSync(new URL('../data/events_catalog.json', import.meta.url))).events.find(r=>r.id===f.id);
const original=JSON.stringify(raw);
const row=correctLegacyTantora(raw);
test('precise correction keeps original input, public route identity and old provenance',()=>{
 assert.equal(raw.city,'Jeddah');assert.equal(row.city,'AlUla');assert.equal(row.id,raw.id);assert.equal(row.slug,raw.slug);assert.equal(row.source_correction.previous_source_url,raw.source_url);assert.equal(JSON.stringify(raw),original);
 assert.equal(row.source_url,f.ar);assert.equal(row.evidence_url,f.ar);assert.equal(row.directions_url,f.map);
 assert.equal(row.organizer,'لم يُذكر المنظم في المصدر');assert.ok(!JSON.stringify([row.highlights,row.program_outline]).includes('Jeddah'));
});
test('no collateral edits or rewrite of different updated inputs',()=>{
 for(const x of [{...raw,id:'event-winter-at-tantora'},{...raw,source_url:f.ar},{...raw,city:'AlUla'},{...raw,starts_at:'2027-01-01T00:00:00+03:00'}])assert.equal(correctLegacyTantora(x),x);
});
test('8 daily verified windows; one timed recurrence and no corrupted schedule fallback',()=>{
 const info=tantoraRecurrence(row);assert.deepEqual(info,{start:'2026-12-20T12:00:00+03:00',end:'2026-12-20T12:15:00+03:00',source:f.ar,rule:'FREQ=DAILY;COUNT=8'});
 for(const [i,s] of row.sessions.entries()){assert.equal(s.starts_at,`2026-12-${i+20}T12:00:00+03:00`);assert.equal(s.ends_at,`2026-12-${i+20}T12:15:00+03:00`);}
 assert.equal(tantoraRecurrence({...row,sessions:row.sessions.slice(1)}),null);
 assert.equal(tantoraRecurrence({...row,venue:'جدة'}),null);
 assert.equal(tantoraRecurrence({...row,source_url:f.legacy}),null);
});
test('verified series never advertises an unbroken live interval',()=>{
 for(const [time,status] of [['2026-12-20T11:59:59+03:00','upcoming'],['2026-12-20T12:00:00+03:00','ongoing'],['2026-12-20T12:15:00+03:00','ongoing'],['2026-12-22T03:00:00+03:00','ongoing'],['2026-12-27T12:15:01+03:00','ended']]) {
  assert.equal(getEventRuntime(row,Date.parse(time)).status.key,status);
 }
});

test('embedded bilingual schedule shares the direct ICS recurrence and discards stale evidence', () => {
  const shell = '<template id="tantoraSavedSchedule" data-schedule="null"></template>';
  const payload = html => JSON.parse(html.match(/data-schedule="([^"]*)"/)[1]
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
  const emitted = embedTantoraSavedSchedule(shell, row);
  const { ar, en, id, city, ...recurrence } = payload(emitted);
  assert.deepEqual(recurrence, tantoraRecurrence(row));
  assert.deepEqual([ar, en], [{ title: f.title, venue: f.venue }, { title: f.titleEn, venue: f.venueEn }]);
  assert.equal(id, f.id);
  assert.equal(city, 'AlUla');
  assert.equal(embedTantoraSavedSchedule(emitted, { ...row, sessions: [] }), shell);
  assert.equal(embedTantoraSavedSchedule(emitted, undefined), shell);
});
