# EventLive Browser Source Probe

Generated at: 2026-12-26T16:04:22.618Z

## Summary

- Sources probed this run: 8
- Fresh results available: 14
- Browser network API: 3
- Hydration payload: 0
- Rendered HTML candidates: 2
- Blocked/protected: 1
- Policy skipped: 0

## Sources

| Priority | Source | Status | HTTP | Classification | Endpoints | Event links | Date snippets | Next action |
|---:|---|---|---:|---|---:|---:|---:|---|
| 3 | moc-cultural-calendar | error | 0 | empty-or-shell | 0 | 0 | 0 | اعتبرها shell وابحث عن API أو مسار بديل قبل أي collector. |
| 4 | mos-events | error | 0 | empty-or-shell | 0 | 0 | 0 | اعتبرها shell وابحث عن API أو مسار بديل قبل أي collector. |
| 9 | monshaat-events | error | 0 | empty-or-shell | 0 | 0 | 0 | اعتبرها shell وابحث عن API أو مسار بديل قبل أي collector. |
| 11 | rfecc-whats-on | ok | 200 | browser-structured-html | 0 | 13 | 1 | اكتب extractor من JSON-LD أو structured scripts مع fallback للبطاقات. |
| 12 | eye-of-riyadh-events | ok | 200 | rendered-html-candidates | 0 | 20 | 8 | اكتب extractor مرن من DOM بعد الرندر أو حسن selector الحالي. |
| 14 | eventbrite-saudi | ok | 200 | browser-network-api | 12 | 20 | 0 | ثبت endpoint مرشحًا كجامع مباشر، ثم اكتب extractor من JSON مع اختبار انحدار. |
| 16 | tuwaiq-academy-bootcamps | ok | 200 | browser-network-api | 1 | 0 | 8 | ثبت endpoint مرشحًا كجامع مباشر، ثم اكتب extractor من JSON مع اختبار انحدار. |
| 17 | future-skills-catalog | ok | 200 | rendered-html-candidates | 0 | 20 | 0 | اكتب extractor مرن من DOM بعد الرندر أو حسن selector الحالي. |
| 30 | saudi-pro-league-fixtures | error | 0 | empty-or-shell | 0 | 0 | 0 | اعتبرها shell وابحث عن API أو مسار بديل قبل أي collector. |
| 32 | saudi-space-agency-events | ok | 405 | empty-or-shell | 0 | 0 | 0 | اعتبرها shell وابحث عن API أو مسار بديل قبل أي collector. |
| 37 | moc-cultural-subportals | error | 0 | empty-or-shell | 0 | 0 | 0 | اعتبرها shell وابحث عن API أو مسار بديل قبل أي collector. |
| 44 | saudi-water-authority-events | ok | 403 | blocked-or-protected | 0 | 0 | 0 | لا تلتف على الحماية؛ صنف المصدر partnership/API أو ابحث عن مسار رسمي. |
| 59 | asharqia-chamber-events | ok | 404 | browser-network-api | 1 | 10 | 0 | ثبت endpoint مرشحًا كجامع مباشر، ثم اكتب extractor من JSON مع اختبار انحدار. |
| 84 | madinah-architecture-festival | error | 0 | empty-or-shell | 0 | 0 | 0 | اعتبرها shell وابحث عن API أو مسار بديل قبل أي collector. |

## Endpoint Candidates

- eventbrite-saudi: GET https://cdntranscend.eventbrite.com/cm/f2747157-cf59-4ef1-8703-018defe51764/translations/en.json (200, json-like-invalid)
- eventbrite-saudi: POST https://eventbrite.pxf.io/xur/21676 (200, json-object:tps,fpc)
- eventbrite-saudi: GET https://www.eventbrite.com/api/v3/system/rokt/ (200, json-object:api_key,jurisdiction)
- eventbrite-saudi: GET https://www.eventbrite.com/api/v3/geo/place_from_request/ (200, json-object:place)
- eventbrite-saudi: POST https://www.eventbrite.com/orion/v3/identity/settings (200, json-like-invalid)
- eventbrite-saudi: GET https://cta-service-cms2.hubspot.com/web-interactives/public/v1/embed/combinedConfigs?portalId=8020908&currentUrl=https%3A%2F%2Fwww.eventbrite.com%2Fd%2Fsaudi-arabia%2Fevents%2F (200, json-object:sortedAudienceConfigs,requestedConfigs,gates)
- eventbrite-saudi: GET https://ct.pinterest.com/user/?event=pagevisit&ed=%7B%22np%22%3A%22gtm%22%2C%22gtm_version%22%3A%22legacy%22%7D&tid=2613548787240&cb=1798301119800&dep=5%2CEVENT_TAGS_ABSENT (200, json-object:aemEnabled,aemFnLnEnabled,aemPhEnabled,aemGeEnabled,aemDbEnabled,aemLocEnabled,aemExternalIdEnabled,aemProductMetadataEnabled)
- eventbrite-saudi: POST https://sl-11a463aaedf44600a99367660fd6fa70.ecs.us-east-1.on.aws/events?cee=no (200, empty)
- tuwaiq-academy-bootcamps: GET https://tuwaiq.edu.sa/api/GetInitiativePublishesShorten/12/1?category=ac41152d-f228-8af4-8406-e0cda6df6c35&type=NORMAL (200, json-like-invalid)
- asharqia-chamber-events: GET https://api-cdn.mypurecloud.ie/webdeployments/v1/deployments/bf04c4ac-89eb-4d7b-9061-14343d788e27/config.json (200, json-object:id,version,headlessMode,languages,defaultLanguage,apiEndpoint,messenger,position)

