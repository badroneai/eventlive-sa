import assert from 'node:assert/strict';
import fs from 'node:fs';
import { homeDayCatalogIds, homeShelfSummary, homeShelfCount, homeShelfSlot, latinDisplayDigits, orderHomeShelf, selectFeaturedHomeShelves, sourceImageIndex } from './home-shelf-quality.mjs';
const now = Date.parse('2026-12-20T12:00:00+03:00');
const image = '/assets/event-images/real.webp';
const origin = 'https://host.test/image/real.webp';
const proof = { [origin]: { public_path: image, content_type: 'image/webp', bytes: 500, event_ids: ['exact','session','duplicate','tomorrow'] } };
const index = sourceImageIndex(proof);
const base = { id:'exact', status:'upcoming', image_url:image, image_source_url:'https://host.test/events/real', original_image_url:origin,
  source_url:'https://host.test/events/real', starts_at:'2026-12-20T13:00:00+03:00', ends_at:'2026-12-20T15:00:00+03:00', time_precision:'exact' };
const session = { session_type:'official-session', starts_at:'2026-12-20T13:30:00+03:00', ends_at:'2026-12-20T14:00:00+03:00', source_url:'https://host.test/program/session' };
const nextSession = { ...session, starts_at:'2026-12-21T09:00:00+03:00', ends_at:'2026-12-21T10:00:00+03:00' };
const ending = {0:'لا فعاليات اليوم',1:'فعالية واحدة اليوم',2:'فعاليتان اليوم',3:'3 فعاليات اليوم',10:'10 فعاليات اليوم',11:'11 فعالية اليوم',99:'99 فعالية اليوم',100:'100 فعالية اليوم'};
for (const [n, ar] of Object.entries(ending)) assert.equal(homeShelfCount(Number(n),'today'),ar);
assert.equal(homeShelfCount(2,'tomorrow'),'فعاليتان غدًا');
assert.equal(homeShelfCount(2,'tomorrow','en'),'2 events tomorrow');
assert.equal(homeShelfCount(1,'week','en'),'1 event this week');
assert.equal(latinDisplayDigits('x ١٢٣٤٥٦٧٨٩٠ ۱۲۳۴۵۶۷۸۹۰ +03:00'),'x 1234567890 1234567890 +03:00');

assert.equal(homeShelfSlot(base,'today',now,index)?.kind,'event');
const programWindow = { ...base, starts_at:'2026-12-19T23:00:00+03:00',ends_at:'2026-12-27T14:00:00+03:00'};
assert.equal(homeShelfSlot(programWindow,'today',now,index),null);
assert.equal(homeShelfSlot({...programWindow,sessions:[session]},'today',now,index)?.start, session.starts_at);
assert.equal(homeShelfSlot({...base, starts_at:'2026-12-19T23:00:00+03:00',ends_at:'2026-12-20T14:00:00+03:00'},'today',Date.parse('2026-12-20T00:00:00+03:00'),index)?.kind,'event');
assert.equal(homeShelfSlot({ ...base, time_precision:'official-session-times', sessions:[session] },'today',now,index)?.source,session.source_url);
assert.equal(homeShelfSlot({ ...base,image_url:origin },'today',now,index)?.kind,'event');
for(const [reason, event, evidence=index] of [
  ['illustrative', {...base,image_url:'/assets/event-covers/example.svg'}],
  ['generic', {...base,image_url:'./assets/eventlive-hero.png'}],
  ['no photo', {...base,image_url:''}],
  ['foreign image origin', {...base,image_source_url:'https://different.test/events/real',image_url:origin}],
  ['mismatched cache ID and source image', {...base,id:'other',original_image_url:'https://host.test/images/other.png'}],
  ['unknown cache', base, new Map()],
  ['stale cache',base,sourceImageIndex({[origin]:{...proof[origin],stale:true}})],
  ['no page provenance', {...base,image_source_url:'',evidence_url:''}],
  ['unconfirmed', {...base,time_precision:'date-only'}],
  ['official precision without slot', {...base,time_precision:'official-session-times'}],
  ['guessed session', {...base,time_precision:'unknown',sessions:[{...session,session_type:'estimated'}]}],
  ['bad time', {...base,starts_at:'2026-12-20'}],
  ['negative duration', {...base,ends_at:'2026-12-20T11:00:00+03:00'}],
  ['ended', {...base,status:'ended'}]
]) assert.equal(homeShelfSlot(event,'today',now,evidence),null,reason);

