# EventLive Source Ops Report

- generated_at: 2026-12-27T13:23:13.196Z
- registry: data/source_registry.json
- candidates: data/source_candidates.json
- catalog: data/events_catalog.json
- run_state: data/source_run_state.json
- collection_basis: source_collection_report_adaptive
- collection_freshness: fresh

## Executive Summary

- Sources in registry: 88
- Runnable collector lanes: 48
- Sources due now: 19
- Sources attempted in latest collection: 19
- Sources deferred by cadence: 29
- Due-source coverage: 100%
- Scheduled runnable coverage: 100%
- Whole-registry attempted this run: 22%
- Healthy sources: 8
- Zero-yield sources: 10
- High-priority unattempted sources: 3
- Candidates: 251
- Actionable candidates: 20
- Ready for review: 20
- Ready for catalog promotion: 0
- Linked to catalog from candidates: 206
- Stale unpublished candidates: 0
- Duplicate risk: 3
- Recommendation: ابدأ بمراجعة التكرارات المحتملة قبل اعتماد أي مرشح جديد.

## Candidate Funnel

- review_status.approved-for-catalog: 206
- review_status.ready-for-review: 20
- review_status.new: 18
- review_status.evidence-captured: 7
- publication_gate.catalog-review: 206
- publication_gate.duplicate-review: 6
- publication_gate.source-evidence: 37
- publication_gate.secondary-verified: 2
- discovery_quality.weak-lead: 1
- discovery_quality.strong-lead: 11
- discovery_quality.watch-lead: 8

## Focus Queue

| Candidate | Source | Status | Next action |
|---|---|---|---|
| Riyadh Racing Season | Visit Saudi Calendar | ready-for-review/duplicate-review | راجع التكرار مع الكتالوج قبل أي اعتماد. |
| Palms Village in Al Ahsa | Visit Saudi Calendar | ready-for-review/duplicate-review | راجع التكرار مع الكتالوج قبل أي اعتماد. |
| Saudi Cup 2027 | Visit Saudi Calendar | ready-for-review/duplicate-review | راجع التكرار مع الكتالوج قبل أي اعتماد. |
| BLVD World at Riyadh Season | Visit Saudi Calendar | ready-for-review/duplicate-review | دليل تجميعي؛ ابن مطابقة مصدر رسمي قبل أي نشر آلي. |
| هبقة | Visit Saudi Summer Calendar PDF | ready-for-review/source-evidence | دليل اكتشاف فقط؛ لا ينشر آلياً حتى يثبت من مصدر رسمي. |
| شتاًء الشبيلي ُجراند مول | Visit Saudi Summer Calendar PDF | ready-for-review/source-evidence | دليل اكتشاف فقط؛ لا ينشر آلياً حتى يثبت من مصدر رسمي. |
| شتوية خليج الدانة | Visit Saudi Summer Calendar PDF | ready-for-review/source-evidence | دليل اكتشاف فقط؛ لا ينشر آلياً حتى يثبت من مصدر رسمي. |
| تجارب الطعام يف باي فرونت | Visit Saudi Summer Calendar PDF | ready-for-review/source-evidence | دليل اكتشاف فقط؛ لا ينشر آلياً حتى يثبت من مصدر رسمي. |
| عروض حية يف سولت البحر | Visit Saudi Summer Calendar PDF | ready-for-review/source-evidence | دليل اكتشاف فقط؛ لا ينشر آلياً حتى يثبت من مصدر رسمي. |
| المدينة العالمية | Visit Saudi Summer Calendar PDF | ready-for-review/source-evidence | دليل اكتشاف فقط؛ لا ينشر آلياً حتى يثبت من مصدر رسمي. |

## Discovery Leads

