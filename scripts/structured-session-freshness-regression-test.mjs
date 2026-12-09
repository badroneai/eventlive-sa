import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import {parse} from 'acorn';
const src=fs.readFileSync('scripts/generate-site.mjs','utf8'), ast=parse(src,{ecmaVersion:'latest',sourceType:'module'});
const node=ast.body.find(n=>n.type==='FunctionDeclaration'&&n.id.name==='structuredSessionRows');assert.ok(node);const pick=vm.runInNewContext('('+src.slice(node.start,node.end)+')');
const now=Date.parse('2026-12-09T15:00:00+03:00');
const catalog=JSON.parse(fs.readFileSync('data/events_catalog.json')).events;
for(const [id,total,future] of [['event-qissa-bi-qissa-swap-a-story',30,8],['event-hegra-childrens-tour',32,24]]){
 const e=catalog.find(x=>x.id===id);assert.equal(e.sessions.length,total);const old=e.sessions.slice(0,20),out=pick(e.sessions,now);
 assert.equal(out.length,20);const live=out.filter(r=>Date.parse(r.session.ends_at)>=now);
 assert.equal(live.length,Math.min(20,future));assert.ok(out.every(r=>e.sessions[r.index]===r.session));
 console.log(id,'old upcoming',old.filter(s=>Date.parse(s.ends_at)>=now).length,'new upcoming',live.length,'cap preserved',out.length);
}
const fixtures=[
 [{id:'historical',ends_at:'2026-12-08T18:00:00+03:00'},{id:'boundary',ends_at:'2026-12-09T15:00:00+03:00'},{id:'future',ends_at:'2026-12-10T10:00:00+03:00'}],
 [{id:'dated',ends_at:'2026-12-08T18:00:00+03:00'},{id:'invalid',ends_at:'invalid'}]
];
assert.equal(JSON.stringify(pick(fixtures[0],now,2).map(r=>r.index)),JSON.stringify([1,2]));
assert.equal(JSON.stringify(pick(fixtures[1],now).map(r=>r.index)),JSON.stringify([0,1]));
assert.equal(pick([],now).length,0);
console.log('STRUCTURED_SESSION_FRESHNESS_OK 2 real schedules + boundary/history/empty controls');
