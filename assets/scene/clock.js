// A published schedule describes a planned hour. Recompute it at display time:
// the build snapshot's "ongoing" flag cannot answer "is there a session now?".
(function (root) {
  'use strict';

  // The site supplies riyadhDateKey and the two constants from event-kind-utils.
  // A standalone preview without the generator follows the same public policy.
  const policy = root.SceneClockPolicy || {};
  const maxWindow = (policy.hours || 24) * 3600000;
  const exact = new Set(policy.precision || ['exact', 'official-session-times']);
  const calendar = policy.day ? null : new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit'
  });

  function day(ms = Date.now()) {
    if (!Number.isFinite(ms) || !Number.isFinite(new Date(ms).getTime())) return '';
    // Riyadh is a fixed UTC+3 (no daylight saving), so the calendar day is plain
    // arithmetic: identical to the Intl key, and far cheaper in the hot loops.
    return new Date(ms + 10800000).toISOString().slice(0, 10);
  }

  // Public timestamps carry the KSA offset. Reject invalid dates that
  // Date.parse normalizes, e.g. February 30 or hour 24.
  function instant(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+03:00$/.test(value)) return NaN;
    const ms = Date.parse(value);
    if (!Number.isFinite(ms)) return NaN;
    const local = new Date(ms + 3 * 3600000).toISOString().slice(0, 19);
    return local === value.slice(0, 19) ? ms : NaN;
  }

  function withdrawn(row) {
    const status = String(row.status || '').toLowerCase();
    if (row.cancelled || row.canceled || row.is_cancelled || row.is_canceled || /^cancell?ed$/.test(status)) return 'cancelled';
    if (row.postponed || row.is_postponed || status === 'postponed') return 'postponed';
    return status === 'ended' ? 'ended' : '';
  }

  function uncertain(row) {
    return row.public_unsourced_clock || row.estimated_end || row.end_estimated || row.inferred;
  }

  function sourced(session) {
    // Compact projections can retain a validated session URL as a boolean.
    if (session.sourced === true) return true;
    try {
      const url = new URL(session.source_url || session.evidence_url);
      return /^https?:$/.test(url.protocol) && !url.username && !url.password;
    } catch { return false; }
  }

  function verdict(kind, source, reason, start = null, end = null, next = null) {
    return { kind, live: kind === 'live', source, reason, start, end, next };
  }

  // [start,end), with the nearest closing time when multiple tracks overlap.
  // Never stretch one session to the next or substitute the parent's end.
  function agenda(rows, now, from, through, timed) {
    let current, next, previous = false;
    for (const s of rows) {
      if (!s || !/^official-/.test(s.session_type) || /break|opening-hours|attendance-window|estimated/.test(s.session_type) ||
          s.source === 'event-start-end' || uncertain(s) || withdrawn(s) ||
          (s.time_precision != null && !exact.has(s.time_precision))) continue;
      const start = instant(s.starts_at), end = instant(s.ends_at);
      if (!(end > start && end - start <= maxWindow)) continue;
      if (timed ? start < from || end > through : day(start) < day(from) || day(end) > day(through)) continue;
      if (!sourced(s)) continue;
      if (end <= now) previous = true;
      else if (start <= now) {
        if (!current || end < current.end) current = { start, end };
      } else if (!next || start < next.start) next = { start, end };
    }
    if (current) return verdict('live', 'session', 'scheduled', current.start, current.end, next?.start);
    if (next) return verdict(previous ? 'between' : 'upcoming', 'session', 'next-session', next.start, next.end, next.start);
    return null;
  }

  // All returned times are epoch milliseconds. During a gap, start and end
  // describe the next slot. A date-only verdict carries no usable clock times.
  function state(event, now = Date.now()) {
    const e = event || {};
    const stop = withdrawn(e);
    if (stop) return verdict(stop, 'none', 'status');
    const start = instant(e.starts_at), end = instant(e.ends_at);
    const today = day(now);
    if (!today || !(end >= start)) return verdict('unknown', 'none', 'invalid');
    const timed = exact.has(e.time_precision) && !uncertain(e);
    if (timed ? now >= end : today > day(end)) return verdict('ended', timed ? 'event' : 'date', 'elapsed');

    // The generator synthesizes one attendance-window when there is no agenda.
    // A real agenda, even a partial one, precludes a continuous parent interval.
    const rows = Array.isArray(e.sessions) ? e.sessions : [];
    const detailed = e.live_schedule_ready || e.official_sessions_count > 0 ||
      rows.some(s => s?.session_type !== 'attendance-window');
    if (detailed) {
      if (!uncertain(e) && e.live_schedule_ready !== false && e.time_precision !== 'exact-start-estimated-end') {
        const slot = agenda(rows, now, start, end, timed);
        if (slot) return slot;
      }
    } else if (timed && e.event_kind !== 'program' && end > start && end - start <= maxWindow) {
      return now < start
        ? verdict('upcoming', 'event', 'scheduled', start, end, start)
        : verdict('live', 'event', 'scheduled', start, end);
    }

    const future = timed ? now < start : today < day(start);
    const reason = detailed ? 'no-session' : timed ? 'extended-window' : 'uncertain-time';
    return verdict(future ? 'upcoming' : 'unknown', 'date', reason);
  }

  root.SceneClock = Object.freeze({ day, state });
})(globalThis);
