# EventLive Source Ops Report

- generated_at: 2026-12-21T09:21:15.311Z
- registry: data/source_registry.json
- candidates: data/source_candidates.json
- catalog: data/events_catalog.json
- run_state: data/source_run_state.json
- collection_basis: source_collection_report_adaptive
- collection_freshness: fresh

## Executive Summary

- Sources in registry: 88
- Runnable collector lanes: 48
- Sources due now: 13
- Sources attempted in latest collection: 13
- Sources deferred by cadence: 35
- Due-source coverage: 100%
- Scheduled runnable coverage: 100%
- Whole-registry attempted this run: 15%
- Healthy sources: 10
- Zero-yield sources: 3
- High-priority unattempted sources: 3
- Candidates: 255
- Actionable candidates: 17
- Ready for review: 17
- Ready for catalog promotion: 0
- Linked to catalog from candidates: 221
- Stale unpublished candidates: 0
- Duplicate risk: 3
- Recommendation: ابدأ بمراجعة التكرارات المحتملة قبل اعتماد أي مرشح جديد.

## Candidate Funnel

- review_status.approved-for-catalog: 221
- review_status.ready-for-review: 17
- review_status.evidence-captured: 5
- review_status.new: 12
- publication_gate.catalog-review: 221
- publication_gate.duplicate-review: 4
- publication_gate.source-evidence: 30
- discovery_quality.strong-lead: 5
- discovery_quality.watch-lead: 9

## Focus Queue

| Candidate | Source | Status | Next action |
|---|---|---|---|
| Riyadh Racing Season | Visit Saudi Calendar | ready-for-review/duplicate-review | راجع التكرار مع الكتالوج قبل أي اعتماد. |
| Palms Village in Al Ahsa | Visit Saudi Calendar | ready-for-review/duplicate-review | راجع التكرار مع الكتالوج قبل أي اعتماد. |
| Saudi Cup 2027 | Visit Saudi Calendar | ready-for-review/duplicate-review | راجع التكرار مع الكتالوج قبل أي اعتماد. |
| BLVD World at Riyadh Season | Visit Saudi Calendar | ready-for-review/duplicate-review | دليل تجميعي؛ ابن مطابقة مصدر رسمي قبل أي نشر آلي. |
| هبقة | Visit Saudi Summer Calendar PDF | ready-for-review/source-evidence | دليل اكتشاف فقط؛ لا ينشر آلياً حتى يثبت من مصدر رسمي. |
| سوق الشتاًء السعودي | Visit Saudi Summer Calendar PDF | ready-for-review/source-evidence | دليل اكتشاف فقط؛ لا ينشر آلياً حتى يثبت من مصدر رسمي. |
| شتاًء الشبيلي ُجراند مول | Visit Saudi Summer Calendar PDF | ready-for-review/source-evidence | دليل اكتشاف فقط؛ لا ينشر آلياً حتى يثبت من مصدر رسمي. |
| شتوية خليج الدانة | Visit Saudi Summer Calendar PDF | ready-for-review/source-evidence | دليل اكتشاف فقط؛ لا ينشر آلياً حتى يثبت من مصدر رسمي. |
| تجارب الطعام يف باي فرونت | Visit Saudi Summer Calendar PDF | ready-for-review/source-evidence | دليل اكتشاف فقط؛ لا ينشر آلياً حتى يثبت من مصدر رسمي. |
| عروض حية يف سولت البحر | Visit Saudi Summer Calendar PDF | ready-for-review/source-evidence | دليل اكتشاف فقط؛ لا ينشر آلياً حتى يثبت من مصدر رسمي. |

## Discovery Leads

