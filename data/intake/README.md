# EventLive Intake Contract

Use this folder for manual concierge operations.

## Approved files
- `event-program-template.csv`
  - Intake sheet used to collect program metadata plus one row per session.
- `baseline-program.example.csv`
  - Baseline intake example before organizer changes.
- `updated-program.example.csv`
  - Updated intake example after organizer changes.
- `normalized-program.template.json`
  - Canonical normalized JSON shape expected by validation and build scripts.
- `current-program.example.json`
  - Full operational example of a ready-to-validate program document.
- `current-program.updated.example.json`
  - Example of a later approved update for the same program.

## Working convention
1. Copy `event-program-template.csv` and fill one row per session.
2. Keep program-level metadata consistent across all rows.
3. Normalize the approved rows into `current-program.json`.
4. Use `current-program.example.json` and `current-program.updated.example.json` as reference versions.
5. Normalize intake CSV into `current-program.json` with:
   - `npm run normalize`
6. Run validation with:
   - `EVENTLIVE_SOURCE_FILE=data/intake/current-program.json npm run validate`
7. Build preview with:
   - `npm run preview`
8. Compare with the approved baseline using:
   - `npm run diff`
9. Publish with:
   - `npm run publish`
10. Archive superseded approved release with:
   - `npm run archive`

## Naming notes
- `*.template.*`
  - Input contract and normalization shape.
- `*.example.*`
  - Committed reference examples only.
- `current-program.json`
  - Active working candidate for the team. This file is operational, not a demo artifact.

## Q1 2027 official evidence and place reconciliation (review only)

Run from repository root with Node 24:

    node scripts/q1-official-intake-review.mjs
    node --test scripts/q1-official-intake-review.test.mjs

The preview is a local, read-only entry point: it binds each correction to the
current catalog ID, city, source, and date range. It does not emit candidate
records usable by auto-publish and has no apply mode. Review the official
evidence URL for each row before making any production data change.

- 28 evidence rows: nine bounded event candidates, six programme/venue records
  (not attendance sessions), twelve holds, and one exact existing-record
  correction (the AlUla Ibn Battuta tour mislabelled as Jeddah). A candidate is not a proven new public start.
- Five further exact existing event IDs with proposed calendar/display corrections.
  Hegra's 32 sessions are kept; the proposed display duration is 90 minutes.
  Programme date envelopes must not be confused with timed occurrences or ICS.
- 28 heritage proposals: 15 exact matches, one probable match, eight distinct
  entities, four holds. Related IDs do not assert duplicate identity. One
  proposal corrects Hima's UNESCO link on its exact existing identifier.
- A date-only range describes its calendar, not midnight, opening hours, a
  timed appointment, or an observed-at instant. No addition or publication is
  performed; the difference in public starts is zero in this package.
- For the two confirmed next editions, the previous catalog ID is a relation,
  not an update to the old record. Cityscape Global is a postponement of the
  same edition, not a third record.

Exact title or explicitly recorded alias plus overlapping dates checks all
cities. Cross-city hits block a new candidate, not confirm sameness or merge
records. The unrelated Makkah Ibn Battuta talk is not the AlUla tour. A separate
children's tour in AlUla is held on its existing ID: the organizer lists
19 December–30 January (Saturday 16:00 Arabic or 17:00 English); the catalog
ends 27 March. Both exact legacy IDs resolve to under-review, noindex pages
in Arabic and English; this review must not lift either hold. The Riyadh Marathon race day is confirmed, but its race venue is
not; the iktva row has neither dates nor venue confirmed in the source read.

The existing agent-lead intake path and its independent evidence and explicit
timestamp gates have not changed. The orphan attendance indicator and weekend
page are outside this package.
