import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
const token = expr => new RegExp('(?<![\\p{L}\\p{M}])(?:'+expr+')(?![\\p{L}\\p{M}])','gu');
const marks = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu;
const digits = s => s.normalize('NFKC').replace(marks,'')
  .replace(/[٠-٩]/gu,x=>String(x.charCodeAt(0)-0x660))
  .replace(/[۰-۹]/gu,x=>String(x.charCodeAt(0)-0x6f0));
const canonical = (y,m,d) => {
  const s=[y,String(m).padStart(2,'0'),String(d).padStart(2,'0')].join('-');
  return /^20\d\d-[01]\d-[0-3]\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s?s:null;
};
const months = 'january february march april may june july august september october november december'.split(' ');
const monthAlt=months.map(x=>x.length===3?x:x.slice(0,3)+'(?:'+x.slice(3)+')?').join('|');
const monthNum=s=>months.findIndex(x=>x.startsWith(s.toLowerCase().slice(0,3)))+1;
const distinct=a=>[...new Set(a)];
const equal=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x));

export function parseDates(text, arabic=false) {
  const s=digits(text);const parsed=[];let invalid=0;
  const date=(vals)=>{const v=distinct(vals.filter(Boolean));if(v.length)parsed.push(v);else invalid++;};
  const afterIso=s.replace(/\b(20\d{2})-([01]?\d)-([0-3]?\d)\b/gu,(_,y,m,d)=>{date([canonical(y,m,d)]);return ' ';});
  const afterNumeric=afterIso.replace(/\b(\d{1,2})([/.\-])(\d{1,2})\2(20\d{2})\b/gu,(_,a,sep,b,y)=>{
    date(arabic?[canonical(y,b,a)]:[canonical(y,b,a),canonical(y,a,b)]);return ' ';
  });
  let rest=afterNumeric.replace(new RegExp('\\b('+monthAlt+')\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,)?\\s+(20\\d{2})\\b','gi'),
    (_,m,d,y)=>{date([canonical(y,monthNum(m),d)]);return ' ';});
  rest=rest.replace(new RegExp('\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+('+monthAlt+')\\.?(?:,)?\\s+(20\\d{2})\\b','gi'),
    (_,d,m,y)=>{date([canonical(y,monthNum(m),d)]);return ' ';});
  return {parsed,invalid,partial:/\b(?:0?[1-9]|1[0-2])[/.](20\d{2})\b/u.test(rest)};
}
export function datesAudit(source,text) {
  const a=parseDates(source,true), b=parseDates(text);
  const aa=distinct(a.parsed.flat());
  if(!aa.length || a.invalid) return null;
  if(b.invalid) return {status:'candidate',reason:'invalid_target_date_token'};
  if(!b.parsed.length) return {status:'candidate',reason:b.partial?'partial_target_date':'no_full_target_date'};
  const bb=distinct(b.parsed.flat());
  if(b.parsed.every(x=>x.length===1)&&equal(aa,bb))return null;
  const ambiguousSource = /\b(?:0?[1-9]|1[0-2])([/.\-])(?:0?[1-9]|1[0-2])\1(20\d{2})\b/u.test(digits(source));
  const generatedEventDates = /(?:تبدأ|تنتهي)\s+الفعالية/u.test(source);
  if(b.parsed.every(x=>x.length===1)&&aa.length===bb.length&&!equal(aa,bb)&&
    (!ambiguousSource || generatedEventDates))
    return {status:'verified',reason:'explicit_unique_date_changed'};
  if(b.parsed.some(x=>x.length>1)||aa.some(x=>!bb.includes(x))||!equal(aa,bb))
    return {status:'candidate',reason:'numeric_order_or_date_coverage'};
  return null;
}

