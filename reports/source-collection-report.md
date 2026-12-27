# EventLive Source Collection Report

- collected_at: 2026-12-27T13:06:27.493Z
- dry_run: false
- time_scope: current-and-upcoming-only
- ended_collection_enabled: false
- sources_seen: 88
- sources_runnable: 48
- sources_due: 19
- sources_attempted: 19
- sources_deferred: 29
- ended_min_year: 2022
- candidates_discovered: 96
- candidates_written: 251
- ended_events_discovered: 0
- ended_events_written: 0
- ended_events_preserved: 762
- past_rows_skipped: 261

| Source | Status | Duration | Active | Ended | Past skipped | New | Refreshed | Missing latest | Snapshot | Note |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|---|
| visit-saudi-calendar | ok | 1s | 23 | 0 | 0 | 12 | 11 | 0 | data/raw/source-snapshots/visit-saudi-calendar-2026-12-27T13-06-27-493Z.json |  |
| experience-alula-events | ok | 1s | 3 | 0 | 1 | 0 | 3 | 0 | data/raw/source-snapshots/experience-alula-events-2026-12-27T13-06-27-493Z.html |  |
| mdlbeast-events | ok | 0s | 2 | 0 | 37 | 0 | 2 | 0 | data/raw/source-snapshots/mdlbeast-events-2026-12-27T13-06-27-493Z.html |  |
| visit-saudi-seasons | ok | 0s | 15 | 0 | 0 | 4 | 11 | 0 | data/raw/source-snapshots/visit-saudi-seasons-2026-12-27T13-06-27-493Z.json |  |
| ithra-events | ok | 1s | 40 | 0 | 214 | 37 | 3 | 0 | data/raw/source-snapshots/ithra-events-2026-12-27T13-06-27-493Z.json |  |
| sdaia-academy-programs | error | 32s | 0 | 0 | 0 | 0 | 0 | 0 | - | fetch failed [ETIMEDOUT, ENETUNREACH]; page.goto: Timeout 30000ms exceeded. |
| misk-hub-events | ok | 6s | 0 | 0 | 0 | 0 | 0 | 0 | data/raw/source-snapshots/misk-hub-events-2026-12-27T13-06-27-493Z.html | Recovered via live-browser-recovery official evidence. Primary page failed: HTTP 403. No future date-complete candidates found by the conservative extractor. |
| discover-aseer-events | ok | 8s | 0 | 0 | 0 | 0 | 0 | 0 | data/raw/source-snapshots/discover-aseer-events-2026-12-27T13-06-27-493Z.html | Recovered via live-browser-recovery official evidence. Primary page failed: HTTP 404. No future date-complete candidates found by the conservative extractor. |
| sfda-events | ok | 33s | 0 | 0 | 0 | 0 | 0 | 0 | data/raw/source-snapshots/sfda-events-2026-12-27T13-06-27-493Z.html | No future date-complete candidates found by the conservative extractor. |
| riyadh-city-events | ok | 15s | 0 | 0 | 0 | 0 | 0 | 0 | data/raw/source-snapshots/riyadh-city-events-2026-12-27T13-06-27-493Z.html | No future date-complete candidates found by the conservative extractor. |
| scega-exhibitions-conferences | ok | 2s | 0 | 0 | 0 | 0 | 0 | 0 | data/raw/source-snapshots/scega-exhibitions-conferences-2026-12-27T13-06-27-493Z.json | No future date-complete candidates found by the conservative extractor. |
| asharqia-chamber-events | ok | 18s | 0 | 0 | 0 | 0 | 0 | 0 | data/raw/source-snapshots/asharqia-chamber-events-2026-12-27T13-06-27-493Z.html | Recovered via browser-probe official evidence. No future date-complete candidates found by the conservative extractor. |
| northern-borders-chamber-events | ok | 17s | 0 | 0 | 4 | 0 | 0 | 0 | data/raw/source-snapshots/northern-borders-chamber-events-2026-12-27T13-06-27-493Z.json | No future date-complete candidates found by the conservative extractor. |
| najran-municipality-summer-events | ok | 7s | 0 | 0 | 0 | 0 | 0 | 0 | data/raw/source-snapshots/najran-municipality-summer-events-2026-12-27T13-06-27-493Z.html | Recovered via live-browser-recovery official evidence. Primary page failed: HTTP 403. No future date-complete candidates found by the conservative extractor. |
| umm-al-qura-events | ok | 7s | 6 | 0 | 4 | 1 | 5 | 0 | data/raw/source-snapshots/umm-al-qura-events-2026-12-27T13-06-27-493Z.html |  |
| jouf-university-programs | ok | 5s | 0 | 0 | 1 | 0 | 0 | 0 | data/raw/source-snapshots/jouf-university-programs-2026-12-27T13-06-27-493Z.html | No future date-complete candidates found by the conservative extractor. |
| madinah-chamber-events | ok | 1s | 1 | 0 | 0 | 1 | 0 | 0 | data/raw/source-snapshots/madinah-chamber-events-2026-12-27T13-06-27-493Z.json |  |
| hayy-jameel-events | ok | 147s | 6 | 0 | 0 | 0 | 6 | 0 | data/raw/source-snapshots/hayy-jameel-events-2026-12-27T13-06-27-493Z.html |  |
| kau-events | ok | 7s | 0 | 0 | 0 | 0 | 0 | 0 | data/raw/source-snapshots/kau-events-2026-12-27T13-06-27-493Z.html | No future date-complete candidates found by the conservative extractor. |

