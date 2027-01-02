import fs from 'node:fs';
import path from 'node:path';
import { CHRONIC_ERROR_STREAK } from './source-cadence-utils.mjs';

const healthPath = process.env.EVENTLIVE_SOURCE_HEALTH_FILE || 'dist/source-health.json';
const minActiveCollectors = Number(process.env.EVENTLIVE_MIN_ACTIVE_COLLECTORS ?? 20);
const minCollectionCoveragePct = Number(process.env.EVENTLIVE_MIN_SOURCE_COLLECTION_COVERAGE_PCT ?? 35);
const minProductiveSources = Number(process.env.EVENTLIVE_MIN_PRODUCTIVE_SOURCES ?? 8);
const maxCollectorErrors = Number(process.env.EVENTLIVE_MAX_SOURCE_COLLECTOR_ERRORS ?? 0);
const criticalPriorityMax = Number(process.env.EVENTLIVE_CRITICAL_SOURCE_PRIORITY_MAX ?? 10);
const maxCriticalCollectorErrors = Number(process.env.EVENTLIVE_MAX_CRITICAL_SOURCE_ERRORS ?? 0);
const criticalErrorStreak = Math.max(1, Number(process.env.EVENTLIVE_CRITICAL_SOURCE_ERROR_STREAK ?? 2));
const minCandidatesWritten = Number(process.env.EVENTLIVE_MIN_SOURCE_CANDIDATES_WRITTEN ?? 50);
const maxProbeBlockedRatio = Number(process.env.EVENTLIVE_MAX_PROBE_BLOCKED_RATIO ?? 0.25);
const holdsPath = process.env.EVENTLIVE_SOURCE_HOLDS_JSON || 'reports/source-candidate-holds.json';
const maxHeldDays = Number(process.env.EVENTLIVE_MAX_HELD_DAYS ?? 3);
const runStatePath = process.env.EVENTLIVE_SOURCE_RUN_STATE_FILE || 'data/source_run_state.json';
const growthPath = process.env.EVENTLIVE_SOURCE_GROWTH_REPORT_JSON || 'reports/source-growth-report.json';

function fail(message) {
  console.error(`SOURCE_HEALTH_FAIL ${message}`);
  process.exit(1);
}

// The site has published by the time this is read; the workflow's last step turns the run red when this file exists.
const findingPath = path.join(process.cwd(), '.eventlive-cache', 'source-health-nonblocking-finding.txt');
fs.rmSync(findingPath, { force: true }); // a finding belongs to this run only
function recordNonblockingFinding(message) {
  fs.mkdirSync(path.dirname(findingPath), { recursive: true });
  fs.appendFileSync(findingPath, `${message}\n`, 'utf8');
}

if (!fs.existsSync(healthPath)) {
  fail(`missing source health file: ${healthPath}`);
}

let health;
try {
  health = JSON.parse(fs.readFileSync(healthPath, 'utf8'));
} catch (error) {
  fail(`unable to parse ${healthPath}: ${error.message}`);
}

const totals = health.totals || {};
const sources = Array.isArray(health.sources) ? health.sources : [];
const activeCollectors = Number(totals.active_collectors || 0);
const coveragePct = Number(totals.collection_coverage_pct || 0);
const productive = Number(totals.productive || 0);
// Healthy sources the cadence skipped this run, by their last attempt. Skipped is not unproductive,
// but they never carry the floor alone: at least half of it must come from sources attempted in this run.
const productiveDeferred = Number(totals.productive_deferred || 0);
const collectorErrors = Number(totals.collector_errors || 0);
const candidatesWritten = Number(totals.candidates_written || 0);
const probeBlocked = Number(totals.probe_blocked || 0);
const probeBlockedRatio = sources.length ? probeBlocked / sources.length : 0;
// The limit is for a WAVE of new failures: our runner or our code broke. A source dead for CHRONIC_ERROR_STREAK runs or
// more says nothing about this run; the sync reports it in its own GitHub issue (report-chronic-source-issue.mjs).
// Without this the limit filled up with dead sources and froze the site from 2026-12-28 to 2027-01-02.
// The health file carries no streak for an attempted source, so read the run state. If it cannot be read, all count as new.
let runStateSources = [];
try {
  runStateSources = JSON.parse(fs.readFileSync(runStatePath, 'utf8')).sources || [];
} catch (error) {
  console.warn(`SOURCE_HEALTH_RUN_STATE_UNREADABLE every collector error counts as new: ${error.message}`);
}
const chronicIds = new Set(runStateSources
  .filter((source) => Number(source.error_streak || 0) >= CHRONIC_ERROR_STREAK)
  .map((source) => source.id));
