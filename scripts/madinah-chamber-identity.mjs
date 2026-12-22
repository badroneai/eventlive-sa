import { decodeHtmlEntities } from './html-entities.mjs';

export const MADINAH_DETAIL_VERIFICATION = 'official-detail-exact-title-mcci';

function officialDetailUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.port || url.username || url.password ||
        !['www.mcci.org.sa', 'mcci.org.sa'].includes(url.hostname) ||
        !/^\/(?:ar\/)?Event\/eventDetails\/?$/i.test(url.pathname)) return null;
    return url;
  } catch { return null; }
}

export function madinahChamberCircular(value) {
  const circulars = officialDetailUrl(value)?.searchParams.getAll('circular');
  return circulars?.length === 1 && /^[1-9][0-9]*$/.test(circulars[0]) ? circulars[0] : '';
}

export function normalizeMadinahChamberTitle(value) {
  if (typeof value !== 'string') return '';
  try {
    return decodeHtmlEntities(value.replace(/<[^>]+>/g, ' '))
      .normalize('NFC').replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '')
      .replace(/\s+/g, ' ').trim();
  } catch { return ''; }
}

export function madinahChamberProof(listTitle, circular, detail) {
  if (!/^[1-9][0-9]*$/.test(circular) ||
      detail?.succeeded !== true || !detail.data || Array.isArray(detail.data) ||
      String(detail.data.eventId ?? '') !== circular) return null;
  const title = normalizeMadinahChamberTitle(detail.data.title);
  if (!title || title !== normalizeMadinahChamberTitle(listTitle)) return null;
  return {
    verification_method: MADINAH_DETAIL_VERIFICATION,
    madinah_chamber_detail_event_id: circular,
    madinah_chamber_detail_title: title
  };
}

export function madinahChamberIdentityHold(candidate = {}) {
  const relevant = officialDetailUrl(candidate.source_url) || officialDetailUrl(candidate.evidence_url)
    || /^(?:candidate|ended)-madinah-chamber-events-/i.test(candidate.id || '')
    || /^Madinah Chamber Events$/i.test(candidate.source_label || '');
  if (!relevant) return '';
  const circular = madinahChamberCircular(candidate.source_url);
  const title = normalizeMadinahChamberTitle(candidate.title);
  if (!circular || circular !== madinahChamberCircular(candidate.evidence_url) ||
      candidate.verification_method !== MADINAH_DETAIL_VERIFICATION ||
      candidate.madinah_chamber_detail_event_id !== circular ||
      !title || normalizeMadinahChamberTitle(candidate.madinah_chamber_detail_title) !== title)
    return 'MCCI own detail title is not confirmed for this exact circular';
  // The persisted meeting candidate carries a start that conflicts with the
  // organizer detail. Title attestation alone must not clear this hold.
  if (circular === '516') return 'MCCI circular 516 needs source-time reconciliation before auto-publication';
  return '';
}
