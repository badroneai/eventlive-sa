import assert from 'node:assert/strict';
import fs from 'node:fs';
import {test} from 'node:test';
import {parseDates,datesAudit,audit} from './ar-en-mt-quality-audit.mjs';
const read = name => JSON.parse(fs.readFileSync(new URL('../data/'+name,import.meta.url),'utf8'));
const key='1234567890123456789012345678901234567890';
function findings(source,text,method='argos-mt'){
  return audit({entries:{[key]:{source_lang:'ar',target_lang:'en',source,text,method}}}).rows[0]?.findings;
}
test('red: event label rendered effectiveness; green: event and real research context',()=>{
  assert.equal(findings('الفعالية: معرض الرياض','Effectiveness: Riyadh Exhibition').terminology.status,'verified');
  assert.equal(findings('الفعالية: معرض الرياض','Event: Riyadh Exhibition'),undefined);
  assert.equal(findings('الفعالية: ورشة لقياس فاعلية التطعيم','Effectiveness: Workshop on vaccine effectiveness').terminology.status,'candidate');
  assert.notEqual(findings('دراسة الفعالية السريرية','A study of clinical effectiveness')?.terminology?.status,'verified');
});
test('red: day loss and swapped date; green: Bidi, Arabic digits and named-month variants',()=>{
  assert.equal(datesAudit('من ٠٢\u200f/١١\u200f/٢٠٢٦','From 11.2026').reason,'partial_target_date');
  assert.equal(datesAudit('في ١٦/٠١/٢٠٢٧','On 16/10/2027').status,'verified');
  assert.equal(datesAudit('في ٠٢\u200f/١١\u200f/٢٠٢٦','November 2, 2026'),null);
  assert.equal(datesAudit('في ۱۶/۰۱/۲۰۲۷','16 January 2027'),null);
  assert.equal(datesAudit('في ٠٢/١١/٢٠٢٦','On 02/11/2026').status,'candidate');
  assert.equal(datesAudit('في ٠٢/١١/٢٠٢٦','February 11, 2026').status,'candidate');
  assert.equal(datesAudit('العام ٢٠٢٧ ورشة ساعتين','2027: a two-hour workshop'),null);
  assert.equal(parseDates('30 February 2027').invalid,1);
});
test('red: literal kinship and name drift; green: protected historic and personal names',()=>{
  assert.equal(findings('ابن بطوطة','The son of Battuta').name.status,'verified');
  assert.equal(findings('طوني أبو جودة','Tony Abu Jamal').name.status,'verified');
  assert.equal(findings('قرية آل ينفع','Al-Win Village').name.status,'verified');
  assert.equal(findings('رحلة ابن بطوطة','Ibn Battuta’s Journey'),undefined);
  assert.equal(findings('طوني أبو جودة','Tony Abou Jaoude'),undefined);
  assert.equal(findings('قرية آل ينفع','Al Yanfa Heritage Village'),undefined);
});
test('OCR source evidence only; no rewrite and no OCR-only prune',()=>{
  const a=audit({entries:{[key]:{source_lang:'ar',target_lang:'en',source:'يف السوق خالل المساء عىل الطريق',text:'At the market in the evening on the way',method:'argos-mt'}}});
  assert.deepEqual(a.proposed_prune_keys,[]);
  assert.deepEqual(a.rows[0].findings.source_ocr.tokens,['يف','خالل','عىل']);
  assert.equal(findings('متكيف وخلال وعلى','Adapted and during and on'),undefined);
});
test('on real pinned cache, checked-in scope, counts, and de-duplicated keys reproduce',()=>{
  const current=read('content_translations.json'), actual=audit(current);
  const ledger=read('intake/ar-en-mt-audit-ledger-2026-12-21.json');
  assert.deepEqual(actual,ledger);
  assert.equal(actual.proposed_prune_keys.length,new Set(actual.proposed_prune_keys).size);
  assert.ok(actual.rows.every(r=>!Object.hasOwn(r,'source')&&!Object.hasOwn(r,'text')));
  assert.ok(actual.proposed_prune_keys.every(id=>current.entries[id].method==='argos-mt'));
  assert.equal(read('mt_glossary.json')['ابن بطوطة'],'Ibn Battuta');
  for(const relevant of ['132ff831691ad4fc65d2403d568c00d6ec9799e2','6f9775f1c31005f542505723747c4a98098aa424',
    'c0a3d4466b15938a9707fb7bd200b05b7f5d0712'])assert.ok(actual.proposed_prune_keys.includes(relevant));
  for(const reviewed of ['b9493591cd239133b975ace2d5fb7b5ec9271352','1dfcfa796a6262e2cc7956f36d41fe30ee9e5e6d',
    '367d2fab891da45676f01e2a92102a225ff6cd28','ef656e39eeace9006355303f879c3c69fbac8fa0'])
    assert.ok(!actual.proposed_prune_keys.includes(reviewed));
});
