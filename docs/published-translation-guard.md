# EventLive published translation guard (ROOM-212)

Run `npm run build` and then `npm run test:translation-guard` from this
repository. This command runs the regression fixtures and reads the actual built
artifacts, not a cached quality report. A missing English build or any finding
fails it. It is a hard guard in `ci:site-gates` for PR verification, build/deploy
and Source Sync. The manual Pages fallback runs the same narrow command before
artifact upload; the unrelated broader battery remains as configured.

- Examines English and Chinese built HTML (prose and accessibility text, title and
  social metadata, embedded structured data), locale JSON prose and locale XML feed
  text. It does not search program code, URL identifiers or raw ingest candidates.
- Normalizes Unicode presentation forms, spacing and invisible format controls.
  English uses whole tokens; Chinese uses specific full insult expressions.
  The list is deliberately conservative. It cannot detect every insult, veiled
  abuse, or translation-quality error; it is not a substitute for review.
- For known multiword Arabic patronymics in the current **AR→EN** glossary, it
  checks the English cache translation and built catalog fields that retain
  their paired Arabic source. It does not guess transliterations for unknown names
  or force a Latin glossary into Chinese. Chinese tests use fingerprints of
  synthetic fixtures until there is a deployable Chinese corpus.
- A finding gives a pathname/field and a code, without echoing an offending
  snippet in CI logs. Reconcile the source, translation cache and generated
  output; fix or hold the reviewed source in a separate reviewed change, rebuild
  and rescan. Do not bypass the gate by editing generated HTML or adding a generic
  allowance. Keep only attested glossary corrections and add a named regression
  for any refined boundary rule.
