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

## Q1 2027 official evidence and place reconciliation (applied 2026-12-23)

The review is history: `q1-2027-official-review.json` keeps the evidence of each row. After a second reading of the
official pages on 23 December, seven of its nine candidates and its six corrections were applied to the catalog. Two
candidates stay out: Jeddah Construct (its own site states two dates and two venues) and the Ithra farmers' market (no
dates). The one-time review script was removed with this step: it could only say «possible overlap» afterwards.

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
  timed appointment, or an observed-at instant.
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

## Events submitted by an organizer

A submission is a lead, not evidence. The day, hour, place and price are published only as the organizer's own public page
states them. The sender's name, address and number stay out of this repository; a poster goes in only when the sender asks for it in writing.

- `event-iso-21500-governance-workshop-2027`, received and applied 2027-01-02. The organizer's page
  (https://www.strategymission.org/workshop-attendance-form/) confirms Wednesday 6 January 2027, 14:00–15:30 Saudi time,
  online on Zoom, free, registration required. The submission gave the city «Riyadh»; the page names no place, so the event
  is online only. The page has an Arabic title only: the English name is the one the organizer wrote in the submission.
  Later the same day: the poster the organizer attached, asking for it to be published, is the event's picture
  (`dist/assets/event-images/iso-21500-governance-workshop-2027-poster.jpg`), and the themes and audience are summarised in
  our own words from the same public page.