const protectedNames = {
  'ابن بطوطة': /\bibn[ -]+battuta\b/iu,
  'أبو جودة': /\b(?:abu|abou)[ -]+(?:jaoude|jaouda|jaude|jawda|jawdeh)\b/iu,
  'آل ينفع': /\bal[ -]+yanfa(?:a)?\b/iu,
  'آل سعود': /\bal[ -]+saud\b/iu,
  'آل مشيط': /\bal[ -]+(?:mashit|mushait|mushayt|musha(y)?t)\b/iu,
  'آل دغيم': /\bal[ -]+(?:dughaim|dughaym)\b/iu,
  'أبو النصر': /\b(?:abu|abou)[ -]+(?:al[ -]*)?nasr\b/iu,
  'أبو سارة': /\b(?:abu|abou)[ -]+(?:sara|sarah)\b/iu,
  'أبو العلا': /\b(?:abu|abou)[ -]+(?:al[ -]*)?ula\b/iu,
  'أبو رجال': /\b(?:abu|abou)[ -]+(?:rijal|rejal|regal)\b/iu,
};
const falseName = {
  'ابن بطوطة': /\bson of\b/iu,
  'أبو جودة': /\b(?:abu|abou)[ -]+(?:jamal|quality|jade)\b/iu,
  'آل ينفع': /\bal[ -]+win\b/iu,
};
const sourceOcr = ['يف','خالل','عىل'];
function entryAudit(v) {
  const s=v.source.normalize('NFKC').replace(/\p{M}/gu,'');
  const findings={};
  if(token('الفعالية').test(s)&&/\beffectiveness\b/iu.test(v.text)) {
    const anchored=/(?:^|[.!?]\s+)\s*Effectiveness\s*(?::|(?:begins?|starts?|ends?|is\s+held)\b)/imu.test(v.text);
    const sourceCue=/(?:تبدأ|تنتهي|تقام|موعد)\s+الفعالية|(?:^|\n)\s*الفعالية\s*[:：]/u.test(s);
    const competing=token('فاعلية|فعالية|الفاعلية').test(s);
    findings.terminology={status:anchored&&sourceCue&&!competing?'verified':'candidate',
      reason:competing?'competing_effectiveness_lexeme':'effectiveness_in_possible_event_context'};
  }
  const ocr=sourceOcr.filter(x=>token(x).test(s));
  if(ocr.length) findings.source_ocr={status:'candidate',reason:'source_only_pdf_token_review',tokens:ocr};
  const danger=datesAudit(s,v.text);
  if(danger)findings.date=danger;
  const names=distinct([...s.matchAll(token('(?:ابن|أبو|آل)\\s+[ء-ي]+'))].map(m=>m[0].replace(/\s+/gu,' ')));
  const failing=names.filter(n=>!protectedNames[n]?.test(v.text)||falseName[n]?.test(v.text));
  if(failing.length) findings.name={status:failing.some(n=>falseName[n]?.test(v.text))?'verified':'candidate',
    reason:'protected_name_alias_or_literal_translation',prefixes:distinct(failing.map(n=>n.split(' ')[0]))};
  return {findings,name_scope:names.length>0};
}

export function audit(cache) {
  const rows=Object.entries(cache.entries);
  const sourceRows=rows.filter(([,v])=>v.source_lang==='ar'&&v.target_lang==='en');
  const out=[];let nameScope=0;
  for(const [key,v] of sourceRows) {
    if(!/^[0-9a-f]{40}$/u.test(key)||typeof v.source!=='string'||typeof v.text!=='string')throw new Error('Invalid AR→EN cache entry');
    const {findings,name_scope}=entryAudit(v); if(name_scope)nameScope++;
    if(Object.keys(findings).length)out.push({key,method:v.method,findings});
  }
  out.sort((a,b)=>a.key.localeCompare(b.key,'en'));
  const per_class={};
  for(const c of ['terminology','date','name','source_ocr']){
    const found=out.filter(x=>Object.hasOwn(x.findings,c));
    per_class[c]={verified:found.filter(x=>x.findings[c].status==='verified').length,candidate:found.filter(x=>x.findings[c].status==='candidate').length};
  }
  const verified=out.filter(r=>Object.values(r.findings).some(x=>x.status==='verified'));
  // A reviewed cache row requires explicit human/editor review even when a defect is detected.
  const argos=verified.filter(r=>r.method==='argos-mt');
  return {schema:'eventlive.ar-en-mt-audit.v1',scope:{all_cache_keys:rows.length,ar_en_keys:sourceRows.length,
    ar_en_unique_source: new Set(sourceRows.map(([,v])=>v.source)).size,protected_prefix_entries:nameScope},
    counts:{findings_unique:out.length,multi_class_entries:out.filter(r=>Object.keys(r.findings).length>1).length,
      verified_unique:verified.length,verified_argos_proposed_prune:argos.length,
      candidate_only:out.length-verified.length,per_class},proposed_prune_keys:argos.map(x=>x.key),rows:out};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(process.argv.length!==2)throw new Error('Audit mode is read only');
  const report=audit(JSON.parse(fs.readFileSync(new URL('../data/content_translations.json',import.meta.url),'utf8')));
  console.log(JSON.stringify(report));
}
