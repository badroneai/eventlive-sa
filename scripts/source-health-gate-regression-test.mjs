import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'eventlive-source-health-gate-'));
const fixturePath = path.join(tmpDir, 'source-health.json');
const growthPath = path.join(tmpDir, 'source-growth.json');
const holdsPath = path.join(tmpDir, 'source-candidate-holds.json');
const runStatePath = path.join(tmpDir, 'source-run-state.json');
const gateScript = path.resolve('scripts/source-health-gate.mjs');

function writeFixture(overrides = {}) {
  const totals = {
    sources: 54,
    active_collectors: 20,
    collection_coverage_pct: 37,
    productive: 10,
    open_idle: 10,
    collector_errors: 0,
    probe_blocked: 8,
    extractor_backlog: 15,
    candidates_discovered: 61,
    candidates_written: 60,
    ...overrides.totals
  };
  const sources = Array.from({ length: totals.sources }, (_, index) => ({
    id: `source-${index + 1}`,
    priority: index + 1,
    status: index < totals.collector_errors ? 'collector-error' : 'productive',
    error_streak: index < totals.collector_errors ? (overrides.error_streak ?? 1) : 0
  }));
  fs.writeFileSync(fixturePath, `${JSON.stringify({ totals, sources }, null, 2)}\n`, 'utf8');
}

function runGate(extraEnv = {}) {
  return execFileSync(process.execPath, [gateScript], {
    cwd: tmpDir,
    env: {
      ...process.env,
      EVENTLIVE_SOURCE_HEALTH_FILE: fixturePath,
      EVENTLIVE_SOURCE_GROWTH_REPORT_JSON: growthPath,
      EVENTLIVE_SOURCE_HOLDS_JSON: holdsPath,
      EVENTLIVE_SOURCE_RUN_STATE_FILE: runStatePath,
      EVENTLIVE_MIN_ACTIVE_COLLECTORS: '20',
      EVENTLIVE_MIN_SOURCE_COLLECTION_COVERAGE_PCT: '35',
      EVENTLIVE_MIN_PRODUCTIVE_SOURCES: '8',
      EVENTLIVE_MAX_SOURCE_COLLECTOR_ERRORS: '0',
      EVENTLIVE_CRITICAL_SOURCE_PRIORITY_MAX: '10',
      EVENTLIVE_CRITICAL_SOURCE_ERROR_STREAK: '2',
      EVENTLIVE_MAX_CRITICAL_SOURCE_ERRORS: '0',
      EVENTLIVE_MIN_SOURCE_CANDIDATES_WRITTEN: '50',
      EVENTLIVE_MAX_PROBE_BLOCKED_RATIO: '0.25',
      ...extraEnv
    },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  });
}

writeFixture();
fs.writeFileSync(growthPath, `${JSON.stringify({ current: { status: 'healthy', lost_published_output: false } }, null, 2)}\n`, 'utf8');
assert.match(runGate(), /SOURCE_HEALTH_OK/);

// The daily cadence skips healthy weekly/monthly sources. Run 51550332387: 7 productive among the
// attempted, 5 more last seen productive and not yet due. Skipped is not the same as unproductive.
writeFixture({ totals: { productive: 7, productive_deferred: 5 } });
assert.match(runGate(), /SOURCE_HEALTH_OK .*productive=7 productive_deferred=5/);

writeFixture({ totals: { productive: 7 } });
assert.throws(() => runGate(), /productive_sources=7 productive_deferred=0 min=8/);

writeFixture({ totals: { productive: 2, productive_deferred: 5 } });
assert.throws(() => runGate(), /productive_sources=2 productive_deferred=5 min=8/);

// Memory alone never passes: a run in which no attempted source produced anything is broken.
writeFixture({ totals: { productive: 0, productive_deferred: 20 } });
assert.throws(() => runGate(), /productive_sources=0 productive_deferred=20/);

// Most of what ran today came back empty: yesterday's healthy sources do not hide it.
writeFixture({ totals: { productive: 3, productive_deferred: 12 } });
assert.throws(() => runGate(), /productive_sources=3 productive_deferred=12 min=8/);
writeFixture({ totals: { productive: 4, productive_deferred: 4 } });
assert.match(runGate(), /SOURCE_HEALTH_OK .*productive=4 productive_deferred=4/);

writeFixture({ totals: { active_collectors: 12 } });
assert.throws(() => runGate(), /SOURCE_HEALTH_FAIL/);

writeFixture({ totals: { collector_errors: 1 } });
assert.throws(() => runGate(), /SOURCE_HEALTH_FAIL/);

writeFixture({ totals: { collector_errors: 1 } });
assert.match(runGate({
  EVENTLIVE_MAX_SOURCE_COLLECTOR_ERRORS: '10',
  EVENTLIVE_MAX_CRITICAL_SOURCE_ERRORS: '0'
}), /SOURCE_HEALTH_OK/);

writeFixture({ totals: { collector_errors: 1 }, error_streak: 2 });
assert.throws(() => runGate({
  EVENTLIVE_MAX_SOURCE_COLLECTOR_ERRORS: '10',
  EVENTLIVE_CRITICAL_SOURCE_ERROR_STREAK: '2',
  EVENTLIVE_MAX_CRITICAL_SOURCE_ERRORS: '0'
}), /persistent_critical_collector_errors=1/);

