import assert from 'node:assert/strict';
import fs from 'node:fs';
import { eventSourceHref, eventProseSource } from './event-prose-source.mjs';
const regular = { source_url: 'https://event.example/some-talk', evidence_url: 'https://event.example/evidence', source_label: 'عمادة الجامعة' };
const rich = { ...regular, attendance_mode:'online', program_outline:{source_url:'https://provider.example/program',provider:'الجهة المقدمة'} };
assert.deepEqual(eventProseSource(rich),{href:rich.program_outline.source_url,name:rich.program_outline.provider});
assert.deepEqual(eventProseSource(regular),{href:regular.source_url,name:regular.source_label});
assert.equal(eventSourceHref(rich),regular.source_url, 'online does not remove the source');
assert.equal(eventSourceHref({ source_url:'https://eventme.live/self', evidence_url:regular.evidence_url }), regular.evidence_url);
assert.equal(eventProseSource({ source_url:'javascript:alert(1)' }), null);
assert.equal(eventProseSource({ source_url:'https://user:secret@source.example/evidence' }), null);
const built = process.argv[2];
if (built) {
  const {events} = JSON.parse(fs.readFileSync(built,'utf8'));
  const withOutline = events.filter((row) => row.program_outline?.official_description || row.program_outline?.goals?.length || row.program_outline?.features?.length || row.program_outline?.requirements?.length);
  const found = withOutline.filter(eventProseSource).length;
  console.log(JSON.stringify({ corpus:events.length,proseRows:withOutline.length,sourced:found,hasNoSource:withOutline.length-found }));
}
console.log('EVENT_PROSE_SOURCE_OK explicit matched outline/source provider, neutral fallback, unsafe source rejected');