## Actionable Samples

| Source | Date snippets | Event-like links | Endpoint previews |
|---|---|---|---|
| rfecc-whats-on | at’s on? NOVEMBER December 2026 JANUARY 12 - 17 DEC ALL DAY Natural World Expo 20 - 22 DEC ALL DAY China Homelife Saudi Arabia 2026 | Skip to content -> https://rfecc.sa/whats-on/#content<br>العربية -> https://rfecc.sa/ar/whats-on/<br>العربية -> https://rfecc.sa/ar/whats-on/<br>Event Enquiry -> https://rfecc.sa/venue-enquiry/ | - |
| eye-of-riyadh-events | 16 Rajab 1448 - 26 December 2026 Sign In/Sign Up Advertise with us Sign-up for newsletter HOME NEWS EVENTS BUSIN<br>X LinkedIn Facebook Email Share Share: 25 - 27 Jan, 2027 Real Estate Future Forum Four Seasons Hotel , Riyadh / Forum The Real Est<br>e Oxford Future of Real... More Details 4 - 5 Apr, 2027 Global Proptech Summit 2027 Mandarin Oriental Al Faisaliah , Riyadh / Sum | EVENTS -> https://www.eyeofriyadh.com/events/<br>عربي -> https://www.eyeofriyadh.com/ar/events/<br>Award -> https://www.eyeofriyadh.com/events/?fcat=15<br>Ceremony -> https://www.eyeofriyadh.com/events/?fcat=21 | - |
| eventbrite-saudi | - | upgrade your browser -> https://www.eventbrite.com/support/articles/en_US/Troubleshooting/how-to-troubleshoot-internet-browser-issues<br>Eventbrite -> https://www.eventbrite.com/<br>Eventbrite -> https://www.eventbrite.com/<br>Updates -> https://www.eventbrite.com/product-updates | GET https://cdntranscend.eventbrite.com/cm/f2747157-cf59-4ef1-8703-018defe51764/translations/en.json (200, json-like-invalid): {"purpose.trackingType.Advertising.description":"Helps us and others serve ads relevant to you.","purpose.trackingType.…<br>POST https://eventbrite.pxf.io/xur/21676 (200, json-object:tps,fpc): {"tps":[{"u":"https://www.ojrq.net/p/?return=&cid=21676&tpsync=no&auth="}],"fpc":"25b0839d-0146-11f2-b4c2-8daf44652cd3"} |
| tuwaiq-academy-bootcamps | d Virtual Worlds Bootcamp","startDate":"2027-01-10T16:00:00+03:00","endDate":"2027-02-25T21:00:00+03:00","autoCloseRegistration":f<br>nStartDate":null,"registrationEndDate":"2026-12-13T12:00:00+03:00","requireProfileCompletion":true,"isMergePublish":false,"isPaid"<br>rks for Business Bootcamp","startDate":"2027-01-13T18:00:00+03:00","endDate":"2027-03-03T21:00:00+03:00","autoCloseRegistration":f | - | GET https://tuwaiq.edu.sa/api/GetInitiativePublishesShorten/12/1?category=ac41152d-f228-8af4-8406-e0cda6df6c35&ty… (200, json-like-invalid): {"pagination":{"offset":0,"limit":12,"total":213,"totalPages":18},"data":[{"id":"3c5a6325-4ed5-47cc-bcb0-724c4f20e2ee",… |
| future-skills-catalog | - | تجاوز إلى المحتوى الرئيسي -> https://futureskills.mcit.gov.sa/ar/catalogue/all?label=&field_main_tracks_target_id_verf=565&field_sub_tracks_target_i…<br>English -> https://futureskills.mcit.gov.sa/en/catalogue/all?label=&field_main_tracks_target_id_verf=565&field_sub_tracks_target_i…<br>الفعاليات -> https://www.mcit.gov.sa/ar/events<br>البرنامج المتخصص في العمل الحر -> http://futureskills.mcit.gov.sa/ar/node/20481 | - |
| asharqia-chamber-events | - | المناسبات -> https://www.chamber.org.sa/events/<br>اخبار المناسبات -> https://www.chamber.org.sa/events/events-news/<br>مواقع المناسبات -> https://www.chamber.org.sa/events/event-sites/<br>الوفود التجارية -> https://www.chamber.org.sa/events/delegations/ | GET https://api-cdn.mypurecloud.ie/webdeployments/v1/deployments/bf04c4ac-89eb-4d7b-9061-14343d788e27/config.json (200, json-object:id,version,headlessMode,languages,defaultLanguage,apiEndpoint,messenger,position): {"id":"35941ef8-d3b4-4cac-b011-f0e5bf3d7569","version":"4","headlessMode":{"enabled":false},"languages":["ar"],"default… |
