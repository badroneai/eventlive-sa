import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { load } from 'cheerio';
import { nearestRiyadhWeekend, weekendOccurrenceDays, weekendPage } from './weekend-window.mjs';
import { riyadhDateKey } from './riyadh-date-utils.mjs';

const december21 = '2026-12-21T16:44:30.586Z';
const originalWindow = { friday: '2026-12-25', saturday: '2026-12-26' };
const jeddah = { starts_at: '2026-12-25T17:00:00+03:00', ends_at: '2026-12-25T18:00:00+03:00' };
const riyadh = { starts_at: '2026-12-26T20:59:59Z', ends_at: '2026-12-26T20:59:59Z' };
const midnight = { starts_at: '2026-12-26T21:00:00Z', ends_at: '2026-12-26T22:00:00Z' };
const umbrella = { starts_at: '2026-12-01T10:00:00+03:00', ends_at: '2027-01-31T19:00:00+03:00' };
const wronglyListed = [
  // Compact date-only copy of the eight card attributes in the Dec 21 public HTML.
  ['01T08:22', '12-30T18:00'], ['01T10:07', '01-01T12:07'], ['01T10:10', '12-30T18:00'],
  ['01T11:34', '12-30T18:00'], ['01T11:39', '12-30T18:00'], ['01T11:44', '12-30T18:00'],
  ['01T12:57', '12-30T18:00'], ['08T17:00', '01-08T20:00']
].map(([start, end]) => ({ starts_at: `2027-01-${start}:00+03:00`, ends_at: `2027-${end}:00+03:00` }));

assert.deepEqual(nearestRiyadhWeekend(december21), originalWindow);
for (const now of ['2026-12-24T20:59:59Z', '2026-12-24T21:00:00Z', '2026-12-25T21:00:00Z', '2026-12-26T20:59:59Z']) {
  assert.deepEqual(nearestRiyadhWeekend(now), originalWindow, now);
}
assert.deepEqual(nearestRiyadhWeekend('2026-12-26T21:00:00Z'), { friday: '2027-01-01', saturday: '2027-01-02' });
assert.deepEqual(nearestRiyadhWeekend('2027-12-30T21:00:00Z'), { friday: '2027-12-31', saturday: '2028-01-01' });
assert.deepEqual(wronglyListed.flatMap(event => weekendOccurrenceDays(event, originalWindow)), []);
assert.deepEqual(weekendOccurrenceDays(jeddah, originalWindow), [originalWindow.friday]);
assert.deepEqual(weekendOccurrenceDays(riyadh, originalWindow), [originalWindow.saturday]);
assert.deepEqual(weekendOccurrenceDays(midnight, originalWindow), []);
assert.deepEqual(weekendOccurrenceDays({ ...jeddah, status: 'ended' }, originalWindow), []);
assert.deepEqual(weekendOccurrenceDays(umbrella, originalWindow), []);
assert.deepEqual(weekendOccurrenceDays(umbrella, originalWindow, [midnight, jeddah, riyadh, jeddah]), [
  originalWindow.friday, originalWindow.saturday
]);
assert.deepEqual(weekendOccurrenceDays({ ...jeddah, ends_at: '' }, originalWindow), []);

const overnight = { time_precision: 'exact', starts_at: '2026-12-25T21:00:00+03:00', ends_at: '2026-12-26T01:00:00+03:00' };
assert.deepEqual(weekendOccurrenceDays(overnight, originalWindow), [originalWindow.friday], 'known Friday overnight event belongs to Friday only');

const unknownOvernight = { ...overnight, time_precision: 'unknown' };
assert.deepEqual(weekendOccurrenceDays(unknownOvernight, originalWindow), [originalWindow.friday],
  'stored Friday-to-Saturday interval with unknown precision must still place the event on Friday');
assert.deepEqual(weekendOccurrenceDays({
  ...unknownOvernight, starts_at: '2026-12-26T20:00:00+03:00', ends_at: '2026-12-27T00:00:00+03:00'
}, originalWindow), [originalWindow.saturday], 'unknown Saturday ending at midnight belongs to Saturday only');
assert.deepEqual(weekendOccurrenceDays({
  ...unknownOvernight, starts_at: '2026-12-24T20:00:00+03:00', ends_at: '2026-12-25T00:00:00+03:00'
}, originalWindow), [], 'unknown Thursday ending at Friday midnight must not spill into the weekend');

const unknownProgramme = {
  time_precision: 'unknown', starts_at: '2026-12-20T10:00:00+03:00', ends_at: '2026-12-26T00:00:00+03:00'
};
assert.deepEqual(weekendOccurrenceDays(unknownProgramme, originalWindow), [],
  'long unknown programme still requires source-backed sessions');
assert.deepEqual(weekendOccurrenceDays(unknownProgramme, originalWindow, [
  { starts_at: '2026-12-26T17:00:00+03:00' }
]), [originalWindow.saturday], 'unknown placeholder end clock cannot invalidate an official session on its end date');

