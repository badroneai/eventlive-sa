# EventLive Harvest OS Status

- Generated at: 2026-12-25T09:50:31.243Z
- Status: NEEDS_WORK
- Operating rule: Probe before new sources; sample before full harvest; Raw collection is not publication; discovery-only never auto-publishes.

## Totals

- Sources: 88
- Candidates: 247
- Matched candidates: 211
- Auto-publish sources: 15
- Candidate-only sources: 12
- Partnership-required sources: 5
- Productive sources / attempted: 9/30
- Collector errors: 10 (chronic 7, transient 3)

## Publication Funnel

| Stage | Count |
| --- | --- |
| discovered_this_run | 99 |
| candidate_queue | 247 |
| evaluated_for_publish | 247 |
| linked_existing | 164 |
| published_new | 1 |
| blocked | 82 |
| secondary_promoted | 2 |
| secondary_still_blocked | 39 |

## Blocked Reasons

| Reason | Count |
| --- | --- |
| MCCI own detail title is not confirmed for this exact circular | 42 |
| publication gate source-evidence is not auto-publishable | 16 |
| unknown category requires review | 12 |
| possible duplicate requires review: exact-title-city-source-conflict | 4 |
| quality-legacy-pdf-needs-event-specific-evidence | 3 |
| not an attendable event: enrolment-announcement | 1 |
| linked catalog row event-قصة-بقصة was superseded by dedupe | 1 |
| linked catalog row event-ُجولة-األطفال-يف-الحِ-جر was superseded by dedupe | 1 |
| not an attendable event: open-call | 1 |
| possible duplicate already exists: event-cphi-middle-east | 1 |

## Collector Errors

| Source | Kind | Failed runs in a row | Attempted this run | Reason |
| --- | --- | --- | --- | --- |
| mos-events | chronic | 89 | yes | collector-error: fetch failed [ETIMEDOUT, ENETUNREACH]; live browser recovery deferred by recent failed probe cooldown |
| saudi-pro-league-fixtures | chronic | 69 | yes | collector-error: fetch failed [EAI_AGAIN] |
| tuwaiq-academy-bootcamps | chronic | 66 | yes | collector-error: HTTP 403 |
| moc-cultural-calendar | chronic | 21 | yes | collector-error: fetch failed [UND_ERR_CONNECT_TIMEOUT]; fetch failed [UND_ERR_CONNECT_TIMEOUT] |
| moc-cultural-subportals | chronic | 21 | yes | collector-error: fetch failed [UND_ERR_CONNECT_TIMEOUT]; fetch failed [UND_ERR_CONNECT_TIMEOUT] |
| monshaat-events | chronic | 20 | yes | collector-error: fetch failed [UND_ERR_CONNECT_TIMEOUT]; fetch failed [UND_ERR_CONNECT_TIMEOUT] |
| saudi-space-agency-events | chronic | 12 | yes | collector-error: fetch failed [UNABLE_TO_VERIFY_LEAF_SIGNATURE] |
| saudi-water-authority-events | transient | 2 | yes | HTTP 403; live browser recovery deferred by recent failed probe cooldown |
| madinah-architecture-festival | transient | 2 | yes | fetch failed [UND_ERR_CONNECT_TIMEOUT]; live browser recovery deferred by recent failed probe cooldown |
| asharqia-chamber-events | transient | 1 | yes | fetch failed [UND_ERR_CONNECT_TIMEOUT]; page.goto: Timeout 30000ms exceeded. |

