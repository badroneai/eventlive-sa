import assert from 'node:assert/strict';
import { test } from 'node:test';
import { translateFixedLine, hasMalformedClock, fixedLineCacheText, reviewedTitleMap } from './fixed-bilingual-lines.mjs';
import { organizerNameRegistry } from './organizer-name-registry.mjs';
import { createContentTranslator, loadContentTranslations, contentTranslationKey, normalizeContentText } from './content-translation-cache.mjs';

test('reconstruct real corrupted ranges without Argos in either direction', () => {
  const cache = loadContentTranslations();
  for (const [bad, expected] of [
    ['e238f0950d8fe8b7eb2be948f2ab863eb4fa9cc0', '29 April 2026 at 09:00 to 27 September 2026 at 18:00'],
    ['af4eae3197e5d95693ca87278e5960510c635a90', '7 January 2027 at 19:00 to 5 February 2027 at 20:30'],
    ['a6324ce8fd1ba1c4e9f69abcd0c431668820536b','Date: 7 January 2027 at 19:00 to 5 February 2027 at 20:30'],
  ]) {
    const { source, text } = cache.entries[bad];
    assert.ok(hasMalformedClock(text));
    assert.equal(fixedLineCacheText(source, text, 'en'), expected);
    const localized = createContentTranslator().translate(source, 'en');
    assert.equal(localized.text, expected);
    assert.equal(localized.method,'fixed-bilingual-line');
    assert.ok(!hasMalformedClock(translateFixedLine(expected, 'ar')));
  }
});
test('date-only, midnight and closing minute are exact; malformed unknown prose is withheld', () => {
  assert.equal(translateFixedLine('الموعد: ٢٩ أبريل ٢٠٢٦ إلى ٣٠ أبريل ٢٠٢٦','en'),'Date: 29 April 2026 to 30 April 2026');
  assert.equal(translateFixedLine('٢٩ أبريل ٢٠٢٦ في ١٢:٠٠ ص إلى ٣٠ أبريل ٢٠٢٦ في ١١:٥٩ م','en'),'29 April 2026 at 00:00 to 30 April 2026 at 23:59');
  assert.equal(translateFixedLine('٣١ أبريل ٢٠٢٦','en'),null);
  assert.equal(fixedLineCacheText('حقل غير مطابق','Unknown at 207:00','en'),null);
  assert.ok(hasMalformedClock('08:61'));
  assert.ok(!hasMalformedClock('00:00 – 23:59'));
});
test('camp bilingual fixture: localized range and literal speaker, no machine marker or new queue entry', () => {
  const translator = createContentTranslator();
  const camp = {
    title:'', sessions:[{speaker:'أحمد بن صالح الاختبار'}],
    highlights:['النافذة الزمنية: ٧ يناير ٢٠٢٧ في ٠٧:٠٠ م إلى ٥ فبراير ٢٠٢٧ في ٠٨:٣٠ م']
  };
  const result = translator.localizeEventProse(camp, 'en');
  assert.equal(camp.highlights[0],'Time window: 7 January 2027 at 19:00 to 5 February 2027 at 20:30');
  assert.equal(camp.sessions[0].speaker,'أحمد بن صالح الاختبار');
  assert.equal(result.machineApplied,false);
  assert.deepEqual(translator.pending(),[]);
});

test('protected names and fixed labels bypass unreviewed translation in titles and cache', () => {
  const translator = createContentTranslator();
  const ar = 'رحلة ابن بطوطة عبر الثقافات والشعوب';
  assert.equal(fixedLineCacheText(ar, 'The son of Battuta across cultures', 'en', 'argos-mt'),null);
  assert.equal(fixedLineCacheText(ar, 'Ibn Battuta across cultures', 'en', 'primary-source-name-review'),'Ibn Battuta across cultures');
  const synthetic = 'رحلة أبو سالم التجريبية';
  assert.equal(translator.localizeEventProse({title:synthetic},'en').machineApplied,false);
  assert.equal(translator.translate(synthetic,'en').text,synthetic);
  assert.equal(translator.pending().length,0);
  assert.equal(fixedLineCacheText('الفعالية: رحلة ابن بطوطة','Effectiveness: The son of Battuta','en','argos-mt'),'Event: رحلة ابن بطوطة');
  assert.equal(fixedLineCacheText('رابط المصدر: https://example.test/camp','Broken URL','en','argos-mt'),'Source link: https://example.test/camp');
});

test('event titles without an official variant stay source-owned, regardless of text shape', () => {
  const translator = createContentTranslator();
  const { entries } = translator.cache;
  const source = 'معسكر فني صيفي تجريبي';
  const id = contentTranslationKey('ar', 'en', source);
  entries[id] = { source, source_lang:'ar', target_lang:'en', text:'Summer Art Camp (official fixture)', method:'argos-mt' };
  assert.equal(reviewedTitleMap(entries,normalizeContentText).get(source),undefined);
  const row = { title: source };
  translator.localizeEventProse(row,'en');
  assert.equal(row.title,source);
  assert.deepEqual(translator.pending(),[]);
  entries[id].method='primary-source-name-review';
  assert.equal(reviewedTitleMap(entries,normalizeContentText).get(source),entries[id].text);
  translator.localizeEventProse(row,'en');
  assert.equal(row.title,entries[id].text);
});

