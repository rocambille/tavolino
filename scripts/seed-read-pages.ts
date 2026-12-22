// Copies the pages `npm run convert` already read (output/page-cache/) into a
// database's read pages, so the web app finds them instead of paying for
// them. The app files a photo under the hash of its bytes once their metadata
// is removed: each photo of the given folders is filed under that hash.
// Usage: node scripts/seed-read-pages.ts <database> <photo folder>...

import { readFile } from 'node:fs/promises';
import { openDatabase } from '../src/adapters/database.ts';
import { listPhotoPaths, readPhoto } from '../src/adapters/local-files.ts';
import { contentHashOf } from '../src/adapters/page-cache.ts';
import { saveReadPage } from '../src/adapters/photo-store.ts';
import { withoutJpegMetadata } from '../src/core/jpeg.ts';
import { parsePage } from '../src/core/page-transcription.ts';

const PAGE_CACHE_FOLDER = 'output/page-cache';

const [databasePath, ...photoFolders] = process.argv.slice(2);
if (databasePath === undefined || photoFolders.length === 0) {
  console.error('Usage: node scripts/seed-read-pages.ts <database> <photo folder>...');
  process.exit(1);
}

const database = openDatabase(databasePath);
let seededCount = 0;
for (const photoPath of await listPhotoPaths(photoFolders)) {
  const { bytes } = await readPhoto(photoPath);
  const cachedPage = await readFile(
    `${PAGE_CACHE_FOLDER}/${contentHashOf(bytes)}.json`,
    'utf8',
  ).catch(() => undefined);
  const sentBytes = withoutJpegMetadata(bytes);
  if (cachedPage !== undefined && sentBytes !== undefined) {
    saveReadPage(database, contentHashOf(sentBytes), parsePage(cachedPage));
    seededCount += 1;
  }
}
console.log(`Seeded ${seededCount} pages already read.`);
