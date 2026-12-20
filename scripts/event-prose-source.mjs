function externalHttp(value) {
  try {
    const u = new URL(String(value || '').trim());
    if (!/^https?:$/.test(u.protocol) || u.username || u.password) return '';
    if (u.hostname === 'eventme.live' || u.hostname.endsWith('.eventme.live')) return '';
    return u.href;
  } catch { return ''; }
}

export function eventSourceHref(event = {}) {
  return externalHttp(event.source_url) || externalHttp(event.evidence_url);
}

export function eventProseSource(event = {}) {
  const outline = event.program_outline || {};
  const explicit = externalHttp(outline.source_url);
  const href = explicit || eventSourceHref(event);
  if (!href) return null;
  const name = explicit ? outline.provider || event.source_label : event.source_label;
  return { href, name: String(name || new URL(href).hostname) };
}
