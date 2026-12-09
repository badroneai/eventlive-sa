// Stable fixture for the old real-world recurring venue-label leak even after
// the source has been corrected to a branded venue. Uses the real generators.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { load } from 'cheerio';
const root=process.cwd(), tmp=fs.mkdtempSync(path.join(os.tmpdir(),'eventlive-i18n-venue-'));
const expected=[
  ['i18n-venue-raw','الموقع: Children\'s Museum',"The event takes place in Dhahran, Venue: Children's Museum."],
  ['i18n-venue-reverse','متحف اختبار الترجمة العكسية',"The event takes place in Dhahran, Venue: Children's Museum."],
  ['i18n-venue-current',"Ithra - Children's Museum","The event takes place in Dhahran, Ithra - Children's Museum."]
];
const foreign = {source:"الموقع: Children's Museum",source_lang:'en',target_lang:'ar',text:'متحف اختبار الترجمة العكسية',method:'fixture'};
try{
 fs.cpSync(path.join(root,'data'),path.join(tmp,'data'),{recursive:true});
 fs.cpSync(path.join(root,'locales'),path.join(tmp,'locales'),{recursive:true});
 const data=expected.map(([id,venue],i)=>({
   id,title:'Venue label fixture '+i,title_en:'Venue label fixture '+i,organizer:'Fixture organizer',city:'Dhahran',venue,
   category:'technology',starts_at:'2026-12-10T09:00:00+03:00',ends_at:'2026-12-10T10:00:00+03:00',time_precision:'exact',
   source_label:'Fixture source',source_url:'https://example.com/venue/'+i,evidence_url:'https://example.com/venue/'+i,
   source_confidence:'approved-source',approval_status:'published'
 }));
 const trPath=path.join(tmp,'data/content_translations.json'),tr=JSON.parse(fs.readFileSync(trPath));
 tr.entries['fixture-embedded-venue-reverse']=foreign;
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
 for(const [id,,sentence] of expected){
   const html=fs.readFileSync(path.join(tmp,'dist','en','events',id+'.html'),'utf8');
   const $=load(html);
   const texts=$('[data-section=faq] p').toArray().map(n=>$(n).text().trim());
   assert.ok(texts.includes(sentence),id+': '+JSON.stringify(texts));
   assert.ok(!/,\s*(?:الموقع|المنظم):/u.test(html),id+' untranslated label');
 }
 console.log('I18N_EMBEDDED_VENUE_FIXTURE_OK 3/3 (raw source label, reverse-cache source label, branded venue)');
} finally{fs.rmSync(tmp,{recursive:true,force:true});}
