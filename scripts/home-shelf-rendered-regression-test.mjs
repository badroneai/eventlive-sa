import './home-shelf-quality-regression-test.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { homeDayCatalogIds, homeShelfSummary, orderHomeShelf, selectFeaturedHomeShelves, sourceImageIndex } from './home-shelf-quality.mjs';

const dir = process.argv[2] || 'dist';
const catalog = JSON.parse(fs.readFileSync(path.join(dir, 'events.json'), 'utf8'));
const cache = JSON.parse(fs.readFileSync('data/event_image_cache_manifest.json', 'utf8'));
const now = Date.parse(catalog.generated_at);
assert.ok(Number.isFinite(now), 'fresh event build timestamp present');
assert.ok(catalog.events.length >= 20, 'today/tomorrow policy must retain the public catalog');
const featured = selectFeaturedHomeShelves(catalog.events, now, sourceImageIndex(cache.images));
const rowById = new Map(catalog.events.map(row => [row.id, row]));
const output = {};
for (const [lang, file] of [['ar','index.html'],['en','en/index.html']]) {
  const html = fs.readFileSync(path.join(dir, file), 'utf8');
  const visible = [];
  for (const scope of ['today','tomorrow']) {
    const nodes = html.match(new RegExp(`<section class="h-section"[^>]*data-home-window="${scope}"[^>]*>([\\s\\S]*?)<\\/section>`));
    assert.ok(nodes, `${lang} ${scope}: public shelf exists`);
    const block = nodes[1];
    // The writer's own total order (slot start, attendance priority, id); a tie
    // on the slot start is decided the same way on both sides, whatever order
    // dist/events.json lists the events in.
    const each = orderHomeShelf(catalog.events, featured[scope], now).slice(0,8).map(event => [event.id, featured[scope].get(event.id)]);
    const catalogCount = homeDayCatalogIds(catalog.events,scope,now).size;
    for (const [denominator,num] of [['catalog',catalogCount],['shown',each.length]]) {
      const label = block.match(new RegExp(`<p[^>]*data-shelf-count="(\\d+)"[^>]*data-shelf-scope="${denominator}"[^>]*>([^<]+)<\\/p>`));
      assert.ok(label, `${lang} ${scope}/${denominator}: visible, labeled denominator`);
      assert.equal(+label[1],num);
      assert.equal(label[2],homeShelfSummary(num,scope,denominator,lang));
    }
    const cards = [...block.matchAll(/<article class="card"[^>]*>[\s\S]*?<\/article>/g)].map(m=>m[0]);
    assert.equal(cards.length, each.length, `${lang} ${scope}: exact featured IDs, not the whole catalog`);
    cards.forEach((card,i)=>{
      const [id,slot] = each[i], row = rowById.get(id);
      assert.ok(block.includes(row.detail_url?.replace(/^\.\//,'') || `events/${row.file_slug}.html`), id);
      const url = card.match(/<a class="cover" href="([^"]+)"/)?.[1] || '';
      assert.equal(decodeURI(url).replace(/^\.\//,'').replace(/^\/?en\//,'').replace(/^\//,''), decodeURI(row.detail_url || `events/${row.file_slug}.html`).replace(/^\.\//,''));
      assert.match(card, /<img\b[^>]*\bsrc="[^"]+"/);
      assert.ok(card.includes(`datetime="${slot.start}"`),`${id}: use the confirmed date/time`);
      assert.doesNotMatch(card,/assets\/event-covers|evc-cover-note|city-agenda-unconfirmed|غلاف توضيحي|وقت غير مؤكد|Illustrative cover|Time not confirmed/iu);
      visible.push(id);
    });
    output[`${lang}/${scope}`] = { catalog:catalogCount, displayed:cards.length };
  }
  assert.equal(new Set(visible).size,visible.length,`${lang}: distinct featured event cards`);
}
console.log(JSON.stringify(output));
console.log('HOME_SHELF_RENDERED_OK visible labeled denominators, exact destinations and clock, no placeholder photos or uncertain time, both languages');
