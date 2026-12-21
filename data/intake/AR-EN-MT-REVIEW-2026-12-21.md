# Arabic-to-English machine translation quality pass

Review only. No cache eviction, new translation, glossary merge, site
publication or workflow changes. The scope is every keyed AR→EN cache entry;
it is not a count of currently displayed pages or of every translation error.

Run locally with Node 24:

```sh
node scripts/ar-en-mt-quality-audit.mjs
node --test scripts/ar-en-mt-quality-audit.test.mjs
```

## Pinned baseline

- Before #159: `4c7d8ae960a34f672c27a05f14c6ca005fbaf4c5`.
- After #159: `2ea4a6f`; 13,088 total cache keys, 7,559 distinct AR→EN keys and
  sources in both versions. Eight Argos entries were reviewed and replaced
  in place by #159; all eight are out of the proposed retranslation queue.
- Current: 1,033 distinct flagged keys (158 in more than one class); 692
  mechanically confirmed Argos keys on the proposed retranslation list, 341
  candidate-only. Prior: 1,036 distinct, 164 overlaps, 699 rule-confirmed,
  337 candidate-only.

| Class | Current rule-confirmed | Current review-only | Prior rule-confirmed/review-only |
|---|---:|---:|---:|
| Event terminology | 690 | 48 | 694 / 48 |
| Explicit changed date | 11 | 358 | 12 / 358 |
| Protected names / identity | 6 | 5 | 11 / 8 |
| PDF/OCR source token only | 0 | 86 | 0 / 86 |

- **Terminology:** require a leading Arabic event label or scheduling cue and
  a matching anchored English use. 35 cases with a second plausible efficacy
  lexeme are review-only; a clinical use of *effectiveness* isn’t a defect.
  A manual spot-check of ten uniformly spaced sorted-key flags, including
  concerts, training, workshops and entertainment, confirmed the label or
  scheduling construction in all ten. This is a rule-based count, not
  a human review of all 690.
- **Dates:** normalize bidi and Arabic or Persian digits; preserve ambiguous
  numeric order. Examples: an explicit 16 January → 16 October is a mismatch;
  a bare November 2026 fragment versus 2 November is review for dropped day.
  Review breakdown: 276 order or coverage, 49 invalid target tokens, 22 no full
  target date, 11 partial date. All 11 explicit changed-date keys also had
  Arabic generated begins/ends context and were manually compared as dates;
  e.g. key prefix `132ff831` changes 2 November to 20 November. Times and
  calendars not recognized by this detector are outside the count.
- **Names:** 31 entries contain a protected prefix. The six explicit remaining
  cases are substitutions for known names, not all transliteration variants.
  Proposed exact phrases and supporting public links are in
  `ar-en-glossary-proposals-2026-12-21.json`. Never globally replace ابن/أبو/آل
  or apply a person-name alias to unrelated people.
- **OCR:** 70 يف, 6 خالل, 21 عىل; 86 distinct keys. These are possible
  source-layer faults, not automatically English defects. Validate the original
  PDF or organizer source first and do not delete already reviewed text as an
  OCR correction.

## Review procedure

`ar-en-mt-audit-ledger-2026-12-21.json` stores exact cache keys with findings
and their confidence groups but not source/translation text or author data.
The unique `proposed_prune_keys` are review targets, **not** execution input.
If approved in a subsequent patch, take a version-guarded copy, retranslate
or hand-curate only exact keys after reviewing each source and protecting
canonical names and time precision. Check the candidate replacement against
the original; keep the known-good reviewed value until a valid replacement
exists. Do not delete and rely on untested regeneration. Candidate-only rows,
LLM-reviewed rows and OCR-only rows do not enter this proposed queue.
