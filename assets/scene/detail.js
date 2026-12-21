// Enhance the generated detail page. Keep the generator's actual attendance
// button, source, calendar, directions and share destinations.
(function () {
  'use strict';
  const html = document.documentElement;
  const $ = selector => document.querySelector(selector);
  const ui = globalThis.SceneUI;
  const hero = $('.event-hero-main');
  const media = $('.event-hero-media');
  const clock = globalThis.SceneClock;
  if (html.dataset.scene !== 'detail' || !ui || !hero || !media || !clock) return;
  const { data: event, t, en } = ui;
  const dateFormat = options => new Intl.DateTimeFormat(t('ar-SA', 'en-GB'), {
    calendar: 'gregory', numberingSystem: 'latn', timeZone: 'Asia/Riyadh', ...options
  });
  const dates = dateFormat({ day: 'numeric', month: 'long', year: 'numeric' });
  const slotDate = dateFormat({ day: 'numeric', month: 'short' });
  const times = dateFormat({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  function make(tag, cls, text) {
    const el = document.createElement(tag);
    el.className = cls;
    if (text) el.textContent = text;
    return el;
  }
  function icon(name) {
    const node = make('span', 'scd-icon');
    node.innerHTML = ui.icon(name === 'source' ? 'ext' : name);
    return node;
  }
  // The legacy detail template puts a second Now shortcut beside the
  // language switch. Keep the destination available inside the menu.
  const shortcut = $('.topbar .nav > a.cta[href$="/today.html"]');
  const menu = $('.topbar .mobile-site-menu nav');
  if (shortcut && menu) {
    shortcut.classList.remove('cta');
    shortcut.textContent = t('الآن', 'Now');
    menu.prepend(shortcut);
  }
  const title = hero.querySelector('h1');
  const name = (en ? event.titleEn : event.title) || title.textContent;
  // The build already renders the final layout (heading, photo, date block and
  // action row); this script only adopts it and fills the clock-dependent parts.
  if (title.textContent !== name) title.textContent = name;
  title.dir = 'auto';
  if (name.length > 55) title.classList.add('scd-long');
  const cover = media.querySelector('img');
  if (cover && event.cover) {
    const fallBack = () => {
      if (event.fallback) {
        cover.src = event.fallback;
        cover.alt = '';
      }
    };
    cover.addEventListener('error', fallBack, { once: true });
    if (cover.complete && cover.naturalWidth === 0 && cover.getAttribute('src')) fallBack();
    if (cover.getAttribute('src') !== event.cover) cover.src = event.cover;
    cover.alt = event.photo ? name : '';
    cover.width = 960;
    cover.height = 540;
    cover.fetchPriority = 'high';
  }
  const save = hero.querySelector('[data-attendance-save]');
  if (save && !media.querySelector('.scd-save')) {
    // The native handler rewrites the button's text when saved. Keep that text
    // as its accessible name, and draw the heart as a sibling.
    const badge = make('div', 'scd-save');
    badge.append(save, icon('heart'));
    media.append(badge);
  }
  // Keep one status and its hours together. The title leads on entry
  // from both a card and a direct link, without a second photo badge.
  let status = $('.scd-state'), time = $('.scd-time'), slot = $('.scd-slot');
  const city = (en ? event.cityEn : event.city) || '';
  const venue = (en ? event.venueEn : event.venue) || '';
  const place = venue && (en || !/[a-z]/i.test(venue)) ? venue : '';
  const location = place && place.includes(city) ? place : [city, place].filter(Boolean).join(' · ');
  if (!status || !time || !slot) {
    // No prebuilt shell (an older page): build the same one.
    const row = make('div', 'scd-status');
    row.setAttribute('role', 'status');
    row.setAttribute('aria-atomic', 'true');
    status = make('strong', 'scd-state');
    time = make('time', 'scd-time');
    const info = make('div', 'scd-info');
    const when = make('div', 'scd-when');
    const calendar = make('div', 'scd-calendar');
    const start = Date.parse(event.starts_at), end = Date.parse(event.ends_at);
    if (Number.isFinite(start) && end >= start) {
      const range = dates.formatRange(start, end);
      calendar.append(make('strong', 'scd-range', en ? range : range.replace(/\s*–\s*/g, ' إلى ')));
    }
    calendar.append(time);
    slot = make('span', 'scd-slot');
    row.append(status, slot);
    when.append(calendar, row);
    info.append(icon('date'), when);
    title.after(info);
    if (location) {
      const where = make('div', 'scd-location');
      where.append(icon('pin'), make('span', '', location));
      info.after(where);
    }
  }

  const actions = Array.from(document.querySelectorAll('.event-quick-actions a'));
  const built = $('.scd-bar');
  const bar = built || make('nav', 'scd-bar');
  bar.setAttribute('aria-label', t('أدوات الفعالية', 'Event tools'));
  const tools = built ? built.querySelector('.scd-tools') : make('div', 'scd-tools');
  if (!built) bar.append(tools);
  function addAction(anchor, key, label) {
    if (!anchor || anchor.getAttribute('aria-disabled') === 'true' ||
        !anchor.getAttribute('href') || anchor.getAttribute('href').startsWith('#') ||
        !['http:', 'https:'].includes(anchor.protocol)) return;
    if (built) return;
    const link = anchor.cloneNode(false);
    link.className = 'scd-action scd-' + key;
    link.append(icon(key), make('span', '', label));
    tools.append(link);
  }
  addAction(actions.find(a => a.pathname.endsWith('.ics')), 'date', t('أضف للتقويم', 'Add to calendar'));
  addAction($('[data-section="source"] .meta a'), 'source', t('المصدر', 'Source'));
  addAction(actions.find(a => a.pathname.endsWith('/share.html')), 'share', t('مشاركة', 'Share'));
  addAction(actions.find(a => /^(الاتجاهات|Directions)$/i.test(a.textContent.trim())), 'map', t('الاتجاهات', 'Directions'));
  if (!built && tools.childElementCount) document.body.append(bar);
  for (const a of actions) {
    if (a.pathname.endsWith('.ics') || /^(الدخول أو التسجيل|Entry or registration)$/i.test(a.textContent.trim())) {
      a.classList.add('scd-attend');
    }
  }

  // The venue is shown in the hero. An FAQ answer that repeats that exact text adds nothing.
  if (place) {
    for (const item of document.querySelectorAll('.event-faq .program-check')) {
      if ((item.querySelector('p')?.textContent || '').includes(place)) item.hidden = true;
    }
    const faq = $('.event-faq');
    if (faq && !faq.querySelector('.program-check:not([hidden])')) faq.hidden = true;
  }

  // Session chips used to rely on the parent's full window and an inclusive
  // end. Check each published slot with the same policy as the hero.
  // The generator preserves agenda order. Pair by index plus both endpoints:
  // parallel sessions can share a timeslot and have different evidence.
  const rows = event.sessions || [];
  const agendaHeading = $('.agenda-head p');
  const roomFilter = $('[data-agenda-room]');
  if (roomFilter && roomFilter.options.length <= 2) {
    roomFilter.hidden = true;
    roomFilter.parentElement.classList.add('agenda-toolbar-single');
  }
  if (agendaHeading) {
    const n = document.querySelectorAll('[data-session-item]').length;
    const count = en ? n + (n === 1 ? ' session' : ' sessions')
      : n === 1 ? 'جلسة واحدة' : n === 2 ? 'جلستان' : n + (n <= 10 ? ' جلسات' : ' جلسة');
    agendaHeading.textContent = count + t(' · بتوقيت الرياض', ' · Riyadh time');
  }
  const agenda = $('[data-event-agenda]');
  let pickedDay = false;
  agenda?.addEventListener('click', e => {
    if (e.target.closest('[data-agenda-day]')) pickedDay = true;
  });
  const chips = Array.from(document.querySelectorAll('[data-session-item]'), (item, i) => {
    const session = rows[i];
    const matched = session && session.starts_at === item.dataset.start && session.ends_at === item.dataset.end;
    const one = matched && { ...event, sessions: [session] };
    const chip = make('span', 'scd-session');
    item.querySelector('[data-session-status]')?.replaceWith(chip);
    // The synthetic attendance window may contain default hours. Display only
    // a verified slot, including in the archive after it ends.
    const began = Date.parse(item.dataset.start);
    const valid = one && Number.isFinite(began) && clock.state({
      ...one, status: one.status === 'ended' ? '' : one.status
    }, began).live;
    const label = item.querySelector('.session-time');
    if (label) label.hidden = !valid;
    return { item, one, valid, chip };
  });
  // The hero already names the venue. A session row that repeats the same
  // place under it would show the event twice, so it keeps only a venue that differs.
  const norm = v => (v || '').replace(/\s+/g, ' ').trim();
  for (const chip of document.querySelectorAll('[data-session-item] .meta .chip')) {
    const text = norm(chip.textContent);
    if (text && [location, place, norm(event.venue), norm(event.venueEn)].some(v => v && norm(v) === text)) chip.hidden = true;
  }
  const labels = {
    live: t('جارية الآن', 'Live now'),
    upcoming: t('قادمة', 'Upcoming'),
    between: t('لا توجد جلسة الآن', 'Between sessions'),
    ended: t('انتهت', 'Ended'),
    cancelled: t('أُلغيت', 'Cancelled'),
    postponed: t('تأجّلت', 'Postponed'),
    unknown: t('لا توجد جلسة مؤكدة الآن', 'No confirmed session now')
  };
  function update(node, value) {
    if (node.textContent !== value) node.textContent = value;
  }
  let timer, focusDay;
  function refresh() {
    clearTimeout(timer);
    const now = Date.now();
    const state = clock.state(event, now);
    if (agenda && !pickedDay && state.source === 'session' && Number.isFinite(state.start)) {
      const day = clock.day(state.start);
      const tab = agenda.querySelector('[data-agenda-day="' + day + '"]');
      if (tab && day !== focusDay) {
        globalThis.EventLiveAgenda?.setDay(day);
        // Scroll only the horizontal day strip. Leave the page at the hero.
        const strip = tab.parentElement;
        const a = strip.getBoundingClientRect(), b = tab.getBoundingClientRect();
        if (b.left < a.left || b.right > a.right) {
          strip.scrollLeft += (b.left + b.right - a.left - a.right) / 2;
        }
        focusDay = day;
      }
    }
    const stopped = ['cancelled', 'postponed', 'ended'].includes(state.kind);
    html.dataset.detailStatus = state.kind;
    let label = labels[state.kind];
    if (state.kind === 'upcoming' && state.source === 'session') label = t('الجلسة القادمة', 'Next session');
    update(time, t('الرياض ', 'Riyadh ') + times.format(now));
    time.dateTime = new Date(now).toISOString();
    let note = '';
    let range = '';
    if (Number.isFinite(state.start) && Number.isFinite(state.end)) {
      if (state.source === 'session' && !state.live) {
        note = (state.kind === 'between' ? t('التالية ', 'Next ') : '') + slotDate.format(state.start);
      }
      range = times.format(state.start) + ' – ' + times.format(state.end);
    } else if (state.kind === 'cancelled' || state.kind === 'postponed') {
      note = t('راجع المصدر لآخر المستجدات.', 'Check the source for updates.');
    } else if (!stopped) {
      if (state.reason === 'invalid') label = t('الموعد غير مؤكد', 'Date not confirmed');
      if (state.reason === 'uncertain-time') label = t('الوقت غير مؤكد', 'Time not confirmed');
      note = t('راجع المواعيد لدى المصدر', 'Check times at the source');
    }
    update(status, label);
    const parts = note ? [note] : [];
    if (range) {
      if (note) parts.push(' · ');
      const hours = make('bdi', 'scd-hours', range);
      hours.dir = 'ltr';
      parts.push(hours);
    }
    if (slot.textContent !== note + (note && range ? ' · ' : '') + range) slot.replaceChildren(...parts);
    for (const { item, one, valid, chip } of chips) {
      const verdict = one && !stopped ? clock.state(one, now) : state;
      let key = stopped ? state.kind : valid && verdict.source === 'session' ? verdict.kind : '';
      if (!key && valid && Date.parse(item.dataset.end) <= now) key = 'ended';
      update(chip, key === 'live' ? t('الآن', 'Now') : labels[key] || '');
      item.classList.toggle('scd-live', key === 'live');
    }
    const wait = Math.min(60000 - now % 60000,
      ...[state.start, state.end].filter(at => at > now).map(at => at - now));
    // Re-read the wall clock after DOM work. Do not extend a slot beyond
    // its published end, even by one timer tick.
    timer = setTimeout(refresh, Math.max(0, now + wait - Date.now()));
  }
  refresh();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  window.addEventListener('pageshow', refresh);
  html.classList.add('scd-ready');
  html.classList.remove('sc-pending');
})();