| Candidate | Source | City | Quality | Score | Signals | Official match |
|---|---|---|---|---:|---|---|
| Smart Cities Saudi Expo | Eventbrite Saudi Arabia | Riyadh | strong-lead | 70 | saudi-location-signal, specific-venue, event-topic-fit | Smart Cities Saudi Expo (Riyadh City Events, 115) |
| 12th Middle East Banking AI & Analytics Summit 2027 | Eventbrite Saudi Arabia | Riyadh | strong-lead | 70 | saudi-location-signal, specific-venue, event-topic-fit | 12th Middle East Banking AI & Analytics Summit 2026 (Middle East Banking AI & Analytics Summit Official, 101) |
| 12th Middle East Banking AI & Analytics Summit 2027 | Eventbrite Saudi Arabia | Riyadh | strong-lead | 70 | saudi-location-signal, specific-venue, event-topic-fit | 12th Middle East Banking AI & Analytics Summit 2026 (Middle East Banking AI & Analytics Summit Official, 101) |
| Real Estate Excellence Award 2026 (REA 2026) | Eye of Riyadh Events | Riyadh | watch-lead | 45 | directory-source, saudi-location-signal | Real Estate Future Forum (Eye of Riyadh Official, 80) |
| Global Infrastructure Expo | Eventbrite Saudi Arabia | Riyadh | strong-lead | 70 | saudi-location-signal, specific-venue, event-topic-fit | Global Infrastructure Expo | Saudi Water Authority (Saudi Water Authority Events, 75) |
| AERO Middle East x Sand & Fun 2027 | Saudicon Events | Saudi Arabia | - | 0 | - | General Aviation Airshow — AERO Middle East x Sand & Fun (Riyadh City Events, 63) |
| 2027年中东通用航空展暨沙漠欢乐节（AERO Middle East x Sand & Fun 2027） | Saudicon Events | Saudi Arabia | - | 0 | - | General Aviation Airshow — AERO Middle East x Sand & Fun (Riyadh City Events, 63) |
| التعليم العالي في ماليزيا | Eventbrite Saudi Arabia | Riyadh | strong-lead | 70 | saudi-location-signal, specific-venue, event-topic-fit | - |
| Saudi International Marine Exhibition (SIMEC) 6th Edition 2027 | Eventbrite Saudi Arabia | Riyadh | strong-lead | 70 | saudi-location-signal, specific-venue, event-topic-fit | - |
| 2nd Annual BICSI Saudi Arabia Conference and Exhibition | Eventbrite Saudi Arabia | Riyadh | strong-lead | 70 | saudi-location-signal, specific-venue, event-topic-fit | - |

## Source Health

