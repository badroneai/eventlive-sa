// Live-corpus expectations: records, wording and volumes that third parties
// publish and may legitimately change (AGENTS.md gate law 2). A blocking gate
// asserts OUR writer's output shape on a fixed fixture; what a particular live
// record looks like today is reported here as `<LABEL>_LIVE_CORPUS_DEBT
// (non-blocking)` and never fails the run. Same pattern as liveTest() in
// public-catalog-quality-audit.mjs (#147); extracted 2026-12-21 after the sync
// replay of run 50671653627 found the class in several more gates.
export function liveCorpusAdvisory(label) {
  const debts = [];
  function liveCheck(name, fn) {
    try {
      fn();
      return true;
    } catch (error) {
      const message = String(error?.message || error).split('\n')[0];
      debts.push({ name, message });
      console.warn(`${label}_LIVE_CORPUS_DEBT (non-blocking): ${name} - ${message}`);
      return false;
    }
  }
  return { liveCheck, debts, summary: () => `${label}_LIVE_CORPUS_DEBT_COUNT=${debts.length}` };
}
