import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { selectFeaturedHomeShelves, sourceImageIndex } from './home-shelf-quality.mjs';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const port = Number(process.env.EVENTLIVE_MOBILE_TEST_PORT || 4193);
// A day can legitimately have no events; the page then has no lead event to show.
const todayCount = JSON.parse(fs.readFileSync(path.join(distDir, 'today-events.json'), 'utf8')).events.length;
const widths = [360, 390, 430];
const tabletWidth = 820;
const envelope = JSON.parse(fs.readFileSync(path.join(distDir, 'events.json'), 'utf8'));
const representativeEvent = envelope.events?.find((event) => event.status !== 'ended') || envelope.events?.[0];
const imageCache = JSON.parse(fs.readFileSync(path.join(root,'data/event_image_cache_manifest.json'),'utf8'));
const featured = selectFeaturedHomeShelves(envelope.events, Date.parse(envelope.generated_at), sourceImageIndex(imageCache.images));

assert.ok(representativeEvent?.detail_url, 'events.json must expose a representative event detail page');

function contentType(filePath) {
  return {
    '.html': 'text/html; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp'
  }[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
}

function startServer() {
  const server = http.createServer((request, response) => {
    const pathname = decodeURIComponent(new URL(request.url || '/', `http://127.0.0.1:${port}`).pathname);
    const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const filePath = path.normalize(path.join(distDir, relative));
    if (!filePath.startsWith(distDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      response.writeHead(404).end('Not found');
      return;
    }
    response.writeHead(200, { 'content-type': contentType(filePath), 'cache-control': 'no-store' });
    fs.createReadStream(filePath).pipe(response);
  });
  server.listen(port, '127.0.0.1');
  return server;
}

async function inspect(page, route, width) {
  await page.setViewportSize({ width, height: 844 });
  await page.goto(`http://127.0.0.1:${port}/${route}`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(450);
  return page.evaluate(() => {
    const rect = (selector) => {
      const value = document.querySelector(selector)?.getBoundingClientRect();
      return value ? { top: Math.round(value.top), bottom: Math.round(value.bottom), width: Math.round(value.width), height: Math.round(value.height) } : null;
    };
    const touchTargets = [...document.querySelectorAll('button,summary,.cta,.cta-now,.btn-sm,.actions a,.actions button,.toolbar input,.toolbar select,.mobile-site-menu a')]
      .map((element) => {
        const value = element.getBoundingClientRect();
        return { text: String(element.textContent || element.getAttribute('aria-label') || '').trim().slice(0, 40), width: value.width, height: value.height };
      })
      .filter((target) => target.width > 0 && target.height > 0);
    return {
      scrollWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
      hero: rect('.hero'),
      toolbar: rect('.toolbar'),
      firstCatalogCard: rect('#eventGrid .event-card'),
      primaryFacet: rect('.facet-primary'),
      firstFacetCard: rect('.facet-page .card'),
      subscription: rect('.facet-page .facet-focus:last-of-type'),
      // WO-6: the decisive hero's primary CTA (not the practical-info card's
      // .event-quick-actions, which now lives further down the page behind
      // the schedule/program sections) is the element that must stay
      // immediately reachable on mobile; the sticky bottom CTA bar exists
      // precisely to cover reachability once the hero has scrolled away.
      heroPrimaryCta: rect('.hero-cta-primary'),
      mobileMenu: rect('.mobile-site-menu > summary'),
      homeHeader: (() => {
        const header = document.querySelector('.site-head');
        const cta = document.querySelector('.site-head .cta-now');
        const language = document.querySelector('.site-head .language-switch');
        const tagline = document.querySelector('.site-head .brand small');
        const menu = document.querySelector('.site-head .burger > summary');
        const headerRect = header?.getBoundingClientRect();
        const ctaRect = cta?.getBoundingClientRect();
        const languageRect = language?.getBoundingClientRect();
        const menuRect = menu?.getBoundingClientRect();
        return header ? {
          height: headerRect?.height || 0,
          ctaText: String(cta?.textContent || '').trim(),
          ctaWidth: ctaRect?.width || 0,
          ctaHeight: ctaRect?.height || 0,
          ctaDisplay: cta ? getComputedStyle(cta).display : null,
          languageWidth: languageRect?.width || 0,
          languageHeight: languageRect?.height || 0,
          languageShortLabel: language?.getAttribute('data-short-label') || '',
          taglineDisplay: tagline ? getComputedStyle(tagline).display : null,
          menuWidth: menuRect?.width || 0,
          menuHeight: menuRect?.height || 0
        } : null;
      })(),
      homeFirstSection: rect('main .h-section'),
      // WO-mobile-first-section-budget: nav chrome must be constant
      // regardless of live-event count — see scripts/home-board-live.mjs
      // and the matching @media (max-width:640px) block in brandCss
      // (scripts/generate-site.mjs). Absent entirely when there are 0-1
      // live cards (homeBoardLiveNav renders nothing to navigate between).
      boardLiveNav: (() => {
        const nav = document.querySelector('.board-live-nav');
        if (!nav) return null;
        const navRect = nav.getBoundingClientRect();
        const countEl = document.querySelector('.board-live-count');
        const countRect = countEl?.getBoundingClientRect();
        return {
          height: Math.round(navRect.height),
          cardCount: document.querySelectorAll('.board-live-card').length,
          countVisible: !!countEl && getComputedStyle(countEl).display !== 'none' && (countRect?.width || 0) > 0 && (countRect?.height || 0) > 0,
          countCurrentText: document.querySelector('.board-live-count-current')?.textContent || '',
          countTotalText: document.querySelector('.board-live-count-total')?.textContent || '',
          dotsVisible: (() => {
            const dots = document.querySelector('.board-live-dots');
            return !!dots && getComputedStyle(dots).display !== 'none';
          })()
        };
      })(),
      smallTouchTargets: touchTargets.filter((target) => target.height < 44)
    };
  });
}

async function shelfMetrics(page, key) {
  return page.locator(`[data-home-window="${key}"] .card-row`).evaluate(shelf => {
    const cards = [...shelf.querySelectorAll(':scope > .card')];
    const rr = shelf.getBoundingClientRect();
    const first = cards[0]?.getBoundingClientRect();
    const second = cards[1]?.getBoundingClientRect();
    const title = cards[0]?.querySelector('h3 a');
    const direction = getComputedStyle(shelf).direction;
    let firstTitleInside = false;
    if (title) {
      const text = title.firstChild;
      if (text?.nodeType === Node.TEXT_NODE && text.length) {
        const letter = document.createRange();
        letter.setStart(text,0); letter.setEnd(text,1);
        const r = letter.getBoundingClientRect();
        firstTitleInside = r.left >= rr.left-1 && r.right <= rr.right+1;
      }
    }
    return {
      cardCount: cards.length, emptyVisible: !!shelf.querySelector('.empty-state')?.getClientRects().length,
      clientWidth: shelf.clientWidth, scrollWidth: shelf.scrollWidth,
      overflowX: getComputedStyle(shelf).overflowX, snap: getComputedStyle(shelf).scrollSnapType,
      ariaLabel: shelf.getAttribute('aria-label'), tabIndex: shelf.tabIndex, direction,
      firstCardWidth: first?.width || 0,
      firstInside: !!first && first.left >= Math.max(0,rr.left)-1 && first.right <= Math.min(innerWidth,rr.right)+1,
      firstTitleInside,
      nextCardVisibleWidth: second ? Math.max(0, Math.min(innerWidth,rr.right,second.right) - Math.max(0,rr.left,second.left)) : 0
    };
  });
}

async function assertShelf(page, key, expected, lang, width) {
  const m = await shelfMetrics(page,key);
  const label = `${lang}/${key} @ ${width}`;
  const row = page.locator(`[data-home-window="${key}"] .card-row`);
  assert.equal(m.cardCount, expected, `${label}: exact visible count, no fabrication`);
  assert.equal(m.overflowX, 'auto', `${label}: native scrolling`);
  assert.ok(m.snap.includes('x'), `${label}: horizontal snap`);
  assert.equal(m.direction, lang==='ar'?'rtl':'ltr', `${label}: inherited direction`);
  assert.ok(m.ariaLabel?.trim(), `${label}: accessible shelf name`);
  if (lang==='ar' && key==='today') assert.equal(m.ariaLabel,'اليوم في السعودية');
  assert.equal(m.tabIndex,0,`${label}: accessible focus`);
  await row.focus();
  assert.equal(await row.evaluate(node=>document.activeElement===node),true,`${label}: focus reaches the timeline itself`);
  if (expected===0) {
    assert.ok(m.emptyVisible,`${label}: honest empty state`);
  } else {
    assert.ok(m.firstInside && m.firstTitleInside,`${label}: first card and beginning of its title uncut`);
    assert.ok(m.firstCardWidth>=width*0.74 && m.firstCardWidth<=width*0.86,`${label}: readable card sizing (${m.firstCardWidth}px)`);
  }
  if (expected<2) {
    assert.equal(m.nextCardVisibleWidth,0,`${label}: no misleading next-card cue`);
    assert.ok(m.scrollWidth<=m.clientWidth+1,`${label}: no meaningless overflow`);
  } else {
    assert.ok(m.nextCardVisibleWidth>=20 && m.nextCardVisibleWidth<=90,`${label}: next card cue ${m.nextCardVisibleWidth}px`);
    await row.evaluate(node=>{node.scrollLeft=(getComputedStyle(node).direction==='rtl'?-1:1)*node.scrollWidth;});
    await page.waitForFunction(k=>Math.abs(document.querySelector(`[data-home-window="${k}"] .card-row`).scrollLeft)>10,key);
  }
}

async function assertMultiCardFixture(page, lang, width) {
  // An explicitly separate fixture keeps the former multi-card contract
  // executable even when neither day has >=2 sourced cards in a daily build.
  // The actual page and actual membership are checked before entering here.
  await page.locator('[data-home-window="today"] .card-row').evaluate(row=>{
    const make = () => {
      const card = document.createElement('article');
      card.className='card';
      const body=document.createElement('div');
      body.className='card-body';
      const h=document.createElement('h3'), a=document.createElement('a');
      a.href='#shelf-test'; a.textContent='Fixture card'; h.append(a); body.append(h); card.append(body);
      return card;
    };
    row.replaceChildren(make(),make());
    row.scrollLeft=0;
  });
  await assertShelf(page,'today',2,lang,width);
}

const server = startServer();
await once(server, 'listening');
let browser;
try {
  browser = await chromium.launch();
  for (const width of widths) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, isMobile: true });

    const home = await inspect(page, 'index.html', width);
    assert.ok(home.scrollWidth <= width + 1, `home must not overflow horizontally at ${width}px`);
    assert.ok(home.homeHeader?.height <= 64, `home header must stay compact at ${width}px`);
    assert.equal(home.homeHeader?.ctaDisplay, 'none', `home header must move the Now action into the live board at ${width}px`);
    assert.equal(home.homeHeader?.languageShortLabel, 'EN', `Arabic home must expose a compact English switch at ${width}px`);
    assert.ok(home.homeHeader?.languageWidth >= 44 && home.homeHeader?.languageWidth <= 48, `home language switch must stay compact at ${width}px`);
    assert.ok(home.homeHeader?.languageHeight >= 44, `home language switch must remain touch friendly at ${width}px`);
    assert.equal(home.homeHeader?.taglineDisplay, 'none', `home header tagline must not crowd mobile navigation at ${width}px`);
    assert.ok(home.homeHeader?.menuWidth >= 44 && home.homeHeader?.menuHeight >= 44, `home menu must expose a clear touch target at ${width}px`);
    assert.ok(home.homeFirstSection?.top <= 700, `home must reveal event discovery within the first mobile viewport at ${width}px`);
    // WO-mobile-first-section-budget class ban: board nav chrome must never
    // grow with the live-event count. Only exercised when the catalog has
    // >=2 live events at build time (homeBoardLiveNav renders nothing
    // otherwise — there is nothing to navigate between).
    if (home.boardLiveNav) {
      assert.ok(home.boardLiveNav.height <= 64, `home live-board nav must stay compact (<=64px) regardless of live-event count (${home.boardLiveNav.cardCount} live) at ${width}px, got ${home.boardLiveNav.height}px`);
      assert.equal(home.boardLiveNav.countVisible, true, `home live-board must show the compact "N/total" counter at ${width}px`);
      assert.equal(home.boardLiveNav.dotsVisible, false, `home live-board must hide the per-event dot row at ${width}px (that is what made nav height catalog-state-sensitive)`);
      assert.equal(home.boardLiveNav.countCurrentText, '1', `home live-board counter must start on the first card at ${width}px`);
      assert.equal(home.boardLiveNav.countTotalText, String(home.boardLiveNav.cardCount), `home live-board counter total must match the live card count (${home.boardLiveNav.cardCount}) at ${width}px`);
    } else {
      console.log(`MOBILE_BOARD_NAV_NOTE width=${width} catalog had <2 live events at build time; board-live-nav is not rendered (nothing to navigate between).`);
    }
    for (const key of ['today','tomorrow']) await assertShelf(page,key,Math.min(8,featured[key].size),'ar',width);
    await assertMultiCardFixture(page,'ar',width);
    await inspect(page, 'en/index.html', width);
    for (const key of ['today','tomorrow']) await assertShelf(page,key,Math.min(8,featured[key].size),'en',width);
    await assertMultiCardFixture(page,'en',width);
    assert.equal(home.smallTouchTargets.length, 0, `home has undersized touch targets at ${width}px: ${JSON.stringify(home.smallTouchTargets)}`);

    const catalog = await inspect(page, 'events.html', width);
    assert.ok(catalog.scrollWidth <= width + 1, `events catalog must not overflow horizontally at ${width}px`);
    assert.ok(catalog.firstCatalogCard?.top <= 760, `first catalog card must appear within the first mobile viewport at ${width}px`);
    assert.ok(catalog.toolbar?.height <= 90, `collapsed mobile catalog toolbar must stay compact at ${width}px`);
    assert.equal(catalog.smallTouchTargets.length, 0, `catalog has undersized touch targets at ${width}px: ${JSON.stringify(catalog.smallTouchTargets)}`);

    const today = await inspect(page, 'today-events.html', width);
    assert.ok(today.scrollWidth <= width + 1, `today page must not overflow horizontally at ${width}px`);
    if (todayCount > 0) {
      assert.ok(today.primaryFacet?.top <= 430, `today page must lead with the nearest event at ${width}px`);
      assert.ok(today.firstFacetCard?.top < today.subscription?.top, `subscription controls must follow event results at ${width}px`);
    } else {
      assert.equal(today.primaryFacet, null, `an empty day must not present a lead event at ${width}px`);
      assert.ok(today.subscription, `an empty day must still offer the subscription controls at ${width}px`);
    }
    assert.equal(today.smallTouchTargets.length, 0, `today page has undersized touch targets at ${width}px: ${JSON.stringify(today.smallTouchTargets)}`);

    const detailRoute = String(representativeEvent.detail_url).replace(/^\.\//, '');
    const detail = await inspect(page, detailRoute, width);
    assert.ok(detail.scrollWidth <= width + 1, `event detail must not overflow horizontally at ${width}px`);
    assert.ok(detail.hero?.height <= 650, `event detail hero must remain compact at ${width}px`);
    assert.ok(detail.heroPrimaryCta?.bottom <= 700, `event detail primary CTA must be immediately reachable at ${width}px`);
    assert.ok(detail.mobileMenu?.height >= 44, `event detail must expose a usable mobile menu at ${width}px`);
    assert.equal(detail.smallTouchTargets.length, 0, `event detail has undersized touch targets at ${width}px: ${JSON.stringify(detail.smallTouchTargets)}`);

    await page.close();
    console.log(`MOBILE_VIEWPORT_PASS width=${width}`);
  }
  const tabletPage = await browser.newPage({ viewport: { width: tabletWidth, height: 1180 }, isMobile: true, deviceScaleFactor: 2 });
  const tabletCatalog = await inspect(tabletPage, 'events.html', tabletWidth);
  assert.ok(tabletCatalog.scrollWidth <= tabletWidth + 1, 'events catalog must not overflow horizontally at 820px');
  assert.equal(tabletCatalog.smallTouchTargets.length, 0, `tablet catalog has undersized touch targets: ${JSON.stringify(tabletCatalog.smallTouchTargets)}`);
  await tabletPage.close();
  console.log(`MOBILE_VIEWPORT_PASS width=${tabletWidth}`);
  console.log('MOBILE_BROWSING_OK');
} finally {
  await browser?.close();
  await new Promise((resolve) => server.close(resolve));
}