const rows = [base, {...base,id:'session',time_precision:'unknown',sessions:[nextSession,session]},
  {...base,id:'tomorrow',time_precision:'official-session-times',sessions:[nextSession]},
  {...base,id:'uncertain',time_precision:'date-only'}];
const result = selectFeaturedHomeShelves(rows,now,index);
assert.deepEqual([...result.today.keys()],['exact','session']);
assert.deepEqual([...result.tomorrow.keys()],['tomorrow']);
assert.equal(rows.length,4);
assert.ok(homeDayCatalogIds(rows,'today',now).has('uncertain'));
assert.ok(homeDayCatalogIds(rows,'tomorrow',now).has('session'));
assert.equal(homeShelfSummary(2,'today','catalog'),'في الكتالوج: فعاليتان اليوم');
assert.equal(homeShelfSummary(1,'tomorrow','shown','en'),'Shown with a sourced image and confirmed time: 1 event tomorrow');
assert.ok(rows.some(x=>x.id==='uncertain'),'catalog input must remain untouched');
// Equal slot starts (2026-12-20 sync, run 50671653627: three sourced 09:00 sessions).
// The shelf order is total and independent of input order: slot start, then the
// attendance-priority rule (title in Arabic collation), then id.
const tie = (id, title, start) => ({ ...base, id, title, image_url: origin, starts_at: start, ends_at: '2026-12-20T15:00:00+03:00' });
const ties = [tie('tie-z', 'ب', '2026-12-20T13:00:00+03:00'), tie('tie-a', 'ب', '2026-12-20T13:00:00+03:00'),
  tie('tie-m', 'أ', '2026-12-20T13:00:00+03:00'), tie('early', 'ي', '2026-12-20T12:30:00+03:00')];
const perms = (xs) => xs.length < 2 ? [xs] : xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map(rest => [x, ...rest]));
for (const order of perms(ties)) {
  const shelf = selectFeaturedHomeShelves(order, now, index).today;
  assert.equal(shelf.size, 4, 'every sourced tie is eligible');
  assert.deepEqual(orderHomeShelf(order, shelf, now).map(event => event.id), ['early', 'tie-m', 'tie-a', 'tie-z'],
    `equal-start shelf order must not depend on input order (${order.map(event => event.id).join(',')})`);
}
// Optional fresh catalog evidence. A zero result is honest and not a volume-based gate.
const catalog = process.argv[2];
if (catalog) {
  const data = JSON.parse(fs.readFileSync(catalog,'utf8'));
  const built = Date.parse(data.generated_at || data.built_at || data.updated_at || '');
  const manifest = JSON.parse(fs.readFileSync('data/event_image_cache_manifest.json','utf8'));
  const publicRows = data.events;
  assert.ok(Array.isArray(publicRows) && publicRows.length);
  const all = selectFeaturedHomeShelves(publicRows,Number.isFinite(built) ? built : now,sourceImageIndex(manifest.images));
  for(const [,slot] of [...all.today,...all.tomorrow]) assert.ok(isNaN(slot.start) && Number.isFinite(Date.parse(slot.start)) && slot.source);
  assert.equal([...all.today.keys()].filter(id=>all.tomorrow.has(id)).length,0);
  console.log(JSON.stringify({catalog:publicRows.length,eligibleToday:all.today.size,eligibleTomorrow:all.tomorrow.size}));
}
console.log('HOME_SHELF_QUALITY_OK source-photo/source-time negative cases, distinct projection, calendar plural and digit classes');
