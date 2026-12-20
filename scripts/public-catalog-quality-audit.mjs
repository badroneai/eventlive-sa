import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { projectPublicCatalogQuality, publicNameKey, publicOccurrenceKey, applyOfficialVenueDisplay, isBrokenArabic } from './public-catalog-quality.mjs';
const [BASE,OUT]=process.argv.slice(2);if(!BASE||!OUT)throw Error('usage: node audit.mjs data-directory output-directory');
const json=(p)=>JSON.parse(fs.readFileSync(p));
const sha=(x)=>JSON.stringify(x);
const catalog=json(path.join(BASE,'data/events_catalog.json')).events;
const ended=json(path.join(BASE,'data/source_ended_events.json')).ended_events;
const input=[...catalog.map(r=>[r,'catalog']),...ended.map(r=>[r,'ended'])];
const original=sha(input);
let patched=input.map(([r,g])=>[r,g]);
try {
 const {correctLegacyTantora}=await import(new URL('file://'+path.resolve(BASE,'scripts/tantora-source-correction.mjs')));
 patched=input.map(([r,g])=>[g==='catalog'?correctLegacyTantora(r):r,g]);
}catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND')throw e;}
const {records,audit,after,holds,corrections,variants}=projectPublicCatalogQuality(patched);
assert.equal(sha(input),original,'source input mutated');
const projectedMap=new Map(records.map(([r])=>[r.id,r]));
const clone=(o)=>({...o,id:o.id+'-copy'});
const form=(id,v={})=>({id,city:'Riyadh',venue:'Riyadh Venue',source_url:'https://official.test/list/club',title:'معرض التقنية',starts_at:'2026-12-20T10:00:00+03:00',ends_at:'2026-12-20T11:00:00+03:00',...v});
const checks=[];
function test(name,fn){fn();checks.push(name);}
test('exact same official occurrence deduplicated, alias recorded',()=>{
 const row=form('sample'); const x=projectPublicCatalogQuality([row,clone(row)]);
 assert.equal(x.records.length,1);assert.equal(x.holds[0].collapsed_onto,row.id);
});
test('same URL and calendar day but two actual session intervals preserved',()=>{
 const row=form('sample');const x=projectPublicCatalogQuality([row,form('afternoon',{starts_at:'2026-12-20T14:00:00+03:00',ends_at:'2026-12-20T15:00:00+03:00'})]);assert.equal(x.records.length,2);assert.notEqual(publicOccurrenceKey(x.records[0][0]),publicOccurrenceKey(x.records[1][0]));
});
test('two programs with same envelope and different named sessions preserved',()=>{
 const aa=form('aa',{sessions:[{title:'أولى',starts_at:'2026-12-20T10:00:00+03:00',ends_at:'2026-12-20T11:00:00+03:00'}]});
 const bb=form('bb',{sessions:[{title:'ثانية',starts_at:'2026-12-20T10:00:00+03:00',ends_at:'2026-12-20T11:00:00+03:00'}]});
 assert.equal(projectPublicCatalogQuality([aa,bb]).records.length,2);
});
test('repeat edition different date or meaningful URL id preserved',()=>{
 const row=form('sample');const another=form('new-day',{starts_at:'2026-12-21T10:00:00+03:00',ends_at:'2026-12-21T11:00:00+03:00'});
 assert.equal(projectPublicCatalogQuality([row,another]).records.length,2);
 assert.equal(projectPublicCatalogQuality([row,form('id-diff',{source_url:row.source_url+'?id=3'})]).records.length,2);
 assert.equal(projectPublicCatalogQuality([row,form('utm-same',{source_url:row.source_url+'?utm_source=ad'})]).records.length,1);
});
test('different venue conflict not assigned by confidence without evidence',()=>{
 assert.equal(projectPublicCatalogQuality([form('x',{venue:'Riyadh Front Exhibition & Conference Center',city:'Jeddah'})]).holds[0].reason,'quality-venue-city-disagreement');
});
test('verified names of two distinct Riyadh centers are not conflated',()=>{
 const x=projectPublicCatalogQuality([form('a',{venue:'Riyadh Front Exhibition & Conference Center'}),form('b',{source_url:'https://official.test/b/event',venue:'Riyadh International Convention & Exhibition Center'})]);
 assert.equal(x.records.length,2);
 const a=applyOfficialVenueDisplay({},x.records[0][0]),b=applyOfficialVenueDisplay({},x.records[1][0]);
 assert.equal(a.venue,'واجهة الرياض للمعارض والمؤتمرات');assert.equal(b.venue,'مركز الرياض الدولي للمؤتمرات والمعارض');assert.notEqual(a.venue,b.venue);
});
test('unproven cities always held for a metadata match from a generic PDF',()=>{
 const raw=form('first',{city:'Jeddah',title:'عنوان صحيح',source_url:'https://www.visitsaudi.com/content/dam/documents/saudi-calendar-ar.pdf',source_label:'Visit Saudi Summer Calendar PDF'});
 assert.equal(projectPublicCatalogQuality([raw]).holds[0].reason,'quality-legacy-pdf-needs-event-specific-evidence');
});
test('broken title is not publicly guessed',()=>{
 assert.equal(projectPublicCatalogQuality([form('dirty',{title:'مهرُجان تمور األحساًء المصنعة'})]).holds[0].reason,'quality-arabic-public-text-review');
 assert.equal(publicNameKey('تجربة إرشادية'),'تجربة ارشادية');
});
test('format does not become directions, and both example names preserved',()=>{
 const z=applyOfficialVenueDisplay({maps_url:'https://map.example',directions_url:'https://map.example',venue:'داخل الفرد'},projectedMap.get('event-ipo-readiness-program'));
 assert.equal(z.venue,'المكان غير معلن');assert.equal(z.maps_url,'');assert.equal(z.directions_url,'');
 assert.equal(projectedMap.get('event-in-act-act-xii-new-years-eve').public_venue_label_ar,'Plot K, JAX District');
});
test('Arabic sukun before hamza is valid; orphan shadda is not',()=>{
 assert.equal(isBrokenArabic('بَدْءاً من قرى المدينة',false),false);
 assert.equal(isBrokenArabic('سج ّل الآن',false),true);
 assert.equal(isBrokenArabic('تمور األحساًء المصنعة',true),true);
});
test('Madinah history keeps two separately sourced occurrences; no broken public summary',()=>{
 const r1=[...projectedMap.values()].find(x=>x.source_url?.endsWith('circular=407')&&x.starts_at?.startsWith('2025-11-15'));
 const r2=[...projectedMap.values()].find(x=>x.source_url?.endsWith('circular=266')&&x.starts_at?.startsWith('2024-06-27'));
 assert.ok(r1&&r2);assert.notEqual(r1.id,r2.id);
 assert.equal(isBrokenArabic(r1.summary,false),false);assert.equal(isBrokenArabic(r2.summary,false),false);
 assert.match(r2.summary,/بَدْءاً/u);
});
test('Arabic PDF display ligatures normalize in actual Jazan summary',()=>{
 const z=[...projectedMap.values()].find(x=>x.id==='event-استراتيجيات-النمو-عبر-snap-chat-tiktok-والذكاء-الاصطناعي');
 assert.ok(z);
 assert.ok(z.summary.includes('المحور الأول'));
 assert.doesNotMatch(z.summary,/[\ufb50-\ufdff\ufe70-\ufefe]/u);
});
test('all three festival claims withheld rather than invent date or collapse edition',()=>{
 const ahsa=holds.filter(h=>h.verified_city==='Al Ahsa');
 assert.equal(ahsa.length,3);assert.ok(ahsa.every(h=>h.evidence?.includes('2133656019636994403')));
});
test('reviewed Tantora survives with original id and eight event-specific sessions',()=>{
 const r=projectedMap.get('event-منتصف-النهار-يف-طنطورة');
 assert.equal(r.city,'AlUla');assert.equal(r.sessions.length,8);
 assert.ok(r.directions_url.includes('maps.app.goo.gl'));
});
test('full projection contains no known broken Arabic, hard duplicates or unverified PDF rows',()=>{
 assert.equal(after.brokenArabic,0);assert.equal(after.exactDuplicateRows,0);assert.equal(after.legacyPdfUnverified,0);
});
audit.ids=audit.ids.size;
fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(path.join(OUT,'quality-audit-full.json'),JSON.stringify({input:{catalog:catalog.length,ended:ended.length},audit,after,holds,corrections,variants,checks},null,2)+'\n');
console.log(JSON.stringify({input:{catalog:catalog.length,ended:ended.length},checks:checks.length, before:{rows:audit.rows,pdf:audit.legacyPdf,verified:audit.legacyPdfVerified,pdfCitySignals:audit.pdfCitySignals.length,arabic:audit.brokenText.length,aliasMapped:audit.knownVenueAliases.length,formatAsVenue:audit.modeAsVenue.length,sameOccurrenceGroups:audit.exactDuplicateGroups.length,keepDifferentOccurrences:audit.sourceCollisionPreserved.length},after, holds:holds.reduce((m,h)=>(m[h.reason]=(m[h.reason]||0)+1,m),{}), corrections:corrections.length},null,2));
