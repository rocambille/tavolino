// Prints a new creation link, to give to a teacher. The label says who it is
// for: npm run creation-link -- "Troupe du jeudi"

import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createCreationLink } from '../src/adapters/creation-links.ts';
import { openDatabase } from '../src/adapters/database.ts';
import { CREATION_PATH } from '../src/server/paths.ts';
import { settings } from '../src/settings.ts';

const label = process.argv.slice(2).join(' ').trim();
if (label === '') {
  console.error('Usage: npm run creation-link -- "who the link is for"');
  process.exit(1);
}
for (const warning of settings.warnings) {
  console.warn(warning);
}
mkdirSync(dirname(settings.databasePath), { recursive: true });
const secret = createCreationLink(openDatabase(settings.databasePath), label);
console.log(`${settings.publicUrl}${CREATION_PATH}/${secret}`);
