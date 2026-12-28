// Withdraws a creation link, by the number npm run creation-links gives it:
// npm run creation-link-withdrawal -- 3

import { existsSync } from 'node:fs';
import { withdrawCreationLink } from '../src/adapters/creation-links.ts';
import { openDatabase } from '../src/adapters/database.ts';
import { settings } from '../src/settings.ts';

const [number = ''] = process.argv.slice(2);
if (!/^\d+$/.test(number)) {
  console.error('Usage: npm run creation-link-withdrawal -- <number from npm run creation-links>');
  process.exit(1);
}
if (!existsSync(settings.databasePath)) {
  console.error(`No database at ${settings.databasePath}: set DATABASE_PATH.`);
  process.exit(1);
}
const link = withdrawCreationLink(openDatabase(settings.databasePath), Number(number));
if (link === undefined) {
  console.error(`No creation link has the number ${number}: see npm run creation-links.`);
  process.exit(1);
}
console.log(`Withdrawn: ${link.id}  ${link.label}. The plays it created stay.`);
