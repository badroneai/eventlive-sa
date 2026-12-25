# EventLive Source Collection Report

- collected_at: 2026-12-25T09:21:12.258Z
- dry_run: false
- time_scope: current-and-upcoming-only
- ended_collection_enabled: false
- sources_seen: 88
- sources_runnable: 48
- sources_due: 30
- sources_attempted: 30
- sources_deferred: 18
- ended_min_year: 2022
- candidates_discovered: 99
- candidates_written: 247
- ended_events_discovered: 0
- ended_events_written: 0
- ended_events_preserved: 762
- past_rows_skipped: 331

| Source | Status | Duration | Active | Ended | Past skipped | New | Refreshed | Missing latest | Snapshot | Note |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|---|
| visit-saudi-calendar | ok | 2s | 23 | 0 | 0 | 12 | 11 | 0 | data/raw/source-snapshots/visit-saudi-calendar-2026-12-25T09-21-12-258Z.json |  |
| moc-cultural-calendar | error | 43s | 0 | 0 | 0 | 0 | 0 | 0 | - | fetch failed [UND_ERR_CONNECT_TIMEOUT]; fetch failed [UND_ERR_CONNECT_TIMEOUT] |
| mos-events | error | 1s | 0 | 0 | 0 | 0 | 0 | 0 | - | fetch failed [ETIMEDOUT, ENETUNREACH]; live browser recovery deferred by recent failed probe cooldown |
| experience-alula-events | ok | 1s | 3 | 0 | 1 | 0 | 3 | 0 | data/raw/source-snapshots/experience-alula-events-2026-12-25T09-21-12-258Z.html |  |
| mdlbeast-events | ok | 0s | 2 | 0 | 37 | 1 | 1 | 0 | data/raw/source-snapshots/mdlbeast-events-2026-12-25T09-21-12-258Z.html |  |
| monshaat-events | error | 42s | 0 | 0 | 0 | 0 | 0 | 0 | - | fetch failed [UND_ERR_CONNECT_TIMEOUT]; fetch failed [UND_ERR_CONNECT_TIMEOUT] |
| invest-saudi-events | ok | 1s | 0 | 0 | 8 | 0 | 0 | 0 | data/raw/source-snapshots/invest-saudi-events-2026-12-25T09-21-12-258Z.html | No future date-complete candidates found by the conservative extractor. |
| rfecc-whats-on | ok | 14s | 0 | 0 | 20 | 0 | 0 | 0 | data/raw/source-snapshots/rfecc-whats-on-2026-12-25T09-21-12-258Z.html | No future date-complete candidates found by the conservative extractor. |
| eye-of-riyadh-events | skipped | 0s | 0 | 0 | 0 | 0 | 0 | 0 | - | Discovery-only source unavailable in this run: HTTP 403 |
| eventbrite-saudi | skipped | 0s | 0 | 0 | 0 | 0 | 0 | 0 | - | Discovery-only source unavailable in this run: HTTP 405 |
| tuwaiq-academy-bootcamps | error | 0s | 0 | 0 | 0 | 0 | 0 | 0 | - | HTTP 403 |
| future-skills-catalog | ok | 23s | 0 | 0 | 12 | 0 | 0 | 0 | data/raw/source-snapshots/future-skills-catalog-2026-12-25T09-21-12-258Z.html | No future date-complete candidates found by the conservative extractor. |
| visit-saudi-seasons | ok | 0s | 15 | 0 | 0 | 5 | 10 | 0 | data/raw/source-snapshots/visit-saudi-seasons-2026-12-25T09-21-12-258Z.json |  |
| misk-hub-programs | ok | 6s | 0 | 0 | 0 | 0 | 0 | 0 | data/raw/source-snapshots/misk-hub-programs-2026-12-25T09-21-12-258Z.html | Recovered via live-browser-recovery official evidence. Primary page failed: HTTP 403. No future date-complete candidates found by the conservative extractor. |
| dhahran-expo-calendar | ok | 1s | 0 | 0 | 19 | 0 | 0 | 0 | data/raw/source-snapshots/dhahran-expo-calendar-2026-12-25T09-21-12-258Z.html | No future date-complete candidates found by the conservative extractor. |
| ithra-events | ok | 1s | 41 | 0 | 210 | 34 | 7 | 0 | data/raw/source-snapshots/ithra-events-2026-12-25T09-21-12-258Z.json |  |
| saudi-pro-league-fixtures | error | 20s | 0 | 0 | 0 | 0 | 0 | 0 | - | fetch failed [EAI_AGAIN] |
| saudi-space-agency-events | error | 1s | 0 | 0 | 0 | 0 | 0 | 0 | - | fetch failed [UNABLE_TO_VERIFY_LEAF_SIGNATURE] |
| moc-cultural-subportals | error | 42s | 0 | 0 | 0 | 0 | 0 | 0 | - | fetch failed [UND_ERR_CONNECT_TIMEOUT]; fetch failed [UND_ERR_CONNECT_TIMEOUT] |
| saudi-water-authority-events | error | 1s | 0 | 0 | 0 | 0 | 0 | 0 | - | HTTP 403; live browser recovery deferred by recent failed probe cooldown |
| riyadh-city-events | ok | 10s | 0 | 0 | 0 | 0 | 0 | 0 | data/raw/source-snapshots/riyadh-city-events-2026-12-25T09-21-12-258Z.html | No future date-complete candidates found by the conservative extractor. |
| sdaia-calendar-events | ok | 39s | 0 | 0 | 0 | 0 | 0 | 0 | data/raw/source-snapshots/sdaia-calendar-events-2026-12-25T09-21-12-258Z.html | No future date-complete candidates found by the conservative extractor. |
| asharqia-chamber-events | error | 51s | 0 | 0 | 0 | 0 | 0 | 0 | - | fetch failed [UND_ERR_CONNECT_TIMEOUT]; page.goto: Timeout 30000ms exceeded. |
| qassim-chamber-events | ok | 0s | 0 | 0 | 3 | 0 | 0 | 0 | data/raw/source-snapshots/qassim-chamber-events-2026-12-25T09-21-12-258Z.html | No future date-complete candidates found by the conservative extractor. |
| jazan-chamber-events | ok | 2s | 0 | 0 | 10 | 0 | 0 | 0 | data/raw/source-snapshots/jazan-chamber-events-2026-12-25T09-21-12-258Z.json | No future date-complete candidates found by the conservative extractor. |
| umm-al-qura-events | ok | 7s | 5 | 0 | 5 | 0 | 5 | 0 | data/raw/source-snapshots/umm-al-qura-events-2026-12-25T09-21-12-258Z.html |  |
| madinah-chamber-events | ok | 1s | 1 | 0 | 0 | 1 | 0 | 0 | data/raw/source-snapshots/madinah-chamber-events-2026-12-25T09-21-12-258Z.json |  |
| madinah-architecture-festival | error | 21s | 0 | 0 | 0 | 0 | 0 | 0 | - | fetch failed [UND_ERR_CONNECT_TIMEOUT]; live browser recovery deferred by recent failed probe cooldown |
| hayy-jameel-events | ok | 174s | 6 | 0 | 0 | 0 | 6 | 0 | data/raw/source-snapshots/hayy-jameel-events-2026-12-25T09-21-12-258Z.html |  |
| saudicon-events | ok | 3s | 3 | 0 | 6 | 3 | 0 | 4 | data/raw/source-snapshots/saudicon-events-2026-12-25T09-21-12-258Z.html |  |

