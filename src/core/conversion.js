// The whole conversion, from photos to play.md, notes.md and the report.
// Reading a photo is done by the transcribePhoto function it receives, so this
// module never touches the network itself.
//
// convertPlay is for a whole play. convertExcerpt is for some pages of a play
// (such as a test fixture), which may start mid-scene and show no act heading.

import { setHeadingLevels } from './heading-levels.js';
import { findPageGaps, orderPages } from './page-order.js';
import { mergePages } from './page-merge.js';
import { findExcerptErrors, findPlayErrors } from './play-errors.js';
import { buildReport } from './report.js';

const PHOTOS_TRANSCRIBED_AT_ONCE = 4;

export async function convertPlay(photos, transcribePhoto) {
  const orderedPages = await transcribeInPageOrder(photos, transcribePhoto);
  const { play: mergedPlay, notes } = mergePages(orderedPages);
  const play = setHeadingLevels(mergedPlay);
  return { play, notes, report: reportOn(orderedPages, findPlayErrors(play)) };
}

export async function convertExcerpt(photos, transcribePhoto) {
  const orderedPages = await transcribeInPageOrder(photos, transcribePhoto);
  const { play, notes } = mergePages(orderedPages);
  return { play, notes, report: reportOn(orderedPages, findExcerptErrors(play)) };
}

async function transcribeInPageOrder(photos, transcribePhoto) {
  const pages = await mapInBatches(photos, PHOTOS_TRANSCRIBED_AT_ONCE, async (photo) => ({
    photoName: photo.name,
    ...(await transcribePhoto(photo)),
  }));
  return orderPages(pages);
}

function reportOn(orderedPages, playErrors) {
  return buildReport({ orderedPages, pageGaps: findPageGaps(orderedPages), playErrors });
}

async function mapInBatches(items, batchSize, mapItem) {
  const results = [];
  for (let start = 0; start < items.length; start += batchSize) {
    const batch = items.slice(start, start + batchSize);
    results.push(...(await Promise.all(batch.map(mapItem))));
  }
  return results;
}
