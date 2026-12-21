import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { reviewedHeldAliases, reconcileHeldEventRoutes, heldEventHtml, heldEventSlugs, isHeldEventRoute, writeHeldEventRoutes, clearExpiredHeldRoutePages } from './held-event-routes.mjs';

const valid='event-أين-الموعد', moved='event-held-alias', notSeen='ended-unseen', inactive='event-retired';
const old={events:{[valid]:{first_seen:'2026-09-19'},[moved]:{moved_to:'event-primary'},[inactive]:{retired_at:'2026-09-19'}}};
const ledger={state:{events:{[valid]:{retired_at:'2026-12-20'},[inactive]:{retired_at:'2026-09-19'},[moved]:{moved_to:'event-primary'}}},moved:new Map([[moved,'event-primary']]),retired:[valid,inactive]};
const eventRows=[{id:'event-primary'},{id:'event-other'}];
const h=(id)=>({id,reason:'quality-legacy-pdf-needs-event-specific-evidence'});
const plan=reconcileHeldEventRoutes({exclusions:[h(valid),h(valid),h(moved),h(notSeen),h(inactive),h('event-../secret')],previous:old,current:ledger,buildAt:'2026-12-20T14:20:00+03:00'});
assert.deepEqual(plan.map(x=>x.slug),[valid]);assert.deepEqual(heldEventSlugs(ledger.state),[valid]); assert.equal(ledger.state.events[valid].first_seen,old.events[valid].first_seen);
const punct='event-فينا-نحكي؟-العرض،-الأول';
const pLedger={state:{events:{[punct]:{retired_at:'2026-12-20'}}},moved:new Map(),retired:[punct]};
assert.deepEqual(reconcileHeldEventRoutes({exclusions:[h(punct)],previous:{events:{[punct]:{first_seen:'2026-09-30'}}},current:pLedger,buildAt:'2026-12-20T14:20:00+03:00'}).map(x=>x.slug),[punct]);
assert.equal(ledger.state.events[valid].retired_at,undefined);assert.equal(ledger.moved.get(moved),'event-primary');assert.deepEqual(ledger.retired,[inactive]);
const reviewTargets=new Map([[valid,'event-primary'],[moved,'event-not-public'],[notSeen,'event-primary'],[inactive,'event-primary']]);
assert.deepEqual([...reviewedHeldAliases({
 exclusions:[h(valid),h(moved),h(notSeen),h(inactive)],
 previous:old,
 activeSlugs:new Set(['event-primary']),
 knownTarget:slug=>reviewTargets.get(slug)
})],[[valid,'event-primary']]);
const dist=fs.mkdtempSync(path.join(os.tmpdir(),'evl-held-test-'));
try{
 for(const prefix of ['','en/']){
  const dir=path.join(dist,prefix,'events');fs.mkdirSync(dir,{recursive:true});
  for(const ext of ['html','json','ics'])fs.writeFileSync(path.join(dir,valid+'.'+ext),'STALE EVENT DATA');
 }
 for(const locale of ['ar','en'])assert.equal(writeHeldEventRoutes({distDir:dist,slugs:plan.map(x=>x.slug),locale}),1);
 for(const prefix of ['','en/']){
  const rel=prefix+'events/'+valid, html=fs.readFileSync(path.join(dist,rel+'.html'),'utf8');
  assert.match(html,/content="noindex,follow"/);
  assert.match(html,/name="eventlive-page-type" content="quality-hold"/);
  // Mirror the exact prelaunch text-length rule; it still applies to holds.
  const description=html.match(/<meta name="description" content="([^"]*)"/)?.[1] || '';
  assert.ok(description.length>=80 && description.length<=160);
  assert.match(description,prefix?/does not mean the event has been cancelled/:/لا يعني هذا التنبيه أنها أُلغيت/);
  assert.match(description,prefix?/browse other events on EventLive/:/تصفح فعاليات أخرى على EventLive/);
  assert.match(html,/IBM Plex Sans Arabic/);
  assert.match(html, prefix ? /lang="en-SA" dir="ltr"/ : /lang="ar-SA" dir="rtl"/);
  assert.doesNotMatch(html,/STALE EVENT DATA|\.ics|\.json|maps|calendar|visitsaudi|booking|registration/i);
  const structured=JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1]);
  assert.deepEqual(Object.keys(structured),['@context','@type','name','url','inLanguage']);
  assert.equal(structured['@type'],'WebPage');
  assert.equal(structured.url,'https://eventme.live/'+prefix+'events/'+encodeURIComponent(valid)+'.html');
  assert.match(html,/rel="manifest" href=/);
  assert.equal(fs.existsSync(path.join(dist,rel+'.json')),false);assert.equal(fs.existsSync(path.join(dist,rel+'.ics')),false);
  assert.equal(isHeldEventRoute(rel+'.html',new Set(plan.map(x=>x.path))),true);
  assert.equal(html,heldEventHtml(prefix?'en':'ar',valid));
 }
 // The only input to catalog/feed/structured data remains the separately
 // accepted event stream. Hold plans never extend it or enter sitemap routes.
 const eventSitemap=[...eventRows.map(x=>'events/'+x.id+'.html'),...plan.map(x=>x.path)].filter(x=>!isHeldEventRoute(x,new Set(plan.map(y=>y.path))));
 assert.ok(!eventSitemap.some(x=>x.includes(valid)));
 assert.ok(!eventRows.some(x=>x.id===valid));
 clearExpiredHeldRoutePages({distDir:dist,previous:ledger.state,activeSlugs:[],locale:'ar'});
 assert.equal(fs.existsSync(path.join(dist,'events',valid+'.html')),false);
}finally{fs.rmSync(dist,{recursive:true,force:true});}
console.log('PASS 8 route checks: prior-only, retained alias, state not retired, bilingual old URL, no feeds/XML/ICS/JSON, safe stale cleanup');