## Rows Held By The Validator

- candidate-madinah-chamber-events-أمسيـة-الجمـال-والأزيـاء-20261228-deea1d06 | since 2026-12-25T09:21:12.258Z | 1 of 1 rows of Madinah Chamber Events | unexpected field 'madinah_chamber_detail_event_id'; unexpected field 'madinah_chamber_detail_title'

## Deferred By Adaptive Cadence

| Source | Reason | Interval | Next due |
|---|---|---:|---|
| code-mcit-programs | zero-yield-cooldown | 168h | 2026-12-27T22:57:56.963Z |
| sdaia-academy-programs | zero-yield-cooldown | 72h | 2026-12-27T01:43:07.127Z |
| misk-hub-events | zero-yield-cooldown | 72h | 2026-12-27T01:43:07.127Z |
| jcci-events-center | zero-yield-cooldown | 168h | 2026-12-27T22:57:56.963Z |
| visit-saudi-calendar-pdf | declared-cadence | 168h | 2026-12-27T22:57:56.963Z |
| discover-aseer-events | zero-yield-cooldown | 72h | 2026-12-27T01:43:07.127Z |
| saudi-university-events | declared-cadence | 720h | 2027-01-19T22:57:56.963Z |
| sfda-events | zero-yield-cooldown | 72h | 2026-12-27T01:43:07.127Z |
| makkah-chamber-events | zero-yield-cooldown | 168h | 2026-12-27T22:57:56.963Z |
| scega-exhibitions-conferences | zero-yield-cooldown | 72h | 2026-12-27T01:43:07.127Z |
| abha-chamber-events | zero-yield-cooldown | 168h | 2026-12-27T22:57:56.963Z |
| northern-borders-chamber-events | zero-yield-cooldown | 72h | 2026-12-27T01:43:07.127Z |
| tabuk-chamber-events | zero-yield-cooldown | 168h | 2026-12-27T22:57:56.963Z |
| najran-municipality-summer-events | zero-yield-cooldown | 72h | 2026-12-27T01:43:07.127Z |
| qassim-university-events | declared-cadence | 168h | 2026-12-27T22:57:56.963Z |
| jouf-university-programs | zero-yield-cooldown | 72h | 2026-12-27T01:43:07.127Z |
| informa-connect-saudi-events | declared-cadence | 168h | 2026-12-27T22:57:56.963Z |
| kau-events | zero-yield-cooldown | 72h | 2026-12-27T01:43:07.127Z |
