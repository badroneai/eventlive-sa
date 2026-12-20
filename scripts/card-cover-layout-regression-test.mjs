import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { CATEGORY_TAXONOMY } from './category-taxonomy.mjs';
import { coverTitleLayout, renderNeutralCover } from './neutral-event-cover.mjs';
import { liveCorpusAdvisory } from './live-corpus-advisory.mjs';

const { liveCheck, summary: liveSummary } = liveCorpusAdvisory('CARD_COVERS');

const root = process.cwd();
const distDir = path.join(root, 'dist');
const indexPath = path.join(distDir, 'index.html');
const eventsPath = path.join(distDir, 'events.json');
const coversDir = path.join(distDir, 'assets', 'event-covers');

assert.equal(fs.existsSync(indexPath), true, 'dist/index.html must exist; run npm run build first');
assert.equal(fs.existsSync(eventsPath), true, 'dist/events.json must exist; run npm run build first');
assert.equal(fs.existsSync(coversDir), true, 'generated event covers directory must exist');

const html = fs.readFileSync(indexPath, 'utf8');
const eventsIndex = JSON.parse(fs.readFileSync(eventsPath, 'utf8'));
const events = Array.isArray(eventsIndex.events) ? eventsIndex.events : [];
const generatedCoverEvents = events.filter((event) => String(event.image_url || '').startsWith('/assets/event-covers/'));

assert.ok(events.length >= 20, 'card cover layout test expects a useful public catalog');
// Third-party volume (AGENTS.md gate law 2, 2026-12-21 sync replay): how many live rows qualify is advisory.
liveCheck('at least three live events fall back to a generated cover', () => assert.ok(generatedCoverEvents.length >= 3, 'catalog must include generated fallback covers'));
assert.match(html, /\.card h3\s*\{[^}]*text-align:\s*center/s, 'home card titles must be centered');
assert.match(html, /\.card h3\s*\{[^}]*-webkit-line-clamp:\s*3/s, 'home card titles must allow three lines before clamping');

const cardTitleLinks = [...html.matchAll(/<h3><a\b[^>]*>/g)].map((match) => match[0]);
assert.ok(cardTitleLinks.length >= 6, 'home page should render multiple card title links');
for (const link of cardTitleLinks) {
  assert.match(link, /\sdir="auto"/, 'home card title links must use automatic text direction');
}

// Each published neutral cover, not just a favourable 12-record sample.
for (const event of generatedCoverEvents) {
  const coverPath = path.join(distDir, event.image_url.replace(/^\//, ''));
  assert.equal(fs.existsSync(coverPath), true, `generated cover must exist for ${event.title}`);
  const svg = fs.readFileSync(coverPath, 'utf8');
  assert.doesNotMatch(svg, /<foreignObject\b/i, `generated cover must not rely on clipped foreignObject layout: ${event.title}`);
  assert.match(svg, /text-anchor="middle"/, `generated cover title must be centered: ${event.title}`);
  assert.match(svg, /unicode-bidi="plaintext"/, `generated cover title must preserve mixed Arabic/English direction: ${event.title}`);
  assert.match(svg, /data-cover-design="editorial-v2"/, "editorial neutral cover missing");
  assert.ok(svg.includes('data-cover-category="' + event.category_slug + '"'), "canonical category and graphic must agree");
  assert.match(svg, /غلاف توضيحي/);
  assert.match(svg, /data-cover-title="true"/);
  assert.doesNotMatch(svg, /<image\b|<foreignObject\b|<script\b|@import|@font-face/i);
  assert.match(svg, /x="700"/, `generated cover title must use the visual center line: ${event.title}`);
}

const icons = new Set();
for (const category of CATEGORY_TAXONOMY) {
  for (const locale of ['ar', 'en']) {
    const title=locale==='en' ? 'Saudi Event & Conference' : 'فعالية ثقافية في المملكة';
    const input={title,city:locale==='en' ? 'Riyadh' : 'الرياض',categoryKey:category.key,locale,signature:'0123456789abcdef'};
    const svg=renderNeutralCover(input);
    assert.equal(svg,renderNeutralCover(input),'render must be deterministic');
    assert.ok(svg.includes('xml:lang="'+locale+'"'));
    assert.ok(svg.includes(locale==='ar'?category.label_ar:category.label_en.replaceAll('&','&amp;')));
    assert.ok(svg.includes(locale==='en'?'Illustrative cover':'غلاف توضيحي'));
    if(locale==='ar') icons.add(svg.match(/stroke-width="4.5"[^>]*>(.*?)<\/g>/)?.[1]);
  }
}
assert.equal(icons.size,CATEGORY_TAXONOMY.length,'each canonical category has its own icon');
for(const title of ['فعالية '+ 'طويلة '.repeat(120), 'W'.repeat(190), 'Mixed العربية 2026 – Conference & معرض', 'ABC']) {
  const layout=coverTitleLayout(title);
  assert.ok(layout.lines.length<=5);
  assert.ok(layout.size>=44&&layout.size<=86);
  if(layout.truncated) assert.ok(layout.lines.at(-1).endsWith('…'));
}
console.log(`card-cover-layout-regression-test: ok covers=${generatedCoverEvents.length} links=${cardTitleLinks.length} ${liveSummary()}`);