// Point-in-time fragment from data/events_catalog.json at 2ea4a6f6, not a live-data dependency.
const hamaki = {
  id: 'event-mohamed-hamaki-concert', time_precision: 'unknown',
  starts_at: '2026-07-17T20:00:00+03:00', ends_at: '2026-07-18T00:00:00+03:00'
};
const hamakiWeekend = { friday: '2026-07-17', saturday: '2026-07-18' };
assert.deepEqual(weekendOccurrenceDays(hamaki, hamakiWeekend), [hamakiWeekend.friday],
  'catalogue concert with unknown precision and a midnight end');
assert.deepEqual(weekendOccurrenceDays({ ...hamaki, status: 'ended' }, hamakiWeekend), [],
  'retrospective replay does not return records marked ended');
for (const unproven of [
  { starts_at: '2026-12-25T21:00:00', ends_at: '2026-12-26T01:00:00' },
  { ends_at: '2026-12-26T22:00:00+03:00' },
  { ends_at: '2026-12-26T21:00:00+03:00' },
  { ends_at: '2026-12-26T24:01:00+03:00' },
  { ends_at: '2026-12-25T20:00:00+03:00' }
]) assert.deepEqual(weekendOccurrenceDays({ ...unknownOvernight, ...unproven }, originalWindow), []);

// Placement must not depend on the machine's time zone.
const machineZone = process.env.TZ;
for (const zone of ['UTC', 'Asia/Riyadh', 'America/Los_Angeles']) {
  process.env.TZ = zone;
  assert.deepEqual(weekendOccurrenceDays({
    ...unknownOvernight, starts_at: '2026-12-25T22:00:00', ends_at: '2026-12-25T23:00:00'
  }, originalWindow), [originalWindow.friday], `unzoned Friday evening stays Friday under ${zone}`);
  assert.deepEqual(weekendOccurrenceDays({
    ...unknownOvernight, starts_at: '2026-12-25T21:00:00', ends_at: '2026-12-26T01:00:00'
  }, originalWindow), [], `unzoned overnight stays unproven under ${zone}`);
  assert.deepEqual(weekendOccurrenceDays({
    ...overnight, starts_at: '2026-12-24T12:00:00+03:00', ends_at: '2026-12-26T00:00:00+03:00'
  }, originalWindow, [{ starts_at: '2026-12-26T00:00:00' }]), [], `unzoned session at the exclusive end stays outside under ${zone}`);
}
if (machineZone === undefined) delete process.env.TZ;
else process.env.TZ = machineZone;

assert.deepEqual(weekendOccurrenceDays({
  ...overnight, time_precision: 'official-session-times', ends_at: '2026-12-26T20:59:59+03:00'
}, originalWindow), [originalWindow.friday], '23h59m59s of sourced attendance still belongs to its start day');

assert.deepEqual(weekendOccurrenceDays({
  ...overnight, ends_at: '2026-12-26T00:00:00+03:00'
}, originalWindow), [originalWindow.friday], 'midnight end is excluded from the next day');
assert.deepEqual(weekendOccurrenceDays({
  ...overnight, starts_at: '2026-12-26T21:00:00+03:00', ends_at: '2026-12-27T00:00:00+03:00'
}, originalWindow), [originalWindow.saturday], 'Sunday midnight is the end of the Saturday span');
assert.deepEqual(weekendOccurrenceDays({
  ...overnight, starts_at: '2026-12-24T21:00:00+03:00', ends_at: '2026-12-25T00:00:00+03:00'
}, originalWindow), [], 'a Thursday ending at Friday midnight must not be promoted to Friday');
assert.deepEqual(weekendOccurrenceDays({
  ...overnight, starts_at: '2026-12-25T00:00:00+03:00', ends_at: '2026-12-26T00:00:00+03:00'
}, originalWindow), [originalWindow.friday], 'whole Friday bounds end exclusively at Saturday midnight');
assert.deepEqual(weekendOccurrenceDays({
  ...overnight, starts_at: '2026-12-25T21:00:00+03:00', ends_at: '2026-12-26T21:00:00+03:00'
}, originalWindow), [], 'a cross-calendar window of exactly 24 hours still needs occurrences');
assert.deepEqual(weekendOccurrenceDays({
  ...overnight, time_precision: 'exact-start-estimated-end'
}, originalWindow), [], 'an invented end does not prove a timed overnight event');
assert.deepEqual(weekendOccurrenceDays({
  ...overnight, time_precision: 'date-only-defaulted'
}, originalWindow), [], 'fallback clocks across two date-only days do not prove overnight attendance');
assert.deepEqual(weekendOccurrenceDays({
  time_precision: 'date-only-defaulted', starts_at: '2026-12-24T22:00:00Z', ends_at: '2026-12-24T23:59:00Z'
}, originalWindow), [], 'UTC placeholder clocks must not turn a sourced Thursday date into a Friday');
assert.deepEqual(weekendOccurrenceDays({
  time_precision: 'date-only-defaulted', starts_at: '2026-12-25T00:00:00Z', ends_at: '2026-12-25T23:59:00Z'
}, originalWindow), [originalWindow.friday], 'a date-only Friday stays Friday despite the UTC placeholder end');
assert.deepEqual(weekendOccurrenceDays({
  ...overnight, starts_at: '2026-12-25T18:00:00Z', ends_at: '2026-12-25T22:00:00Z'
}, originalWindow), [originalWindow.friday], 'sourced UTC clocks convert to Riyadh before assigning the start day');
assert.deepEqual(weekendOccurrenceDays({
  ...overnight, starts_at: '2026-12-24T12:00:00+03:00', ends_at: '2026-12-26T00:00:00+03:00'
}, originalWindow, [{ starts_at: '2026-12-26T00:00:00+03:00' }]), [],
'a parent with an exclusive midnight end cannot admit a session starting exactly then');


