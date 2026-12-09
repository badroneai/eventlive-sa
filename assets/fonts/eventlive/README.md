# EventLive card typography

Unmodified official IBM Plex WOFF2 files, verified by Git blob hash against IBM/plex (retrieved 2026-12-10 Riyadh). The same OFL 1.1 license is distributed unchanged in `OFL-Arabic.txt` (Arabic and Latin package license blobs are identical).

| Asset | Official source | Git blob |
|---|---|---|
| IBMPlexSansArabic-Regular.woff2 | [IBM/plex Arabic Regular](https://github.com/IBM/plex/blob/master/packages/plex-sans-arabic/fonts/complete/woff2/IBMPlexSansArabic-Regular.woff2) | 695d303cc25104463a86fa0b42bad47b27d187bf |
| IBMPlexSansArabic-Bold.woff2 | [IBM/plex Arabic Bold](https://github.com/IBM/plex/blob/master/packages/plex-sans-arabic/fonts/complete/woff2/IBMPlexSansArabic-Bold.woff2) | 08e2028e2971a41251f29046cdc15ccd229487a6 |
| IBMPlexSans-Regular.woff2 | [IBM/plex Sans Regular](https://github.com/IBM/plex/blob/master/packages/plex-sans/fonts/complete/woff2/IBMPlexSans-Regular.woff2) | 9c75d2e7111a534ec1f22efec30395beb4e28c45 |
| IBMPlexSans-Bold.woff2 | [IBM/plex Sans Bold](https://github.com/IBM/plex/blob/master/packages/plex-sans/fonts/complete/woff2/IBMPlexSans-Bold.woff2) | c4beccb1551dc4510d5e1f3a7e62b723cc9f625c |

Card-local CSS aliases the unmodified assets by language. No third-party font request is necessary for card text. Inline SVG covers deliberately keep their own fallback font stack (not hundreds of megabytes of repeated embedded font binaries); essential titles/disclosures are normal DOM text using the bundled font.