const chronicCollectorErrors = sources.filter((source) => source.status === 'collector-error' && chronicIds.has(source.id)).length;
const newCollectorErrors = collectorErrors - chronicCollectorErrors;
const criticalCollectorErrors = sources.filter((source) => (
  source.status === 'collector-error'
  && Number(source.priority || Number.MAX_SAFE_INTEGER) <= criticalPriorityMax
));
const persistentCriticalCollectorErrors = criticalCollectorErrors.filter((source) => (
  Number(source.error_streak || 0) >= criticalErrorStreak
));

if (!sources.length) fail('no source rows in health file');
if (activeCollectors < minActiveCollectors) {
  fail(`active_collectors=${activeCollectors} min=${minActiveCollectors}`);
}
if (coveragePct < minCollectionCoveragePct) {
  fail(`collection_coverage_pct=${coveragePct} min=${minCollectionCoveragePct}`);
}
if (productive * 2 < minProductiveSources || productive + productiveDeferred < minProductiveSources) {
  fail(`productive_sources=${productive} productive_deferred=${productiveDeferred} min=${minProductiveSources}`);
}
if (newCollectorErrors > maxCollectorErrors) {
  const errors = sources
    .filter((source) => source.status === 'collector-error' && !chronicIds.has(source.id))
    .map((source) => source.id)
    .join(', ');
  fail(`new_collector_errors=${newCollectorErrors} max=${maxCollectorErrors} chronic=${chronicCollectorErrors} sources=${errors}`);
}
if (persistentCriticalCollectorErrors.length > maxCriticalCollectorErrors) {
  fail(`persistent_critical_collector_errors=${persistentCriticalCollectorErrors.length} max=${maxCriticalCollectorErrors} priority_lte=${criticalPriorityMax} streak_gte=${criticalErrorStreak} sources=${persistentCriticalCollectorErrors.map((source) => source.id).join(', ')}`);
}
if (candidatesWritten < minCandidatesWritten) {
  fail(`candidates_written=${candidatesWritten} min=${minCandidatesWritten}`);
}
if (probeBlockedRatio > maxProbeBlockedRatio) {
  fail(`probe_blocked_ratio=${probeBlockedRatio.toFixed(2)} max=${maxProbeBlockedRatio}`);
}

