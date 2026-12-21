import fs from 'node:fs';
import path from 'node:path';

function slugOf(value) {
  if (typeof value !== 'string') return '';
  const v=value.normalize('NFC').trim();
  // Preserve exact published Unicode slug; never accept a path, extension or URL.
  return /^(?:event|ended)-[\p{L}\p{M}\p{N}_،؟-]+$/u.test(v) && !v.includes('..') ? v : '';
}
const barePath=(slug)=>`events/${slug}.html`;

// Restore reviewed historical aliases, never infer a destination from similar copy.
export function reviewedHeldAliases({ exclusions, previous, activeSlugs, knownTarget }) {
  const redirects=new Map();
  for (const event of exclusions||[]) {
    const alias=slugOf(event.slug||event.id);
    const prior=previous?.events?.[alias];
    if (!String(event.reason).startsWith('quality-') || !alias || !prior || (prior.retired_at&&!prior.quality_hold_since)) continue;
    const target=slugOf(knownTarget(alias));
    if (target && target!==alias && activeSlugs.has(target)) redirects.set(alias,target);
  }
  return redirects;
}

export function reconcileHeldEventRoutes({ exclusions, previous, current, aliases=new Map(), buildAt }) {
  const prior=previous?.events||{};
  const state=current?.state?.events||{};
  const bySlug=new Map();
  for(const h of exclusions||[]) {
    if(!String(h.reason).startsWith('quality-')||h.collapsed_onto)continue;
    const slug=slugOf(h.slug||h.id);
    if(!slug)continue;
    const before=prior[slug];
    // A previously retired URL remains retired; a held source does not resurrect it.
    if(!before || (before.retired_at&&!before.quality_hold_since))continue;
    // A guarded reviewed alias (or a previously recorded alias with a live
    // target) must keep its redirect. Never create a new redirect by text/city.
    if(current.moved?.has(slug) && (aliases.has(slug)||(before?.moved_to&&before.moved_to===current.moved.get(slug))))continue;
    const now=state[slug];
    if(now&&!now.retired_at&&!now.moved_to&&!now.quality_hold_since)continue;
    if(!bySlug.has(slug))bySlug.set(slug,new Set());
    bySlug.get(slug).add(h.reason);
  }
  const holds=[...bySlug].sort(([a],[b])=>a.localeCompare(b)).map(([slug,reasons])=>({slug, path:barePath(slug), reasons:[...reasons].sort()}));
  const held=new Set(holds.map(h=>h.slug));
  for(const h of holds) {
    const before=prior[h.slug]||state[h.slug]||{};
    const effective={...before,quality_hold_since:before.quality_hold_since||String(buildAt).slice(0,10),quality_hold_reasons:h.reasons};
    delete effective.retired_at;
    delete effective.moved_to;
    delete effective.moved_at;
    state[h.slug]=effective;
    current.moved.delete(h.slug);
  }
  current.retired=(current.retired||[]).filter(slug=>!held.has(slug));
  return holds;
}

export function heldEventSlugs(ledger={}) {
  return Object.entries(ledger?.events||{}).flatMap(([slug,value])=>
    value?.quality_hold_since && slugOf(slug)===slug && !value.retired_at && !value.moved_to ? [slug] : []);
}

