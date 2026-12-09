import fs from 'node:fs';
import assert from 'node:assert/strict';
import {eventAccessIsFree,eventOfferJsonLd} from './event-structured-data-utils.mjs';
const url='https://example.org/tickets';
const yes=['free','Free','Free Entry','Free Ticket - Box Office','مجاني','مجانًا','بدون رسوم','تذكرة دخول مجانية بالحجز','free · 0 USD','مجاني · 0 USD','0 SAR','Complimentary ticketed admission'];
const no=['35 SAR','525 USD','Paid','مدفوع','SAR 20','20 ريال'];
const held=['','Free for members','not free','Requires a prerequisite admission ticket','Admission varies by age and membership','Adult SAR 20; child SAR 45; free for members','Starting 20 SAR','from 20 to 45 SAR','free parking','تذاكر مجانية للأعضاء فقط','يتطلب تذكرة دخول مسبقة','أسعار دخول حسب العمر والعضوية'];
const evt=price_label=>({price_label,status:'upcoming',ticket_url:url,summary:'Members may enter free; other visitors pay.'});
for(const x of yes){assert.equal(eventAccessIsFree(evt(x)),true,x);assert.equal(eventOfferJsonLd(evt(x)).price,'0',x)}
for(const x of no){assert.equal(eventAccessIsFree(evt(x)),false,x)}
for(const x of held){assert.equal(eventAccessIsFree(evt(x)),undefined,x);assert.equal(eventOfferJsonLd(evt(x)).price,undefined,x)}
assert.equal(eventOfferJsonLd(evt('525 USD')).priceCurrency,'USD');
assert.equal(eventOfferJsonLd(evt('525 USD')).price,'525');
assert.equal(eventOfferJsonLd(evt('مجاني · 0 USD')).priceCurrency,'USD');
const cat=JSON.parse(fs.readFileSync(new URL('../data/events_catalog.json',import.meta.url),'utf8')).events;
const ids=['event-in-praise-of-the-artisan','event-imagination-oasis','event-childrens-museum'];
for(const id of ids){const e=cat.find(x=>x.id===id);assert.ok(e);assert.notEqual(eventAccessIsFree(e),true,id);assert.equal(eventOfferJsonLd(e).price,undefined,id)}
const gen=fs.readFileSync(new URL('./generate-site.mjs',import.meta.url),'utf8');
assert.match(gen,/const freeMatches = active\.filter\(\(event\) => eventAccessIsFree\(event\) === true\)/);
assert.match(gen,/events: freeMatches\.slice\(0, 48\)/);
assert.match(gen,/const isFree = eventAccessIsFree\(event\) === true/);
assert.deepEqual(held.map(evt).filter(e=>eventAccessIsFree(e)===true),[]);
console.log('PASS evidence-only free labels',yes.length,no.length,held.length,'3 source records, no fallback');
