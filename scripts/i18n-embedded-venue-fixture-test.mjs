// Stable fixture for the old real-world recurring venue-label leak even after
// the source has been corrected to a branded venue. Uses the real generators.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { load } from 'cheerio';
import { reviewedReversePlaces } from './fixed-bilingual-lines.mjs';
import { normalizeContentText } from './content-translation-cache.mjs';
const root=process.cwd(), tmp=fs.mkdtempSync(path.join(os.tmpdir(),'eventlive-i18n-venue-'));
const expected=[
  ['i18n-venue-raw','الموقع: Children\'s Museum',"The event takes place in Dhahran, Venue: Children's Museum."],
  ['i18n-venue-reverse-reviewed','متحف اختبار المراجعة',"The event takes place in Dhahran, Venue: Reviewed Museum."],
  ['i18n-venue-reviewed-fixed','الموقع: متحف المراجعة المستقلة','The event takes place in Dhahran, Venue: Independently Reviewed Museum.'],
  ['i18n-venue-reverse-bare-argos','متحف بلا تسمية تجريبي','The event takes place in Dhahran, متحف بلا تسمية تجريبي.'],
  ['i18n-venue-reverse-argos','متحف اختبار الترجمة الآلية','The event takes place in Dhahran, متحف اختبار الترجمة الآلية.'],
  ['i18n-venue-reverse-unreviewed','متحف اختبار الترجمة العكسية','The event takes place in Dhahran, متحف اختبار الترجمة العكسية.'],
  ['i18n-venue-current',"Ithra - Children's Museum","The event takes place in Dhahran, Ithra - Children's Museum."]
];
const reverseEntries = [
  {source:"الموقع: Reviewed Museum",source_lang:'en',target_lang:'ar',text:'متحف اختبار المراجعة',method:'primary-source-factual-review'},
  {source:'متحف المراجعة المستقلة',source_lang:'ar',target_lang:'en',text:'Independently Reviewed Museum',method:'primary-source-factual-review'},
  {source:'Machine Museum Bare',source_lang:'en',target_lang:'ar',text:'متحف بلا تسمية تجريبي',method:'argos-mt'},
  {source:'Machine Organizer Bare',source_lang:'en',target_lang:'ar',text:'منظم تجريبي مستقل',method:'argos-mt'},
  {source:'Machine Source Bare',source_lang:'en',target_lang:'ar',text:'مصدر تجريبي مستقل',method:'argos-mt'},
  {source:"الموقع: Machine Museum",source_lang:'en',target_lang:'ar',text:'متحف اختبار الترجمة الآلية',method:'argos-mt'},
  {source:"الموقع: Children's Museum",source_lang:'en',target_lang:'ar',text:'متحف اختبار الترجمة العكسية',method:'fixture'},
  {source:'فرصة تجريبية ٢',source_lang:'ar',target_lang:'en',text:'Machine Opportunity Bare 2',method:'argos-mt'}
];
const reviewedLookup = reviewedReversePlaces([
  ...reverseEntries,
  {source:'المنظم: Reviewed Organizer',source_lang:'en',target_lang:'ar',text:'المنظم: منظم الاختبار',method:'primary-source-name-review'},
  {source:'الموقع: First Claim',source_lang:'en',target_lang:'ar',text:'متحف متعارض',method:'primary-source-name-review'},
  {source:'الموقع: Second Claim',source_lang:'en',target_lang:'ar',text:'متحف متعارض',method:'primary-source-factual-review'}
], normalizeContentText);
assert.equal(reviewedLookup('منظم الاختبار', 'Organizer'), 'Reviewed Organizer');
assert.equal(reviewedLookup('منظم الاختبار', 'Venue'), null);
assert.equal(reviewedLookup('متحف اختبار المراجعة المجاور', 'Venue'), null);
assert.equal(reviewedLookup('متحف متعارض', 'Venue'), null);