writeFixture({ totals: { collector_errors: 11 } });
assert.match(runGate({
  EVENTLIVE_MAX_SOURCE_COLLECTOR_ERRORS: '12',
  EVENTLIVE_MAX_CRITICAL_SOURCE_ERRORS: '0',
  EVENTLIVE_CRITICAL_SOURCE_ERROR_STREAK: '2',
  EVENTLIVE_CRITICAL_SOURCE_PRIORITY_MAX: '10'
}), /SOURCE_HEALTH_OK/);

// Publishing outage 2026-12-28 → 2027-01-02: this limit stopped six of the seven red runs (first 52270367314, last
// 53277151654). Nine sources dead for 4 to 91 runs filled most of the 12, so a few ordinary failures more froze the
// site, and a frozen run persists nothing, so the next one met the same wall. Count NEW failures (AGENTS.md law 8).
const limit12 = { EVENTLIVE_MAX_SOURCE_COLLECTOR_ERRORS: '12' };
const writeStreaks = (chronic, fresh, freshStreak = 2) => fs.writeFileSync(runStatePath, JSON.stringify({
  sources: Array.from({ length: chronic + fresh }, (_, index) => ({ id: `source-${index + 1}`, error_streak: index < chronic ? 4 : freshStreak }))
}), 'utf8');
writeFixture({ totals: { collector_errors: 15 } });
writeStreaks(9, 6);
assert.match(runGate(limit12), /SOURCE_HEALTH_OK .*collector_errors=15 chronic_collector_errors=9 /);
writeStreaks(3, 12);
assert.match(runGate(limit12), /SOURCE_HEALTH_OK/, 'twelve new failures are still within the limit');
// A wave of new failures is our runner or our code, and still blocks, whatever was already dead.
writeStreaks(2, 13);
assert.throws(() => runGate(limit12), /new_collector_errors=13 max=12 chronic=2 sources=source-3, .*source-15/);
// Dead sources never excuse an empty harvest: the floors on productive sources and candidates stay.
writeFixture({ totals: { collector_errors: 15, productive: 3 } });
writeStreaks(15, 0);
assert.throws(() => runGate(limit12), /productive_sources=3/);
// Without a readable run state nothing is known to be chronic, so every failure counts.
writeFixture({ totals: { collector_errors: 15 } });
fs.writeFileSync(runStatePath, '{', 'utf8');
assert.throws(() => runGate(limit12), /new_collector_errors=15 max=12 chronic=0/);
fs.rmSync(runStatePath);
assert.throws(() => runGate(limit12), /new_collector_errors=15 max=12 chronic=0/);

writeFixture({ totals: { candidates_written: 10 } });
assert.throws(() => runGate(), /SOURCE_HEALTH_FAIL/);

writeFixture();
fs.writeFileSync(growthPath, `${JSON.stringify({ current: { status: 'critical-persistence-gap', lost_published_output: true, public_delta: 0, published_new: 2 } }, null, 2)}\n`, 'utf8');
assert.throws(() => runGate(), /published output was not preserved/);

// Held rows: the site has published, so the gate passes; the marker that turns the run red appears only when a person must look.
fs.writeFileSync(growthPath, `${JSON.stringify({ current: { status: 'healthy', lost_published_output: false } }, null, 2)}\n`, 'utf8');
const marker = path.join(tmpDir, '.eventlive-cache', 'source-health-nonblocking-finding.txt');
const hold = (over) => ({ reason: 'row-refused-by-validator', errors: ["missing required field 'city'"], source_label: 'Fixture', source_rows: 40, source_rows_refused: 1,
  first_held_at: '2099-01-10T06:00:00.000Z', candidate: { id: 'candidate-x' }, ...over });
const runWithHolds = (holds) => {
  fs.writeFileSync(holdsPath, JSON.stringify({ collected_at: '2099-01-10T06:00:00.000Z', holds }), 'utf8');
  assert.match(runGate(), /SOURCE_HEALTH_OK/);
  return fs.existsSync(marker) ? fs.readFileSync(marker, 'utf8') : '';
};
assert.equal(runWithHolds([]), '');
assert.equal(runWithHolds([hold({})]), '', 'one unclear page among many is not an incident on its first day');
assert.match(runWithHolds([hold({ source_rows: 3, source_rows_refused: 3 })]), /every row of «Fixture» was refused/);
assert.equal(runWithHolds([hold({ source_rows: 1, source_rows_refused: 1 })]), '', 'a source of one row is not called broken for one row');
assert.match(runWithHolds([hold({ first_held_at: '2099-01-07T06:00:00.000Z' })]), /candidate-x is held since 2099-01-07: missing required field/);
assert.equal(runWithHolds([{ reason: 'duplicate-approval-superseded', candidate: { id: 'old' } }]), '', 'holds of the merge are not this alarm, and yesterday\'s finding is gone');

fs.rmSync(tmpDir, { recursive: true, force: true });
console.log('TEST_OK source health gate regression checks passed');
