import assert from 'node:assert/strict';
import { dropStaleDateText } from './stale-date-text.mjs';

const window = { starts_at: '2026-12-27T17:30:00+03:00', ends_at: '2026-12-30T00:00:00+03:00' };
const summary = 'Three nights of competition from December 27 to 30, 2026.';
const stale = 'Six Kings Slam 2026 in Riyadh on October 21, 22 and 24.';
const fixed = dropStaleDateText({ ...window, summary, description: stale, rich_summary: stale, program_outline: { official_description: stale } });
assert.deepEqual([fixed.description, fixed.rich_summary, fixed.program_outline.official_description], [summary, summary, summary]);
// Arabic wording, and a text with no date, stay as they are.
assert.equal(dropStaleDateText({ ...window, summary, description: 'من 21 إلى 24 أكتوبر' }).description, summary);
assert.equal(dropStaleDateText({ ...window, summary, description: 'Players may march in.' }).description, 'Players may march in.');
// Nothing in the record agrees with the window: there is nothing to prefer.
assert.equal(dropStaleDateText({ ...window, summary: 'Tennis.', description: stale }).description, stale);
console.log('STALE_DATE_TEXT_OK');