| Source | Policy | Trust | Gate |
| --- | --- | --- | --- |
| National Events Center / Saudi Events | partnership_required | official | human-review |
| Visit Saudi Calendar | auto_publish | official | human-review |
| Ministry of Culture Cultural Calendar | auto_publish | official | human-review |
| Ministry of Sport Events | auto_publish | official | human-review |
| webook Explore | candidate_only | official-marketplace | duplicate-review |
| Hala Yalla | candidate_only | official-marketplace | duplicate-review |
| Experience AlUla Events | auto_publish | official | human-review |
| MDLBEAST Events | auto_publish | official | human-review |
| Monsha'at All Events | auto_publish | official | human-review |
| Invest Saudi Events | auto_publish | official | human-review |
| RFECC What's On | manual_review | venue-official | duplicate-review |
| Eye of Riyadh Events | candidate_only | aggregator | duplicate-review |
| 10times Saudi Arabia | candidate_only | aggregator | duplicate-review |
| Eventbrite Saudi Arabia | candidate_only | community | source-evidence |
| Platinumlist Jeddah Calendar | candidate_only | official-marketplace | duplicate-review |
| Tuwaiq Academy Bootcamps and Programs | auto_publish | official | human-review |
| Future Skills MCIT Catalogue | auto_publish | official | human-review |
| Riyadh Season Official | manual_review | official | extraction |
| Visit Saudi Seasons | manual_review | official | extraction |
| CODE MCIT Programs | auto_publish | official | human-review |
| Misk Hub Programs | manual_review | official | source-evidence |
| Dhahran Expo Calendar | manual_review | venue-official | duplicate-review |
| Ithra Events | auto_publish | venue-official | human-review |
| Saudi Digital Academy | manual_review | official | extraction |
| SDAIA Academy Programs | manual_review | official | extraction |
| Saudi Events App | partnership_required | official | extraction |
| Enjoy Saudi Events | auto_publish | official | human-review |
| Misk Hub Events | manual_review | official | extraction |
| Jeddah Chamber Exhibitions and Events Center | manual_review | venue-official | duplicate-review |
| Saudi Pro League Fixtures | manual_review | official | extraction |
| NEOM Newsroom Events | manual_review | official | source-evidence |
| Saudi Space Agency Events | manual_review | official | extraction |
| CST Events and News | manual_review | official | source-evidence |
| Visit Saudi Summer Calendar PDF | manual_review | official | duplicate-review |
| Qiddiya Events | manual_review | official | source-evidence |
| Sela and Saudi Entertainment Expo | manual_review | partner | source-evidence |
| Ministry of Culture Commission Calendars | manual_review | official | extraction |
| Visit AlBalad / Historic Jeddah | manual_review | official | extraction |
| Discover Aseer Events | auto_publish | official | human-review |
| Diriyah Season | manual_review | official | source-evidence |
| Riyadh International Convention and Exhibition Center | manual_review | venue-official | duplicate-review |
| Aseer Season / Asir Development Authority | manual_review | official | source-evidence |
| Jeddah Season | manual_review | official | source-evidence |
| Saudi Water Authority Events | manual_review | official | extraction |
| Saudi Universities and Technical Colleges | manual_review | official | source-evidence |
| ExpoFP and Eventseye Saudi Trade Shows | candidate_only | aggregator | duplicate-review |
| Meetup and Facebook Events Saudi Arabia | candidate_only | community | source-evidence |
| Saudi Food and Drug Authority Events | manual_review | official | extraction |
| Saudi Contractors Authority Events | manual_review | official | extraction |
| Saudi Winter Events Calendar | manual_review | official | source-evidence |
| Riyadh City Events | manual_review | official | extraction |
| Monsha'at Academy Programs | partnership_required | official | extraction |
| General Entertainment Authority Events | manual_review | official | source-evidence |
| SDAIA Calendar and Events | manual_review | official | extraction |
| Makkah Chamber Events | manual_review | official | duplicate-review |
| SCEGA ePortal Events | manual_review | official | extraction |
| Ministry of Commerce Upcoming Events | manual_review | official | source-evidence |
| Evento | candidate_only | official-marketplace | duplicate-review |
| Asharqia Chamber Events | manual_review | official | duplicate-review |
| Qassim Chamber Events | manual_review | official | duplicate-review |
| Abha Chamber Events | manual_review | official | duplicate-review |
| Baha Municipality Events | manual_review | official | extraction |
| Baha Chamber Events | manual_review | official | source-evidence |
| Jouf Chamber Events | manual_review | official | extraction |
| Northern Borders Chamber Events | manual_review | official | extraction |
| Tabuk Chamber Events | manual_review | official | extraction |
| Jazan Chamber Events | manual_review | official | duplicate-review |
| Hail Chamber Events | manual_review | official | source-evidence |
| Najran Chamber Events | manual_review | official | source-evidence |
| Platinumlist Riyadh Calendar | candidate_only | official-marketplace | duplicate-review |
| Najran Municipality Summer Events | manual_review | official | duplicate-review |
| Platinumlist Saudi City Network | candidate_only | official-marketplace | source-evidence |
| GOV.SA National Platform Events | partnership_required | official | source-evidence |
| Middle East Banking AI & Analytics Summit Official | auto_publish | official | human-review |
| Middle East Enterprise AI & Analytics Summit Official | auto_publish | official | human-review |
| Umm Al-Qura University Events Center | manual_review | official | duplicate-review |
| LEAP Official Event and Agendas | manual_review | official | extraction |
| FII 10th Edition Official Program | manual_review | official | extraction |
| Cityscape Global Official Program | partnership_required | official | source-evidence |
| Qassim University Events | manual_review | official | duplicate-review |
