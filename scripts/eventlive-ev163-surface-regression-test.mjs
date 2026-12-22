import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { officialOrganizerName } from './official-organizer-names.mjs';

// EVENTLIVE-163: regression guard for the last five Arabic leftovers that the
// English-surface sweep reports as hard findings. Each assertion targets one
// cause, so a reintroduction fails with the exact page and text.
//
//  1. Attendance badge: an event whose attendance is unknown shows no
//     'نوع الحضور' fact at all. No guessed translation of 'غير محدد'.
//  2. Misk raw venue 'Hybrid' / 'هجين' is an attendance word in a place field:
//     it is not a place, so no English page shows it.
//  3. Official organizer names: 'جامعة أم القرى' (uqu.edu.sa) and the Ithra
//     name (www.ithra.com) are mapped by exact alias plus source host only.
//
// Requires a completed build (dist/en). Run after `npm run build`.

const root = process.cwd();
const enDir = path.join(root, 'dist', 'en');
assert.ok(fs.existsSync(enDir), 'dist/en must exist — run the site build first');

function walkHtml(directory) {
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const filePath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...walkHtml(filePath));
    else if (entry.isFile() && entry.name.endsWith('.html')) files.push(filePath);
  }
  return files;
}

const pages = walkHtml(enDir).map((filePath) => ({
  relative: path.relative(enDir, filePath),
  html: fs.readFileSync(filePath, 'utf8')
}));

// 1. Attendance badge on every English page: no unknown-attendance fact.
const badgePages = pages.filter(({ html }) => html.includes('غير محدد')).map(({ relative }) => relative);
assert.deepEqual(badgePages, [], `«غير محدد» still shipped on English pages: ${badgePages.slice(0, 5).join(', ')}`);

// 2. Misk raw venue word 'هجين' must not appear as a place on any English page.
// Only a standalone word counts: «الهجينة» / «الهجين» inside course prose
// (a cloud deployment type) is legitimate text and is not a place field.
const standaloneHybrid = /(?<!\p{L})هجين(?!\p{L})/u;
const hybridPages = pages.filter(({ html }) => standaloneHybrid.test(html)).map(({ relative }) => relative);
assert.deepEqual(hybridPages, [], `«هجين» still shipped on English pages: ${hybridPages.slice(0, 5).join(', ')}`);

// 3. Official organizer names on the English screen snapshot. Only the
// organizer FIELD is checked: a summary sentence that mentions the university
// is per-event prose, not this cause.
const screen = pages.find(({ relative }) => relative === 'screen.html');
assert.ok(screen, 'dist/en/screen.html must exist');
for (const arabicName of ['جامعة أم القرى', 'مركز الملك عبدالعزيز الثقافي العالمي / إثراء']) {
  assert.ok(!screen.html.includes(`"organizer":"${arabicName}"`), `screen.html still shows Arabic organizer «${arabicName}»`);
}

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

console.log(`EVENTLIVE_EV163_SURFACE_OK pages=${pages.length}`);
