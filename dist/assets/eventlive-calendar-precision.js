/* Saved-event calendar exports: no collector clock may become an appointment. */
(function (root) {
  const dateKey = (value) => {
    const date = new Date(value || '');
    if (!Number.isFinite(date.getTime())) return '';
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
      year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Riyadh'
    }).formatToParts(date).map(({type, value}) => [type, value]));
    return parts.year + '-' + parts.month + '-' + parts.day;
  };
  function boundaries(event, instant) {
    const endUnknown = event.end_precision === 'unknown' || event.date_precision === 'explicit-start-only' || event.time_precision === 'exact-start-unknown-end';
    const timed = ['exact', 'official-session-times'].includes(event.time_precision);
    const startTimed = timed || ['exact-start-estimated-end', 'exact-start-unknown-end'].includes(event.time_precision);
    const start = instant(event.starts_at);
    if (!start) return [];
    if (startTimed) {
      const end = timed && !endUnknown ? instant(event.ends_at) : '';
      return ['DTSTART:' + start, ...(end ? ['DTEND:' + end] : [])];
    }
    const publishedDay = event.public_calendar_start_date;
    if (publishedDay && publishedDay === dateKey(event.starts_at)) return ['DTSTART;VALUE=DATE:' + publishedDay.replaceAll('-', '')];
    const confirmed = ['date-only', 'day-range'].includes(event.time_precision) ||
      ['explicit-date', 'explicit-range', 'explicit-date-range', 'explicit-day', 'explicit-start-only', 'day'].includes(event.date_precision);
    if (!confirmed) return [];
    const startDay = dateKey(event.starts_at);
    if (endUnknown) return ['DTSTART;VALUE=DATE:' + startDay.replaceAll('-', '')];
    const endDay = dateKey(event.ends_at) || startDay;
    const exclusive = new Date(Date.parse((endDay < startDay ? startDay : endDay) + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10);
    return ['DTSTART;VALUE=DATE:' + startDay.replaceAll('-', ''), 'DTEND;VALUE=DATE:' + exclusive.replaceAll('-', '')];
  }
  root.eventLiveCalendarBoundaries = boundaries;
  root.eventLiveCalendarLocation = function (event) {
    const mode = event.attendance_mode;
    const legacyModeText = [event.city, event.city_label, event.venue, event.venue_address,
      event.training_delivery, event.delivery_mode, mode].filter(Boolean).join(' ');
    if (mode === 'unknown' || mode === 'online' || (mode !== 'hybrid' &&
      /\bOnline\b|عن بعد|افتراضي|افتراضية|تفاعلية مباشرة|أونلاين|اونلاين/i.test(legacyModeText))) return '';
    return [event.venue, event.city].filter(Boolean).join(' - ');
  };

})(globalThis);
