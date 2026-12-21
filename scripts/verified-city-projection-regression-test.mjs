// @test-group: sync-blocking
import assert from 'node:assert/strict';
import { applyVerifiedCityProjection } from './verified-city-projection.mjs';
import { normalizeSaudiCity } from './city-utils.mjs';
const tests = [
 ['ithra-winter-at-dhahran-expo', 'المنطقة الشرقية', 'eastern-province/events/ithra-winter-season', '2026-11-12T18:00:00+03:00', 'Khobar', '2026-11-28T23:00:00+03:00'],
 ['ai-exhibition', 'المنطقة الشرقية', 'eastern-province/events/ai-exhibition', '2026-12-01T09:00:00+03:00', 'Khobar', '2026-12-31T21:00:00+03:00'],
 ['hbqh', 'المنطقة الشرقية', 'eastern-province/events/hbqh', '2026-11-01T15:00:00+03:00', 'Khobar', '2027-04-01T03:00:00+03:00'],
 ['food-experience-at-bayfront', 'المنطقة الشرقية', 'eastern-province/events/food-experience-at-bayfront', '2026-11-12T08:00:00+03:00', 'Khobar', '2027-01-31T00:00:00+03:00'],
 ['dana-bay-winter', 'المنطقة الشرقية', 'eastern-province/events/dana-bay-winter', '2026-11-12T10:00:00+03:00', 'Khobar', '2027-01-31T00:00:00+03:00'],
 ['live-show-at-salt-al-bahar', 'المنطقة الشرقية', 'eastern-province/events/live-show-at-salt-al-bahar', '2026-11-12T18:00:00+03:00', 'Khobar', '2027-02-05T00:00:00+03:00'],
 ['global-city', 'المنطقة الشرقية', 'eastern-province/events/global-city', '2026-12-01T16:00:00+03:00', 'Dammam', '2026-12-31T00:00:00+03:00'],
 ['candlelight-queen-vs-abba', 'المنطقة الشرقية', 'eastern-province/events/candlelight-queen-vs-abba', '2027-01-15T19:00:00+03:00', 'Khobar', '2027-01-15T20:00:00+03:00'],
 ['candlelight-the-best-of-fairuz','Eastern Province','eastern-province/events/candlelight-the-best-of-fairuz','2027-01-15T21:00:00+03:00','Khobar'],
 ['pfl-martial-arts-championship-in-al-khobar','المنطقة الشرقية','eastern-province/events/pfl-martial-arts-championship-in-al-khobar','2026-12-11T16:00:00+03:00','Khobar'],
 ['20th-al-jouf-international-olive-festival','الجوف','al-jouf/events/al-jouf-international-olive-festival','2027-01-06T21:05:00Z','Sakaka']
];
for (const [id,region,route,start,city,end] of tests) {
 const raw = Object.freeze({id:'event-'+id, city:region, starts_at:start, ends_at:end, venue:region, source_url:'https://www.visitsaudi.com/en/'+route});
 const expected = {...raw,city};
 assert.deepEqual(applyVerifiedCityProjection(raw),expected);
 assert.equal(raw.city,region);
 assert.equal(normalizeSaudiCity(city,city),city);
 for (const bad of [{id:'event-unknown'}, {city:'Dammam'}, {source_url:'https://wrong.example'}, {starts_at:'invalid'}, {starts_at:'2028-01-01T14:00:00+03:00'}]) {
  const other={...raw,...bad}; assert.equal(applyVerifiedCityProjection(other),other);
 }
 if (end) for (const badEnd of ['2028-01-01T01:00:00+03:00', '2026-01-01T01:00:00+03:00', 'invalid', null]) {
  const other={...raw,ends_at:badEnd}; assert.equal(applyVerifiedCityProjection(other),other);
 }
}
console.log('PASS 11 attributed city corrections; source/day/identity guards and raw immutability');