export function isHeldEventRoute(relativePath, heldPaths) {
  return heldPaths.has(String(relativePath).replace(/^en\//,'').normalize('NFC'));
}

export function heldEventHtml(locale, slug) {
  const en=locale==='en';
  const lang=en?'en-SA':'ar-SA';
  const title=en?'Event details under review':'التفاصيل قيد التحقق';
  const body=en?'We’re checking the event details. This notice does not mean the event has been cancelled.':'نراجع معلومات هذه الفعالية. لا يعني هذا التنبيه أنها أُلغيت.';
  const more=en?'Browse other events':'تصفح فعاليات أخرى';
  // The snippet gives visitors the same next action offered on this hold page,
  // without asserting event facts or suggesting cancellation.
  const description=en?`${body} You can browse other events on EventLive.`:`${body} يمكنك تصفح فعاليات أخرى على EventLive.`;
  const prefix=en?'/en/':'/';
  const switchLabel=en?'العربية':'English';
  const route='events/'+encodeURIComponent(slugOf(slug))+'.html';
  const arRoute='/'+route, enRoute='/en/'+route;
  const canonical='https://eventme.live'+prefix+route;
  const statusMetadata=JSON.stringify({'@context':'https://schema.org','@type':'WebPage',name:title,url:canonical,inLanguage:lang});
  return `<!doctype html>
<html lang="${lang}" dir="${en?'ltr':'rtl'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,follow">
<meta name="eventlive-page-type" content="quality-hold">
<meta name="description" content="${description}">
<meta property="og:site_name" content="EventLive">
<link rel="canonical" href="${canonical}">
<link rel="alternate" hreflang="ar-SA" href="https://eventme.live${arRoute}">
<link rel="alternate" hreflang="en-SA" href="https://eventme.live${enRoute}">
<link rel="manifest" href="${prefix}manifest.webmanifest">
<title>${title} | EventLive</title>
<style>@font-face{font-family:"IBM Plex Sans Arabic";src:url("/assets/fonts/eventlive/IBMPlexSansArabic-Regular.woff2") format("woff2");font-display:swap}@font-face{font-family:"IBM Plex Sans";src:url("/assets/fonts/eventlive/IBMPlexSans-Regular.woff2") format("woff2");font-display:swap}:root{color-scheme:light;--paper:#f5f1e8;--card:#fffcf6;--ink:#24251d;--line:#beb8a9;--link:#9b3f21}@media(prefers-color-scheme:dark){:root{color-scheme:dark;--paper:#1d201c;--card:#272c25;--ink:#eeeadd;--line:#838479;--link:#ffac89}}body{margin:0;font:1rem/1.65 "IBM Plex Sans Arabic","IBM Plex Sans",sans-serif;color:var(--ink);background:var(--paper)}html[dir=ltr] body{font-family:"IBM Plex Sans","IBM Plex Sans Arabic",sans-serif}.site-head{display:flex;align-items:center;justify-content:space-between;padding:.65rem clamp(1rem,6vw,4rem);border-block-end:1px solid var(--line)}.brand{font-size:1.2rem;font-weight:700;color:var(--ink);text-decoration:none}.brand i{color:var(--link);font-style:normal}main{margin:clamp(2rem,11vh,6rem) auto 2rem;max-width:36rem;padding-inline:1rem}article{padding:clamp(1.1rem,5vw,2rem);border:1px solid var(--line);border-radius:8px;background:var(--card)}h1{margin-block-start:0;line-height:1.2}a{color:var(--link);text-underline-offset:.18em;display:inline-flex;align-items:center;min-height:44px}a:focus-visible{outline:2px solid var(--link);outline-offset:3px}</style>
<script type="application/ld+json">${statusMetadata}</script>
</head>
<body><header class="site-head"><a class="brand" href="${prefix}" lang="en">EventL<i>i</i>ve</a><a class="language-switch" href="${en?arRoute:enRoute}" lang="${en?'ar':'en'}">${switchLabel}</a></header><main><article><h1>${title}</h1><p>${body}</p><a href="${prefix}events.html">${more}</a></article></main></body>
</html>
`;
}

export function writeHeldEventRoutes({distDir,slugs,locale}) {
  const eventsDir=path.join(distDir,...(locale==='en'?['en','events']:['events']));
  fs.mkdirSync(eventsDir,{recursive:true});
  let written=0;
  for(const candidate of new Set(slugs||[])){
    const slug=slugOf(candidate);if(!slug)continue;
    const base=path.join(eventsDir,slug);
    // These stale machine-readable artifacts may be briefly left by an
    // incremental build; never serve an obsolete appointment or booking.
    for(const ext of ['ics','json'])fs.rmSync(base+'.'+ext,{force:true});
    const html=heldEventHtml(locale,slug);
    if(!fs.existsSync(base+'.html')||fs.readFileSync(base+'.html','utf8')!==html)fs.writeFileSync(base+'.html',html);
    written++;
  }
  return written;
}

// Remove only a previously generated hold page whose condition stopped
// applying. Never delete a normal detail page, authoritative alias or raw file.
export function clearExpiredHeldRoutePages({ distDir, previous, activeSlugs, locale }) {
  const wanted=new Set(activeSlugs||[]);
  const root=path.join(distDir,...(locale==='en'?['en','events']:['events']));
  for(const slug of heldEventSlugs(previous)){
    if(wanted.has(slug))continue;
    const file=path.join(root,slug+'.html');
    if(fs.existsSync(file)&&fs.readFileSync(file,'utf8')===heldEventHtml(locale,slug))fs.rmSync(file,{force:true});
  }
}
