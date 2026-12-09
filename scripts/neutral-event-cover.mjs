// Editorial fallback art, not an official event poster or source photograph.
// Keep the EventLive identity consistent across the full category taxonomy.
// This SVG is intentionally self-contained, with no image/font network fetches.
import { categoryDefinitionByKey } from './category-taxonomy.mjs';

const PALETTE = Object.freeze({
  deep: '#102f27', evergreen: '#174a3d', green: '#0d6b52',
  ivory: '#fffdf8', gold: '#f7df9a', sage: '#c1ded1', red: '#c4212b'
});
const FONT = 'IBM Plex Sans Arabic,Tahoma,Arial,sans-serif';
const ICONS = Object.freeze({
  'exhibitions-conferences': '<rect x="22" y="20" width="76" height="62" rx="6"/><path d="M30 35h60M35 82v15m50-15v15M38 97h44M38 49h25m-25 12h44"/>',
  'family-entertainment': '<path d="M60 14l8.5 24.5L94 47l-25.5 8.5L60 81l-8.5-25.5L26 47l25.5-8.5zM26 70l4.5 12.5L43 87l-12.5 4.5L26 104l-4.5-12.5L9 87l12.5-4.5zM94 16l4 11 11 4-11 4-4 11-4-11-11-4 11-4z"/>',
  'culture-arts': '<path d="M22 94V66a38 38 0 0176 0v28M34 94V66a26 26 0 0152 0v28M46 94V66a14 14 0 0128 0v28M16 94h88"/>',
  'education-training': '<path d="M59 40C47 24 29 20 15 24v66c18-4 33 1 44 12 11-11 26-16 45-12V24c-15-4-33 0-45 16zM59 40v62M25 44c11-1 19 3 25 8m-25 9c11-1 19 3 25 8m19-17c6-5 14-9 25-8m-25 25c6-5 14-9 25-8"/>',
  'technology-innovation': '<rect x="34" y="34" width="52" height="52" rx="8"/><rect x="47" y="47" width="26" height="26" rx="4"/><path d="M44 17v17m16-17v17m16-17v17M44 86v17m16-17v17m16-17v17M17 44h17M17 60h17M17 76h17M86 44h17M86 60h17M86 76h17"/>',
  'sports-outdoors': '<rect x="14" y="25" width="92" height="70" rx="35"/><rect x="23" y="34" width="74" height="52" rx="26"/><rect x="32" y="43" width="56" height="34" rx="17"/><path d="M66 25v18m0 34v18"/>',
  'tourism-experiences': '<path d="M20 30l26-10 29 12 25-10v68l-25 10-29-12-26 10V30zM46 20v68m29-56v68M66 57l-12 13m12-13l14 8"/>',
  'business-entrepreneurship': '<path d="M20 97h84M30 88V68h16v20m10 0V50h16v38m10 0V31h16v57M23 51l24-18 18 6 31-23m-20 0h20v19"/>',
  'health-regulation': '<path d="M60 16c-14 12-28 15-42 17v26c0 24 17 39 42 47 25-8 42-23 42-47V33c-14-2-28-5-42-17zM60 42v35M43 59h34"/>',
  'community-occasions': '<circle cx="60" cy="37" r="13"/><circle cx="28" cy="53" r="10"/><circle cx="92" cy="53" r="10"/><path d="M38 97V81a22 22 0 0144 0v16M14 91V77a14 14 0 0119-13m73 27V77a14 14 0 00-19-13"/>'
});
const GENERIC_ICON = '<rect x="20" y="27" width="80" height="75" rx="8"/><path d="M20 47h80M42 16v22m36-22v22M42 67h12m12 0h12m-36 15h12m12 0h12"/>';

