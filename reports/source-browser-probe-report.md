# EventLive Browser Source Probe

Generated at: 2027-01-02T19:34:40.844Z

## Summary

- Sources probed this run: 8
- Fresh results available: 8
- Browser network API: 2
- Hydration payload: 0
- Rendered HTML candidates: 1
- Blocked/protected: 1
- Policy skipped: 0

## Sources

| Priority | Source | Status | HTTP | Classification | Endpoints | Event links | Date snippets | Next action |
|---:|---|---|---:|---|---:|---:|---:|---|
| 25 | sdaia-academy-programs | error | 0 | empty-or-shell | 0 | 0 | 0 | اعتبرها shell وابحث عن API أو مسار بديل قبل أي collector. |
| 28 | misk-hub-events | ok | 403 | blocked-or-protected | 0 | 0 | 0 | لا تلتف على الحماية؛ صنف المصدر partnership/API أو ابحث عن مسار رسمي. |
| 39 | discover-aseer-events | ok | 404 | empty-or-shell | 0 | 0 | 0 | اعتبرها shell وابحث عن API أو مسار بديل قبل أي collector. |
| 48 | sfda-events | ok | 200 | browser-network-api | 2 | 11 | 8 | ثبت endpoint مرشحًا كجامع مباشر، ثم اكتب extractor من JSON مع اختبار انحدار. |
| 51 | riyadh-city-events | ok | 200 | rendered-text-review | 0 | 0 | 0 | راجع الصفحة يدويًا وحدد هل هي مصدر أدلة أم صفحة تعريفية فقط. |
| 56 | scega-exhibitions-conferences | ok | 400 | empty-or-shell | 0 | 0 | 0 | اعتبرها shell وابحث عن API أو مسار بديل قبل أي collector. |
| 59 | asharqia-chamber-events | ok | 404 | browser-network-api | 1 | 10 | 0 | ثبت endpoint مرشحًا كجامع مباشر، ثم اكتب extractor من JSON مع اختبار انحدار. |
| 65 | northern-borders-chamber-events | ok | 200 | rendered-html-candidates | 0 | 0 | 8 | اكتب extractor مرن من DOM بعد الرندر أو حسن selector الحالي. |

## Endpoint Candidates

- sfda-events: GET https://chat-sdk.leapai.cloud/api/widget_settings?account_id=83abe3c5-5850-47d0-95b8-4ab001a5ef27&inbox_id=2771ae1f-78f5-4bbd-b6da-2487a903d4d9 (200, json-like-invalid)
- sfda-events: PUT https://chat-sdk.leapai.cloud/api/widget_settings/metadata (200, json-object:data)
- asharqia-chamber-events: GET https://api-cdn.mypurecloud.ie/webdeployments/v1/deployments/bf04c4ac-89eb-4d7b-9061-14343d788e27/config.json (200, json-object:id,version,headlessMode,languages,defaultLanguage,apiEndpoint,messenger,position)

## Actionable Samples

| Source | Date snippets | Event-like links | Endpoint previews |
|---|---|---|---|
| sfda-events | ات التجميل والمبيدات والأعلاف. الفرد الممارس الصحي المستثمر الرؤية والرسالة أن تكون هيئة رائدة عالميًا تستند إلى أسس علمية ل<br>ات التجميل والمبيدات والأعلاف. الفرد الممارس الصحي المستثمر الرؤية والرسالة أن تكون هيئة رائدة عالميًا تستند إلى أسس علمية ل<br>ات التجميل والمبيدات والأعلاف. الفرد الممارس الصحي المستثمر الهيئة في أرقام عرض المزيد تعد إحصائيات الهيئة العامة للغذاء وال | الفعاليات -> https://www.sfda.gov.sa/ar/events<br>ورش العمل -> https://www.sfda.gov.sa/ar/workshop<br>عرض الكل -> https://www.sfda.gov.sa/ar/events<br>المزيد -> https://www.sfda.gov.sa/ar/events/%D9%85%D8%B9%D8%B1%D8%B6-%D8%A7%D9%84%D9%84%D9%82%D8%A7%D8%A1-%D8%A7%D9%84%D8%B3%D9%8… | GET https://chat-sdk.leapai.cloud/api/widget_settings?account_id=83abe3c5-5850-47d0-95b8-4ab001a5ef27&inbox_id=27… (200, json-like-invalid): {"data":{"name":null,"use_company_profile_only":false,"history_footer_i18n":null,"object":"widget_settings","font":null…<br>PUT https://chat-sdk.leapai.cloud/api/widget_settings/metadata (200, json-object:data): {"data":{"name":null,"use_company_profile_only":false,"history_footer_i18n":null,"object":"widget_settings","font":null… |
| asharqia-chamber-events | - | المناسبات -> https://www.chamber.org.sa/events/<br>اخبار المناسبات -> https://www.chamber.org.sa/events/events-news/<br>مواقع المناسبات -> https://www.chamber.org.sa/events/event-sites/<br>الوفود التجارية -> https://www.chamber.org.sa/events/delegations/ | GET https://api-cdn.mypurecloud.ie/webdeployments/v1/deployments/bf04c4ac-89eb-4d7b-9061-14343d788e27/config.json (200, json-object:id,version,headlessMode,languages,defaultLanguage,apiEndpoint,messenger,position): {"id":"35941ef8-d3b4-4cac-b011-f0e5bf3d7569","version":"4","headlessMode":{"enabled":false},"languages":["ar"],"default… |
| northern-borders-chamber-events | [{"id":4302,"date":"2026-04-16T15:08:33","date_gmt":"2026-04-16T12:08:33","guid":{"rendered":"https:\/\/cms.nc<br>ci.org.sa\/?p=4302"},"modified":"2026-11-15T09:12:41","modified_gmt":"2026-11-15T06:12:41","slug":"4302-2","status":"publis<br>,"wp:featuredmedia":[{"id":4303,"date":"2026-04-16T15:07:25","slug":"%d9%88%d8%b1%d8%b4%d8%a9-%d8%a7%d9%84%d8%b5%d8%ad%d8%a9-%d9%8 | - | - |
