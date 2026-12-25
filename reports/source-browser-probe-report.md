# EventLive Browser Source Probe

Generated at: 2026-12-25T09:18:09.910Z

## Summary

- Sources probed this run: 8
- Fresh results available: 13
- Browser network API: 1
- Hydration payload: 0
- Rendered HTML candidates: 1
- Blocked/protected: 1
- Policy skipped: 0

## Sources

| Priority | Source | Status | HTTP | Classification | Endpoints | Event links | Date snippets | Next action |
|---:|---|---|---:|---|---:|---:|---:|---|
| 3 | moc-cultural-calendar | error | 0 | empty-or-shell | 0 | 0 | 0 | اعتبرها shell وابحث عن API أو مسار بديل قبل أي collector. |
| 4 | mos-events | error | 0 | empty-or-shell | 0 | 0 | 0 | اعتبرها shell وابحث عن API أو مسار بديل قبل أي collector. |
| 9 | monshaat-events | error | 0 | empty-or-shell | 0 | 0 | 0 | اعتبرها shell وابحث عن API أو مسار بديل قبل أي collector. |
| 10 | invest-saudi-events | ok | 200 | rendered-text-review | 0 | 0 | 0 | راجع الصفحة يدويًا وحدد هل هي مصدر أدلة أم صفحة تعريفية فقط. |
| 11 | rfecc-whats-on | ok | 200 | browser-structured-html | 0 | 13 | 1 | اكتب extractor من JSON-LD أو structured scripts مع fallback للبطاقات. |
| 12 | eye-of-riyadh-events | ok | 200 | rendered-html-candidates | 0 | 20 | 8 | اكتب extractor مرن من DOM بعد الرندر أو حسن selector الحالي. |
| 14 | eventbrite-saudi | ok | 405 | rendered-text-review | 0 | 0 | 0 | راجع الصفحة يدويًا وحدد هل هي مصدر أدلة أم صفحة تعريفية فقط. |
| 16 | tuwaiq-academy-bootcamps | ok | 200 | browser-network-api | 1 | 0 | 8 | ثبت endpoint مرشحًا كجامع مباشر، ثم اكتب extractor من JSON مع اختبار انحدار. |
| 30 | saudi-pro-league-fixtures | error | 0 | empty-or-shell | 0 | 0 | 0 | اعتبرها shell وابحث عن API أو مسار بديل قبل أي collector. |
| 32 | saudi-space-agency-events | ok | 405 | empty-or-shell | 0 | 0 | 0 | اعتبرها shell وابحث عن API أو مسار بديل قبل أي collector. |
| 37 | moc-cultural-subportals | error | 0 | empty-or-shell | 0 | 0 | 0 | اعتبرها shell وابحث عن API أو مسار بديل قبل أي collector. |
| 44 | saudi-water-authority-events | ok | 403 | blocked-or-protected | 0 | 0 | 0 | لا تلتف على الحماية؛ صنف المصدر partnership/API أو ابحث عن مسار رسمي. |
| 84 | madinah-architecture-festival | error | 0 | empty-or-shell | 0 | 0 | 0 | اعتبرها shell وابحث عن API أو مسار بديل قبل أي collector. |

## Endpoint Candidates

- tuwaiq-academy-bootcamps: GET https://tuwaiq.edu.sa/api/GetInitiativePublishesShorten/12/1?category=ac41152d-f228-8af4-8406-e0cda6df6c35&type=NORMAL (200, json-like-invalid)

## Actionable Samples

| Source | Date snippets | Event-like links | Endpoint previews |
|---|---|---|---|
| rfecc-whats-on | at’s on? NOVEMBER December 2026 JANUARY 12 - 17 DEC ALL DAY Natural World Expo 20 - 22 DEC ALL DAY China Homelife Saudi Arabia 2026 | Skip to content -> https://rfecc.sa/whats-on/#content<br>العربية -> https://rfecc.sa/ar/whats-on/<br>العربية -> https://rfecc.sa/ar/whats-on/<br>Event Enquiry -> https://rfecc.sa/venue-enquiry/ | - |
| eye-of-riyadh-events | 15 Rajab 1448 - 25 December 2026 Sign In/Sign Up Advertise with us Sign-up for newsletter HOME NEWS EVENTS BUSIN<br>X LinkedIn Facebook Email Share Share: 25 - 27 Jan, 2027 Real Estate Future Forum Four Seasons Hotel , Riyadh / Forum The Real Est<br>e Oxford Future of Real... More Details 4 - 5 Apr, 2027 Global Proptech Summit 2027 Mandarin Oriental Al Faisaliah , Riyadh / Sum | EVENTS -> https://www.eyeofriyadh.com/events/<br>عربي -> https://www.eyeofriyadh.com/ar/events/<br>Award -> https://www.eyeofriyadh.com/events/?fcat=15<br>Ceremony -> https://www.eyeofriyadh.com/events/?fcat=21 | - |
| tuwaiq-academy-bootcamps | d Virtual Worlds Bootcamp","startDate":"2027-01-10T16:00:00+03:00","endDate":"2027-02-25T21:00:00+03:00","autoCloseRegistration":f<br>nStartDate":null,"registrationEndDate":"2026-12-13T12:00:00+03:00","requireProfileCompletion":true,"isMergePublish":false,"isPaid"<br>rks for Business Bootcamp","startDate":"2027-01-13T18:00:00+03:00","endDate":"2027-03-03T21:00:00+03:00","autoCloseRegistration":f | - | GET https://tuwaiq.edu.sa/api/GetInitiativePublishesShorten/12/1?category=ac41152d-f228-8af4-8406-e0cda6df6c35&ty… (200, json-like-invalid): {"pagination":{"offset":0,"limit":12,"total":213,"totalPages":18},"data":[{"id":"3c5a6325-4ed5-47cc-bcb0-724c4f20e2ee",… |
