// Lists the creation links given, each with its number and who it was for:
// npm run creation-links

import { existsSync } from 'node:fs';
import { listCreationLinks } from '../src/adapters/creation-links.ts';
import { openDatabase } from '../src/adapters/database.ts';
import { settings } from '../src/settings.ts';

if (!existsSync(settings.databasePath)) {
  console.error(`No database at ${settings.databasePath}: set DATABASE_PATH.`);
  process.exit(1);
}
const links = listCreationLinks(openDatabase(settings.databasePath));
if (links.length === 0) {
  console.log('No creation link.');
}
for (const { id, label } of links) {
  console.log(`${id}  ${label}`);
}
