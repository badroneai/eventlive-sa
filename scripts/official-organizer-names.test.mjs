import assert from 'node:assert/strict';
import { officialOrganizerName } from './official-organizer-names.mjs';
import { projectPublicCatalogQuality } from './public-catalog-quality.mjs';

// EVENTLIVE-163: the official organizer names are mapped by the exact alias plus the source host only.
// The built pages are covered by test:en-surface-sweep. This file reads no page and no live record on purpose:
// a check that depends on which events exist today must not be able to stop tomorrow's publish.

// Unit: the organizer map keys on exact alias AND source host.
assert.equal(officialOrganizerName('جامعة أم القرى', 'https://uqu.edu.sa/App/Events/41479'), 'Umm Al-Qura University');
assert.equal(
  officialOrganizerName('مركز الملك عبدالعزيز الثقافي العالمي / إثراء', 'https://www.ithra.com/en/programme/2026/survival-journey'),
  'King Abdulaziz Center for World Culture / Ithra'
);
// Same alias on another host is not an official name: no general restore.
assert.equal(officialOrganizerName('جامعة أم القرى', 'https://example.com/event/1'), null);
// An unlisted alias is never guessed, even on an official host.
assert.equal(officialOrganizerName('جامعة الملك سعود', 'https://ksu.edu.sa/event/1'), null);
assert.equal(officialOrganizerName('جامعة أم القرى', ''), null);


// An attendance word in the place field is not a place; a real place that contains the word stays.
const base = { title: 'Synthetic programme', city: 'Riyadh', starts_at: '2027-02-01T18:00:00+03:00', ends_at: '2027-02-01T20:00:00+03:00', source_url: 'https://example.test/e' };
const { records } = projectPublicCatalogQuality(['Hybrid', 'هجين', 'Hybrid Arts Centre'].map((venue, i) => ({ ...base, id: `synthetic-${i}`, title: `${base.title} ${i}`, venue })));
const rows = records.map(([row]) => row);
assert.deepEqual(rows.map((row) => Boolean(row.public_venue_unannounced)), [true, true, false]);
assert.equal(rows[2].venue, 'Hybrid Arts Centre');

console.log("EVENTLIVE_EV163_ORGANIZER_NAMES_OK");