function xml(value) {
  return String(value ?? '').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/[&<>"']/g,
    (char) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;' })[char]);
}
function direction(value) {
  return /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff]/u.test(value) ? 'rtl' : 'ltr';
}
// Conservative weighted character measure (no native font dependency). Very
// long words are split only at grapheme boundaries; the full source title
// always remains in the accessible SVG title and on the event page.
const segmenter = new Intl.Segmenter('ar', { granularity: 'grapheme' });
function graphemes(value) { return [...segmenter.segment(value)].map(({ segment }) => segment); }
function units(value) {
  return graphemes(value).reduce((n, char) => n + (
    /\s/u.test(char) ? .36 : /[MW@%&Ｗ]/u.test(char) ? 1.0 :
    /[ilI.,'’!|:;]/u.test(char) ? .36 : /[\u0600-\u08ff]/u.test(char) ? .83 :
    /[A-Z0-9]/u.test(char) ? .78 : /[a-z]/u.test(char) ? .68 : 1.0
  ), 0);
}
function wrap(title, size, maxWidth = 1090) {
  const lines = [];
  let current = '';
  const fits = value => units(value) * size <= maxWidth;
  for (const word of title.split(/\s+/u)) {
    if (!word) continue;
    const joined = current ? current + ' ' + word : word;
    if (fits(joined)) { current = joined; continue; }
    if (current) { lines.push(current); current = ''; }
    if (fits(word)) { current = word; continue; }
    for (const char of graphemes(word)) {
      if (current && !fits(current + char)) { lines.push(current); current = ''; }
      current += char;
    }
  }
  if (current) lines.push(current);
  return lines;
}
export function coverTitleLayout(value) {
  const title = String(value || 'EventLive').replace(/\s+/gu, ' ').trim() || 'EventLive';
  for (const size of [86, 76, 68, 60, 52, 44]) {
    const lines = wrap(title,size);
    const limit = size >= 86 ? 2 : size >= 68 ? 3 : size >= 52 ? 4 : 5;
    if (lines.length <= limit) return { title, lines, size, truncated: false };
  }
  const size = 44;
  const lines = wrap(title,size).slice(0,5);
  let last = lines.at(-1);
  while (last && units(last + '…') * size > 1090) last = graphemes(last).slice(0,-1).join('');
  lines[lines.length - 1] = last + '…';
  return { title, lines, size, truncated: true };
}
export function renderNeutralCover({ title: inputTitle, city, categoryKey, locale = 'ar', signature }) {
  const {title,lines,size,truncated}=coverTitleLayout(inputTitle);
  const p=PALETTE;
  const isEn=locale==='en';
  const category=categoryDefinitionByKey(categoryKey);
  const categoryLabel=category ? (isEn ? category.label_en : category.label_ar) : (isEn ? 'Event' : 'فعالية');
  const icon=Object.hasOwn(ICONS,categoryKey) ? ICONS[categoryKey] : GENERIC_ICON;
  const lineHeight=Math.round(size*1.25);
  const firstY=477-Math.round((lines.length-1)*lineHeight/2);
  const titleText=lines.map((line,index)=>`<text data-cover-title="true" x="700" y="${firstY + index * lineHeight}" text-anchor="middle" direction="${direction(line)}" unicode-bidi="plaintext" font-size="${size}" font-weight="700" fill="${p.ivory}">${xml(line)}</text>`).join('');
  const cityLabel=String(city || (isEn ? 'Saudi Arabia' : 'المملكة العربية السعودية'));
  const citySize=Math.min(43,Math.max(30,Math.floor(560/Math.max(1,units(cityLabel)))));
  const catSize=Math.min(37,Math.max(27,Math.floor(710/Math.max(1,units(categoryLabel)))));
  // Center line leaves corner safe zones for the date/audience badges used
  // on the site cards, independent of locale. The gold category illustration
  // is deliberately abstract and never depicts a specific place or performer.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="788" viewBox="0 0 1400 788" role="img" aria-label="${xml(title)}" xml:lang="${isEn?'en':'ar'}" data-cover-design="editorial-v2" data-cover-category="${xml(category?.key || 'general')}" data-title-truncated="${truncated}"><!-- eventlive-cover-signature: ${xml(signature)} --><title>${xml(title)}</title><desc>${isEn?'Illustrative EventLive cover, not an official poster.':'غلاف توضيحي من EventLive، وليس ملصقًا رسميًا للفعالية.'}</desc><defs><linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%"><stop stop-color="${p.deep}"/><stop offset="1" stop-color="${p.evergreen}"/></linearGradient><radialGradient id="h"><stop stop-color="${p.green}" stop-opacity=".38"/><stop offset="1" stop-color="${p.green}" stop-opacity="0"/></radialGradient></defs><rect width="1400" height="788" fill="url(#g)"/><circle cx="700" cy="350" r="460" fill="url(#h)"/><g fill="none" stroke="${p.sage}" stroke-opacity=".14" stroke-width="2"><circle cx="0" cy="390" r="290"/><circle cx="0" cy="390" r="235"/><circle cx="0" cy="390" r="180"/><circle cx="1400" cy="390" r="290"/><circle cx="1400" cy="390" r="235"/><circle cx="1400" cy="390" r="180"/></g><path d="M0 12h1400M0 776h1400" stroke="${p.gold}" stroke-opacity=".6" stroke-width="3"/><g font-family="${FONT}"><g aria-hidden="true"><g font-family="Arial,sans-serif" font-weight="700" font-size="47" fill="${p.ivory}"><text x="739" y="100" text-anchor="end">EventL</text><text x="743" y="100">ıve</text><circle cx="750" cy="65" r="5.1" fill="${p.red}"/></g></g><g transform="translate(646 119) scale(.9)" aria-hidden="true"><rect x="-12" y="-12" width="138" height="138" rx="40" fill="${p.deep}" fill-opacity=".52" stroke="${p.gold}" stroke-opacity=".45" stroke-width="2"/><g fill="none" stroke="${p.gold}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">${icon}</g></g><text x="700" y="272" text-anchor="middle" direction="${direction(categoryLabel)}" unicode-bidi="plaintext" fill="${p.gold}" font-size="${catSize}" font-weight="700">${xml(categoryLabel)}</text>${titleText}<path d="M638 624h124" stroke="${p.gold}" stroke-opacity=".72" stroke-width="3" stroke-linecap="round"/><text x="700" y="676" text-anchor="middle" direction="${direction(cityLabel)}" unicode-bidi="plaintext" fill="${p.sage}" font-size="${citySize}" font-weight="700">${xml(cityLabel)}</text><text x="700" y="729" text-anchor="middle" direction="${isEn?'ltr':'rtl'}" unicode-bidi="plaintext" font-size="31" fill="${p.sage}">${isEn?'Illustrative cover':'غلاف توضيحي'}</text></g></svg>`;
}
