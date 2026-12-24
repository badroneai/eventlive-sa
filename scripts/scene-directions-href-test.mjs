// The bottom bar's «الاتجاهات» must open the same address as the in-page button:
// one level of HTML escaping, in both languages, on the built pages.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const decodeOnce = (v) => v.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
let total = 0;
for (const dir of ['dist/events', 'dist/en/events']) {
  let checked = 0;
  for (const name of fs.readdirSync(dir).filter((n) => n.endsWith('.html'))) {
    const html = fs.readFileSync(path.join(dir, name), 'utf8');
    const bar = /<a class="scd-action scd-map" href="([^"]*)"/.exec(html)?.[1];
    if (!bar) continue;
    const href = decodeOnce(bar);
    assert.equal(/&(amp|quot|#39);/.test(href), false, `${dir}/${name}: double-escaped directions href ${bar}`);
    const nav = /<nav class="event-quick-actions"[\s\S]*?<\/nav>/.exec(html)?.[0] || '';
    const inPage = [...nav.matchAll(/<a\b[^>]*\bhref="([^"]+)"[^>]*>\s*(?:الاتجاهات|Directions)\s*<\/a>/g)].map((m) => decodeOnce(m[1]));
    assert.ok(inPage.includes(href), `${dir}/${name}: bar href differs from the in-page button`);
    checked += 1;
  }
  assert.ok(checked > 0, `${dir}: no page with a directions button was checked`);
  total += checked;
}
console.log(`SCENE_DIRECTIONS_HREF_OK pages=${total}`);