| Candidate | Source | City | Quality | Score | Signals | Official match |
|---|---|---|---|---:|---|---|
| Smart Cities Saudi Expo | Eventbrite Saudi Arabia | Riyadh | strong-lead | 70 | saudi-location-signal, specific-venue, event-topic-fit | Smart Cities Saudi Expo (Riyadh City Events, 115) |
| 12th Middle East Banking AI & Analytics Summit 2027 | Eventbrite Saudi Arabia | Riyadh | strong-lead | 70 | saudi-location-signal, specific-venue, event-topic-fit | 12th Middle East Banking AI & Analytics Summit 2026 (Middle East Banking AI & Analytics Summit Official, 101) |
| Real Estate Excellence Award 2026 (REA 2026) | Eye of Riyadh Events | Riyadh | watch-lead | 45 | directory-source, saudi-location-signal | Real Estate Future Forum (Eye of Riyadh Official, 80) |
| World GRC Summit | Eventbrite Saudi Arabia | Riyadh | watch-lead | 50 | saudi-location-signal, event-topic-fit | World Stadiums and Arenas Summit (Riyadh City Events, 65) |
| Livestock Future Expo & Confrence 2027 | Eventbrite Saudi Arabia | Riyadh | strong-lead | 70 | saudi-location-signal, specific-venue, event-topic-fit | Saudi Makes Future AI Expo (Saudi Makes Future, 55) |
| 2nd Annual BICSI Saudi Arabia Conference and Exhibition | Eventbrite Saudi Arabia | Riyadh | strong-lead | 70 | saudi-location-signal, specific-venue, event-topic-fit | - |
| AOR – The Bridge Between Design and Approval | Eventbrite Saudi Arabia | Khobar | watch-lead | 60 | saudi-location-signal, specific-venue, event-topic-fit, non-saudi-eventbrite-domain | - |
| Family Office Investment - Riyadh, Saudi Arabia | Eventbrite Saudi Arabia | Riyadh | watch-lead | 60 | saudi-location-signal, specific-venue, event-topic-fit, non-saudi-eventbrite-domain | - |
| WMIEC Riyadh 2027 | Eventbrite Saudi Arabia | Riyadh | watch-lead | 60 | saudi-location-signal, specific-venue, event-topic-fit, non-saudi-eventbrite-domain | - |
| التعليم العالي في ماليزيا | Eventbrite Saudi Arabia | Khobar | watch-lead | 55 | saudi-location-signal, specific-venue | - |

## Source Health

