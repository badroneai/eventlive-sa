import fs from 'node:fs';

export const catalogQualityRegistry = JSON.parse(fs.readFileSync(new URL('../data/public-catalog-quality-registry.json', import.meta.url)));
const AR_MARK = /[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed]/gu;
const DISPLAY = new Set(['title','summary','rich_summary','description','venue','venue_address','image_alt','organizer','room','track','official_description','duration_text','label','note']);
const ARRAYS = new Set(['features','goals','requirements','highlights']);
const CHILD = new Set(['program_outline','sessions','tracks','rooms','updates','agenda']);
const PDF = 'visitsaudi.com/content/dam/documents/saudi-calendar-ar.pdf';
// EVENTLIVE-163: 'Hybrid' / 'هجين' is an attendance word that a Misk row put in
// its place field. It names no place, so it takes the same unannounced-venue
// path as the in-person format words; no attendance type is inferred from it.
const PLACE_FORMAT = /^(?:in[ -]?person|in person|حضوري[ًا]?|حضور شخصي|hybrid|هجين[ًا]?)$/iu;
const CITY_ONLY = new Set(['saudi arabia','nationwide','السعودية','المملكة العربية السعودية']);
const FALLBACK = 'راجع التفاصيل من المصدر.';
export const PUBLIC_VENUE_UNANNOUNCED = Object.freeze({ ar:'المكان غير معلن', en:'Venue not announced' });
const VENUE_PENDING = PUBLIC_VENUE_UNANNOUNCED.ar;
const KNOWN_SECTIONS=/^(?:visit saudi summer calendar pdf)$/iu;
function nbsp(x){return String(x||'').normalize('NFKC').replace(/[\u202a-\u202e\u2066-\u2069]/g,'').trim();}
export function publicNameKey(x){
  return nbsp(x).replace(AR_MARK,'').replace(/[أإآٱ]/gu,'ا').replace(/ى/gu,'ي').replace(/ـ/gu,'')
    .replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .toLowerCase().replace(/[\p{P}\p{S}]+/gu,' ').replace(/\s+/g,' ').trim();
}
function sourceKey(url){
  try{
    const u=new URL(String(url)); if(!['http:','https:'].includes(u.protocol))return '';
    const ps=[...u.searchParams].filter(([k])=>!/^utm_|^(?:gclid|fbclid|mc_cid|mc_eid|doing_wp_cron)$/i.test(k)); ps.sort((a,b)=>a[0].localeCompare(b[0])||a[1].localeCompare(b[1]));
    return u.hostname.toLowerCase().replace(/^www\./,'')+u.pathname.replace(/\/$/,'')+(ps.length?'?'+new URLSearchParams(ps):'');
  }catch{return ''}
}
export const isLegacyPdfRecord=(r)=>KNOWN_SECTIONS.test(r.source_label||'')||sourceKey(r.source_url)===PDF;
const names = catalogQualityRegistry.venues.flatMap(v=>v.aliases.map(a=>[publicNameKey(a),v]))
  .sort((a,b)=>b[0].length-a[0].length);
