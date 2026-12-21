# EventLive Browser Source Probe

Generated at: 2026-12-21T09:03:56.741Z

## Summary

- Sources probed this run: 3
- Fresh results available: 11
- Browser network API: 1
- Hydration payload: 0
- Rendered HTML candidates: 3
- Blocked/protected: 0
- Policy skipped: 0

## Sources

| Priority | Source | Status | HTTP | Classification | Endpoints | Event links | Date snippets | Next action |
|---:|---|---|---:|---|---:|---:|---:|---|
| 3 | moc-cultural-calendar | error | 0 | empty-or-shell | 0 | 0 | 0 | اعتبرها shell وابحث عن API أو مسار بديل قبل أي collector. |
| 4 | mos-events | error | 0 | empty-or-shell | 0 | 0 | 0 | اعتبرها shell وابحث عن API أو مسار بديل قبل أي collector. |
| 9 | monshaat-events | error | 0 | empty-or-shell | 0 | 0 | 0 | اعتبرها shell وابحث عن API أو مسار بديل قبل أي collector. |
| 16 | tuwaiq-academy-bootcamps | ok | 200 | browser-network-api | 1 | 0 | 8 | ثبت endpoint مرشحًا كجامع مباشر، ثم اكتب extractor من JSON مع اختبار انحدار. |
| 22 | dhahran-expo-calendar | ok | 200 | rendered-html-candidates | 0 | 12 | 8 | اكتب extractor مرن من DOM بعد الرندر أو حسن selector الحالي. |
| 30 | saudi-pro-league-fixtures | error | 0 | empty-or-shell | 0 | 0 | 0 | اعتبرها shell وابحث عن API أو مسار بديل قبل أي collector. |
| 32 | saudi-space-agency-events | ok | 405 | empty-or-shell | 0 | 0 | 0 | اعتبرها shell وابحث عن API أو مسار بديل قبل أي collector. |
| 37 | moc-cultural-subportals | error | 0 | empty-or-shell | 0 | 0 | 0 | اعتبرها shell وابحث عن API أو مسار بديل قبل أي collector. |
| 51 | riyadh-city-events | ok | 200 | rendered-text-review | 0 | 0 | 0 | راجع الصفحة يدويًا وحدد هل هي مصدر أدلة أم صفحة تعريفية فقط. |
| 60 | qassim-chamber-events | ok | 200 | rendered-html-candidates | 0 | 19 | 3 | اكتب extractor مرن من DOM بعد الرندر أو حسن selector الحالي. |
| 84 | madinah-architecture-festival | ok | 200 | rendered-html-candidates | 0 | 0 | 8 | اكتب extractor مرن من DOM بعد الرندر أو حسن selector الحالي. |

## Endpoint Candidates

- tuwaiq-academy-bootcamps: GET https://tuwaiq.edu.sa/api/GetInitiativePublishesShorten/12/1?category=ac41152d-f228-8af4-8406-e0cda6df6c35&type=NORMAL (200, json-like-invalid)

## Actionable Samples

| Source | Date snippets | Event-like links | Endpoint previews |
|---|---|---|---|
| tuwaiq-academy-bootcamps | d Virtual Worlds Bootcamp","startDate":"2027-01-10T16:00:00+03:00","endDate":"2027-02-25T21:00:00+03:00","autoCloseRegistration":f<br>nStartDate":null,"registrationEndDate":"2026-12-13T12:00:00+03:00","requireProfileCompletion":true,"isMergePublish":false,"isPaid"<br>rks for Business Bootcamp","startDate":"2027-01-13T18:00:00+03:00","endDate":"2027-03-03T21:00:00+03:00","autoCloseRegistration":f | - | GET https://tuwaiq.edu.sa/api/GetInitiativePublishesShorten/12/1?category=ac41152d-f228-8af4-8406-e0cda6df6c35&ty… (200, json-like-invalid): {"pagination":{"offset":0,"limit":12,"total":210,"totalPages":18},"data":[{"id":"3c5a6325-4ed5-47cc-bcb0-724c4f20e2ee",… |
| dhahran-expo-calendar | Event Date Organizer 1 Offer Home Expo 8 -11 Jan Saudi Aramco 2 Music Concert 29 Jan CreativeXP 3 Heavy Equipment Connect 2 – 4<br>any 5 Hala February Shopping Exhibition 6 – 15 February Al-Baraa Muhammed Bin Abdullah Al-Duaij Establishment for Organizing Exhibition<br>2 Jun CreativeXP 11 Jewels of the World 23- 26 Jun MPP-ME LLC 12 Music Concert 3 July Creative XP 13 Music Concert 17 July Creativ | List of 2026 Events -> https://dhahranexpo.com.sa/#9<br>List of 2025 Events -> https://dhahranexpo.com.sa/#8<br>List of 2024 Events -> https://dhahranexpo.com.sa/#6<br>List of 2023 Events -> https://dhahranexpo.com.sa/#5 | - |
| qassim-chamber-events | ي على الفعالية 14 ساعة من الآن الاثنين, ديسمبر 21 2026, 16:00 1448-07-12 دورة طرق الاعتراض على الأحكام عرض التفاصيل مبادئ أحكا<br>م نظام الشركات الفعالية انتهت الاثنين, ديسمبر 14 2026, 16:00 1448-07-05 دورة مبادئ أحكام نظام الشركات عرض التفاصيل الذكاء الا<br>وصناعة المحتوى الفعالية انتهت الاثنين, أكتوبر 19 2026, 16:30 1448-05-08 الذكاء الاصطناعي في التسويق وصناعة المحتوى عرض التفاص | إستعراض الفعاليات -> https://tc.qcc.org.sa/events<br>دورة طرق الاعتراض على الأحكام -> https://tc.qcc.org.sa/events/218<br>عرض التفاصيل -> https://tc.qcc.org.sa/events/218<br>مبادئ أحكام نظام الشركات -> https://tc.qcc.org.sa/events/217 | - |
| madinah-architecture-festival | SITE Jabal Umm Nuthaylah FESTIVAL DATE 10 December 2026 TOTAL PRIZE POOL USD 430,000 TEAMS SELECTED 8 Global Teams VIEW STATUS EXPLORE<br>STAGE 01 Application Applications open 7 July 2026. Teams submit portfolio, CVs, methodology statement and motivation letter via t<br>portal. تقديم الطلبات تُفتح الطلبات في 7 يوليو 2026. يقدم كل فريق ملفه الإبداعي وسيره الذاتية وبيانه المنهجي وخطاب الدوافع عبر بواب | - | - |
