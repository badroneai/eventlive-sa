import assert from 'node:assert/strict';
import { parseVisitSaudiSummerPdfXml, restoreVisitSaudiPdfText } from './visit-saudi-summer-pdf-utils.mjs';

assert.equal(restoreVisitSaudiPdfText('يديموك بأ دناتس يقوسد هط ضرع'), 'عرض طه دسوقي ستاند أب كوميدي');
assert.equal(restoreVisitSaudiPdfText('Fan Zone دانيمورب ةدج'), 'جدة بروميناد Fan Zone');
assert.equal(restoreVisitSaudiPdfText('ويلوي 19 - وينوي 11'), '11 يونيو - 19 يوليو');

const fixture = `
<eventlive-pdf-meta year="2026"/>
<pdf2xml>
  <page number="30">
    <fontspec id="title" size="41"/><fontspec id="date" size="32"/><fontspec id="body" size="27"/>
    <eventlive-card-image card="top-left" src="/assets/event-images/visit-saudi-summer-2026-p030-top-left.jpg"/>
    <text top="321" left="87" font="title"><a href="https://webook.com/event"><b> يدابع - كرام شنب عم لايدنوملا اوشيع</b></a></text>
    <text top="369" left="569" font="title"><a href="https://webook.com/event"><b>انيرأ رهوجلا</b></a></text>
    <text top="760" left="538" font="date"><a href="https://webook.com/event"><b> ويلوي 19 - وينوي</b></a></text>
    <text top="760" left="734" font="date"><a href="https://webook.com/event"><b>11</b></a></text>
    <text top="815" left="150" font="body"><a href="https://webook.com/event"> عمجت انيرأ رهوجلا يدابع �إ ملاعلا سأك ءاوجأ لقنت ةيلاعف</a></text>
    <text top="959" left="561" font="title"><a href="https://webook.com/event"><b>ن�ا زجحا</b></a></text>
  </page>
  <page number="64"><fontspec id="title" size="41"/><text top="1" left="1" font="title">ةحابلا</text></page>
  <page number="65">
    <fontspec id="title" size="41"/><fontspec id="date" size="32"/>
    <text top="321" left="900" font="title"><a href="https://maps.app.goo.gl/place"><b>ةيثارتلا ىسوملا ةيرق</b></a></text>
    <text top="760" left="1200" font="date"><a href="https://maps.app.goo.gl/place"><b>سطسغا 31 - ويلوي 1</b></a></text>
  </page>
</pdf2xml>`;

const items = parseVisitSaudiSummerPdfXml(fixture, {
  url: 'https://www.visitsaudi.com/content/dam/documents/saudi-calendar-ar.pdf',
  owner: 'Saudi Tourism Authority'
});

assert.equal(items.length, 2);
assert.equal(items[0].title, 'عيشوا المونديال مع بنش مارك - عبادي الجوهر أرينا');
assert.equal(items[0].starts_at, '2026-06-11T00:00:00+03:00');
assert.equal(items[0].ends_at, '2026-07-19T23:59:00+03:00');
assert.equal(items[0].city, 'Saudi Arabia');
assert.match(items[0].discovery_notes, /PDF page 30; card: [^;]*; section hint: جدة/);
assert.equal(items[0].category, 'sports');
assert.equal(items[0].ticket_url, 'https://webook.com/event');
assert.equal(items[0].image_url, '/assets/event-images/visit-saudi-summer-2026-p030-top-left.jpg');
assert.equal(items[0].image_discovery_method, 'official-pdf-embedded-image');
assert.equal(items[1].title, 'قرية الموسى التراثية');
assert.equal(items[1].city, 'Saudi Arabia');
assert.match(items[1].discovery_notes, /PDF page 65; card: [^;]*; section hint: الباحة/);
assert.equal(items[1].ticket_url, undefined);

const unsupportedYear = fixture.replace('year="2026"', 'year="2027"');
assert.equal(parseVisitSaudiSummerPdfXml(unsupportedYear, {}).length, 0, 'unknown annual layouts must fail closed');
assert.equal(parseVisitSaudiSummerPdfXml(fixture.replace('سطسغا 31 - ويلوي 1', 'فيصلا ةياهن ىتح'), {}).length, 1, 'imprecise summer windows must not publish');