let growthStatus = 'unavailable';
if (fs.existsSync(growthPath)) {
  try {
    const growth = JSON.parse(fs.readFileSync(growthPath, 'utf8'));
    const current = growth.current || {};
    growthStatus = current.status || 'unknown';
    if (current.lost_published_output === true || growthStatus === 'critical-persistence-gap') {
      // The counts alone were undiagnosable. This gate blocked publishing on
      // three consecutive runs on 2026-09-04 saying only
      // "public_delta=5 published_new=6", and the ids it had already computed
      // were sitting unprinted in its own input file. A gate that fires and
      // cannot say what is wrong costs the same attention as a false alarm.
      const missing = Array.isArray(current.missing_published_ids) ? current.missing_published_ids : [];
      const collapsed = Array.isArray(current.collapsed_published_ids) ? current.collapsed_published_ids : [];
      const detail = missing.length
        ? `\n  did not reach dist/events.json:\n    ${missing.join('\n    ')}`
        : '\n  (no ids recorded — the ledger flagged the run without naming a record, which is itself a bug)';
      const context = collapsed.length
        ? `\n  collapsed onto a primary and therefore NOT counted as lost:\n    ${collapsed.map((row) => `${row.id} → ${row.collapsed_onto || '?'} (${row.reason})`).join('\n    ')}`
        : '';
      const message = `published output was not preserved: public_delta=${current.public_delta} published_new=${current.published_new}${detail}${context}`;
      // Escalate by scale, not by presence. See published-output-persistence.mjs
      // for the measurement: one record that never reached dist/events.json held
      // 3,296 pages off the site for 69 hours because this branch always blocked.
      //
      // 'total' — nothing this cycle published survived — is a broken output
      // path and still blocks. Anything else is reported at full volume, the run
      // is failed at the end by the workflow's final step, and the other events
      // still reach their readers (Invariant C).
      //
      // To make every loss blocking again, delete this branch: fail() below is
      // the original behaviour.
      if (current.persistence_severity && current.persistence_severity !== 'total') {
        recordNonblockingFinding(message);
        console.error(`SOURCE_HEALTH_NONBLOCKING_FINDING ${message}`);
        console.error(`::error::SOURCE_HEALTH_NONBLOCKING_FINDING ${message}\n  The sync PUBLISHED anyway and this run is red on purpose: a partial loss is a defect to fix, not a reason to freeze the site (Invariant C). A total loss still blocks.`);
      } else {
        fail(message);
      }
    }
  } catch (error) {
    if (String(error?.message || '').startsWith('published output was not preserved')) throw error;
    fail(`unable to parse ${growthPath}: ${error.message}`);
  }
}

// Rows the validator refused are held so that the sound ones publish. That must not hide a broken source: say so, in red,
// when a source of three rows or more lost all of them, or when a row has been held for days and its old version is ageing.
if (fs.existsSync(holdsPath)) {
  const { collected_at: collectedAt, holds = [] } = JSON.parse(fs.readFileSync(holdsPath, 'utf8'));
  const refused = holds.filter((hold) => hold.reason === 'row-refused-by-validator');
  const lost = [...new Set(refused.filter((hold) => hold.source_rows >= 3 && hold.source_rows_refused === hold.source_rows).map((hold) => hold.source_label))];
  const old = refused.filter((hold) => (Date.parse(collectedAt) - Date.parse(hold.first_held_at)) / 86_400_000 >= maxHeldDays - 0.5); // the daily run does not start at the same minute
  const findings = [
    ...lost.map((label) => `every row of «${label}» was refused by the validator`),
    ...old.map((hold) => `${hold.candidate?.id} is held since ${String(hold.first_held_at).slice(0, 10)}: ${(hold.errors || []).join('; ')}`)
  ];
  if (findings.length) {
    const message = `rows held by the validator need a person: ${findings.join(' | ')}`.replace(/\n/g, ' ');
    recordNonblockingFinding(message);
    console.error(`::error::SOURCE_HEALTH_NONBLOCKING_FINDING ${message}`);
  }
}

console.log([
  'SOURCE_HEALTH_OK',
  `active_collectors=${activeCollectors}`,
  `coverage=${coveragePct}%`,
  `productive=${productive}`,
  `productive_deferred=${productiveDeferred}`,
  `collector_errors=${collectorErrors}`,
  `chronic_collector_errors=${chronicCollectorErrors}`,
  `critical_collector_errors=${criticalCollectorErrors.length}`,
  `persistent_critical_errors=${persistentCriticalCollectorErrors.length}`,
  `candidates=${candidatesWritten}`,
  `probe_blocked_ratio=${probeBlockedRatio.toFixed(2)}`,
  `growth=${growthStatus}`
].join(' '));
