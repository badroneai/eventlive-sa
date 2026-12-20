function norm(s) {
  return String(s || '').normalize('NFKC').toLowerCase()
    .replace(/[\u064b-\u065f\u0670\u0640]/gu, '')
    .replace(/[أإآٱ]/gu, 'ا').replace(/ى/gu, 'ي')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export function publicEventDirections({ city, cityLabel, venue, venueAddress, coordinates, map, directions }) {
  const cities = [...new Set([norm(city),norm(cityLabel)].filter(Boolean))];
  const unknown = new Set(['saudi arabia','kingdom of saudi arabia','السعودية','المملكة العربية السعودية','tba','tbc','unknown','in person','غير محدد','موقع الفعالية','داخل الفرد'].map(norm));
  function generic(s) {
    let key = norm(s);
    for (const country of ['saudi arabia','المملكة العربية السعودية','السعودية'].map(norm)) {
      if (key.endsWith(' '+country)) key=key.slice(0,-country.length-1);
      if (key.startsWith(country+' ')) key=key.slice(country.length+1);
    }
    return !key || unknown.has(key) || cities.some(c => key===c || cities.some(d => key===c+' '+d));
  }
  function retained(href, field) {
    if (!href) return '';
    try {
      const u=new URL(href);
      const x=u.searchParams.get(field);
      if (x && /(^|\.)google\.com$/i.test(u.hostname) && /^\/maps\//.test(u.pathname) && generic(x)) return '';
    } catch {}
    return href; // The existing URL sanitizer remains the authority for transport/scheme.
  }
  const target = coordinates || [venueAddress,venue].find(v=>!generic(v));
  const query = coordinates || (target ? [target, norm(target).endsWith(norm(city)) ? '' : city].filter(Boolean).join(' ') : '');
  const encoded = query ? encodeURIComponent(query) : '';
  return {
    maps_url: (!coordinates && retained(map,'query')) || (encoded ? 'https://www.google.com/maps/search/?api=1&query='+encoded : ''),
    directions_url: (!coordinates && retained(directions,'destination')) || (encoded ? 'https://www.google.com/maps/dir/?api=1&destination='+encoded : '')
  };
}
