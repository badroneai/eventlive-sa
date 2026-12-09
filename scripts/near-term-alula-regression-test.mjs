import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { load } from 'cheerio';
import { collapseCuratedPublicDuplicates, CURATED_PUBLIC_DUPLICATE_PAIRS } from './curated-public-duplicates.mjs';
const raw=JSON.parse(fs.readFileSync('data/events_catalog.json')).events;
const pairs=CURATED_PUBLIC_DUPLICATE_PAIRS.filter(x=>x.kind==='confirmed-same-event-authoritative-primary');
assert.equal(pairs.length,2);
const get=id=>raw.find(e=>e.id===id);
const projection=rows=>rows.map(r=>({...structuredClone(r),file_slug:r.id,detail_url:'./events/'+r.id+'.html',url:'./events/'+r.id+'.html',ics_url:'./events/'+r.id+'.ics',
 sessions:r.sessions?.length?structuredClone(r.sessions):[{session_type:'attendance-window',inferred:true,source:'event-start-end'}]}));
let negative=0;
for(const pair of pairs){
 const a=get(pair.alias.id),b=get(pair.primary.id),input=[a,b],pub=projection(input);
 assert.equal(a.city,'AlUla');assert.equal(b.city,'AlUla');assert.equal(a.evidence_url,b.source_url);
 const orig=JSON.stringify(input),out=collapseCuratedPublicDuplicates(pub,input);
 assert.deepEqual([...out.redirects],[[a.id,b.id]]);
 assert.deepEqual(out.events.map(e=>e.id),[b.id]);
 assert.equal(JSON.stringify(input),orig);
 const compat=out.retainedAliases[0];
 assert.equal(compat.id,a.id);assert.equal(compat.file_slug,a.id);assert.equal(compat.ics_url,pub[0].ics_url);
 for(const k of ['city','venue','starts_at','ends_at','time_precision','source_url','evidence_url','sessions','price_label'])assert.deepEqual(compat[k],pub[1][k],k);
 for(const side of ['alias','primary'])for(const field of Object.keys(pair[side]).filter(k=>k!=='id')){
   const changed=structuredClone(input); changed.find(e=>e.id===pair[side].id)[field]='changed for negative control';
   assert.equal(collapseCuratedPublicDuplicates(projection(changed),changed).redirects.size,0,side+field);negative++;
 }
 for(const field of ['city','venue','starts_at','ends_at','source_url','evidence_url','time_precision']){
   const altered=projection(input);altered[1][field]='changed for normalized control';
   assert.equal(collapseCuratedPublicDuplicates(altered,input).redirects.size,0,field);negative++;
 }
 const aliasAgenda=projection(input);aliasAgenda[0].sessions=[{session_type:'official-program-session'}];
 assert.equal(collapseCuratedPublicDuplicates(aliasAgenda,input).redirects.size,0);negative++;
 const localized=projection(input);localized[1].venue='الاسم المترجم';localized[1].venue_original=b.venue;
 assert.equal(collapseCuratedPublicDuplicates(localized,input).redirects.size,1);
}
const dadanId='event-دخول-مسائي-حصري-إىل-دادان',d=get(dadanId);
assert.equal(d.city,'AlUla');assert.equal(d.venue,'Dadan Visitor Centre');assert.equal(d.sessions.length,6);
assert.equal(d.time_precision,'date-only-defaulted');assert.equal(d.price_label,'SAR 60');
const exp=[];
for(const date of ['2026-11-26','2026-12-03','2026-12-10'])for(const [start,end] of [['19:00','20:00'],['20:30','21:30']])
 exp.push([date+'T'+start+':00+03:00',date+'T'+end+':00+03:00']);
assert.deepEqual(d.sessions.map(s=>[s.starts_at,s.ends_at]),exp);
let publicChecks=0;
if(process.argv.includes('--dist-check')){
 const read=f=>fs.readFileSync(path.join('dist',f),'utf8');
 const pub=JSON.parse(read('events-catalog.json')).events;
 const sitemap=read('sitemap.xml'),allIcs=read('feeds/all.ics');
 for(const pair of pairs){
  const a=pair.alias.id,b=pair.primary.id;
  assert.ok(!pub.some(e=>e.id===a));assert.ok(pub.some(e=>e.id===b));
  for(const locale of ['', 'en/']){
   const file=locale+'events/'+a+'.html',html=read(file),$=load(html);
   const canonical=$('link[rel=canonical]').attr('href');
   assert.ok(decodeURIComponent(canonical).endsWith('/'+b+'.html'),file+' canonical');
   const refresh=$('meta[http-equiv=refresh]').attr('content');
   assert.ok(refresh?.includes(b+'.html'),file+' refresh');
   publicChecks+=2;
   // Legacy JSON routes, where emitted, must carry current official identity.
   const jp=locale+'events/'+a+'.json';
   if(fs.existsSync(path.join('dist',jp))){
    const j=JSON.parse(read(jp));assert.ok(['AlUla','العلا'].includes(j.city));assert.ok(!/(?:Jeddah|جدة)/.test(j.venue_address||''));assert.equal(j.source_url,pair.primary.source_url);
    assert.deepEqual([j.starts_at,j.ends_at],[pair.primary.starts_at,pair.primary.ends_at]);publicChecks++;
   }
  }
  const oldIcs=read('events/'+a+'.ics');
  assert.ok(oldIcs.includes('UID:'+a+'@eventme.live'));assert.ok(!/(?:Jeddah|جدة)/.test(oldIcs));assert.match(oldIcs,/DTSTART;VALUE=DATE:/);
  assert.ok(!allIcs.includes('UID:'+a+'@eventme.live'));assert.ok(allIcs.includes('UID:'+b+'@eventme.live'));
  assert.ok(!decodeURI(sitemap).includes('/events/'+a+'.html'));publicChecks+=6;
 }
 const dj=JSON.parse(read('events/'+dadanId+'.json'));
 assert.ok(['AlUla','العلا'].includes(dj.city));assert.ok(!/(?:Jeddah|جدة)/.test(dj.venue_address||''));assert.equal(dj.official_sessions_count,6);assert.equal(dj.source_url,d.source_url);
 assert.deepEqual(dj.sessions.map(s=>[s.starts_at,s.ends_at]),exp);publicChecks+=4;
 for(const locale of ['','en/']){
  const $=load(read(locale+'events/'+dadanId+'.html'));assert.equal($('[data-session-item]').length,6);
  const schema=JSON.parse($('script[type="application/ld+json"]').toArray().map(n=>$(n).html()).find(s=>s.includes('"@type":"Event"')||s.includes('"@type": "Event"')));
  const event=schema['@type']==='Event'?schema:(schema['@graph']||[]).find(x=>x['@type']==='Event');
  assert.ok(event,'Event schema');assert.equal(event.startDate,'2026-11-26');assert.equal(event.endDate,'2026-12-10');
  assert.ok(event.subEvent?.length===6);assert.equal(String(event.offers?.price),'60');
  publicChecks+=5;
 }
}
console.log(JSON.stringify({status:'PASS',pairs:pairs.length,negative,dadanSessions:d.sessions.length,publicChecks}));
