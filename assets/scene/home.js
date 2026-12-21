// Progressive replacement of the home board. The generated catalog, original
// search handler and calendar URLs remain the authority for navigation.
(() => {
  'use strict';
  const ui = window.SceneUI;
  if (!ui || !Array.isArray(ui.data)) return;
  const { data, t, en, esc, icon, prefix } = ui;
  const { state, day } = window.SceneClock;
  const one = (sel, el=document) => el.querySelector(sel);
  const all = (sel, el=document) => [...el.querySelectorAll(sel)];
  const hero = one('section.hero'), main = one('main.wrap'), search = one('.hero .search-box');
  if (!hero || !main || !search) return;
  const bySlug = new Map(data.map(e => [e.slug.normalize('NFC'),e]));
  const title = e => (en ? e.titleEn : e.title) || e.title;
  const city = e => (en ? e.cityEn : e.city) || '';
  const category = e => (en ? e.categoryEn : e.category) || '';
  const place = e => {
    const venue=en?e.venueEn:e.venue;
    return venue && venue.includes(city(e)) ? venue : [city(e),venue].filter(Boolean).join(' · ');
  };
  const url = e => prefix + 'events/' + encodeURIComponent(e.slug) + '.html';
  const dateFormatter = opts => new Intl.DateTimeFormat(en ? 'en-GB' : 'ar-SA', {
    timeZone:'Asia/Riyadh', calendar:'gregory', numberingSystem:'latn', ...opts
  });
  const hm = dateFormatter({hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const short = dateFormatter({day:'numeric',month:'short'});
  const date = n => short.format(n);
  const long = dateFormatter({day:'numeric',month:'long'});
  // A multi-day event always names its whole run, with full month names.
  const runLabel = e => long.formatRange(from(e), to(e));
  const hour = n => `<bdi dir="ltr">${hm.format(n)}</bdi>`;
  const from = e => Date.parse(e.starts_at), to = e => Date.parse(e.ends_at);
  const span = e => day(from(e)) === day(to(e)) ? date(from(e)) : date(from(e)) + ' – ' + date(to(e));
  const plusDay = (n,i) => day(n + 86400000*i);
  function when(ms, now) {
    return day(ms) === day(now) ? t('اليوم','Today') : day(ms) === plusDay(now,1) ? t('غدًا','Tomorrow') : date(ms);
  }
  function statusLine(s, now) {
    if (s.live) return t('جارية الآن حتى ','Live now until ') + hour(s.end);
    if (s.kind === 'cancelled') return t('أُلغيت','Cancelled');
    if (s.kind === 'postponed') return t('أُجّلت','Postponed');
    if (s.kind === 'ended') return t('انتهت','Ended');
    if (s.next) return (s.kind === 'between' ? t('الجلسة التالية','Next session') : t('تبدأ','Starts')) + ' ' + when(s.next,now) + ' · ' + hour(s.next);
    return t('ساعات الزيارة غير مؤكدة','Hours unconfirmed');
  }
  const storage = 'eventlive-attendance-events';
  function saved() {
    try {return JSON.parse(localStorage.getItem(storage)) || {};} catch {return {};}
  }
  const isSaved = e => Boolean(saved()[e.id]);
  const heart = e => `<button type="button" class="sc-fav" data-save="${esc(e.slug)}" aria-label="${esc(t('حفظ ','Save ') + title(e))}" aria-pressed="${isSaved(e)}">${icon('heart')}</button>`;
  const arrow = n => icon((n > 0) === en ? 'right':'left',19);
  // Adopt the prebuilt first slide in place: its photo is never detached, so the
  // largest paint is the one from the HTML.
  const built = one('section.hero > .sc-lens-static');
  const lens = built || document.createElement('div');
  lens.className = 'sc-lens';
  const glass = `${built ? '' : '<div class="sc-reel"></div>'}
    <div class="sc-glass sc-clock">${icon('time',16)}<span>${t('الرياض','Riyadh')}</span><time dir="ltr"></time></div>
    <div class="sc-glass sc-pager">
      <button aria-label="${t('السابق','Previous')}" data-cycle="-1">${arrow(-1)}</button>
      <span dir="ltr"></span>
      <button aria-label="${t('التالي','Next')}" data-cycle="1">${arrow(1)}</button>
    </div>`;
  lens.insertAdjacentHTML('beforeend',glass);
  const reel = one('.sc-reel',lens);
  const savedNotice = document.createElement('div');
  savedNotice.className = 'sc-notice';
  savedNotice.setAttribute('role','status');
  document.body.append(savedNotice);
  let toastTimer;
  document.addEventListener('click', ev => {
    const btn = ev.target.closest('[data-save]');
    if (!btn) return;
    const e = bySlug.get(btn.dataset.save.normalize('NFC'));
    if (!e) return;
    const records = saved(), adding = !records[e.id];
    if (adding) records[e.id] = {savedAt:new Date().toISOString(),path:url(e),cachedAssets:0};
    else delete records[e.id];
    try {
      localStorage.setItem(storage,JSON.stringify(records));
      all('[data-save]').filter(b => b.dataset.save===e.slug).forEach(b => b.setAttribute('aria-pressed',adding));
      savedNotice.textContent = adding ? t('حُفظت في فعالياتي','Saved to My events') : t('أُزيلت من فعالياتي','Removed from My events');
    } catch {savedNotice.textContent = t('تعذر الحفظ على الجهاز','Device storage unavailable');}
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { savedNotice.textContent=''; },2200);
  });
  function options(read) {
    return [...new Set(data.map(read).filter(Boolean))].sort((a,b) => a.localeCompare(b,en?'en':'ar'))
      .map(k => `<option value="${esc(k)}">${esc(k)}</option>`).join('');
  }
  const filters = document.createElement('div');
  filters.className = 'sc-filters';
  const chips = [
    ['live',t('الآن','Live now')], ['today',t('اليوم','Today')], ['tomorrow',t('غدًا','Tomorrow')],
    ['weekend',t('نهاية الأسبوع','Weekend')]
  ];
  const select = (key,label,read) => `<label class="sc-pick"><select aria-label="${label}" data-pick="${key}"><option value="">${label}</option>${options(read)}</select>${icon('chev',14)}</label>`;
  filters.innerHTML = `<div class="sc-chip-row">
    <button class="sc-chip" data-period="live" aria-pressed="false">${chips[0][1]}<span></span></button>
    ${select('city',t('المدينة','City'),city)}
    ${chips.slice(1,3).map(([key,label])=>`<button class="sc-chip" data-period="${key}" aria-pressed="false">${label}</button>`).join('')}
    </div>
    <button class="sc-refine" aria-expanded="false" aria-controls="sc-more" aria-label="${t('المزيد من الفلاتر','More filters')}">${icon('tune')}</button>
    <div id="sc-more">
    <button class="sc-chip" data-period="weekend" aria-pressed="false">${chips[3][1]}</button>
    ${select('category',t('الفئة','Category'),category)}
    <label class="sc-date">${icon('date',17)}<span></span><input type="date" aria-label="${t('اختر تاريخًا','Choose date')}"></label>
    </div>`;
  const drawer = document.createElement('div');
  drawer.className = 'sc-drawer';
  drawer.id = 'sc-search';
  // The search field stays on the page (a labelled searchbox, reachable without a
  // tap); the header icon moves focus to it.
  drawer.append(search);
  const searchDate = one('#homeSearchDate',drawer);
  function labelDate(input) {
    input.parentElement.querySelector('span').textContent = input.value ? date(Date.parse(input.value+'T12:00:00+03:00')) : t('التاريخ','Date');
  }
  if (searchDate) {
    const wrap = document.createElement('label');
    wrap.className = 'sc-date';
    wrap.innerHTML = icon('date',17)+'<span></span>';
    searchDate.before(wrap);
    wrap.append(searchDate);
    labelDate(searchDate);
    searchDate.addEventListener('change',()=>labelDate(searchDate));
  }
  ui.search.onclick = event => {
    event.preventDefault();
    drawer.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth' });
    one('#homeSearch')?.focus({ preventScroll: true });
  };
  const more = one('.sc-refine',filters);
  more.onclick = () => more.setAttribute('aria-expanded',filters.classList.toggle('sc-expanded'));
  drawer.addEventListener('keydown',event => { if (event.key==='Escape') {document.activeElement?.blur();ui.search.focus();} });
  // Detach the original board as one unit so an old board timer cannot
  // change the selected event or assign the group badge to a different slide.
  // The build already paints the first slide as plain HTML. Keep its image element
  // when the same slide is chosen, so the hero never repaints.
  let paintedSlug = built?.dataset.scHero;
  for (const child of [...hero.children]) if (child !== lens) child.remove();
  if (!built) hero.append(lens);
  hero.append(filters,drawer);
  if (location.hash==='#search') one('#homeSearch')?.focus();
  const cue = document.createElement('div');
  cue.className = 'sc-cue';
  filters.before(cue);
  const selected = {city:'',category:'',period:'',day:''};
  // The build ships an empty reserved section; adopt it so nothing below moves.
  let extra = one(':scope > .sc-extra',main);
  if (extra) {
    extra.classList.remove('sc-ph','sc-ph-extra');
    extra.removeAttribute('aria-hidden');
  } else {
    extra = document.createElement('section');
    extra.className = 'sc-extra h-section';
    main.prepend(extra);
  }
  const dateInput = one('input',filters);
  dateInput.min = day();
  labelDate(dateInput);
  function pick(period) {
    selected.period = period;
    if (period!=='date') {selected.day = dateInput.value='';labelDate(dateInput);}
    all('[data-period]',filters).forEach(b=>b.setAttribute('aria-pressed',b.dataset.period===period));
    update(true);
  }
  all('[data-period]',filters).forEach(b => b.onclick = () => pick(selected.period===b.dataset.period?'':b.dataset.period));
  all('select',filters).forEach(s => s.onchange = () => {
    selected[s.dataset.pick] = s.value;
    s.parentElement.classList.toggle('sc-on',!!s.value);
    update(true);
  });
  dateInput.onchange = () => {
    selected.day = dateInput.value;
    labelDate(dateInput);
    pick(selected.day ? 'date' : '');
  };
  function clear() {
    selected.category = selected.city = '';
    all('select',filters).forEach(s => {s.value='';s.parentElement.classList.remove('sc-on');});
    pick('');
    one('[data-period]',filters).focus({preventScroll:true});
  }
  // A day filter says “scheduled that day”, never “open all day”.
  function onDay(e,key) {
    if (!key || key<day(from(e)) || key>day(to(e))) return false;
    const slot = state(e,Date.parse(key+'T00:00:00+03:00'));
    return slot.source==='session' ? day(slot.start) <= key && day(slot.end-1) >= key :
      !(e.live_schedule_ready && e.official_sessions_count>0 && !slot.start);
  }
  const dateBadge = (e,s,now) => {
    if (s.next) return when(s.next,now);
    return (day(from(e))===day(to(e)) ? '' : t('حتى ','Until ')) + date(to(e));
  };
  function picture(e,hero=false) {
    return `<img src="${esc(e.cover)}" data-backup="${esc(e.fallback)}" width="960" height="540" alt="" decoding="async" ${hero?'fetchpriority="high"':'loading="lazy" fetchpriority="low"'}>`;
  }
  document.addEventListener('error',ev => {
    const img = ev.target;
    if (!img?.dataset?.backup) return;
    const src = img.dataset.backup;
    delete img.dataset.backup;
    if (!img.getAttribute('src').endsWith(src)) img.src = src;
  },true);
  const showing = e => !['ended','cancelled','postponed'].includes(e.s.kind);
  let slides=[], current=null, pinned=false, lastSlide='', lastRail='';
  function renderHero(now) {
    const e = slides.find(r=>r.slug===current) || slides[0];
    one('.sc-pager',lens).hidden = slides.length < 2;
    if (!e) {
      reel.innerHTML = `<div class="sc-copy"><h1>${t('لا مواعيد مؤكدة','No confirmed dates')}</h1><a class="sc-go" href="${prefix}events.html">${t('تصفّح الفهرس','Explore events')}</a></div>`;
      lastSlide = '';
      return;
    }
    current = e.slug;
    const idx = slides.indexOf(e);
    one('.sc-pager span',lens).textContent = [idx+1,slides.length].map(n=>String(n).padStart(2,'0')).join('  ─  ');
    const text = statusLine(e.s,now);
    const key = e.slug + text + day(now);
    if (lastSlide===key) return;
    lastSlide=key;
    const v = title(e);
    const copy = `<div class="sc-copy">
      <div class="sc-state" data-live="${e.s.live}" role="status">${e.s.live?'':icon('time',16)}${text}</div>
      <h1 dir="auto" class="${v.length>22?'sc-long':''}">${esc(v)}</h1>
      <div class="sc-facts"><span>${icon('date',16)}${span(e)}</span>${city(e)?`<span>${icon('pin',16)}${esc(city(e))}</span>`:''}</div>
      <div class="sc-actions"><a class="sc-go" href="${url(e)}">${t('اكتشف الفعالية','Explore event')}${icon('next',18)}</a>${heart(e)}</div>
      </div>`;
    const painted = paintedSlug === e.slug && one(':scope > img',reel);
    paintedSlug = null;
    if (painted) {
      painted.dataset.backup = e.fallback;
      one(':scope > .sc-copy',reel).outerHTML = copy;
    } else reel.innerHTML = picture(e,true) + copy;
    lens.classList.remove('sc-lens-static');
  }
  all('[data-cycle]',lens).forEach(btn=>btn.onclick=()=>{
    if (!slides.length) return;
    pinned=true;
    const n=slides.findIndex(e=>e.slug===current);
    current=slides[(n+Number(btn.dataset.cycle)+slides.length)%slides.length].slug;
    update();
  });


  // A marker belongs to the slot on this card, not every occurrence of
  // the same event. A different day may contain the tail of tonight's show.
  function contents(e, now, slot = null, dateKey = '', filter = '') {
    const s = e.s;
    const live = s.live && !slot && (!dateKey || dateKey === day(now));
    const time = slot ? slot.start : s.start;
    const until = t('حتى ', 'Until ');
    const link = url(e);
    let info = time ? when(time,now)+' · '+hour(time) : span(e);
    let badge = '';
    if (live) {
      // The active rail already names the state. Mixed rails still need
      // a visible text cue, even without colour or the image.
      info = (filter === 'live' ? until : t('الآن حتى ', 'Live until ')) + hour(s.end);
    } else if (slot || s.live) {
      const shownDay = dateKey || day(time);
      badge = Number.isFinite(slot?.end) && slot.end <= now ? t('انتهت الجلسة','Session ended') : date(Date.parse(shownDay+'T12:00:00+03:00'));
      if (slot?.end && day(time) < shownDay) {
        info = when(slot.end,now)+' · '+until+hour(slot.end);
      }
    } else {
      badge = dateBadge(e,s,now);
    }
    const multi = day(from(e)) !== day(to(e));
    let range = '';
    if (multi && !filter) {
      // The image carries one badge at most. A live card has none, so its run
      // sits as quiet text with the other facts.
      if (badge) {
        if (slot?.end <= now) info = badge + ' · ' + info;
        badge = runLabel(e);
      } else range = runLabel(e);
    }
    // The selected day already heads the results. Keep exceptional labels
    // (an ended slot, for example) and the time in the card's own context.
    if (['date','today','tomorrow'].includes(filter) && !(slot?.end <= now)) badge = '';
    return `<div class="sc-art">
      <a class="cover" href="${link}" aria-label="${esc(title(e))}">${picture(e)}</a>
      ${badge ? `<span class="sc-badge chip">${badge}</span>` : ''}${heart(e)}</div>
      <div class="card-body">
        <h3><a dir="auto" href="${link}">${esc(title(e))}</a></h3>
        <div class="sc-meta sc-timing" data-live="${live}">${live ? '' : icon('date',16)}<span>${info}</span></div>
        ${range ? `<div class="sc-meta">${icon('date',16)}<span class="chip sc-range">${range}</span></div>` : ''}
        <div class="sc-meta">${icon('pin',16)}<span>${esc(place(e) || category(e))}</span></div>
        <div class="sc-card-end"><a href="${link}">${t('عرض التفاصيل','View details')}${icon('next',18)}</a></div>
      </div>`;
  }
  const sliders = () => `<div class="sc-arrows">
    <button data-move="-1" aria-label="${t('السابق','Previous')}">${arrow(-1)}</button>
    <button data-move="1" aria-label="${t('التالي','Next')}">${arrow(1)}</button></div>`;
  main.addEventListener('click', ev=>{
    const btn = ev.target.closest('[data-move]');
    if (!btn) return;
    const row = one('.card-row',btn.closest('section'));
    const step = one('article',row)?.getBoundingClientRect().width || 0;
    row.scrollBy({left:Number(btn.dataset.move)*(step+16)*(en?1:-1),behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'});
  });
  const shelves = all('.h-section:not(.sc-extra)',main);
  const tiles = [];
  for (const shelf of shelves) {
    const articles=all('article.card',shelf);
    if (articles.length>1) one('.h-section-head',shelf).insertAdjacentHTML('beforeend',sliders());
    for (const tile of articles) {
      const path = one('h3 a',tile)?.pathname || '';
      const slug = decodeURIComponent(path.split('/').pop()).replace(/\.html$/,'').normalize('NFC');
      const e = bySlug.get(slug);
      if (!e) continue;
      const slot = Date.parse(one('.card-when time',tile)?.dateTime);
      const end = Date.parse(tile.dataset.eventEnd);
      tiles.push({tile,e,slot,end});
    }
  }
  function targetSlot(e,key,now) {
    if (!key || (key===day(now) && (e.s.live || (e.s.next && day(e.s.next)===key)))) return null;
    const slot = state(e,Date.parse(key+'T00:00:00+03:00'));
    if (slot.start && day(slot.start)<=key && day(slot.end-1)>=key) return slot;
    return {start:null, end:null};
  }
  function shelfContent(rows, now, heading, filtering, notice, target, weekend) {
    const key = target + heading + notice + filtering + day(now) + rows.map(e=>e.slug+e.s.kind+e.s.start).join('|');
    if (lastRail===key) return;
    lastRail=key;
    const clearBtn = filtering ? `<button class="sc-clear">${t('مسح الفلاتر','Clear filters')}</button>` : '';
    const headline = filtering
      ? `<div class="sc-result-heading"><h1>${esc(heading)}</h1><small>${t('توقيت الرياض','Riyadh time')} <time dir="ltr"></time></small></div>`
      : `<h2>${esc(heading)}</h2>`;
    const head = `<div class="sc-rail-head">${headline}${clearBtn}${rows.length>1?sliders():''}</div>`;
    const list = rows.map(e=>{
      const key = weekend ? weekend.find(k=>onDay(e,k)) : target;
      const slot=targetSlot(e,key,now);
      return `<article class="card sc-card" data-sc-slug="${esc(e.slug)}">${contents(e,now,slot,key,selected.period)}</article>`;}).join('');
    extra.innerHTML = head + (notice?`<p class="sc-note">${esc(notice)}</p>`:'')+
      (rows.length ? `<div class="card-row" role="region" tabindex="0" aria-label="${esc(heading)}">${list}</div>` : '');
    if (clearBtn) one('.sc-clear',extra).onclick = clear;
    for (const shelf of shelves) shelf.hidden = filtering;
    all('.ongoing-strip',main).forEach(s=>s.hidden=filtering);
  }
  let tilesDone = false;
  function refreshTiles(now) {
    for (const {e,tile,slot,end} of tiles) {
      if (['cancelled','postponed'].includes(e.s.kind)) {
        tile.hidden = true;
        continue;
      }
      const stamp = [day(now),e.s.kind,e.s.start,e.s.end,now>=end].join('|');
      if (tile.dataset.sceneStamp===stamp) continue;
      tile.dataset.sceneStamp=stamp;
      tile.classList.add('sc-card');
      let shown = null;
      if (Number.isFinite(slot)) {
        const current = e.s.live && e.s.start===slot && e.s.end===end;
        if (!current) {
          const at = state(e,slot);
          shown = at.live && at.start===slot && at.end===end ? at : {start:null,end:null};
        }
      }
      tile.innerHTML=contents(e,now,shown,Number.isFinite(slot) ? day(slot) : '');
    }
  }
  function unique(rows) { return [...new Set(rows)]; }
  let timer;
  function update(reset=false) {
    clearTimeout(timer);
    const now=Date.now();
    const today=day(now), tomorrow=plusDay(now,1);
    const weekday=new Date(today+'T00:00:00Z').getUTCDay();
    const friday = plusDay(now,weekday===6 ? -1 : (5-weekday+7)%7);
    const saturday = plusDay(now,(6-weekday+7)%7);
    let nextTick = (Math.floor(now/60000)+1)*60000;
    const clock = one('.sc-clock time',lens);
    clock.textContent=hm.format(now);
    clock.dateTime=new Date(now).toISOString();
    dateInput.min=today;
    for (const e of data) {
      e.s=state(e,now);
      for (const n of [e.s.start,e.s.end,e.s.next]) if (n>now) nextTick=Math.min(nextTick,n);
    }
    const pool=data.filter(e=>showing(e) && (!selected.city || selected.city===city(e)) && (!selected.category || selected.category===category(e)));
    const live=pool.filter(e=>e.s.live).sort((a,b)=>a.s.end-b.s.end);
    const upcoming=pool.filter(e=>e.s.next && !e.s.live).sort((a,b)=>a.s.next-b.s.next);
    const inSeason=pool.filter(e=>e.photo && day(from(e))<=today && day(to(e))>=today && !e.s.start)
      .sort((a,b)=>title(a).length-title(b).length);
    const picks=pool.filter(e=>e.fallback.match(/\/\d+\.svg$/) && day(from(e))<=plusDay(now,7)).sort((a,b)=>(a.s.start||Infinity)-(b.s.start||Infinity));
    const featured=inSeason.find(e=>e.categoryKey==='family-entertainment' && title(e).length<=24) || inSeason[0];
    const options=unique([...live,featured,...upcoming,...pool].filter(Boolean));
    const period=selected.period;
    const active=!!(period || selected.city || selected.category);
    // Browsing gets one feature. A filtered list gets its own heading and
    // clock, without repeating the first result or losing a matching card.
    lens.hidden=active;
    slides=options.slice(0,Math.max(3,live.length));
    if (reset || !pinned || !slides.some(e=>e.slug===current)) {
      current=slides[0]?.slug;
      pinned=false;
    }
    if (!active) renderHero(now);
    cue.hidden=active || !!live.length || !pool.length;
    one('[data-period="live"]',filters).classList.toggle('sc-zero',!live.length);
    if (!cue.hidden) {
      const first=upcoming[0];
      cue.innerHTML='<span>'+t('لا جلسات مؤكدة الآن','No confirmed sessions now')+'</span>'+
        (first ? '<a href="'+url(first)+'">'+t('التالي','Next')+' · '+when(first.s.next,now)+' '+hour(first.s.next)+arrow(1)+'</a>':'');
    }
    one('[data-period="live"] span',filters).textContent = String(live.length);
    const target=period==='today'?today:period==='tomorrow'?tomorrow:period==='date'?selected.day:'';
    let rows=active ? unique([...live,...upcoming,...pool]) : unique([...live,...picks,...upcoming,...pool]).filter(e=>e.slug!==current).slice(0,6);
    let heading=t('اختيارات الأسبوع','Weekly picks'), notice='';
    if (!active) {
      rows=rows.filter(e=>day(from(e))<=plusDay(now,7));
      if (!rows.length) heading=t('لا اختيارات لهذا الأسبوع','No picks for this week');
    } else {
      heading=chips.find(c=>c[0]===period)?.[1] || (target?date(Date.parse(target+'T12:00:00+03:00')):t('نتائج البحث','Results'));
      if (period==='live') {
        heading=t('جارية حسب الجدول','Scheduled now');
        rows=live;
      } else if (period==='weekend') rows=rows.filter(e=>(friday>=today && onDay(e,friday)) || onDay(e,saturday));
      else if (target) rows=rows.filter(e=>onDay(e,target));
      if (!rows.length) {
        notice=period==='live'?t('لا توجد جلسة مؤكدة في هذه اللحظة.','No confirmed session at this time.'):t('لا توجد فعاليات مطابقة.','No matching events.');
        if (period==='live' && upcoming[0]) notice+=' '+t('أقرب موعد','Up next')+' · '+title(upcoming[0])+' · '+when(upcoming[0].s.next,now)+' '+hm.format(upcoming[0].s.next);
      }
    }
    const weekend=period==='weekend'?[friday,saturday].filter(k=>k>=today):null;
    shelfContent(rows,now,heading,active,notice,target,weekend);
    if (active) {
      const resultTime = one('.sc-result-heading time',extra);
      resultTime.textContent=clock.textContent;
      resultTime.dateTime=clock.dateTime;
    }
    for (const shelf of shelves) {
      // Persist the original shelf's calendar meaning across Riyadh midnight.
      const first = one('article[data-event-start]',shelf);
      if (!first || !['soon','tomorrow'].includes(shelf.id)) continue;
      const d=Date.parse(first.dataset.eventStart);
      if (day(d)!==(shelf.id==='soon'?today:tomorrow)) {
        one('h2',shelf).textContent=date(d);
        all('.h-section-head p,.more-link',shelf).forEach(node=>node.hidden=true);
      }
    }
    // The shelves sit below the first screen: restyle them once the first paint
    // and the hero are done, so they never add to the load-time main-thread work.
    if (!tilesDone) {
      tilesDone = true;
      // On the first sign of use (scroll, touch, key) or after a pause, whichever comes first.
      const go = () => {
        for (const type of ['scroll','pointerdown','keydown','touchstart']) removeEventListener(type,go,true);
        clearTimeout(late);
        refreshTiles(Date.now());
      };
      const late = setTimeout(go,6000);
      for (const type of ['scroll','pointerdown','keydown','touchstart']) addEventListener(type,go,{capture:true,passive:true,once:true});
    } else refreshTiles(now);
    timer=setTimeout(()=>update(),Math.max(0,nextTick-Date.now()));
  }
  document.addEventListener('visibilitychange',()=>{if (!document.hidden) update();});
  window.addEventListener('pageshow',e=>{if (e.persisted) update();});
  update();
})();