for (const item of items) {
  assert.equal(item.review_status, 'ready-for-review');
  assert.equal(item.publication_gate, 'source-evidence');
  assert.equal(item.confidence, 'unverified');
  assert.match(item.venue, /الموقع غير مؤكد/);
  assert.ok(!item.highlights.some(highlight => /^الوجهة:/.test(highlight)));
}

// Actual parser entrypoint: move the exact same card across page ranges,
// including pages without a section hint, and vary title/category. Dates,
// links and extracted title must stay intact; no page or linked destination
// may be treated as verified without an event-specific confirmation.
const reverseArabic = (value) => Array.from(value).reverse().join('');
const titles = [
  ['معرض الرياض الدولي للكتاب', 'culture and arts'],
  ['حفل موسيقي في الرياض', 'entertainment'],
  ['متحف الرياض', 'culture and arts'],
  ['سوق الرياض', 'festival'],
  ['سباق الشرقية الدولي', 'sports'],
  ['ماراثون الرياض', 'sports'],
  ['مباراة في الرياض', 'sports'],
  ['رياضة جماعية في الرياض', 'sports'],
  ['جولة مغامرات في الرياض', 'outdoor experience'],
  ['جولة في الرياض', 'tourism experience']
];
let matrix = 0;
for (const page of [4,7,19,20,21,28,29,30,45,46,47,54,63,64,65,70,71,72,79,80,81,84,85,99]) {
  for (const [title, category] of titles) {
    const xml = `<eventlive-pdf-meta year="2026"/><pdf2xml><page number="${page}">
      <fontspec id="title" size="41"/><fontspec id="date" size="32"/>
      <text top="321" left="87" font="title"><a href="https://webook.com/event"><b>${reverseArabic(title)}</b></a></text>
      <text top="760" left="538" font="date"><a href="https://webook.com/event"><b>ويلوي 19 - وينوي 11</b></a></text>
      </page></pdf2xml>`;
    const [event, ...rest] = parseVisitSaudiSummerPdfXml(xml, { url: 'https://example.org/calendar.pdf', owner: 'Example Organizer' });
    assert.ok(event, `retain dated card even if section is unknown: ${page} ${title}`);
    assert.equal(rest.length, 0);
    assert.equal(event.title, title);
    assert.equal(event.category, category, title);
    assert.equal(event.city, 'Saudi Arabia');
    assert.match(event.venue, /الموقع غير مؤكد/);
    assert.equal(event.publication_gate, 'source-evidence');
    assert.equal(event.review_status, 'ready-for-review');
    assert.equal(event.confidence, 'unverified');
    assert.equal(event.ticket_url, 'https://webook.com/event');
    assert.equal(event.starts_at, '2026-06-11T00:00:00+03:00');
    assert.equal(event.ends_at, '2026-07-19T23:59:00+03:00');
    assert.match(event.discovery_notes, new RegExp(`PDF page ${page};`));
    matrix++;
  }
}
const repeatedTitle = reverseArabic('معرض الكتاب');
const repeatedCard = page => `<page number="${page}">
  <fontspec id="title" size="41"/><fontspec id="date" size="32"/>
  <text top="321" left="87" font="title"><b>${repeatedTitle}</b></text>
  <text top="760" left="538" font="date"><b>ويلوي 19 - وينوي 11</b></text>
  </page>`;
const repeated = parseVisitSaudiSummerPdfXml(
  `<eventlive-pdf-meta year="2026"/><pdf2xml>${repeatedCard(4)}${repeatedCard(20)}</pdf2xml>`,
  { url: 'https://example.org/calendar.pdf', owner: 'Example Organizer' }
);
assert.equal(repeated.length, 2, 'distinct card observations must not collapse on country placeholder');
console.log(`VISIT_SAUDI_SUMMER_PDF_OK items=${items.length} matrix=${matrix}`);