## Rows Held By The Validator

- candidate-madinah-chamber-events-أمسيـة-الجمـال-والأزيـاء-20261228-deea1d06 | since 2026-12-25T09:21:12.258Z | 1 of 1 rows of Madinah Chamber Events | unexpected field 'madinah_chamber_detail_event_id'; unexpected field 'madinah_chamber_detail_title'

## Deferred By Adaptive Cadence

| Source | Reason | Interval | Next due |
|---|---|---:|---|
| moc-cultural-calendar | error-cooldown | 24h | 2026-12-27T16:05:40.999Z |
| mos-events | error-cooldown | 24h | 2026-12-27T16:05:40.999Z |
| monshaat-events | error-cooldown | 24h | 2026-12-27T16:05:40.999Z |
| invest-saudi-events | zero-yield-cooldown | 72h | 2026-12-28T09:21:12.258Z |
| rfecc-whats-on | zero-yield-cooldown | 24h | 2026-12-27T16:05:40.999Z |
| eye-of-riyadh-events | discovery-daily | 24h | 2026-12-27T16:05:40.999Z |
| eventbrite-saudi | discovery-daily | 24h | 2026-12-27T16:05:40.999Z |
| tuwaiq-academy-bootcamps | error-cooldown | 24h | 2026-12-27T16:05:40.999Z |
| future-skills-catalog | zero-yield-cooldown | 24h | 2026-12-27T16:05:40.999Z |
| code-mcit-programs | zero-yield-cooldown | 168h | 2026-12-27T22:57:56.963Z |
| misk-hub-programs | zero-yield-cooldown | 24h | 2026-12-27T16:05:40.999Z |
| dhahran-expo-calendar | zero-yield-cooldown | 24h | 2026-12-27T16:05:40.999Z |
| jcci-events-center | zero-yield-cooldown | 168h | 2026-12-27T22:57:56.963Z |
| saudi-pro-league-fixtures | error-cooldown | 24h | 2026-12-27T16:05:40.999Z |
| saudi-space-agency-events | error-cooldown | 24h | 2026-12-27T16:05:40.999Z |
| visit-saudi-calendar-pdf | declared-cadence | 168h | 2026-12-27T22:57:56.963Z |
| moc-cultural-subportals | error-cooldown | 24h | 2026-12-27T16:05:40.999Z |
| saudi-water-authority-events | error-cooldown | 24h | 2026-12-27T16:05:40.999Z |
| saudi-university-events | declared-cadence | 720h | 2027-01-19T22:57:56.963Z |
| sdaia-calendar-events | zero-yield-cooldown | 72h | 2026-12-28T09:21:12.258Z |
| makkah-chamber-events | zero-yield-cooldown | 168h | 2026-12-27T22:57:56.963Z |
| qassim-chamber-events | zero-yield-cooldown | 24h | 2026-12-27T16:05:40.999Z |
| abha-chamber-events | zero-yield-cooldown | 168h | 2026-12-27T22:57:56.963Z |
| tabuk-chamber-events | zero-yield-cooldown | 168h | 2026-12-27T22:57:56.963Z |
| jazan-chamber-events | zero-yield-cooldown | 24h | 2026-12-27T16:05:40.999Z |
| qassim-university-events | declared-cadence | 168h | 2026-12-27T22:57:56.963Z |
| madinah-architecture-festival | error-cooldown | 24h | 2026-12-27T16:05:40.999Z |
| informa-connect-saudi-events | declared-cadence | 168h | 2026-12-27T22:57:56.963Z |
| saudicon-events | discovery-daily | 24h | 2026-12-27T16:05:40.999Z |
