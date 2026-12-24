// Reads the photos waiting in the database, in the background: the teacher
// may close the page meanwhile. Waking the reader after sending photos, and
// when the server starts, is enough for every photo to be read once.

import type { DatabaseSync } from 'node:sqlite';
import type { TranscribedPage } from '../core/page-transcription.ts';
import type { Photo } from './local-files.ts';
import type { PhotoToRead } from './photo-store.ts';
import {
  photosToRead,
  readingCountAt,
  readPageOf,
  savePage,
  saveReadingFailure,
  saveReadingTime,
  saveReadPage,
} from './photo-store.ts';

// The promise settles once no photo waits any longer.
export type PhotoReader = { wake: () => Promise<void> };

const PHOTOS_READ_AT_ONCE = 4;
// Two whole books a day. A page costs an estimated 5 to 10 cents (usage is
// not recorded): 15 to 30 dollars a day at most, even if a link reaches the
// wrong hands.
export const READING_LIMIT = 300;

export function createPhotoReader(
  database: DatabaseSync,
  transcribePhoto: (photo: Photo) => Promise<TranscribedPage>,
): PhotoReader {
  // One reading at a time: a wake during a reading starts another after it,
  // which finds the photos sent meanwhile.
  let reading = Promise.resolve();
  // Past the reading limit, a photo never read before fails: the teacher
  // starts it again later.
  const readOnePhoto = async (photo: PhotoToRead) => {
    try {
      const readPage = readPageOf(database, photo.contentHash);
      if (readPage === undefined && isReadingLimitReached(database, Date.now())) {
        saveReadingFailure(database, photo);
        return;
      }
      const page = readPage ?? (await transcribeAndKeep(database, transcribePhoto, photo));
      savePage(database, photo, page);
    } catch (error) {
      console.error(error);
      saveReadingFailure(database, photo);
    }
  };
  const readWaitingPhotos = async () => {
    for (
      let photos = photosToRead(database, PHOTOS_READ_AT_ONCE);
      photos.length > 0;
      photos = photosToRead(database, PHOTOS_READ_AT_ONCE)
    ) {
      await Promise.all(photos.map(readOnePhoto));
    }
  };
  return {
    wake: () => {
      reading = reading.then(readWaitingPhotos).catch((error: unknown) => console.error(error));
      return reading;
    },
  };
}

export function isReadingLimitReached(database: DatabaseSync, now: number): boolean {
  return readingCountAt(database, now) >= READING_LIMIT;
}

async function transcribeAndKeep(
  database: DatabaseSync,
  transcribePhoto: (photo: Photo) => Promise<TranscribedPage>,
  { name, bytes, contentHash }: PhotoToRead,
): Promise<TranscribedPage> {
  saveReadingTime(database, Date.now());
  const page = await transcribePhoto({ name, mediaType: 'image/jpeg', bytes: Buffer.from(bytes) });
  saveReadPage(database, contentHash, page);
  return page;
}
