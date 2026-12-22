import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'malformed-fixed-range-'));
const cwd = process.cwd();
try {
  process.chdir(temp);
  const { createContentTranslator, contentTranslationKey } = await import('./content-translation-cache.mjs');
  const cache = {version:1, entries:{}};
  const rows = [
    ['٧ يناير ٢٠٢٧ إلى عبارة غير مفهومة','7 January 2027 to','ar','en'],
    ['7 January 2027 to an unreadable date','٧ يناير ٢٠٢٧ إلى','en','ar'],
  ];
  for (const [source,text,source_lang,target_lang] of rows) {
    cache.entries[contentTranslationKey(source_lang,target_lang,source)] = {source,text,source_lang,target_lang,method:'argos-mt'};
  }
  fs.mkdirSync('data');
  fs.writeFileSync('data/content_translations.json',JSON.stringify(cache));
  const translator = createContentTranslator();
  for (const [source,,source_lang,target] of rows) {
    const result = translator.translate(source,target);
    assert.equal(result.text,source);
    assert.equal(result.translated,false);
    const id = contentTranslationKey(source_lang,target,source);
    translator.cache.entries[id].text = target === 'en' ? '7 January 2027, no closing date stated' : '٧ يناير ٢٠٢٧، لم يُذكر تاريخ الانتهاء';
    translator.cache.entries[id].method = 'primary-source-factual-review';
    assert.equal(translator.translate(source,target).text,translator.cache.entries[id].text);
    delete translator.cache.entries[id];
    assert.equal(translator.translate(source,target).text,source);
  }
  assert.deepEqual(translator.pending(),[]);
  const safe = '7 January 2027 to improve access to the course.';
  const translated = '٧ يناير ٢٠٢٧ لتحسين الوصول إلى الدورة.';
  translator.cache.entries[contentTranslationKey('en','ar',safe)] = { source:safe,text:translated,method:'argos-mt' };
  assert.equal(translator.translate(safe,'ar').text,translated);
  assert.equal(translator.translate('النافذة الزمنية: ٧ يناير ٢٠٢٧ إلى عبارة غير مفهومة','en').text,'Time window: ٧ يناير ٢٠٢٧ إلى عبارة غير مفهومة');
  console.log('PASS malformed event range guards AR→EN and EN→AR stale/missing cache, reviewed exception, complete remainder and prose control');
} finally {
  process.chdir(cwd);
  fs.rmSync(temp,{recursive:true,force:true});
}
