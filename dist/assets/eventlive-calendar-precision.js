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
  // A record saved before these fields existed does not say what the source published about its time. Read them from
  // the event's own file. A record that cannot be read stays as it is; the export then names it instead of dropping it.
  const PRECISION_FIELDS = ['time_precision', 'date_precision', 'end_precision', 'public_calendar_start_date', 'attendance_mode'];
  root.eventLiveRefreshSavedRecord = async function (record, readJson) {
    if (record.time_precision !== undefined && record.attendance_mode !== undefined) return record;
    const file = String(record.detail_url || '').match(/events\/([^/?#]+)\.html/);
    if (!file) return record;
    try {
      const current = await readJson('/events/' + file[1] + '.json');
      if (!current || current.id !== record.id) return record;
      const refreshed = { ...record, starts_at: current.starts_at, ends_at: current.ends_at };
      for (const field of PRECISION_FIELDS) {
        if (current[field] === undefined) delete refreshed[field]; else refreshed[field] = current[field];
      }
      return refreshed;
    } catch {
      return record;
    }
  };

})(globalThis);
