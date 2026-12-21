import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import { load } from 'cheerio';
import { getEventRuntime } from './event-kind-utils.mjs';
import { refineCatalogCards, isReviewedMismatchedCrop, coverIllustrationNote } from './event-card-design.mjs';
const read=p=>fs.readFileSync('dist/'+p,'utf8');
const marker='eventlive-card-design';
const ar=read('events.html'),en=read('en/events.html');
assert.equal(refineCatalogCards(ar),ar,'idempotent catalog structure');
// v2 (events-page-redesign.mjs) replaces the whole legacy card template, so the
// fail-closed fixture removes the v2 marker: refine must then demand the legacy shell.
assert.match(ar,/eventlive-card-v2 BEGIN/,'events.html carries the v2 card template');
const corrupt=ar.replace('eventlive-card-v2 BEGIN','eventlive-card-v2 GONE');
assert.notEqual(corrupt,ar,'negative fixture must mutate the expected card structure');
assert.throws(()=>refineCatalogCards(corrupt),/catalog card shell changed/,'fail closed when catalog structure is unexpectedly changed');
for(const page of ['index.html','en/index.html','events.html','en/events.html','this-week.html','en/this-week.html','cities/riyadh.html','en/cities/riyadh.html']){
 const h=read(page),$=load(h);
 assert.equal($('style#'+marker).length,1,page+' exactly one scoped card stylesheet');
}
const cardFontFiles = ['IBMPlexSansArabic-Regular.woff2','IBMPlexSansArabic-Bold.woff2','IBMPlexSans-Regular.woff2','IBMPlexSans-Bold.woff2'];
const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');
for (const name of cardFontFiles) {
 const source=fs.readFileSync(`assets/fonts/eventlive/${name}`), output=fs.readFileSync(`dist/assets/fonts/eventlive/${name}`);
 assert.equal(output.subarray(0,4).toString(),'wOF2',name);
 assert.equal(sha256(output),sha256(source),name+' local font bytes');
 assert.match(ar,new RegExp('/assets/fonts/eventlive/'+name));
}
assert.match(read('assets/fonts/eventlive/OFL-Arabic.txt'),/SIL OPEN FONT LICENSE/);
assert.equal(coverIllustrationNote('/assets/event-covers/example.svg'),'<span class="evc-cover-note">غلاف توضيحي</span>');
assert.equal(coverIllustrationNote('/assets/event-images/example.jpg'),'');
let disclosureChecks=0;
for (const page of ['index.html','en/index.html','this-week.html','en/this-week.html','cities/riyadh.html','en/cities/riyadh.html']) {
 const $=load(read(page)), locale=page.startsWith('en/')?'en':'ar';
 $('article.card[data-event-start]').each((_,card)=>{
  const image=$(card).find('a.cover img,img.cover').first().attr('src')||'';
  const note=$(card).find('.evc-cover-note');
  if(image.includes('/assets/event-covers/')) {
    assert.equal(note.length,1,page+' cover disclosure');
    assert.equal(note.text(),locale==='en'?'Illustrative cover':'غلاف توضيحي',page);
  } else assert.equal(note.length,0,page+' original photo has no illustrative marker');
  disclosureChecks++;
 });
}
assert.ok(disclosureChecks>10);
assert.match(ar,/UI\.note[\s\S]*\bnote:'غلاف توضيحي'[\s\S]*evc-cover-note[^\n]{0,60}UI\.note|\bnote:'غلاف توضيحي'[\s\S]*evc-cover-note[^\n]{0,60}UI\.note/);
assert.match(en,/\bnote:'Illustrative cover'[\s\S]*evc-cover-note[^\n]{0,60}UI\.note/);
assert.doesNotMatch(en,/evc-cover-note.{0,100}غلاف توضيحي/);
for(const h of [ar,en]){
 assert.equal((h.match(/eventlive-card-status-v1 BEGIN/g)||[]).length,1);
 assert.equal((h.match(/eventlive-card-status-v1 END/g)||[]).length,1);
 assert.doesNotMatch(h,/event\.richness_score\s*\?/, 'no visitor-facing internal quality score');
 assert.doesNotMatch(h,/event\.sessions_count\s*\+[^\n]+event\.tracks_count/, 'no inferred count/zero operational noise');
 assert.match(h,/data-save-event=/);assert.match(h,/class="ev-ico" href=/);assert.match(h,/aria-label="' \+ UI\.addCal/);// compact card: 1 primary + 2 icon actions
}
const status=ar.match(/\/\* eventlive-card-status-v1 BEGIN \*\/([\s\S]*?)\/\* eventlive-card-status-v1 END \*\//)[1];
const begin=Date.parse('2026-12-09T20:00:00+03:00');
let cases=0;
for(const precision of ['exact','official-session-times','date-only-defaulted','unknown','exact-start-estimated-end',undefined]){
 for(const event_kind of ['moment','program',undefined]){
  for(const duration of [2,24,25,72,360]){
   for(const diff of [-1,0,1,duration+1]){
    const event={starts_at:new Date(begin).toISOString(),ends_at:new Date(begin+duration*3600000).toISOString(),time_precision:precision,event_kind};
    const now=begin+diff*3600000;
    const ctx={Date:class extends Date{static now(){return now}},Intl,formatRemaining:()=> 'clock'};
    vm.createContext(ctx);vm.runInContext(status,ctx);
    const d=ctx.computeStatus(event),expected=getEventRuntime(event,now).status;
    assert.equal(d.key,expected.key,JSON.stringify(event));
    assert.equal(d.label,expected.label,JSON.stringify(event));
    if(!['exact','official-session-times'].includes(precision))assert.match(d.note,/وقت غير مؤكد/);
    cases++;
   }
  }
 }
}
const catalog=JSON.parse(read('events-catalog.json')).events;
const english=JSON.parse(read('en/events-catalog.json')).events;
let formatterConstructions=0;
class CountingFormatter extends Intl.DateTimeFormat {constructor(...args){super(...args);formatterConstructions++;}}
const sortContext={Date:class extends Date{static now(){return begin}},Intl:{DateTimeFormat:CountingFormatter},formatRemaining:()=> 'clock'};
vm.createContext(sortContext);vm.runInContext(status,sortContext);
const order={live:0,upcoming:1,ongoing:2,draft:3,ended:4};
for(const event of catalog)assert.equal(sortContext.computeStatus(event).key,getEventRuntime(event,begin).status.key);
catalog.slice().sort((a,b)=>order[sortContext.computeStatus(a).key]-order[sortContext.computeStatus(b).key]||Date.parse(a.starts_at)-Date.parse(b.starts_at));
assert.ok(formatterConstructions<=2,'catalog must reuse Intl formatters, not construct them in sort comparisons: '+formatterConstructions);

const publicEvents=JSON.parse(read('events.json')).events;
const byId=new Map(publicEvents.map(e=>[e.id,e]));
assert.equal(catalog.length,english.length);
assert.ok(catalog.length>=20);
for(let i=0;i<catalog.length;i++){
 const a=catalog[i],e=english[i],o=byId.get(a.id);assert.ok(o,a.id);
 assert.equal(a.time_precision,o.time_precision||'unknown',a.id);
 assert.equal(e.id,a.id);assert.equal(e.time_precision,a.time_precision,a.id);
}
// Existing verified EN cover text is the source witness, not a new translation.
const translatedCatalogExample = 'event-الترشح-للدبلوم-المتوسط-تجربة-العميل-حضوري-بالتعاون-مع-جمعية-الرياض-للتنم';
const translated = english.find(e=>e.id===translatedCatalogExample);
assert.ok(translated && translated.image_url.startsWith('/assets/event-covers/en/'),'existing localized cover');
assert.doesNotMatch(translated.title,/[؀-ۿ]/u,'catalog must use the resolved EN title');
assert.ok(translated.audience_urls.some(a=>a.label==='Students and graduates'),'translated audience link matches existing label');
const sampleCover=load(read(translated.image_url.slice(1)),{xmlMode:true});
assert.equal(translated.title,sampleCover('svg').attr('aria-label'),'catalog title equals actual EN cover identity');
let matchedEnglishCoverTitles=0;
for(const event of english.filter(e=>String(e.image_url).startsWith('/assets/event-covers/en/'))){
 const svg=load(read(event.image_url.slice(1)),{xmlMode:true});
 assert.equal(event.title,svg('svg').attr('aria-label'),event.id+' translated catalog/cover title parity');matchedEnglishCoverTitles++;
}
assert.ok(matchedEnglishCoverTitles>=20);
assert.equal(english.find(e=>e.id==='event-عىل-خطى-ابن-بطوطة')?.title,'In the Footsteps of Ibn Battuta','source-faithful title, not cached Wrong!');
const suppressed=[
 ["event-دخول-مسائي-حصري-إىل-دادان","/assets/event-images/visit-saudi-summer-2026-p039-bottom-right.jpg"],
 ["event-بطولة-الفنون-القتالية","/assets/event-images/visit-saudi-summer-2026-p054-top-left.jpg"],
 ["event-مسار-المشي-بين-معالم-الحِ-جر-الجيولوُجية","/assets/event-images/visit-saudi-summer-2026-p038-top-left.jpg"],
 ["event-من-البلدة-القديمة-إىل-الواحة-تجربة-الكتشاف-التراث","/assets/event-images/visit-saudi-summer-2026-p038-bottom-right.jpg"],
 ["event-سباق-ماراثون-الشرقية-الدولي","/assets/event-images/visit-saudi-summer-2026-p054-top-right.jpg"],
 ["event-سك-عىل-والدك","/assets/event-images/visit-saudi-summer-2026-p007-bottom-left.jpg"],
 ["event-معرض-ثقل-الذكريات","/assets/event-images/visit-saudi-summer-2026-p008-top-right.jpg"],
 ["event-ترايثلون-وادي-عشار","/assets/event-images/visit-saudi-summer-2026-p041-bottom-right.jpg"],
 ["event-معرض-الرياض-الدولي-للكتاب","/assets/event-images/visit-saudi-summer-2026-p007-top-left.jpg"],
 ["event-فعالية-اليوم-العالمي-للغة-العربية","/assets/event-images/visit-saudi-summer-2026-p008-top-left.jpg"],
 ["event-نصف-ماراثون-العال","/assets/event-images/visit-saudi-summer-2026-p041-bottom-left.jpg"],
 ["event-كور-يونيتي-العال","/assets/event-images/visit-saudi-summer-2026-p040-bottom-left.jpg"],
 ["event-الدويتو","/assets/event-images/visit-saudi-summer-2026-p008-bottom-right.jpg"],
 ["event-العمدة","/assets/event-images/visit-saudi-summer-2026-p008-bottom-left.jpg"],
 ["event-منتصف-النهار-يف-طنطورة","/assets/event-images/visit-saudi-summer-2026-p042-top-left.jpg"],
 ["event-احتفالية-طنطورة-بالتعاون-مع-صُ-نع-يف-السعودية","/assets/event-images/visit-saudi-summer-2026-p040-top-right.jpg"],
 ["event-الديفا","/assets/event-images/visit-saudi-summer-2026-p009-bottom-right.jpg"],
 ["event-عىل-خطى-ابن-بطوطة","/assets/event-images/visit-saudi-summer-2026-p041-top-left.jpg"],
 ["event-عىل-موج-الخبر","/assets/event-images/visit-saudi-summer-2026-p053-bottom-left.jpg"],
 ["event-سمار-يف-الرياض","/assets/event-images/visit-saudi-summer-2026-p004-top-left.jpg"],
 ["event-سوالف-الحي","/assets/event-images/visit-saudi-summer-2026-p053-top-right.jpg"],
 ["event-مكونات-البخور","/assets/event-images/visit-saudi-summer-2026-p039-top-left.jpg"],
 ["event-ُجولة-األطفال-يف-البلدة-القديمة","/assets/event-images/visit-saudi-summer-2026-p042-top-right.jpg"],
 ["event-قاعة-عطور-اإلرث","/assets/event-images/visit-saudi-summer-2026-p042-bottom-right.jpg"]
];
for(const [id,bad] of suppressed){
 assert.equal(isReviewedMismatchedCrop(id,bad),true);
 assert.equal(isReviewedMismatchedCrop(id,'https://eventme.live'+bad),true);
 assert.equal(isReviewedMismatchedCrop(id,'/assets/event-images/verified-new.jpg'),false);
 assert.equal(isReviewedMismatchedCrop('different-event',bad),false);
 const result=catalog.find(e=>e.id===id),enResult=english.find(e=>e.id===id);
 assert.ok(result.image_url.startsWith('/assets/event-covers/'),id+' fallback');
 assert.ok(enResult.image_url.includes('/assets/event-covers/'),id+' EN fallback');
 assert.doesNotMatch(result.image_url,/visit-saudi-summer-2026/);
 assert.match(result.image_alt,/غلاف EventLive/);
 const h=read('events/'+id+'.html');
 const $=load(h);assert.ok($('meta[property="og:image"]').attr('content').includes('/assets/event-covers/'));
}
console.log(JSON.stringify({status:'PASS',surfaceStyles:8,clockCases:cases,arEnPrecision:cataloGSize(catalog,english),reviewedMismatchedCrops:suppressed.length,disclosureChecks,matchedEnglishCoverTitles,localFonts:cardFontFiles.length}));
function cataloGSize(a,b){return a.length+b.length;}