const venueNoise=/\s+(?:saudi arabia|riyadh|السعودية|الرياض)(?:\s+(?:riyadh|الرياض))?$/iu;
function registeredVenue(x){
  const s=publicNameKey(x); const noTail=s.replace(venueNoise,'');
  return names.find(([key])=>s===key||noTail===key)?.[1];
}
/** The official name of a registered venue, for a value that is nothing but that venue's name; otherwise null. */
export const registeredVenueName=(value,lang)=>registeredVenue(value)?.[lang]||null;
const authority = new Map(catalogQualityRegistry.identities.map(r=>[r.id,r]));
const exceptions = new Map(catalogQualityRegistry.provenance_exceptions.map(r=>[r.id,r]));
function equivalentVenue(r){return r.public_venue_registry_id||publicNameKey(r.venue);}
function parsedTime(x){let d=Date.parse(x);return Number.isFinite(d)?d:null;}
// A session tells two records apart only if it says something the record does
// not: an attendance window we inferred from the record's own start/end, or a
// single session that restates the record (same window, same name), carries no
// occurrence of its own. Without this, one listing seen once with its restated
// session and once as a bare row (the catalog copy and the ended-events copy of
// the same KAUST fixture, 2026-12-20 sync replay of run 50671653627) published
// twice. Differently named sessions in one envelope still stay distinct.
function restatesRecord(r,s){
  if(s?.inferred===true||s?.session_type==='attendance-window')return true;
  return parsedTime(s?.starts_at)===parsedTime(r.starts_at)&&parsedTime(s?.ends_at)===parsedTime(r.ends_at)&&
    publicNameKey(s?.title||'')===publicNameKey(r.title||'');
}
function signatureSessions(r){return (r.sessions||[]).filter(s=>!restatesRecord(r,s)).map(s=>[parsedTime(s.starts_at),parsedTime(s.ends_at),publicNameKey(s.title),publicNameKey(s.room)].join('|')).sort().join('~');}
export function publicOccurrenceKey(r){
  const start=parsedTime(r.starts_at),end=parsedTime(r.ends_at);
  if(start===null||end===null)return '';
  return [start,end,signatureSessions(r),publicNameKey(r.edition||r.edition_label||''),r.registration_url_variant||''].join('|');
}
function exactDuplicateKey(r){
  const url=sourceKey(r.source_url||r.evidence_url);
  const title=publicNameKey(isLegacyPdfRecord(r) ? repairPdf(r.title) : r.title);
  const time=publicOccurrenceKey(r);
  return url&&title&&time ? [url,title,time].join('\0') : '';
}
// Only deterministic letter-order swaps: the pattern is malformed Arabic OCR,
// not transliteration or generic correction. Ambiguous sequences are held.
function repairPdf(s){
  return nbsp(s).replace(/األ/gu,'الأ').replace(/اإل/gu,'الإ')
    .replace(/(?<![\p{L}\p{M}])يف(?![\p{L}\p{M}])/gu,'في')
    .replace(/(?<![\p{L}\p{M}])عىل(?![\p{L}\p{M}])/gu,'على')
    .replace(/(?<![\p{L}\p{M}])العال(?![\p{L}\p{M}])/gu,'العلا')
    .replace(/(?<![\p{L}\p{M}])[\u064b-\u065f]+/gu,'')
    .replace(/ا[\u064b-\u064d](?=ء)/gu,'ا')
    .replace(/\s{2,}/gu,' ').trim();
}
const PDF_BROKEN_PATTERN=/(?:�|األ|اإل|ا[\u064b-\u064d]ء|(?<![\p{L}\p{M}])[\u064b-\u065f]|(?<![\p{L}\p{M}])(?:يف|عىل|العال)(?![\p{L}\p{M}]))/u;
const GENERIC_BROKEN_PATTERN=/(?:�|األ|اإل|ا[\u064b-\u064d]ء|(?<![\p{L}\p{M}])[\u064b-\u065f])/u;
export function isBrokenArabic(s, pdf=true){return (pdf?PDF_BROKEN_PATTERN:GENERIC_BROKEN_PATTERN).test(String(s||''));}
function scanFields(root, visitor, path=''){
  if(!root||typeof root!=='object')return;
  for(const key of Object.keys(root)){
    const v=root[key], loc=path?path+'.'+key:key;
    const keyBase=key.replace(/_(?:ar|en|original)$/,'');
    if(typeof v==='string'&&DISPLAY.has(keyBase)){const edit=visitor(v,loc); if(edit!==undefined)root[key]=edit;}
    else if(Array.isArray(v)&&ARRAYS.has(keyBase)) root[key]=v.map((s,i)=>typeof s==='string'?(visitor(s,loc+'.'+i)??s):s);
    else if(CHILD.has(keyBase)) {
      if(Array.isArray(v))v.forEach((r,i)=>scanFields(r,visitor,loc+'.'+i));
      else scanFields(v,visitor,loc);
    }
  }
}
function derivedPlaces(rec, matcher){
  scanFields(rec,(s,loc)=>{
    if(!/(?:^|\.)(?:highlights|features|goals|requirements|summary|rich_summary|description|official_description|duration_text)(?:_|\.|$)/u.test(loc))return;
    if(!matcher.test(s))return;
    return FALLBACK;
  });
}
function confirmedPdf(r){
  const ex=exceptions.get(r.id);
  return ex&&sourceKey(ex.evidence)===sourceKey(r.evidence_url)&&r.city===ex.city&&r.program_outline?.source_method===ex.method;
}
export function legacyPdfPublicHoldReason(record) {
  return isLegacyPdfRecord(record) && !confirmedPdf(record)
    ? 'quality-legacy-pdf-needs-event-specific-evidence'
    : '';
}
const falsifiedPdfCity = new Map([
  ['الاحساء','Al Ahsa'],['العلا','AlUla'],['طنطورة','AlUla'],['الرياض','Riyadh'],['جدة','Jeddah'],['ابها','Aseer'],['عسير','Aseer'],['الطائف','Taif'],['الباحة','Al Baha']
]);
function conflictingPdfCity(r){
  if(!isLegacyPdfRecord(r))return null;
  const s=publicNameKey(repairPdf(r.title));
  const citySet=new Set([...falsifiedPdfCity].filter(([a])=>s.split(' ').includes(a)).map(([,city])=>city));
  return citySet.size===1&& !CITY_ONLY.has(publicNameKey(r.city))&& !citySet.has(r.city) ? [...citySet][0] : null;
}
function countBroken(r){let fields=[];scanFields(r,(s,p)=>{if(isBrokenArabic(s,isLegacyPdfRecord(r)))fields.push(p);});return fields;}
export function applyOfficialVenueDisplay(event, raw=event){
  const loc=raw.public_venue_label_ar, english=raw.public_venue_label_en;
  if(loc){
    event.venue=loc;
    if (!event.venue_address||event.venue_address===raw.venue||event.venue_address===raw.venue_original
        ||registeredVenue(event.venue_address)?.id===raw.public_venue_registry_id||raw.public_venue_unannounced) event.venue_address=loc;
    if(english){event.venue_original=english; if(event.venue_address===loc)event.venue_address_original=english;}
  }
  // Modes are not mappable places (do not silently translate one into a venue).
  if(raw.public_venue_unannounced){event.maps_url='';event.directions_url='';}
  return event;
}
export function projectPublicCatalogQuality(input) {
  const rawItems=input.map((it)=>Array.isArray(it)?it:[it,'catalog']);
  const audit={rows:rawItems.length,ids:new Set(rawItems.map(([r])=>r.id)).size, legacyPdf:0,legacyPdfVerified:0,
    pdfCitySignals:[],brokenText:[],knownVenueAliases:[],modeAsVenue:[],exactDuplicateGroups:[], sourceCollisionPreserved:[]};
  const holds=[], corrections=[], variants=[], byExact=new Map(), byDetail=new Map(), kept=[], remainingExact=new Map(), reasons=new Map(), redirects=new Map(), conflictingOccurrences=new Set();
  function hold(raw,group,reason,extra={}){holds.push({id:raw.id,slug:raw.file_slug||raw.id||raw.slug,title:raw.title,source_group:group,reason,source:raw.source_url||raw.evidence_url||'',...extra});reasons.set(raw.id,reason);}
  for(const [raw,group] of rawItems){
    const legacy=isLegacyPdfRecord(raw), proof=confirmedPdf(raw), broken=countBroken(raw);
    if(legacy)audit.legacyPdf++;
    if(proof)audit.legacyPdfVerified++;
    if(broken.length)audit.brokenText.push({id:raw.id,source:raw.source_url||'',fields:broken});
    const citySignal=conflictingPdfCity(raw);
    if(citySignal)audit.pdfCitySignals.push({id:raw.id,city:raw.city,possible:citySignal,source:raw.source_url||''});
    const rv=registeredVenue(raw.venue);
    if(rv)audit.knownVenueAliases.push({id:raw.id,raw:raw.venue,to:rv.ar,source:rv.source});
    if(PLACE_FORMAT.test(raw.venue||''))audit.modeAsVenue.push({id:raw.id,source:raw.source_url||''});
    const sameKey=exactDuplicateKey(raw);
    if(sameKey){const cluster=byExact.get(sameKey)||[];cluster.push(raw);byExact.set(sameKey,cluster);}
    const sr=sourceKey(raw.source_url);
    const time=publicOccurrenceKey(raw);
    if(sr&&time&&sr!==PDF&&sr.split('/').length>2){
      const h=byDetail.get(sr)||new Set();h.add(time);byDetail.set(sr,h);
    }
    const action=authority.get(raw.id);
    if(action&&sourceKey(action.expectedSource)!==sourceKey(raw.source_url)){hold(raw,group,'quality-source-identity-changed');continue;}
    if(action?.action==='hold'){hold(raw,group,'quality-reviewed-conflict',{evidence:action.confirmedSource,alternate:action.alternateSource||null,verified_city:action.city,rationale:action.rationale});continue;}
    const window=action?.reviewedWindow;
    if(window&&(raw.city!==window.expectedCity
      || ![window.priorStartAt,window.startsAt].some(t=>parsedTime(t)===parsedTime(raw.starts_at))
      || parsedTime(raw.ends_at)!==parsedTime(window.endsAt))){
      hold(raw,group,'quality-reviewed-window-changed',{evidence:action.confirmedSource});continue;
    }
    const pdfHoldReason=legacyPdfPublicHoldReason(raw);
    if(pdfHoldReason){hold(raw,group,pdfHoldReason,{possible_city:citySignal||null});continue;}
    if(rv&&raw.city&&raw.city!==rv.city&&!CITY_ONLY.has(publicNameKey(raw.city))){
      hold(raw,group,'quality-venue-city-disagreement',{registered_city:rv.city,observed_city:raw.city,evidence:rv.source});continue;
    }
    const rec=structuredClone(raw);
    const compatibilityFields=[];
    scanFields(rec,(s,loc)=>{
      if(!/[\ufb50-\ufdff\ufe70-\ufefe]/u.test(s))return;
      compatibilityFields.push(loc);
      return s.normalize('NFKC').normalize('NFC');
    });
    if(compatibilityFields.length)corrections.push({id:rec.id,method:'arabic-presentation-forms-nfkc',fields:compatibilityFields,source:rec.evidence_url||rec.source_url||''});
    if(broken.length){
      scanFields(rec,(s,loc)=>{
        if(!isBrokenArabic(s,legacy))return;
        // A clean event identity must not go missing because an optional
        // summary is malformed. Do not repair or silently guess a dirty title.
        if(/(?:^|\.)title(?:_(?:original|ar|en))?$/u.test(loc))return;
        if(!legacy) return /(?:^|\.)(?:summary|rich_summary|description)(?:_(?:original|ar|en))?$/u.test(loc) ? FALLBACK : undefined;
        const repaired=repairPdf(s);
        if(!isBrokenArabic(repaired,legacy))return repaired;
        return FALLBACK;
      });
      const resolved=countBroken(rec);if(resolved.length){hold(raw,group,'quality-arabic-public-text-review',{fields:resolved});continue;}
      corrections.push({id:rec.id,method:legacy?'pdf-structural-text':'broken-summary-replaced-by-source-prompt',fields:broken,source:rec.evidence_url||rec.source_url||''});
    }
    if(rv){
      rec.public_venue_label_ar=rv.ar;rec.public_venue_label_en=rv.en;rec.public_venue_registry_id=rv.id;
      if(CITY_ONLY.has(publicNameKey(raw.city))){
        // A venue audit by itself cannot prove that this event is in a different city.
        variants.push({id:rec.id,reason:'city-unresolved-source-venue',venue:rv.en,source:rec.source_url});
      }
      corrections.push({id:rec.id,method:'official-venue-name',from:rec.venue,to:rv.ar,source:rv.source,event_source:rec.source_url});
    }
    if(action?.action==='original-venue'){
      rec.public_venue_label_ar=action.ar;rec.public_venue_label_en=action.en;
      corrections.push({id:rec.id,method:'original-venue-name',source:action.confirmedSource,raw:rec.venue});
    }
    if(window){
      rec.starts_at=window.startsAt;
      rec.ends_at=window.endsAt;
      rec.evidence_url=action.confirmedSource;
      // These known fields repeat the old editorial card, not organizer quotes.
      // Do not replace other event text or mutate the source row.
      const oldSummary=raw.summary;
      if(typeof oldSummary==='string'&&oldSummary) scanFields(rec,(s)=>s===oldSummary?window.summaryAr:undefined);
      rec.summary=window.summaryAr;
      corrections.push({id:rec.id,method:'official-event-window',from:raw.starts_at,to:rec.starts_at,
        end:rec.ends_at,source:action.confirmedSource,alternate:action.alternateSource});
    }
    if(action?.action==='unannounced-venue-clock'||PLACE_FORMAT.test(rec.venue||'')){
      rec.public_venue_unannounced=true;rec.public_venue_label_ar=VENUE_PENDING;
      rec.public_venue_label_en=PUBLIC_VENUE_UNANNOUNCED.en;
      rec.venue=VENUE_PENDING;rec.venue_address=VENUE_PENDING;rec.venue_original=PUBLIC_VENUE_UNANNOUNCED.en;
      delete rec.maps_url;delete rec.directions_url;delete rec.latitude;delete rec.longitude;
      derivedPlaces(rec,/\b(?:In[- ]Person)\b|داخل الفرد|(?:الموقع|المكان):\s*(?:حضوري|حضورا)/iu);
      corrections.push({id:rec.id,method:'format-is-not-venue',source:action?.confirmedSource||rec.source_url||''});
    }
    if(action?.action==='unannounced-clock'||action?.action==='unannounced-venue-clock'){
      rec.time_precision='date-only';rec.public_unsourced_clock=true;delete rec.live_schedule_ready;delete rec.sessions;rec.sessions_count=0;
      // Render the explicitly sourced local days, not ETL's guessed clock.
      if(/^\d{4}-\d{2}-\d{2}T/u.test(rec.starts_at))rec.starts_at=rec.starts_at.slice(0,10)+'T00:00:00+03:00';
      if(/^\d{4}-\d{2}-\d{2}T/u.test(rec.ends_at))rec.ends_at=rec.ends_at.slice(0,10)+'T23:59:59+03:00';
      derivedPlaces(rec,/\b(?:9:00|18:00|09:00|6:00)\b|(?:٩:٠٠|٦:٠٠|١٨:٠٠)/u);
      corrections.push({id:rec.id,method:'hours-not-published',source:action.confirmedSource});
    }
    const key=exactDuplicateKey(rec);
    const previous=key?remainingExact.get(key):null;
    if(key&&conflictingOccurrences.has(key)){hold(rec,group,'quality-source-occurrence-place-conflict');continue;}
    if(previous){
      const [prior,priorGroup]=previous;
      const samePlace=(publicNameKey(prior.city)===publicNameKey(rec.city))&&(equivalentVenue(prior)===equivalentVenue(rec));
      if(samePlace){
        if(rec.id!==prior.id)redirects.set(rec.file_slug||rec.id||rec.slug,prior.file_slug||prior.id||prior.slug);
        hold(rec,group,'quality-exact-occurrence-alias',{collapsed_onto:prior.id,evidence:rec.source_url});continue;
      }
      // Same source and occurrence with two assertions about the place does
      // not entitle us to assume the first row holds location authority.
      conflictingOccurrences.add(key);
      for (const [alias, target] of redirects) if(target===(prior.file_slug||prior.id||prior.slug)) redirects.delete(alias);
      for (const item of holds) if(item.collapsed_onto===prior.id){item.reason='quality-source-occurrence-place-conflict';delete item.collapsed_onto;}
      kept.splice(kept.findIndex(([x])=>x===prior),1);
      hold(prior,priorGroup,'quality-source-occurrence-place-conflict',{related:rec.id});
      hold(rec,group,'quality-source-occurrence-place-conflict',{related:prior.id});continue;
    }
    if(key)remainingExact.set(key,[rec,group]);
    kept.push([rec,group]);
  }
  audit.exactDuplicateGroups=[...byExact.values()].filter(rs=>rs.length>1).map(rs=>({ids:rs.map(r=>r.id),source:rs[0].source_url,locations:rs.map(r=>[r.city,r.venue])}));
  audit.sourceCollisionPreserved=[...byDetail].filter(([,set])=>set.size>1).map(([source,set])=>({source,distinctOccurrences:set.size}));
  const after={rows:kept.length,legacyPdfUnverified:kept.filter(([r])=>isLegacyPdfRecord(r)&&!confirmedPdf(r)).length,
    brokenArabic:kept.filter(([r])=>countBroken(r).length).length,
    exactDuplicateRows:kept.length-new Set(kept.map(([r])=>exactDuplicateKey(r)||r.id)).size};
  return {records:kept,audit,after,holds,corrections,variants,reasons,redirects};
}
