# EventLive Source Collection Report

- collected_at: 2027-01-02T19:38:13.385Z
- dry_run: false
- time_scope: current-and-upcoming-only
- ended_collection_enabled: false
- sources_seen: 88
- sources_runnable: 48
- sources_due: 47
- sources_attempted: 47
- sources_deferred: 1
- ended_min_year: 2022
- candidates_discovered: 130
- candidates_written: 185
- ended_events_discovered: 0
- ended_events_written: 0
- ended_events_preserved: 762
- past_rows_skipped: 392

| Source | Status | Duration | Active | Ended | Past skipped | New | Refreshed | Missing latest | Snapshot | Note |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|---|
| visit-saudi-calendar | ok | 0s | 25 | 0 | 0 | 17 | 8 | 0 | data/raw/source-snapshots/visit-saudi-calendar-2027-01-02T19-38-13-385Z.json |  |
| moc-cultural-calendar | error | 73s | 0 | 0 | 0 | 0 | 0 | 0 | - | fetch failed [UND_ERR_CONNECT_TIMEOUT]; fetch failed [UND_ERR_CONNECT_TIMEOUT] |
| mos-events | error | 31s | 0 | 0 | 0 | 0 | 0 | 0 | - | fetch failed [ETIMEDOUT, ENETUNREACH]; page.goto: Timeout 30000ms exceeded. |
| experience-alula-events | ok | 1s | 3 | 0 | 1 | 1 | 2 | 0 | data/raw/source-snapshots/experience-alula-events-2027-01-02T19-38-13-385Z.html |  |
| mdlbeast-events | ok | 0s | 0 | 0 | 39 | 0 | 0 | 0 | data/raw/source-snapshots/mdlbeast-events-2027-01-02T19-38-13-385Z.html | No future date-complete candidates found by the conservative extractor. |
| monshaat-events | error | 72s | 0 | 0 | 0 | 0 | 0 | 0 | - | fetch failed [UND_ERR_CONNECT_TIMEOUT]; fetch failed [UND_ERR_CONNECT_TIMEOUT] |
| invest-saudi-events | ok | 2s | 0 | 0 | 8 | 0 | 0 | 0 | data/raw/source-snapshots/invest-saudi-events-2027-01-02T19-38-13-385Z.html | No future date-complete candidates found by the conservative extractor. |
| rfecc-whats-on | ok | 6s | 0 | 0 | 20 | 0 | 0 | 0 | data/raw/source-snapshots/rfecc-whats-on-2027-01-02T19-38-13-385Z.html | No future date-complete candidates found by the conservative extractor. |
| eye-of-riyadh-events | skipped | 0s | 0 | 0 | 0 | 0 | 0 | 0 | - | Discovery-only source unavailable in this run: HTTP 403 |
| eventbrite-saudi | ok | 2s | 19 | 0 | 0 | 3 | 16 | 2 | data/raw/source-snapshots/eventbrite-saudi-2027-01-02T19-38-13-385Z.html |  |
| tuwaiq-academy-bootcamps | error | 0s | 0 | 0 | 0 | 0 | 0 | 0 | - | HTTP 403 |
| future-skills-catalog | error | 32s | 0 | 0 | 0 | 0 | 0 | 0 | - | fetch failed [ETIMEDOUT, ENETUNREACH]; page.goto: Timeout 30000ms exceeded. |
| visit-saudi-seasons | ok | 1s | 14 | 0 | 0 | 6 | 8 | 0 | data/raw/source-snapshots/visit-saudi-seasons-2027-01-02T19-38-13-385Z.json |  |
| code-mcit-programs | error | 31s | 0 | 0 | 0 | 0 | 0 | 0 | - | fetch failed [ETIMEDOUT, ENETUNREACH]; page.goto: Timeout 30000ms exceeded. |
| misk-hub-programs | ok | 6s | 0 | 0 | 0 | 0 | 0 | 0 | data/raw/source-snapshots/misk-hub-programs-2027-01-02T19-38-13-385Z.html | Recovered via live-browser-recovery official evidence. Primary page failed: HTTP 403. No future date-complete candidates found by the conservative extractor. |
| dhahran-expo-calendar | ok | 1s | 0 | 0 | 19 | 0 | 0 | 0 | data/raw/source-snapshots/dhahran-expo-calendar-2027-01-02T19-38-13-385Z.html | No future date-complete candidates found by the conservative extractor. |
| ithra-events | ok | 1s | 26 | 0 | 235 | 24 | 2 | 0 | data/raw/source-snapshots/ithra-events-2027-01-02T19-38-13-385Z.json |  |
| sdaia-academy-programs | error | 1s | 0 | 0 | 0 | 0 | 0 | 0 | - | fetch failed [ETIMEDOUT, ENETUNREACH]; live browser recovery deferred by recent failed probe cooldown |
| misk-hub-events | error | 0s | 0 | 0 | 0 | 0 | 0 | 0 | - | HTTP 403; live browser recovery deferred by recent failed probe cooldown |
| jcci-events-center | ok | 4s | 0 | 0 | 13 | 0 | 0 | 0 | data/raw/source-snapshots/jcci-events-center-2027-01-02T19-38-13-385Z.html | No future date-complete candidates found by the conservative extractor. |
| saudi-pro-league-fixtures | error | 0s | 0 | 0 | 0 | 0 | 0 | 0 | - | fetch failed [EAI_AGAIN] |
| saudi-space-agency-events | error | 2s | 0 | 0 | 0 | 0 | 0 | 0 | - | fetch failed [UNABLE_TO_VERIFY_LEAF_SIGNATURE] |
| visit-saudi-calendar-pdf | ok | 1s | 16 | 0 | 32 | 12 | 4 | 8 | data/raw/source-snapshots/visit-saudi-calendar-pdf-2027-01-02T19-38-13-385Z.xml | Recovered via direct-pdf official evidence. |
| moc-cultural-subportals | error | 72s | 0 | 0 | 0 | 0 | 0 | 0 | - | fetch failed [UND_ERR_CONNECT_TIMEOUT]; fetch failed [UND_ERR_CONNECT_TIMEOUT] |
| discover-aseer-events | ok | 1s | 0 | 0 | 0 | 0 | 0 | 0 | data/raw/source-snapshots/discover-aseer-events-2027-01-02T19-38-13-385Z.html | Recovered via browser-probe official evidence. No future date-complete candidates found by the conservative extractor. |
| saudi-water-authority-events | error | 7s | 0 | 0 | 0 | 0 | 0 | 0 | - | HTTP 403; browser recovery encountered an access-protection page |
| sfda-events | ok | 89s | 0 | 0 | 0 | 0 | 0 | 0 | data/raw/source-snapshots/sfda-events-2027-01-02T19-38-13-385Z.html | Recovered via browser-probe official evidence. No future date-complete candidates found by the conservative extractor. |
| riyadh-city-events | ok | 10s | 0 | 0 | 0 | 0 | 0 | 0 | data/raw/source-snapshots/riyadh-city-events-2027-01-02T19-38-13-385Z.html | No future date-complete candidates found by the conservative extractor. |
| sdaia-calendar-events | error | 32s | 0 | 0 | 0 | 0 | 0 | 0 | - | fetch failed [ETIMEDOUT, ENETUNREACH]; page.goto: Timeout 30000ms exceeded. |
| makkah-chamber-events | ok | 1s | 0 | 0 | 10 | 0 | 0 | 0 | data/raw/source-snapshots/makkah-chamber-events-2027-01-02T19-38-13-385Z.html | No future date-complete candidates found by the conservative extractor. |
| scega-exhibitions-conferences | ok | 2s | 0 | 0 | 0 | 0 | 0 | 0 | data/raw/source-snapshots/scega-exhibitions-conferences-2027-01-02T19-38-13-385Z.json | No future date-complete candidates found by the conservative extractor. |
| asharqia-chamber-events | ok | 18s | 0 | 0 | 0 | 0 | 0 | 0 | data/raw/source-snapshots/asharqia-chamber-events-2027-01-02T19-38-13-385Z.html | Recovered via browser-probe official evidence. No future date-complete candidates found by the conservative extractor. |
| qassim-chamber-events | ok | 0s | 0 | 0 | 3 | 0 | 0 | 0 | data/raw/source-snapshots/qassim-chamber-events-2027-01-02T19-38-13-385Z.html | No future date-complete candidates found by the conservative extractor. |
| abha-chamber-events | ok | 7s | 0 | 0 | 0 | 0 | 0 | 0 | data/raw/source-snapshots/abha-chamber-events-2027-01-02T19-38-13-385Z.html | No future date-complete candidates found by the conservative extractor. |
| northern-borders-chamber-events | ok | 12s | 0 | 0 | 3 | 0 | 0 | 0 | data/raw/source-snapshots/northern-borders-chamber-events-2027-01-02T19-38-13-385Z.json | No future date-complete candidates found by the conservative extractor. |
| tabuk-chamber-events | ok | 2s | 0 | 0 | 2 | 0 | 0 | 0 | data/raw/source-snapshots/tabuk-chamber-events-2027-01-02T19-38-13-385Z.html | No future date-complete candidates found by the conservative extractor. |
| jazan-chamber-events | ok | 4s | 0 | 0 | 0 | 0 | 0 | 0 | data/raw/source-snapshots/jazan-chamber-events-2027-01-02T19-38-13-385Z.json | No future date-complete candidates found by the conservative extractor. |
| najran-municipality-summer-events | ok | 8s | 0 | 0 | 0 | 0 | 0 | 0 | data/raw/source-snapshots/najran-municipality-summer-events-2027-01-02T19-38-13-385Z.html | Recovered via live-browser-recovery official evidence. Primary page failed: HTTP 403. No future date-complete candidates found by the conservative extractor. |
| umm-al-qura-events | ok | 9s | 5 | 0 | 2 | 1 | 4 | 0 | data/raw/source-snapshots/umm-al-qura-events-2027-01-02T19-38-13-385Z.html |  |
| qassim-university-events | ok | 0s | 1 | 0 | 0 | 0 | 1 | 0 | data/raw/source-snapshots/qassim-university-events-2027-01-02T19-38-13-385Z.html |  |
| jouf-university-programs | ok | 14s | 0 | 0 | 0 | 0 | 0 | 0 | data/raw/source-snapshots/jouf-university-programs-2027-01-02T19-38-13-385Z.html | Recovered via live-browser-recovery official evidence. Primary page failed: fetch failed [ETIMEDOUT, ENETUNREACH]. No future date-complete candidates found by the conservative extractor. |
| madinah-chamber-events | ok | 1s | 0 | 0 | 0 | 0 | 0 | 0 | data/raw/source-snapshots/madinah-chamber-events-2027-01-02T19-38-13-385Z.json | No future date-complete candidates found by the conservative extractor. |
| madinah-architecture-festival | error | 51s | 0 | 0 | 0 | 0 | 0 | 0 | - | fetch failed [UND_ERR_CONNECT_TIMEOUT]; page.goto: Timeout 30000ms exceeded. |
| hayy-jameel-events | ok | 88s | 7 | 0 | 0 | 5 | 2 | 0 | data/raw/source-snapshots/hayy-jameel-events-2027-01-02T19-38-13-385Z.html |  |
| informa-connect-saudi-events | ok | 0s | 5 | 0 | 2 | 0 | 5 | 0 | data/raw/source-snapshots/informa-connect-saudi-events-2027-01-02T19-38-13-385Z.html |  |
| kau-events | ok | 8s | 0 | 0 | 0 | 0 | 0 | 0 | data/raw/source-snapshots/kau-events-2027-01-02T19-38-13-385Z.html | No future date-complete candidates found by the conservative extractor. |
| saudicon-events | ok | 3s | 9 | 0 | 3 | 6 | 3 | 3 | data/raw/source-snapshots/saudicon-events-2027-01-02T19-38-13-385Z.html |  |

## Rows Held By The Validator

- candidate-umm-al-qura-events-تطوير-الخدمات-والإجراءات-الأكاديمية-20270103-a70b1fe7 | since 2027-01-02T19:38:13.385Z | 1 of 2 rows of Umm Al-Qura University Events Center | missing required field 'city'; field 'city' must have minLength 1; field 'attendance_mode' value 'unknown' is outside enum

## Deferred By Adaptive Cadence

| Source | Reason | Interval | Next due |
|---|---|---:|---|
| saudi-university-events | declared-cadence | 720h | 2027-01-19T22:57:56.963Z |