function auditHtml(html, expected, language) {
  const $ = load(html);
  const root = $('[data-weekend-results]');
  // Actual old public artifact asserts here as a useful red regression,
  // rather than failing on a missing marker before inspecting the wrong dates.
  $('[data-event-start].card').each((_, card) => {
    const $card = $(card);
    const proofDays = $card.attr('data-weekend-days')?.split(' ') ??
      [riyadhDateKey($card.attr('data-event-start'))];
    assert.ok(proofDays.every(day => day === expected.friday || day === expected.saturday),
      `Card lies outside the nearest Riyadh weekend ${expected.friday}/${expected.saturday}: ${$card.attr('data-event-start')}`);
  });
  assert.equal(root.attr('data-friday'), expected.friday);
  assert.equal(root.attr('data-saturday'), expected.saturday);
  assert.equal($('time[data-weekend-day="friday"]').attr('datetime'), expected.friday);
  assert.equal($('time[data-weekend-day="saturday"]').attr('datetime'), expected.saturday);
  assert.equal(root.find('select[name="city"]').length, 1);
  const count = root.find('[data-weekend-city]').length;
  assert.equal(Number($('[data-weekend-count]').text()), count);
  root.find('[data-weekend-days]').each((_, card) => {
    const dates = $(card).find('[data-weekend-card-label]').parent().find('time').toArray();
    assert.deepEqual(dates.map(node => $(node).attr('datetime')), $(card).attr('data-weekend-days').split(' '));
  });
  assert.equal(root.find('[data-weekend-empty]').attr('hidden') !== undefined, count !== 0);
  assert.equal($('link[rel="canonical"]').attr('href'), `https://eventme.live/${language === 'en' ? 'en/' : ''}${weekendPage}`);
  assert.equal($('link[rel="alternate"][hreflang="en-SA"]').attr('href'), `https://eventme.live/en/${weekendPage}`);
  assert.equal($('link[rel="alternate"][hreflang="ar-SA"]').attr('href'), `https://eventme.live/${weekendPage}`);
  const payloads = $('script[type="application/ld+json"]').toArray().map(node => JSON.parse($(node).html()));
  const faq = payloads.find(value => value['@type'] === 'FAQPage');
  const faqItems = $('.event-faq .program-check').toArray().map(node => [$(node).find('b').text(), $(node).find('p').text()]);
  assert.equal(faqItems.length, 3);
  assert.deepEqual(faq.mainEntity.map(entry => [entry.name, entry.acceptedAnswer.text]), faqItems);
  const faqText = $('.event-faq').text();
  if (language === 'en') assert.doesNotMatch(faqText, /\p{Script=Arabic}/u);
  else assert.doesNotMatch(faqText, /[a-z]/i);
  const itemList = payloads.find(value => value['@type'] === 'ItemList');
  assert.equal(itemList.numberOfItems, count);
  assert.equal(itemList.itemListElement.length, Math.min(count, 24));
  for (const item of itemList.itemListElement) {
    assert.ok(!item.url.includes('?city='));
    assert.ok(root.find('a[href]').toArray().some(anchor => new URL($(anchor).attr('href'), `https://eventme.live/${language === 'en' ? 'en/' : ''}`).href === item.url));
  }
  return { count, cities: root.find('[data-weekend-city]').toArray().map(card => $(card).attr('data-weekend-city')) };
}

if (process.argv[2] === '--fixtures-only') {
  console.log('Riyadh window and attendance fixtures PASS');
} else if (process.argv[2] === '--against-html') {
  auditHtml(fs.readFileSync(process.argv[3], 'utf8'), originalWindow, 'en');
} else {
  const html = ['ar', 'en'].map(language => fs.readFileSync(path.join('dist', language === 'en' ? 'en' : '', weekendPage), 'utf8'));
  const buildTime = content => {
    const $ = load(content);
    return $('script[type="application/ld+json"]').toArray().map(node => JSON.parse($(node).html()))
      .find(block => block['@type'] === 'CollectionPage')?.dateModified;
  };
  const anchor = buildTime(html[0]);
  assert.equal(buildTime(html[1]), anchor, 'Localized pages must reference the same build');
  const window = nearestRiyadhWeekend(anchor);
  const results = html.map((content, index) => auditHtml(content, window, index === 0 ? 'ar' : 'en'));
  assert.deepEqual(results[0], results[1], 'AR and EN must use the same eligible card/city sequence');
  console.log(`weekend regression passed in both languages, ${window.friday}/${window.saturday}, ${results[0].count} matching cards`);
}
