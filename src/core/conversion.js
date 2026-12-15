// The whole conversion, from photos to play.md, notes.md and the report.
// Reading a photo is done by the transcribePhoto function it receives, so this
// module never touches the network itself.

import { findMissingPageNumbers, orderPages } from './page-order.js';
import { mergePages } from './page-merge.js';
import { findPlayErrors } from './play-errors.js';
import { buildReport } from './report.js';

const PHOTOS_TRANSCRIBED_AT_ONCE = 4;

export async function convertPhotos(photos, transcribePhoto) {
  const pages = await mapInBatches(photos, PHOTOS_TRANSCRIBED_AT_ONCE, async (photo) => ({
    photoName: photo.name,
    ...(await transcribePhoto(photo)),
  }));
  const orderedPages = orderPages(pages);
  const { play, notes } = mergePages(orderedPages);
  const report = buildReport({
    orderedPages,
    missingPageNumbers: findMissingPageNumbers(orderedPages),
    playErrors: findPlayErrors(play),
  });
  return { play, notes, report };
}

async function mapInBatches(items, batchSize, mapItem) {
  const results = [];
  for (let start = 0; start < items.length; start += batchSize) {
    const batch = items.slice(start, start + batchSize);
    results.push(...(await Promise.all(batch.map(mapItem))));
  }
  return results;
}