| Priority | Source | Status | Extracted | Candidates | Next action |
|---:|---|---|---:|---:|---|
| 1 | National Events Center / Saudi Events | not-collected | 0 | 0 | افتح مسار شراكة أو تغذية رسمية قبل الأتمتة. |
| 2 | Visit Saudi Calendar | healthy | 23 | 15 | استمر بالمراجعة والتكرار قبل النشر. |
| 3 | Ministry of Culture Cultural Calendar | deferred | 0 | 0 | مؤجل حتى 2026-12-27T16:05:40.999Z وفق الجدولة التكيفية. |
| 4 | Ministry of Sport Events | deferred | 0 | 0 | مؤجل حتى 2026-12-27T16:05:40.999Z وفق الجدولة التكيفية. |
| 5 | webook Explore | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 6 | Hala Yalla | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 7 | Experience AlUla Events | healthy | 3 | 7 | استمر بالمراجعة والتكرار قبل النشر. |
| 8 | MDLBEAST Events | healthy | 2 | 2 | استمر بالمراجعة والتكرار قبل النشر. |
| 9 | Monsha'at All Events | deferred | 0 | 0 | مؤجل حتى 2026-12-27T16:05:40.999Z وفق الجدولة التكيفية. |
| 10 | Invest Saudi Events | deferred | 0 | 0 | مؤجل حتى 2026-12-28T09:21:12.258Z وفق الجدولة التكيفية. |
| 11 | RFECC What's On | deferred | 0 | 0 | مؤجل حتى 2026-12-27T16:05:40.999Z وفق الجدولة التكيفية. |
| 12 | Eye of Riyadh Events | deferred | 0 | 1 | مؤجل حتى 2026-12-27T16:05:40.999Z وفق الجدولة التكيفية. |
| 13 | 10times Saudi Arabia | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 14 | Eventbrite Saudi Arabia | deferred | 0 | 18 | مؤجل حتى 2026-12-27T16:05:40.999Z وفق الجدولة التكيفية. |
| 15 | Platinumlist Jeddah Calendar | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 16 | Tuwaiq Academy Bootcamps and Programs | deferred | 0 | 6 | مؤجل حتى 2026-12-27T16:05:40.999Z وفق الجدولة التكيفية. |
| 17 | Future Skills MCIT Catalogue | deferred | 0 | 0 | مؤجل حتى 2026-12-27T16:05:40.999Z وفق الجدولة التكيفية. |
| 18 | Riyadh Season Official | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 19 | Visit Saudi Seasons | healthy | 15 | 11 | استمر بالمراجعة والتكرار قبل النشر. |
| 20 | CODE MCIT Programs | deferred | 0 | 0 | مؤجل حتى 2026-12-27T22:57:56.963Z وفق الجدولة التكيفية. |
| 21 | Misk Hub Programs | deferred | 0 | 8 | مؤجل حتى 2026-12-27T16:05:40.999Z وفق الجدولة التكيفية. |
| 22 | Dhahran Expo Calendar | deferred | 0 | 0 | مؤجل حتى 2026-12-27T16:05:40.999Z وفق الجدولة التكيفية. |
| 23 | Ithra Events | healthy | 40 | 45 | استمر بالمراجعة والتكرار قبل النشر. |
| 24 | Saudi Digital Academy | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 25 | SDAIA Academy Programs | collection-error | 0 | 0 | fetch failed [ETIMEDOUT, ENETUNREACH]; page.goto: Timeout 30000ms exceeded. |
| 26 | Saudi Events App | not-collected | 0 | 0 | افتح مسار شراكة أو تغذية رسمية قبل الأتمتة. |
| 27 | Enjoy Saudi Events | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 28 | Misk Hub Events | zero-yield | 0 | 0 | Recovered via live-browser-recovery official evidence. Primary page failed: HTTP 403. No future date-complete candidates found by the conservative extractor. |
| 29 | Jeddah Chamber Exhibitions and Events Center | deferred | 0 | 0 | مؤجل حتى 2026-12-27T22:57:56.963Z وفق الجدولة التكيفية. |
| 30 | Saudi Pro League Fixtures | deferred | 0 | 0 | مؤجل حتى 2026-12-27T16:05:40.999Z وفق الجدولة التكيفية. |
| 31 | NEOM Newsroom Events | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 32 | Saudi Space Agency Events | deferred | 0 | 2 | مؤجل حتى 2026-12-27T16:05:40.999Z وفق الجدولة التكيفية. |
| 33 | CST Events and News | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 34 | Visit Saudi Summer Calendar PDF | deferred | 0 | 35 | مؤجل حتى 2026-12-27T22:57:56.963Z وفق الجدولة التكيفية. |
| 35 | Qiddiya Events | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 36 | Sela and Saudi Entertainment Expo | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 37 | Ministry of Culture Commission Calendars | deferred | 0 | 6 | مؤجل حتى 2026-12-27T16:05:40.999Z وفق الجدولة التكيفية. |
| 38 | Visit AlBalad / Historic Jeddah | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 39 | Discover Aseer Events | zero-yield | 0 | 1 | Recovered via live-browser-recovery official evidence. Primary page failed: HTTP 404. No future date-complete candidates found by the conservative extractor. |
| 40 | Diriyah Season | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 41 | Riyadh International Convention and Exhibition Center | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 42 | Aseer Season / Asir Development Authority | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 43 | Jeddah Season | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 44 | Saudi Water Authority Events | deferred | 0 | 2 | مؤجل حتى 2026-12-27T16:05:40.999Z وفق الجدولة التكيفية. |
| 45 | Saudi Universities and Technical Colleges | deferred | 0 | 10 | مؤجل حتى 2027-01-19T22:57:56.963Z وفق الجدولة التكيفية. |
| 46 | ExpoFP and Eventseye Saudi Trade Shows | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 47 | Meetup and Facebook Events Saudi Arabia | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 48 | Saudi Food and Drug Authority Events | zero-yield | 0 | 0 | No future date-complete candidates found by the conservative extractor. |
| 49 | Saudi Contractors Authority Events | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 50 | Saudi Winter Events Calendar | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 51 | Riyadh City Events | zero-yield | 0 | 2 | No future date-complete candidates found by the conservative extractor. |
| 52 | Monsha'at Academy Programs | not-collected | 0 | 0 | افتح مسار شراكة أو تغذية رسمية قبل الأتمتة. |
| 53 | General Entertainment Authority Events | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 54 | SDAIA Calendar and Events | deferred | 0 | 1 | مؤجل حتى 2026-12-28T09:21:12.258Z وفق الجدولة التكيفية. |
| 55 | Makkah Chamber Events | deferred | 0 | 0 | مؤجل حتى 2026-12-27T22:57:56.963Z وفق الجدولة التكيفية. |
| 56 | SCEGA ePortal Events | zero-yield | 0 | 0 | No future date-complete candidates found by the conservative extractor. |
| 57 | Ministry of Commerce Upcoming Events | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 58 | Evento | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 59 | Asharqia Chamber Events | zero-yield | 0 | 0 | Recovered via browser-probe official evidence. No future date-complete candidates found by the conservative extractor. |
| 60 | Qassim Chamber Events | deferred | 0 | 0 | مؤجل حتى 2026-12-27T16:05:40.999Z وفق الجدولة التكيفية. |
| 61 | Abha Chamber Events | deferred | 0 | 0 | مؤجل حتى 2026-12-27T22:57:56.963Z وفق الجدولة التكيفية. |
| 62 | Baha Municipality Events | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 63 | Baha Chamber Events | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 64 | Jouf Chamber Events | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 65 | Northern Borders Chamber Events | zero-yield | 0 | 0 | No future date-complete candidates found by the conservative extractor. |
| 66 | Tabuk Chamber Events | deferred | 0 | 0 | مؤجل حتى 2026-12-27T22:57:56.963Z وفق الجدولة التكيفية. |
| 67 | Jazan Chamber Events | deferred | 0 | 0 | مؤجل حتى 2026-12-27T16:05:40.999Z وفق الجدولة التكيفية. |
| 68 | Hail Chamber Events | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 69 | Najran Chamber Events | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 70 | Platinumlist Riyadh Calendar | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 71 | Najran Municipality Summer Events | zero-yield | 0 | 0 | Recovered via live-browser-recovery official evidence. Primary page failed: HTTP 403. No future date-complete candidates found by the conservative extractor. |
| 72 | Platinumlist Saudi City Network | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 73 | GOV.SA National Platform Events | not-collected | 0 | 0 | افتح مسار شراكة أو تغذية رسمية قبل الأتمتة. |
| 74 | Middle East Banking AI & Analytics Summit Official | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 75 | Middle East Enterprise AI & Analytics Summit Official | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 76 | Umm Al-Qura University Events Center | healthy | 6 | 49 | استمر بالمراجعة والتكرار قبل النشر. |
| 77 | LEAP Official Event and Agendas | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 78 | FII 10th Edition Official Program | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 79 | Cityscape Global Official Program | not-collected | 0 | 0 | افتح مسار شراكة أو تغذية رسمية قبل الأتمتة. |
| 80 | Qassim University Events | deferred | 0 | 1 | مؤجل حتى 2026-12-27T22:57:56.963Z وفق الجدولة التكيفية. |
| 81 | Jouf University Summer Programs | zero-yield | 0 | 0 | No future date-complete candidates found by the conservative extractor. |
| 82 | Money20/20 Middle East Official Agendas | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 83 | Madinah Chamber Events | healthy | 1 | 0 | استمر بالمراجعة والتكرار قبل النشر. |
| 84 | Madinah International Architecture Festival | deferred | 0 | 0 | مؤجل حتى 2026-12-27T16:05:40.999Z وفق الجدولة التكيفية. |
| 85 | Hayy Jameel What's On | healthy | 6 | 6 | استمر بالمراجعة والتكرار قبل النشر. |
| 86 | Informa Connect Saudi Event Portfolio | deferred | 0 | 5 | مؤجل حتى 2026-12-27T22:57:56.963Z وفق الجدولة التكيفية. |
| 87 | King Abdulaziz University Events | zero-yield | 0 | 0 | No future date-complete candidates found by the conservative extractor. |
| 88 | Saudicon Events | deferred | 0 | 6 | مؤجل حتى 2026-12-27T16:05:40.999Z وفق الجدولة التكيفية. |
