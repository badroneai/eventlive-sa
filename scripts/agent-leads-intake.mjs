import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { parseArgs } from 'node:util';
import { riyadhDateKey } from './riyadh-date-utils.mjs';

const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const text = value => typeof value === 'string' ? value.trim() : '';
const normalized = value => text(value).normalize('NFKC').toLowerCase()
  .replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 0x660))
  .replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 0x6f0))
  .replace(/[إأآٱ]/g, 'ا').replace(/ى/g, 'ي')
  .replace(/[\p{M}ـ]/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const cityKey = value => {
  const key = normalized(value);
  const aliases = {
    riyadh: 'الرياض', buraydah: 'بريدة', buraidah: 'بريدة',
    unaizah: 'عنيزة', unayzah: 'عنيزة', 'al rass': 'الرس', arrass: 'الرس',
    'al bukayriyah': 'البكيرية', bukayriyah: 'البكيرية'
  };
  return Object.hasOwn(aliases, key) ? aliases[key] : key;
};

function instant(value) {
  // No implicit host time zone, impossible calendar dates, or midnight guesses.
  const match = /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/.exec(text(value));
  if (!match) return NaN;
  const day = new Date(match[1] + 'T00:00:00Z');
  if (Number.isNaN(+day) || day.toISOString().slice(0, 10) !== match[1]) return NaN;
  return Date.parse(value.trim());
}

function https(value) {
  try {
    const url = new URL(text(value));
    return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
      url.hostname.includes('.') ? url : null;
  } catch { return null; }
}

const knownTicketSellers = ['webook.com', 'ticketmx.com', 'ticketmx.com.sa', 'platinumlist.net', 'eventbrite.com', 'ticketmaster.com'];
function officialPage(value) {
  const url = https(value);
  if (!url || url.pathname === '/' ||
      knownTicketSellers.some(host => url.hostname === host || url.hostname.endsWith('.' + host))) return null;
  return url;
}

function identity(row) {
  const start = instant(row.starts_at);
  const end = instant(row.ends_at);
  const title = normalized(row.title);
  const city = cityKey(row.city);
  if (!title || !city || !Number.isFinite(start)) return null;
  const day = riyadhDateKey(start);
  return { title, city, start, end, day, tick: Date.parse(day + 'T00:00:00Z') / 86_400_000 };
}
const occurrence = i => JSON.stringify([i.title, i.city, i.start, Number.isFinite(i.end) ? i.end : null]);
const same = (a, b) => Number.isFinite(a.end) && Number.isFinite(b.end) && occurrence(a) === occurrence(b);
const indexKey = i => JSON.stringify([i.title, i.city]);

function reviewedEvidence(lead, reviews) {
  // The caller supplies an independent operator-held review file. No lead field,
  // source HTML, network request, domain suffix or agent self-report confers trust.
  const key = identity(lead);
  const eligible = reviews.filter(review => review && same(key, identity(review) ?? {}) &&
    ['organizer-event-page', 'government-event-page'].includes(review.evidence_kind) &&
    officialPage(review.organizer_url) && text(review.organizer) &&
    normalized(review.organizer) === normalized(lead.organizer) &&
    normalized(review.venue) && normalized(review.venue) === normalized(lead.venue) &&
    text(review.source_label) && text(review.reviewer) &&
    !/(?:^|[^a-z])(?:gemini|muse)(?:[^a-z]|$)/i.test(review.reviewer) &&
    Number.isFinite(instant(review.reviewed_at)) && instant(review.reviewed_at) >= instant(lead.observed_at));
  return eligible.length === 1 ? eligible[0] : null;
}

function buildCandidate(lead, evidence) {
  const key = identity(lead);
  return {
    id: 'manual-lead-' + createHash('sha256').update(occurrence(key)).digest('hex').slice(0, 24),
    title: text(evidence.title), city: text(evidence.city),
    starts_at: text(evidence.starts_at), ends_at: text(evidence.ends_at),
    venue: text(evidence.venue), organizer: text(evidence.organizer),
    source_type: 'manual-lead',
    organizer_url: officialPage(evidence.organizer_url).href,
    source_url: officialPage(evidence.organizer_url).href,
    evidence_url: officialPage(evidence.organizer_url).href,
    discovery_source_url: https(lead.url).href,
    source_label: text(evidence.source_label), source_owner: text(evidence.organizer),
    discovered_at: text(lead.observed_at), discovery_method: 'manual-research',
    confidence: 'unverified', review_status: 'new', publication_gate: 'source-evidence',
    discovery_notes: JSON.stringify({ agent: lead.agent.toLowerCase(), observed_at: text(lead.observed_at) }),
    reviewed_at: text(evidence.reviewed_at), reviewed_by: text(evidence.reviewer),
    reviewer_notes: 'Independent intake corroboration only; not publication approval. Evidence kind: ' + evidence.evidence_kind
  };
}

function rowsOf(value, property, label) {
  const rows = Array.isArray(value) ? value : value?.[property];
  if (!Array.isArray(rows)) throw new Error(label + ' requires a JSON array or an array under ' + property);
  return rows;
}

function run() {
  const { values } = parseArgs({ options: {
    leads: { type: 'string' }, catalog: { type: 'string' }, candidates: { type: 'string' },
    reviews: { type: 'string' }, 'write-test-copy': { type: 'boolean' }, help: {type: 'boolean'}
  } });
  if (values.help) {
    console.log('Usage: node scripts/agent-leads-intake.mjs --leads leads.json --catalog data/events_catalog.json --candidates data/source_candidates.json [--reviews trusted-review.json --write-test-copy]');
    return;
  }
  if (!values.leads || !values.catalog || !values.candidates) throw new Error('--leads, --catalog and --candidates are required');
  if (values['write-test-copy'] && !values.reviews) throw new Error('--write-test-copy requires --reviews from an independent operator');
  if (values.reviews && fs.realpathSync(values.reviews) === fs.realpathSync(values.leads)) throw new Error('Reviews must be a separate trusted input');
  const leads = rowsOf(read(values.leads), 'leads', 'Leads');
  const existing = read(values.candidates);
  if (!existing || !Array.isArray(existing.candidates)) throw new Error('Candidates require the repository candidates object');
  const catalog = rowsOf(read(values.catalog), 'events', 'Catalog');
  const reviews = values.reviews ? rowsOf(read(values.reviews), 'reviews', 'Trusted review input') : [];
  const indexed = new Map();
  const addToIndex = (row, origin) => {
    const key = row && identity(row);
    if (!key) return;
    const prior = indexed.get(indexKey(key)) ?? [];
    prior.push({ key, id: row.id, origin });
    indexed.set(indexKey(key), prior);
  };
  catalog.forEach(row => addToIndex(row, 'catalog'));
  existing.candidates.forEach(row => addToIndex(row, 'candidates'));
  const report = { mode: values['write-test-copy'] ? 'test-copy' : 'preview', known: [], new: [], similar_review: [], invalid: [], test_copy: null };
  const additions = [];
  leads.forEach((lead, index) => {
    const key = lead && identity(lead);
    if (!key || !Number.isFinite(key.end) || key.end <= key.start ||
        !['gemini', 'muse'].includes(text(lead.agent).toLowerCase()) ||
        !text(lead.venue) || !text(lead.organizer) || !https(lead.url) || !Number.isFinite(instant(lead.observed_at))) {
      report.invalid.push({ index, reason: 'Require title, supported agent, city, venue, organizer, HTTPS signal URL and explicit valid start/end/observation dates' });
      return;
    }
    const result = { index, title: text(lead.title), city: text(lead.city), riyadh_date: key.day };
    const matches = indexed.get(indexKey(key)) ?? [];
    const exact = matches.filter(({ key: old }) => same(key, old));
    const compact = rows => rows.map(({ id, origin, key: old }) => ({ id, origin, riyadh_date: old.day }));
    if (exact.length) {
      report.known.push({ ...result, matches: compact(exact) });
      return;
    }
    const similar = matches.filter(({ key: old }) => Math.abs(old.tick - key.tick) <= 1);
    const evidence = reviewedEvidence(lead, reviews);
    if (similar.length && !evidence) {
      report.similar_review.push({ ...result, matches: compact(similar), reason: 'Not an exact occurrence; independent evidence required' });
      return;
    }
    const candidate = evidence ? buildCandidate(lead, evidence) : null;
    report.new.push({ ...result, candidate_id: candidate?.id ?? null, matches: compact(similar),
      reason: candidate ? 'Independently recorded evidence; intake only' : 'Independent event-specific official evidence not supplied or does not match' });
    if (candidate) {
      additions.push(candidate);
      addToIndex(candidate, 'batch');
    }
  });
  if (values['write-test-copy'] && additions.length) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'eventlive-agent-leads-'));
    const data = path.join(root, 'data');
    fs.mkdirSync(data, { mode: 0o700 });
    report.test_copy = path.join(data, 'source_candidates.json');
    fs.writeFileSync(report.test_copy, JSON.stringify({ ...existing, candidates: [...existing.candidates, ...additions] }, null, 2) + '\n',
      { flag: 'wx', mode: 0o600 });
  }
  console.log(JSON.stringify(report, null, 2));
}

try { run(); } catch (error) {
  console.error('agent-leads-intake: ' + error.message);
  process.exitCode = 1;
}
