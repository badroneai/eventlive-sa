import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { assignEventCategory, categoryLabels, normalizeEventCategoryMetadata } from './category-taxonomy.mjs';
import { stripSourceAttribution } from './source-attribution-utils.mjs';

const root = process.cwd();
const catalogPath = path.join(root, 'data', 'events_catalog.json');
const candidatesPath = path.join(root, 'data', 'source_candidates.json');
const reportJsonPath = path.join(root, 'reports', 'saudi-water-authority-enrichment-report.json');
const reportMdPath = path.join(root, 'reports', 'saudi-water-authority-enrichment-report.md');
const generatedAt = new Date().toISOString();
const timeoutMs = Math.max(3000, Number(process.env.EVENTLIVE_SWA_TIMEOUT_MS || 15000));
const limit = Math.max(1, Number(process.env.EVENTLIVE_SWA_LIMIT || 50));

function readJson(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2) + '\n', 'utf8');
}

function cleanText(value = '') {
  return String(value || '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;/g, "'")
    .replace(/&quot;|&#34;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function compactItems(items, limit = 8, maxLength = 320) {
  const seen = new Set();
  return items
    .map((item) => cleanText(item))
    .filter(Boolean)
    .map((item) => (item.length > maxLength ? `${item.slice(0, maxLength - 3)}...` : item))
    .filter((item) => {
      const key = item.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, limit);
}

function decodeHtml(value = '') {
  return cleanText(value)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&apos;/g, "'");
}

function extractMeta(html, name) {
  const pattern = new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]+content=["']([^"']*)`, 'i');
  return decodeHtml(html.match(pattern)?.[1] || '');
}

function extractCalendarParams(html) {
  const href = html.match(/href=["']([^"']*calendar\.google\.com\/calendar\/render\?[^"']+)["']/i)?.[1];
  if (!href) return {};
  try {
    const params = new URL(decodeHtml(href)).searchParams;
    return {
      title: decodeHtml(params.get('text') || ''),
      details: decodeHtml(params.get('details') || ''),
      location: decodeHtml(params.get('location') || ''),
      dates: decodeHtml(params.get('dates') || '')
    };
  } catch {
    return {};
  }
}

function extractOfficialImage(html) {
  const matches = [...String(html || '').matchAll(/https?:\/\/[^"'<>\\\s]*swa-cdn\.swa\.gov\.sa\/Events\/[^"'<>\\\s]+\.(?:png|jpe?g|webp)/gi)]
    .map((match) => match[0])
    .filter((value, index, values) => value && values.indexOf(value) === index);
  return matches[0] || '';
}

function shortDate(value = '') {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('ar-SA-u-ca-gregory', {
    timeZone: 'Asia/Riyadh',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);
}

function durationText(event = {}) {
  const start = shortDate(event.starts_at);
  const end = shortDate(event.ends_at);
  if (start && end && start !== end) return `${start} إلى ${end}`;
  return start || end || '';
}

function hasOfficialSwaImage(value = '') {
  return /swa-cdn\.swa\.gov\.sa\/Events\//i.test(cleanText(value));
}

async function fetchSwaPage(url) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      accept: 'text/html,application/xhtml+xml',
      'accept-language': 'en,ar;q=0.8',
      'user-agent': 'Mozilla/5.0 (compatible; EventLiveSourceEnricher/1.0; +https://eventme.live)'
    }
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const html = await response.text();
  return {
    sourceUrl: response.url,
    title: extractMeta(html, 'og:title') || cleanText(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || ''),
    description: extractMeta(html, 'og:description') || extractMeta(html, 'description'),
    image: extractOfficialImage(html),
    calendar: extractCalendarParams(html)
  };
}

function officialEventUrl(value = '') {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !['swa.gov.sa', 'www.swa.gov.sa'].includes(url.hostname)
      || !/^\/(?:en|ar)\/events\/Event-\d+\/?$/.test(url.pathname)
      || url.search || url.hash || url.username || url.password || url.port) return '';
    return url.pathname.replace(/\/$/, '');
  } catch {
    return '';
  }
}

function sameInstant(a, b) {
  const left = Date.parse(a);
  const right = Date.parse(b);
  return Number.isFinite(left) && left === right;
}

function googleInstant(value = '') {
  // Only explicit UTC instants can be compared without guessing time zones.
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(value);
  if (!m) return '';
  const [, y, month, day, h, min, sec] = m;
  const iso = `${y}-${month}-${day}T${h}:${min}:${sec}.000Z`;
  const date = new Date(iso);
  return Number.isFinite(date.getTime()) && date.toISOString() === iso ? iso : '';
}

export function assessSwaCandidate(event, candidates) {
  // No fuzzy fallback or last-write-wins: another edition or duplicate
  // candidate may have the same title or even reuse a detail URL.
  const linked = candidates.filter(candidate => event.id && candidate.matched_catalog_event_id === event.id);
  if (linked.length !== 1) return { reason: linked.length ? 'ambiguous-linked-candidates' : 'no-linked-candidate' };
  const candidate = linked[0];
  if (candidate.source_label !== 'Saudi Water Authority Events' || candidate.review_status !== 'approved-for-catalog'
    || candidate.confidence !== 'official' || candidate.publication_gate !== 'catalog-review') {
    return { reason: 'candidate-not-approved' };
  }
  const source = officialEventUrl(event.source_url);
  if (!source || source !== officialEventUrl(event.evidence_url) || source !== officialEventUrl(candidate.source_url)
    || source !== officialEventUrl(candidate.evidence_url)) return { reason: 'source-identity-mismatch' };
  if (candidates.some(other => other !== candidate && officialEventUrl(other.source_url) === source)) return { reason: 'ambiguous-source-identity' };
  if (!sameInstant(event.starts_at, candidate.starts_at) || !sameInstant(event.ends_at, candidate.ends_at)
    || Date.parse(event.ends_at) < Date.parse(event.starts_at)) return { reason: 'candidate-date-mismatch' };
  if (!cleanText(event.description || event.rich_summary || event.summary)) return { reason: 'no-approved-description' };
  return { candidate };
}

// A remote HOLD is evidence only for the exact approved identity attempted
// in this specific workflow job/attempt. Local candidate contradictions can
// be re-evaluated without a saved report; an old committed report never
// waives coverage for an otherwise eligible row in a PR.
export function swaRemoteEvidenceFingerprint(event, candidates) {
  const { candidate, reason } = assessSwaCandidate(event, candidates);
  if (reason) return '';
  return createHash('sha256').update(JSON.stringify([
    event.id, event.source_label, event.source_url, event.evidence_url,
    event.starts_at, event.ends_at, cleanText(event.description || event.rich_summary || event.summary),
    candidate.id, candidate.matched_catalog_event_id, candidate.source_label,
    candidate.source_url, candidate.evidence_url, candidate.starts_at, candidate.ends_at,
    candidate.confidence, candidate.review_status, candidate.publication_gate
  ])).digest('hex');
}

function workflowAttempt(env) {
  if (!env.GITHUB_RUN_ID || !env.GITHUB_RUN_ATTEMPT || !env.GITHUB_JOB || !env.GITHUB_EVENT_NAME
    || env.GITHUB_EVENT_NAME.startsWith('pull_request')) return null;
  return { run_id: env.GITHUB_RUN_ID, attempt: env.GITHUB_RUN_ATTEMPT, job: env.GITHUB_JOB, event: env.GITHUB_EVENT_NAME };
}

export function hasCurrentSwaRemoteHold(event, candidates, report, env = process.env) {
  const attempt = workflowAttempt(env);
  if (!attempt || !report?.workflow_attempt || !Object.keys(attempt).every(key => report.workflow_attempt[key] === attempt[key])
    || report.source !== 'Saudi Water Authority Events' || !Array.isArray(report.held)) return false;
  const rows = report.held.filter(row => row.id === event.id);
  const fingerprint = swaRemoteEvidenceFingerprint(event, candidates);
  return rows.length === 1 && Boolean(fingerprint) && rows[0].evidence_fingerprint === fingerprint &&
    rows[0].source_url === event.source_url &&
    ['source-fetch-failed','page-source-mismatch','page-date-evidence-missing','page-date-mismatch'].includes(rows[0].reason);
}

export async function enrichSwaEvent(event, candidates, fetchPage = fetchSwaPage) {
  const assessed = assessSwaCandidate(event, candidates);
  if (assessed.reason) return { held: true, reason: assessed.reason };
  let page;
  try {
    page = await fetchPage(event.source_url);
  } catch (error) {
    return { held: true, reason: 'source-fetch-failed', fetchError: String(error.message || error) };
  }
  if (officialEventUrl(page?.sourceUrl) !== officialEventUrl(event.source_url)) return { held: true, reason: 'page-source-mismatch' };
  const range = String(page?.calendar?.dates || '').split('/');
  if (range.length !== 2 || !googleInstant(range[0]) || !googleInstant(range[1])) {
    return { held: true, reason: 'page-date-evidence-missing' };
  }
  if (!sameInstant(event.starts_at, googleInstant(range[0])) || !sameInstant(event.ends_at, googleInstant(range[1]))) {
    return { held: true, reason: 'page-date-mismatch' };
  }
  // The live page establishes only matching dates. New prose, images and
  // venue metadata are not automatically reviewed for edition or rights.
  return applySwaDetails(event);
}

function applySwaDetails(event) {
  const officialDescription = stripSourceAttribution(cleanText(event.description || event.rich_summary || event.summary));
  const organizer = cleanText(event.organizer);
  const venue = cleanText(event.venue || event.city);
  const city = cleanText(event.city);
  const category = cleanText(event.raw_category || event.category || 'event');
  const sourceUrl = event.source_url;
  const windowText = durationText(event);
  const imageUrl = event.image_url || '';

  assignEventCategory(event, category);
  const categoryLabel = categoryLabels(event.category, event)?.ar;
  event.highlights = compactItems([
    `الموعد الرسمي: ${windowText}`,
    ...(Array.isArray(event.highlights) ? event.highlights.filter(value => !/^الموعد الرسمي\s*:/u.test(value)) : []),
    `الموقع: ${venue}`,
    `المنظم: ${organizer}`,
    `التصنيف: ${categoryLabel}`,
    hasOfficialSwaImage(imageUrl) ? 'الصورة الرسمية محفوظة من CDN الهيئة السعودية للمياه.' : ''
  ], 8, 240);
  event.program_outline = {
    provider: 'Saudi Water Authority',
    source_method: 'approved-calendar-row',
    source_url: sourceUrl,
    collected_at: generatedAt,
    official_description: officialDescription,
    duration_text: windowText,
    registration_deadline: cleanText(event.registration_deadline || ''),
    goals: compactItems([
      'تقديم بطاقة حضور موثقة من صفحة الهيئة السعودية للمياه الرسمية.',
      'توضيح موعد الفعالية وموقعها والجهة المنظمة للزائر قبل الحضور.',
      'إثراء فعاليات قطاع المياه والاستدامة ضمن كتالوج EventLive الوطني.'
    ], 6, 240),
    features: compactItems([
      `الفعالية: ${event.title}`,
      `النافذة الزمنية: ${windowText}`,
      `الموقع: ${venue}`,
      `المدينة: ${city}`,
      `المنظم: ${organizer}`,
      `التصنيف: ${categoryLabel}`,
      hasOfficialSwaImage(imageUrl) ? `الصورة الرسمية: ${imageUrl}` : ''
    ], 8, 280),
    requirements: compactItems([
      'راجع صفحة الهيئة الرسمية قبل الحضور لاحتمال تحديث القاعة أو ساعات الدخول.',
      'استخدم EventLive لمتابعة العد التنازلي وحالة الفعالية عند اقتراب الموعد.'
    ], 4, 240),
    faqs: Object.fromEntries(Object.entries({
      source_scope: 'Saudi Water Authority official event page',
      organizer,
      venue,
      city,
      category: categoryLabel,
      live_schedule_status: 'Event-level official page only; no timed session agenda was published in the extracted page.'
    }).filter(([, value]) => value))
  };
  event.richness_score = Math.max(Number(event.richness_score || 0), imageUrl ? 10 : 8);
  event.updated_at = generatedAt;
  normalizeEventCategoryMetadata(event);
  return { imageUrl, fetched: true, sourceMethod: event.program_outline.source_method };
}

export async function main() {
  const catalog = readJson(catalogPath, { events: [] });
  const candidates = readJson(candidatesPath, { candidates: [] }).candidates || [];
  const events = Array.isArray(catalog.events) ? catalog.events : [];
  const swaCandidates = candidates.filter((candidate) => candidate.source_label === 'Saudi Water Authority Events');
  const targets = events.filter((event) => event.source_label === 'Saudi Water Authority Events').slice(0, limit);

  const enriched = [];
  const failed = [];
  const held = [];

  for (const event of targets) {
    const evidenceFingerprint = swaRemoteEvidenceFingerprint(event, swaCandidates);
    const result = await enrichSwaEvent(event, swaCandidates);
    if (result.held) {
      const row = { id: event.id, title: event.title, source_url: event.source_url, reason: result.reason, evidence_fingerprint: evidenceFingerprint };
      held.push(row);
      if (result.fetchError) failed.push({ ...row, reason: result.fetchError });
      continue;
    }
    enriched.push({
      id: event.id,
      title: event.title,
      source_method: result.sourceMethod,
      image_url: result.imageUrl || '',
      fetched: result.fetched,
      features: event.program_outline.features.length
    });
  }

  catalog.generated_for = catalog.generated_for || 'EventLive Saudi events catalog';
  catalog.notes = catalog.notes || 'Auto-published official and approved-source Saudi events.';
  writeJson(catalogPath, catalog);

  const report = {
    generated_at: generatedAt,
    workflow_attempt: workflowAttempt(process.env),
    catalog: path.relative(root, catalogPath),
    source: 'Saudi Water Authority Events',
    totals: {
      targets: targets.length,
      candidates: swaCandidates.length,
      enriched: enriched.length,
      fetched: enriched.filter((item) => item.fetched).length,
      images: enriched.filter((item) => item.image_url).length,
      fetch_failures: failed.length,
      held: held.length
    },
    enriched,
    failed,
    held
  };
  writeJson(reportJsonPath, report);
  fs.writeFileSync(reportMdPath, [
    '# Saudi Water Authority Enrichment Report',
    '',
    `- generated_at: ${generatedAt}`,
    `- targets: ${report.totals.targets}`,
    `- candidates: ${report.totals.candidates}`,
    `- enriched: ${report.totals.enriched}`,
    `- fetched: ${report.totals.fetched}`,
    `- images: ${report.totals.images}`,
    `- fetch_failures: ${report.totals.fetch_failures}`,
    `- held: ${report.totals.held}`,
    '',
    '## Enriched',
    '',
    ...(enriched.length
      ? enriched.map((item) => `- ${item.title} - ${item.source_method} - image=${item.image_url ? 'yes' : 'no'} - features=${item.features}`)
      : ['- none']),
    '',
    '## HOLD (unchanged catalog rows)',
    '',
    ...(held.length ? held.map(item => `- ${item.id} - ${item.reason}`) : ['- none']),
    '',
    '## Fetch Failures',
    '',
    ...(failed.length ? failed.map((item) => `- ${item.title} - ${item.reason}`) : ['- none'])
  ].join('\n') + '\n', 'utf8');

  console.log('# EventLive Saudi Water Authority Enrichment');
  console.log(`- Targets: ${report.totals.targets}`);
  console.log(`- Enriched: ${report.totals.enriched}`);
  console.log(`- Fetched: ${report.totals.fetched}`);
  console.log(`- Images: ${report.totals.images}`);
  console.log(`- Fetch failures: ${report.totals.fetch_failures}`);
  console.log(`- Report: ${path.relative(root, reportMdPath)}`);

  console.log(`- HOLD: ${report.totals.held}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main();