test('a date range is atomic: every endpoint must parse before any is translated', () => {
  const arDate = '٢٩ أبريل ٢٠٢٦';
  const enDate = '29 April 2026';
  // A fully valid range still translates both endpoints; the new guard
  // is not implemented by refusing all range inputs.
  assert.equal(translateFixedLine(arDate + ' إلى ٣٠ أبريل ٢٠٢٦', 'en'), '29 April 2026 to 30 April 2026');
  assert.equal(translateFixedLine(enDate + ' to 30 April 2026', 'ar'), '29 أبريل 2026 إلى 30 أبريل 2026');

  for (const [source, language] of [
    [arDate + ' إلى نص غير مفهوم', 'en'],
    ['نص غير مفهوم إلى ' + arDate, 'en'],
    [arDate + ' إلى ٣١ أبريل ٢٠٢٦', 'en'],
    [enDate + ' to unparseable source text', 'ar'],
    ['unparseable source text to ' + enDate, 'ar'],
    [enDate + ' to 31 April 2026', 'ar'],
  ]) {
    assert.equal(translateFixedLine(source, language), null, `never emit one valid endpoint next to a blank: ${source}`);
  }
});

test('a curated Arabic event name stays on the Arabic site; an Argos one gives way to the source name', () => {
  const translator = createContentTranslator();
  const { entries } = translator.cache;
  const source = 'Synthetic Founding Gathering';
  const id = contentTranslationKey('en', 'ar', source);
  const onArabicSite = (method) => {
    entries[id] = { source, source_lang: 'en', target_lang: 'ar', text: 'ملتقى التأسيس التجريبي', method };
    const row = { title: source };
    translator.localizeEventProse(row, 'ar');
    return row.title;
  };
  assert.equal(onArabicSite('llm-agent'), 'ملتقى التأسيس التجريبي');
  assert.equal(onArabicSite('primary-source-name-review'), 'ملتقى التأسيس التجريبي');
  assert.equal(onArabicSite('argos-mt'), source);
  // the English side stays strict: a curated spelling of an Arabic name still needs a source
  const arabic = 'معسكر تجريبي للأسماء';
  entries[contentTranslationKey('ar', 'en', arabic)] = { source: arabic, source_lang: 'ar', target_lang: 'en', text: 'Synthetic Camp', method: 'llm-agent' };
  const row = { title: arabic };
  translator.localizeEventProse(row, 'en');
  assert.equal(row.title, arabic);
});

test('a registered venue keeps its official name over an automatic one, alone or after its label', () => {
  const translator = createContentTranslator();
  const { entries } = translator.cache;
  const venue = 'Riyadh Front Exhibition & Conference Center';
  const official = 'واجهة الرياض للمعارض والمؤتمرات';
  entries[contentTranslationKey('en', 'ar', venue)] = { source: venue, source_lang: 'en', target_lang: 'ar', text: 'مركز المؤتمر الرياضي', method: 'argos-mt' };
  const row = { venue, venue_address: venue };
  assert.equal(translator.localizeEventProse(row, 'ar').machineApplied, false);
  assert.deepEqual([row.venue, row.venue_address], [official, official]);
  assert.equal(translator.translate(`الموقع: ${venue}`, 'ar').text, `الموقع: ${official}`);
  assert.equal(translator.translate(official, 'en').text, venue);
  // a sentence that only mentions the venue is prose, not the venue's name
  assert.notEqual(translator.translate(`Workshop near ${venue} parking`, 'ar').method, 'official-venue-registry');
});

test('an organizer is a name: registered bodies take their official name, any other keeps the source spelling', () => {
  const translator = createContentTranslator();
  const { entries } = translator.cache;
  const automatic = (source, text) => {
    entries[contentTranslationKey('en', 'ar', source)] = { source, source_lang: 'en', target_lang: 'ar', text, method: 'argos-mt' };
  };
  automatic('Jazan Chamber of Commerce', 'غرفة التجارة في الجزائر');
  automatic('Synthetic dmg events', 'أحداث دنيئة');
  const shown = (organizer) => { const row = { organizer }; const { machineApplied } = translator.localizeEventProse(row, 'ar'); return [row.organizer, machineApplied]; };
  assert.deepEqual(shown('Jazan Chamber of Commerce'), ['غرفة جازان', false]);
  assert.deepEqual(shown('Synthetic dmg events'), ['Synthetic dmg events', false]);
  assert.equal(translator.translate('المنظم: Jazan Chamber of Commerce', 'ar').text, 'المنظم: غرفة جازان');
  // a sentence about the body is prose, not its name
  assert.notEqual(translator.translate('Workshop with Jazan Chamber of Commerce members', 'ar').method, 'official-organizer-registry');
});

test('the organizer list has one Arabic and one English name per body, and no name points to two bodies', () => {
  const seen = new Map();
  for (const { ar, en, aliases = [] } of organizerNameRegistry) {
    assert.match(ar, /[ء-ي]/u);
    assert.doesNotMatch(en, /[ء-ي]/u);
    for (const name of new Set([ar, en, ...aliases].map((value) => value.toLowerCase()))) {
      assert.ok(!seen.has(name), `${name} is listed twice`);
      seen.set(name, ar);
    }
  }
});
