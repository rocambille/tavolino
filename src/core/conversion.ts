// The whole conversion, from photos to play.md, notes.md and the report.
// Reading a photo is done by the transcribePhoto function it receives, so this
// module never touches the network itself.
//
// convertPlay is for a whole play. convertExcerpt is for some pages of a play
// (such as a test fixture), which may start mid-scene and show no act heading.

import { setHeadingLevels } from './heading-levels.ts';
import { mergePages } from './page-merge.ts';
import type { PageGap } from './page-order.ts';
import { findPageGaps, orderPages } from './page-order.ts';
import type { Page, TranscribedPage } from './page-transcription.ts';
import type { PlayError } from './play-errors.ts';
import { findExcerptErrors, findPlayErrors } from './play-errors.ts';
import { buildReport } from './report.ts';

// The core only needs a photo's name. What else a photo holds (its bytes, for
// the model) is up to the adapters, so Photo stays a type parameter.
type NamedPhoto = { name: string };
type TranscribePhoto<Photo> = (photo: Photo) => Promise<TranscribedPage>;
type Conversion = { play: string; notes: string; report: string };
// What the pages give once put together, and what the teacher must check.
export type AssembledPlay = {
  orderedPages: Page[];
  pageGaps: PageGap[];
  play: string;
  notes: string;
  playErrors: PlayError[];
};

const PHOTOS_TRANSCRIBED_AT_ONCE = 4;

export async function convertPlay<Photo extends NamedPhoto>(
  photos: Photo[],
  transcribePhoto: TranscribePhoto<Photo>,
): Promise<Conversion> {
  const assembledPlay = assemblePlay(await transcribePhotos(photos, transcribePhoto));
  const { play, notes } = assembledPlay;
  return { play, notes, report: buildReport(assembledPlay) };
}

// For pages already read, as the web app keeps them.
export function assemblePlay(pages: Page[]): AssembledPlay {
  const orderedPages = orderPages(pages);
  const { play: mergedPlay, notes } = mergePages(orderedPages);
  const play = setHeadingLevels(mergedPlay);
  const pageGaps = findPageGaps(orderedPages);
  return { orderedPages, pageGaps, play, notes, playErrors: findPlayErrors(play) };
}

export async function convertExcerpt<Photo extends NamedPhoto>(
  photos: Photo[],
  transcribePhoto: TranscribePhoto<Photo>,
): Promise<Conversion> {
  const orderedPages = orderPages(await transcribePhotos(photos, transcribePhoto));
  const { play, notes } = mergePages(orderedPages);
  const pageGaps = findPageGaps(orderedPages);
  return {
    play,
    notes,
    report: buildReport({ orderedPages, pageGaps, playErrors: findExcerptErrors(play) }),
  };
}

async function transcribePhotos<Photo extends NamedPhoto>(
  photos: Photo[],
  transcribePhoto: TranscribePhoto<Photo>,
): Promise<Page[]> {
  return mapInBatches(photos, PHOTOS_TRANSCRIBED_AT_ONCE, async (photo) => ({
    photoName: photo.name,
    ...(await transcribePhoto(photo)),
  }));
}

async function mapInBatches<Item, Result>(
  items: Item[],
  batchSize: number,
  mapItem: (item: Item) => Promise<Result>,
): Promise<Result[]> {
  const results: Result[] = [];
  for (let start = 0; start < items.length; start += batchSize) {
    const batch = items.slice(start, start + batchSize);
    results.push(...(await Promise.all(batch.map(mapItem))));
  }
  return results;
}