| Priority | Source | Status | Extracted | Candidates | Next action |
|---:|---|---|---:|---:|---|
| 1 | National Events Center / Saudi Events | not-collected | 0 | 0 | افتح مسار شراكة أو تغذية رسمية قبل الأتمتة. |
| 2 | Visit Saudi Calendar | healthy | 22 | 15 | استمر بالمراجعة والتكرار قبل النشر. |
| 3 | Ministry of Culture Cultural Calendar | deferred | 0 | 0 | مؤجل حتى 2026-12-21T22:57:56.963Z وفق الجدولة التكيفية. |
| 4 | Ministry of Sport Events | deferred | 0 | 0 | مؤجل حتى 2026-12-21T22:57:56.963Z وفق الجدولة التكيفية. |
| 5 | webook Explore | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 6 | Hala Yalla | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 7 | Experience AlUla Events | healthy | 3 | 7 | استمر بالمراجعة والتكرار قبل النشر. |
| 8 | MDLBEAST Events | healthy | 2 | 2 | استمر بالمراجعة والتكرار قبل النشر. |
| 9 | Monsha'at All Events | deferred | 0 | 0 | مؤجل حتى 2026-12-21T22:57:56.963Z وفق الجدولة التكيفية. |
| 10 | Invest Saudi Events | deferred | 0 | 0 | مؤجل حتى 2026-12-21T22:57:56.963Z وفق الجدولة التكيفية. |
| 11 | RFECC What's On | healthy | 1 | 1 | استمر بالمراجعة والتكرار قبل النشر. |
| 12 | Eye of Riyadh Events | deferred | 0 | 1 | مؤجل حتى 2026-12-21T22:57:56.963Z وفق الجدولة التكيفية. |
| 13 | 10times Saudi Arabia | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 14 | Eventbrite Saudi Arabia | deferred | 0 | 12 | مؤجل حتى 2026-12-21T22:57:56.963Z وفق الجدولة التكيفية. |
| 15 | Platinumlist Jeddah Calendar | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 16 | Tuwaiq Academy Bootcamps and Programs | deferred | 0 | 7 | مؤجل حتى 2026-12-21T22:57:56.963Z وفق الجدولة التكيفية. |
| 17 | Future Skills MCIT Catalogue | deferred | 0 | 0 | مؤجل حتى 2026-12-21T22:57:56.963Z وفق الجدولة التكيفية. |
| 18 | Riyadh Season Official | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 19 | Visit Saudi Seasons | healthy | 14 | 10 | استمر بالمراجعة والتكرار قبل النشر. |
| 20 | CODE MCIT Programs | deferred | 0 | 0 | مؤجل حتى 2026-12-27T22:57:56.963Z وفق الجدولة التكيفية. |
| 21 | Misk Hub Programs | deferred | 0 | 9 | مؤجل حتى 2026-12-21T22:57:56.963Z وفق الجدولة التكيفية. |
| 22 | Dhahran Expo Calendar | zero-yield | 0 | 0 | No future date-complete candidates found by the conservative extractor. |
| 23 | Ithra Events | healthy | 38 | 50 | استمر بالمراجعة والتكرار قبل النشر. |
| 24 | Saudi Digital Academy | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 25 | SDAIA Academy Programs | deferred | 0 | 0 | مؤجل حتى 2026-12-23T22:57:56.963Z وفق الجدولة التكيفية. |
| 26 | Saudi Events App | not-collected | 0 | 0 | افتح مسار شراكة أو تغذية رسمية قبل الأتمتة. |
| 27 | Enjoy Saudi Events | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 28 | Misk Hub Events | deferred | 0 | 0 | مؤجل حتى 2026-12-23T22:57:56.963Z وفق الجدولة التكيفية. |
| 29 | Jeddah Chamber Exhibitions and Events Center | deferred | 0 | 0 | مؤجل حتى 2026-12-27T22:57:56.963Z وفق الجدولة التكيفية. |
| 30 | Saudi Pro League Fixtures | deferred | 0 | 0 | مؤجل حتى 2026-12-21T22:57:56.963Z وفق الجدولة التكيفية. |
| 31 | NEOM Newsroom Events | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 32 | Saudi Space Agency Events | deferred | 0 | 2 | مؤجل حتى 2026-12-21T22:57:56.963Z وفق الجدولة التكيفية. |
| 33 | CST Events and News | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 34 | Visit Saudi Summer Calendar PDF | deferred | 0 | 38 | مؤجل حتى 2026-12-27T22:57:56.963Z وفق الجدولة التكيفية. |
| 35 | Qiddiya Events | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 36 | Sela and Saudi Entertainment Expo | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 37 | Ministry of Culture Commission Calendars | deferred | 0 | 6 | مؤجل حتى 2026-12-21T22:57:56.963Z وفق الجدولة التكيفية. |
| 38 | Visit AlBalad / Historic Jeddah | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 39 | Discover Aseer Events | deferred | 0 | 1 | مؤجل حتى 2026-12-23T22:57:56.963Z وفق الجدولة التكيفية. |
| 40 | Diriyah Season | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 41 | Riyadh International Convention and Exhibition Center | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 42 | Aseer Season / Asir Development Authority | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 43 | Jeddah Season | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 44 | Saudi Water Authority Events | deferred | 0 | 2 | مؤجل حتى 2026-12-23T22:57:56.963Z وفق الجدولة التكيفية. |
| 45 | Saudi Universities and Technical Colleges | deferred | 0 | 10 | مؤجل حتى 2027-01-19T22:57:56.963Z وفق الجدولة التكيفية. |
| 46 | ExpoFP and Eventseye Saudi Trade Shows | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 47 | Meetup and Facebook Events Saudi Arabia | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 48 | Saudi Food and Drug Authority Events | deferred | 0 | 0 | مؤجل حتى 2026-12-23T22:57:56.963Z وفق الجدولة التكيفية. |
| 49 | Saudi Contractors Authority Events | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 50 | Saudi Winter Events Calendar | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 51 | Riyadh City Events | zero-yield | 0 | 5 | No future date-complete candidates found by the conservative extractor. |
| 52 | Monsha'at Academy Programs | not-collected | 0 | 0 | افتح مسار شراكة أو تغذية رسمية قبل الأتمتة. |
| 53 | General Entertainment Authority Events | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 54 | SDAIA Calendar and Events | deferred | 0 | 1 | مؤجل حتى 2026-12-21T22:57:56.963Z وفق الجدولة التكيفية. |
| 55 | Makkah Chamber Events | deferred | 0 | 0 | مؤجل حتى 2026-12-27T22:57:56.963Z وفق الجدولة التكيفية. |
| 56 | SCEGA ePortal Events | deferred | 0 | 0 | مؤجل حتى 2026-12-21T22:57:56.963Z وفق الجدولة التكيفية. |
| 57 | Ministry of Commerce Upcoming Events | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 58 | Evento | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 59 | Asharqia Chamber Events | deferred | 0 | 0 | مؤجل حتى 2026-12-21T22:57:56.963Z وفق الجدولة التكيفية. |
| 60 | Qassim Chamber Events | healthy | 1 | 1 | استمر بالمراجعة والتكرار قبل النشر. |
| 61 | Abha Chamber Events | deferred | 0 | 0 | مؤجل حتى 2026-12-27T22:57:56.963Z وفق الجدولة التكيفية. |
| 62 | Baha Municipality Events | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 63 | Baha Chamber Events | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 64 | Jouf Chamber Events | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 65 | Northern Borders Chamber Events | deferred | 0 | 0 | مؤجل حتى 2026-12-23T22:57:56.963Z وفق الجدولة التكيفية. |
| 66 | Tabuk Chamber Events | deferred | 0 | 0 | مؤجل حتى 2026-12-27T22:57:56.963Z وفق الجدولة التكيفية. |
| 67 | Jazan Chamber Events | deferred | 0 | 0 | مؤجل حتى 2026-12-21T22:57:56.963Z وفق الجدولة التكيفية. |
| 68 | Hail Chamber Events | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 69 | Najran Chamber Events | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 70 | Platinumlist Riyadh Calendar | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 71 | Najran Municipality Summer Events | deferred | 0 | 0 | مؤجل حتى 2026-12-23T22:57:56.963Z وفق الجدولة التكيفية. |
| 72 | Platinumlist Saudi City Network | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 73 | GOV.SA National Platform Events | not-collected | 0 | 0 | افتح مسار شراكة أو تغذية رسمية قبل الأتمتة. |
| 74 | Middle East Banking AI & Analytics Summit Official | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 75 | Middle East Enterprise AI & Analytics Summit Official | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 76 | Umm Al-Qura University Events Center | healthy | 2 | 46 | استمر بالمراجعة والتكرار قبل النشر. |
| 77 | LEAP Official Event and Agendas | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 78 | FII 10th Edition Official Program | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 79 | Cityscape Global Official Program | not-collected | 0 | 0 | افتح مسار شراكة أو تغذية رسمية قبل الأتمتة. |
| 80 | Qassim University Events | deferred | 0 | 1 | مؤجل حتى 2026-12-27T22:57:56.963Z وفق الجدولة التكيفية. |
| 81 | Jouf University Summer Programs | deferred | 0 | 0 | مؤجل حتى 2026-12-23T22:57:56.963Z وفق الجدولة التكيفية. |
| 82 | Money20/20 Middle East Official Agendas | not-collected | 0 | 0 | أضف جامعاً محافظاً أو تحقق من قابلية القراءة العامة. |
| 83 | Madinah Chamber Events | healthy | 2 | 2 | استمر بالمراجعة والتكرار قبل النشر. |
| 84 | Madinah International Architecture Festival | zero-yield | 0 | 0 | No future date-complete candidates found by the conservative extractor. |
| 85 | Hayy Jameel What's On | healthy | 5 | 5 | استمر بالمراجعة والتكرار قبل النشر. |
| 86 | Informa Connect Saudi Event Portfolio | deferred | 0 | 5 | مؤجل حتى 2026-12-27T22:57:56.963Z وفق الجدولة التكيفية. |
| 87 | King Abdulaziz University Events | deferred | 0 | 0 | مؤجل حتى 2026-12-23T22:57:56.963Z وفق الجدولة التكيفية. |
| 88 | Saudicon Events | deferred | 0 | 4 | مؤجل حتى 2026-12-21T22:57:56.963Z وفق الجدولة التكيفية. |
