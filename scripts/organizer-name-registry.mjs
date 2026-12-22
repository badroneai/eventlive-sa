import fs from 'node:fs';

// An organizer is a name, so it is never machine-translated: the automatic cache had turned an exhibition company into
// «vile events» and a Saudi chamber into a chamber in Algeria. A registered body has one official name in each language;
// every other organizer keeps the spelling its source uses.
const { organizers } = JSON.parse(fs.readFileSync(new URL('../data/organizer-name-registry.json', import.meta.url), 'utf8'));
export const organizerNameRegistry = Object.freeze(organizers);

const key = (value) => String(value ?? '').normalize('NFKC').replace(/&amp;/giu, '&').replace(/[’`]/gu, "'").replace(/\s+/gu, ' ').trim().toLowerCase();
const byName = new Map(organizers.flatMap((entry) => [entry.ar, entry.en, ...(entry.aliases || [])].map((name) => [key(name), entry])));

/** The official name of a registered organizer for a value that is nothing but that name; otherwise null. */
export const registeredOrganizerName = (value, lang) => byName.get(key(value))?.[lang] || null;