try{
 fs.cpSync(path.join(root,'data'),path.join(tmp,'data'),{recursive:true});
 fs.cpSync(path.join(root,'locales'),path.join(tmp,'locales'),{recursive:true});
 const data=expected.map(([id,venue],i)=>({
   id,title:'Venue label fixture '+i,title_en:'Venue label fixture '+i,organizer:'Fixture organizer',city:'Dhahran',venue,
   category:'technology',starts_at:'2026-12-10T09:00:00+03:00',ends_at:'2026-12-10T10:00:00+03:00',time_precision:'exact',
   source_label:'Fixture source',source_url:'https://example.com/venue/'+i,evidence_url:'https://example.com/venue/'+i,
   source_confidence:'approved-source',approval_status:'published'
 }));
 const bareEvent = data.find(row => row.id === 'i18n-venue-reverse-bare-argos');
 bareEvent.organizer = 'منظم تجريبي مستقل';
 bareEvent.source_label = 'مصدر تجريبي مستقل';
 // The page prints this digit in its Western form; the automatic name must not return through that spelling.
 const digitEvent = data.find(row => row.id === 'i18n-venue-current');
 digitEvent.title = 'فرصة تجريبية ٢';
 delete digitEvent.title_en;
 const trPath=path.join(tmp,'data/content_translations.json'),tr=JSON.parse(fs.readFileSync(trPath));
 for (const [i, entry] of reverseEntries.entries()) tr.entries['fixture-embedded-venue-reverse-'+i]=entry;
 fs.writeFileSync(trPath,JSON.stringify(tr));
 fs.writeFileSync(path.join(tmp,'data/events_catalog.json'),JSON.stringify({events:data}));
 fs.writeFileSync(path.join(tmp,'data/source_ended_events.json'),JSON.stringify({ended_events:[]}));
 fs.rmSync(path.join(tmp,'data/published_url_ledger.json'),{force:true});
 const preload=path.join(tmp,'clock.cjs');
 fs.writeFileSync(preload,"const D=Date, t=D.parse('2026-12-09T18:00:00Z'); global.Date=class extends D{constructor(...a){super(...(a.length?a:[t]))}static now(){return t}};");
 for(const script of ['generate-site.mjs','generate-localized-site.mjs']){
   const result=spawnSync(process.execPath,['--require',preload,path.join(root,'scripts',script)],{
     cwd:tmp,encoding:'utf8',maxBuffer:10*1024*1024,env:{...process.env,EVENTLIVE_INCREMENTAL_BUILD:'false',EVENTLIVE_FORCE_SEO_REFRESH:'true',EVENTLIVE_SEO_STATE_PATH:'.eventlive-cache/i18n-venue-fixture.json'}});
   assert.equal(result.status,0,script+' fixture build failed:\n'+result.stdout+'\n'+result.stderr);
 }
 const failures=[];
 for (const prefix of ['', 'en/']) {
   const html = fs.readFileSync(path.join(tmp, 'dist', prefix, 'events', bareEvent.id + '.html'), 'utf8');
   for (const key of ['venue', 'organizer', 'source_label']) assert.ok(html.includes(bareEvent[key]), key + ' source identity missing from ' + (prefix || 'ar'));
   const leaked = html.match(/.{0,45}Machine (?:Museum|Organizer|Source) Bare.{0,45}/gu);
   assert.ok(!leaked, `${prefix || 'ar'} leaked: ${leaked?.join(' | ')}`);
 }
 for (const file of ['events/' + digitEvent.id + '.html', 'today.json', 'events-catalog.json']) {
   const built = path.join(tmp, 'dist', 'en', file);
   if (fs.existsSync(built)) assert.ok(!fs.readFileSync(built, 'utf8').includes('Machine Opportunity Bare'), file + ' shows an automatic event name');
 }
 assert.match(load(fs.readFileSync(path.join(tmp, 'dist', 'en', 'events', digitEvent.id + '.html'), 'utf8'))('h1').text(), /فرصة تجريبية [2٢]/u);
 for(const [id,,sentence] of expected){
   const html=fs.readFileSync(path.join(tmp,'dist','en','events',id+'.html'),'utf8');
   const $=load(html);
   const texts=$('[data-section=faq] p').toArray().map(n=>$(n).text().trim());
   if (!texts.includes(sentence)) failures.push(id+': '+JSON.stringify(texts));
   assert.ok(!/,\s*(?:الموقع|المنظم):/u.test(html),id+' untranslated label');
 }
 assert.deepEqual(failures, [], 'embedded venue provenance failure');
 console.log('I18N_EMBEDDED_VENUE_FIXTURE_OK 7/7 (raw label, reviewed reverse/direct, bare/prefixed Argos denied, unreviewed reverse denied, branded venue)');
} finally{fs.rmSync(tmp,{recursive:true,force:true});}
