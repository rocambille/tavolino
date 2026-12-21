import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { openDatabase } from '../../src/adapters/database.ts';
import type { Photo } from '../../src/adapters/local-files.ts';
import { createPhotoReader } from '../../src/adapters/photo-reader.ts';
import {
  addPhoto,
  correctPage,
  photoBytesOf,
  photosOf,
  removePhoto,
  replacePhoto,
  retryFailedReadings,
} from '../../src/adapters/photo-store.ts';
import { createPlay } from '../../src/adapters/play-store.ts';
import type { TranscribedPage } from '../../src/core/page-transcription.ts';

const PAGE: TranscribedPage = {
  pageNumber: 9,
  kind: 'play',
  startsMidParagraph: false,
  text: '@Molière\nOui.',
  proofreadingNotes: [],
};

function startPlay() {
  const database = openDatabase(':memory:');
  const { playId } = createPlay(database, {
    title: 'Titre',
    structure: { acts: [] },
    cutIds: new Set(),
  });
  return { database, playId };
}

// Reads each photo as the page whose text is the photo's bytes, and counts
// the photos it was given.
function fakeTranscriber() {
  const readPhotoNames: string[] = [];
  const transcribePhoto = async (photo: Photo) => {
    readPhotoNames.push(photo.name);
    if (photo.bytes.toString() === 'blurred') {
      throw new Error('Claude stopped.');
    }
    return { ...PAGE, text: photo.bytes.toString() };
  };
  return { readPhotoNames, transcribePhoto };
}

function bytesOf(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

describe('photo store and reader', () => {
  it('reads each photo sent, and never pays again for a photo already read', async () => {
    const { database, playId } = startPlay();
    const { readPhotoNames, transcribePhoto } = fakeTranscriber();
    const reader = createPhotoReader(database, transcribePhoto);
    addPhoto(database, playId, { name: 'a.jpg', bytes: bytesOf('page a') });
    addPhoto(database, playId, { name: 'copy-of-a.jpg', bytes: bytesOf('page a') });
    addPhoto(database, playId, { name: 'b.jpg', bytes: bytesOf('page b') });

    await reader.wake();
    addPhoto(database, playId, { name: 'again-a.jpg', bytes: bytesOf('page a') });
    await reader.wake();

    assert.deepEqual(
      photosOf(database, playId).map(({ page }) => page?.text),
      ['page a', 'page a', 'page b', 'page a'],
    );
    assert.equal(readPhotoNames.includes('again-a.jpg'), false);
  });

  it('marks a photo that could not be read, and reads it again when asked', async () => {
    const { database, playId } = startPlay();
    const { readPhotoNames, transcribePhoto } = fakeTranscriber();
    const reader = createPhotoReader(database, transcribePhoto);
    addPhoto(database, playId, { name: 'blurred.jpg', bytes: bytesOf('blurred') });
    const logError = console.error;
    console.error = () => {};
    try {
      await reader.wake();
      assert.deepEqual(
        photosOf(database, playId).map(({ hasFailed }) => hasFailed),
        [true],
      );

      retryFailedReadings(database, playId);
      await reader.wake();
    } finally {
      console.error = logError;
    }

    assert.deepEqual(readPhotoNames, ['blurred.jpg', 'blurred.jpg']);
  });

  it('reads a replaced photo again, and drops the page of the old one', async () => {
    const { database, playId } = startPlay();
    const reader = createPhotoReader(database, fakeTranscriber().transcribePhoto);
    addPhoto(database, playId, { name: 'a.jpg', bytes: bytesOf('first try') });
    await reader.wake();
    const [photo] = photosOf(database, playId);
    assert.ok(photo);

    assert.equal(
      replacePhoto(database, { playId, photoId: photo.id, bytes: bytesOf('sharp') }),
      true,
    );
    assert.equal(photosOf(database, playId)[0]?.page, undefined);
    await reader.wake();

    assert.equal(photosOf(database, playId)[0]?.page?.text, 'sharp');
    assert.deepEqual(photoBytesOf(database, playId, photo.id), bytesOf('sharp'));
  });

  it('corrects a page already read, and keeps photos within their play', async () => {
    const { database, playId } = startPlay();
    const other = createPlay(database, {
      title: 'Autre',
      structure: { acts: [] },
      cutIds: new Set(),
    });
    const reader = createPhotoReader(database, fakeTranscriber().transcribePhoto);
    addPhoto(database, playId, { name: 'a.jpg', bytes: bytesOf('Oiu.') });
    const [photo] = photosOf(database, playId);
    assert.ok(photo);
    const correctedPage = { ...PAGE, text: 'Oui.' };

    assert.equal(correctPage(database, { playId, photoId: photo.id, page: correctedPage }), false);
    await reader.wake();
    assert.equal(
      correctPage(database, { playId: other.playId, photoId: photo.id, page: correctedPage }),
      false,
    );
    assert.equal(correctPage(database, { playId, photoId: photo.id, page: correctedPage }), true);
    assert.equal(photosOf(database, playId)[0]?.page?.text, 'Oui.');

    assert.equal(photoBytesOf(database, other.playId, photo.id), undefined);
    assert.equal(removePhoto(database, other.playId, photo.id), false);
    assert.equal(removePhoto(database, playId, photo.id), true);
    assert.deepEqual(photosOf(database, playId), []);
  });
});
