(() => {
  'use strict';
  const root = document.documentElement;
  const node = document.getElementById('sc-data');
  if (!node || !window.SceneClock) return;
  const data = JSON.parse(node.textContent);
  const home = node.dataset.surface==='home';
  const en = root.lang.startsWith('en');
  const t = (ar, eng) => en ? eng : ar;
  const esc = s => String(s ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const qs = sel => document.querySelector(sel);
  const prefix = en ? '/en/' : '/';
  const head = qs(home ? '.site-head .head-in' : '.topbar .nav');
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
  root.dataset.scene = home ? 'home' : 'detail';
  let dark = true;
  try { dark = localStorage.getItem(themeKey) !== 'light'; } catch {}
  const brand = head.querySelector('.brand');
  const small = brand.querySelector("small");
  brand.innerHTML = `<span aria-label="EventLive" class="sc-word" dir="ltr"><svg viewBox="0 0 36 36" width="28" height="28" aria-hidden="true"><path fill="currentColor" d="M2 6Q2 3 6 3H30L23 11H10V15H24L18 22H10V26H31L25 34H6Q2 34 2 30Z"/><circle fill="currentColor" cx="30" cy="18" r="4"/></svg>Event<span>Live</span></span>`;
  if (small) brand.append(small);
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
  window.SceneUI = {data:home ? data : data[0], t, icon, prefix, en, esc, search:bar.firstElementChild};
})();
