(() => {
  'use strict';
  const root = document.documentElement;
  const node = document.getElementById('sc-data');
  if (!node || !window.SceneClock) return;
  const data = JSON.parse(node.textContent);
  try {
    // English-only fields are an attribute (see scene-surface.mjs); merge by row.
    JSON.parse(node.dataset.en || '[]').forEach((extra, i) => Object.assign(data[i] || {}, extra));
  } catch {}
  const surface = node.dataset.surface;
  const home = surface==='home';
  const en = root.lang.startsWith('en');
  const t = (ar, eng) => en ? eng : ar;
  const esc = s => String(s ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const qs = sel => document.querySelector(sel);
  const prefix = en ? '/en/' : '/';
  // Two legacy header shells exist: the home/browse one and the topbar one.
  const head = qs('.site-head .head-in') || qs('.topbar .nav');
  if (!head) return;
    const sym={
   close:'M5 5L19 19M19 5L5 19',next:'M5 12H19M12 5L19 12L12 19',chev:'M6 9L12 15L18 9',left:'M15 5L8 12L15 19',right:'M9 5L16 12L9 19',
   heart:'M12 20.5S2 14 2 8.5C2 3 9 1.7 12 7C15 1.7 22 3 22 8.5C22 14 12 20.5 12 20.5Z',
   search:'M18 10.5a7.5 7.5 0 1 1-15 0a7.5 7.5 0 1 1 15 0ZM16 16l5 5',
   pin:'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13ZM15 9a3 3 0 1 1-6 0a3 3 0 1 1 6 0Z',
   date:'M6 5h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V8q0-3 3-3ZM7 3v4M17 3v4M3 10h18M8 15h2M14 15h2',
   time:'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0ZM12 7v5l3 2',
   share:'M12 15V2M7 7l5-5 5 5M6 11H4v10h16V11h-2',ext:'M9 5H4v15h15v-5M11 13L21 3M13 3h8v8',
   map:'M12 2L22 12L12 22L2 12ZM9 15v-4h7M14 9l2 2-2 2',
   moon:'M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z',
   sun:'M17 12a5 5 0 1 1-10 0a5 5 0 1 1 10 0ZM12 1V3M12 21v2M1 12h2M21 12h2M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2',
   grid:'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
   tick:'M3 12l6 6L21 6',plus:'M12 4v16M4 12h16',copy:'M8 8h13v13H8zM16 4V3H3v13h1',
   tune:'M3 7h3M10 7h11M3 17h11M18 17h3M10 7a2 2 0 1 1-4 0a2 2 0 1 1 4 0M18 17a2 2 0 1 1-4 0a2 2 0 1 1 4 0'
  }
  const icon=(n,w=20)=>`<svg class="ic i-${n}" aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${sym[n]}"/></svg>`
  const themeKey = 'eventlive-scene-theme';
  root.dataset.scene = surface;
  let dark = true;
  try { dark = localStorage.getItem(themeKey) !== 'light'; } catch {}
  const brand = head.querySelector('.brand');
  if (!brand) return;
  const small = brand.querySelector("small");
  // One outlined wordmark: the dot is centred on the i at x=158 in both directions.
  brand.setAttribute('aria-label','EventLive');
  brand.innerHTML = `<svg class="sc-word" viewBox="0 0 218 52" width="134" height="32" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" fill="currentColor">
    <g fill-rule="evenodd">
      <path d="M1 8h22v6.5H8.3v8h13v6.3h-13v8.7H23V44H1Z"/>
      <path d="M23.4 17h7.8l6.2 18.6L43.6 17H51L40.8 44h-7.2Z"/>
      <path d="M77.5 32.7H57.6c.6 3.9 3.4 6 7.2 6 3 0 5.1-1.1 6.6-3.1l5.3 3.2c-2.5 3.9-6.8 5.9-12.2 5.9C56.1 44.7 50.4 39 50.4 30.6c0-8.2 5.9-14.3 13.9-14.3 8.6 0 13.9 6.8 13.2 16.4Zm-19.8-5.1h12.6c-.4-3.3-2.8-5.4-6.1-5.4-3.4 0-5.8 2.1-6.5 5.4Z"/>
      <path d="M80.6 17h6.8v3.4c1.9-2.6 4.8-4.1 8.6-4.1 6.4 0 10.2 4.3 10.2 11.8V44H99V29.3c0-4.3-1.9-6.5-5.4-6.5-3.6 0-5.9 2.5-5.9 6.7V44h-7.1Z"/>
      <path d="M112.2 10.8 119.3 8v9h7v6.1h-7v11.2c0 2.9 1.2 3.8 4 3.8l3-.2v6.2c-1.3.3-2.8.4-4.4.4-6.7 0-9.7-3-9.7-9.7V23.1h-4.1V17h4.1Z"/>
      <path d="M130.4 8h4.9v31.5h16V44h-20.9ZM155.6 17h4.8v27h-4.8ZM163.5 17h5.2l8.2 21.5 8.2-21.5h5L179.4 44h-5.1Z"/>
      <path d="M216.6 32.2h-21.7c.6 5 4.1 8.2 9.1 8.2 3.8 0 6.5-1.5 8.3-4.3l3.8 2.3c-2.5 4.1-6.8 6.3-12.2 6.3-8.1 0-14-5.9-14-14.1 0-8.1 5.9-14.2 13.7-14.2 8.3 0 13.9 6.8 13 15.8Zm-21.6-4h16.8c-.6-4.6-3.7-7.6-8.3-7.6-4.5 0-7.8 3-8.5 7.6Z"/>
    </g>
    <g class="sc-dot" fill="#ff414c">
      <circle class="sc-wave" opacity="0" cx="158" cy="8.4" r="4.6"/>
      <circle cx="158" cy="8.4" r="4.6"/>
    </g>
  </svg>`;
  if (small) brand.append(small);
  const footerBrand = document.querySelector('footer .foot-brand a.brand');
  if (footerBrand) {
    const word = brand.querySelector('.sc-word').cloneNode(true);
    word.querySelector('.sc-wave').remove();
    footerBrand.setAttribute('aria-label', 'EventLive');
    footerBrand.replaceChildren(word);
  }
  // A topbar page carries a second Now shortcut beside the language switch.
  // Keep the destination reachable inside the menu instead.
  if (surface === 'page') {
    const shortcut = head.querySelector(':scope > a.cta[href$="today.html"]');
    const nav = head.querySelector('.mobile-site-menu nav');
    if (shortcut && nav) {
      shortcut.classList.remove('cta');
      shortcut.textContent = t('الآن', 'Now');
      nav.prepend(shortcut);
    }
  }
  const browse = head.querySelector('.head-nav');
  if (browse) {
    for (const [route,label] of [['cities',t('المدن','Cities')],['categories',t('الفئات','Categories')]]) {
      const entry = document.createElement('a');
      entry.href = prefix + route + '.html';
      entry.textContent = label;
      browse.append(entry);
    }
  }
  const menu = head.querySelector('.burger>summary,.mobile-site-menu>summary');
  if (menu) menu.innerHTML = icon('grid');
  const lang = head.querySelector('.language-switch');
  if (lang) lang.textContent = t('EN','عربي');
  const bar = document.createElement('div');
  bar.className = 'sc-tools';
  bar.innerHTML = `<a class="sc-round" href="${prefix}#search" aria-label="${t('البحث والتصفية','Search and filter')}">${icon('search')}</a>
    <a class="sc-round" href="${prefix}my-events.html" aria-label="${t('فعالياتي','My events')}">${icon('heart')}</a>
    <button class="sc-round" type="button"></button>`;
  head.append(bar);
  const theme = bar.querySelector('button');
  function setTheme() {
    root.dataset.theme = dark ? 'dark' : 'light';
    theme.innerHTML = icon(dark ? 'sun':'moon');
    theme.setAttribute('aria-label',dark ? t('المظهر الفاتح','Light mode') : t('المظهر الداكن','Dark mode'));
    qs('meta[name="theme-color"]')?.setAttribute('content',dark ? '#101114':'#fbfaf8');
  }
  setTheme();
  theme.onclick = () => {
    dark = !dark;
    setTheme();
    try { localStorage.setItem(themeKey,root.dataset.theme); } catch {}
  };
  window.SceneUI = {data:surface==='detail' ? data[0] : data, t, icon, prefix, en, esc, search:bar.firstElementChild};
})();
