// Keeps the photos of a play in SQLite, with the page read from each, until
// the teacher deletes them. Only the teacher's link reaches them.

import type { DatabaseSync, SQLOutputValue } from 'node:sqlite';
import type { TranscribedPage } from '../core/page-transcription.ts';
import { parsePage } from '../core/page-transcription.ts';
import { contentHashOf } from './page-cache.ts';

// The reading limit counts the readings of the last 24 hours.
const READING_PERIOD_MILLISECONDS = 24 * 60 * 60 * 1000;

// A photo as the pages show it: its bytes are served apart. Its page is
// undefined until the photo is read.
export type StoredPhoto = {
  id: number;
  name: string;
  page: TranscribedPage | undefined;
  hasFailed: boolean;
};
export type PhotoToRead = { id: number; name: string; bytes: Uint8Array; contentHash: string };

export function addPhoto(
  database: DatabaseSync,
  playId: number,
  { name, bytes }: { name: string; bytes: Uint8Array },
): void {
  database
    .prepare('INSERT INTO photos (play_id, name, bytes, content_hash) VALUES (?, ?, ?, ?)')
    .run(playId, name, bytes, contentHashOf(bytes));
  countReceivedPhoto(database, playId);
}

// The new photo is read again, and its page replaces the old one.
export function replacePhoto(
  database: DatabaseSync,
  { playId, photoId, bytes }: { playId: number; photoId: number; bytes: Uint8Array },
): boolean {
  const { changes } = database
    .prepare(
      'UPDATE photos SET bytes = ?, content_hash = ?, page = NULL, has_failed = 0 WHERE id = ? AND play_id = ?',
    )
    .run(bytes, contentHashOf(bytes), photoId, playId);
  if (changes > 0) {
    countReceivedPhoto(database, playId);
  }
  return changes > 0;
}

export function receivedPhotoCountOf(database: DatabaseSync, playId: number): number {
  const row = database
    .prepare('SELECT count FROM received_photo_counts WHERE play_id = ?')
    .get(playId);
  return typeof row?.count === 'number' ? row.count : 0;
}

function countReceivedPhoto(database: DatabaseSync, playId: number): void {
  database
    .prepare(
      'INSERT INTO received_photo_counts (play_id, count) VALUES (?, 1) ON CONFLICT (play_id) DO UPDATE SET count = count + 1',
    )
    .run(playId);
}

export function removePhoto(database: DatabaseSync, playId: number, photoId: number): boolean {
  const { changes } = database
    .prepare('DELETE FROM photos WHERE id = ? AND play_id = ?')
    .run(photoId, playId);
  return changes > 0;
}

export function deletePhotos(database: DatabaseSync, playId: number): void {
  database.prepare('DELETE FROM photos WHERE play_id = ?').run(playId);
}

// In the order they were sent.
export function photosOf(database: DatabaseSync, playId: number): StoredPhoto[] {
  return database
    .prepare(
      'SELECT id, name, page, has_failed AS hasFailed FROM photos WHERE play_id = ? ORDER BY id',
    )
    .all(playId)
    .map(storedPhotoOf);
}

export function photoBytesOf(
  database: DatabaseSync,
  playId: number,
  photoId: number,
): Uint8Array | undefined {
  const row = database
    .prepare('SELECT bytes FROM photos WHERE id = ? AND play_id = ?')
    .get(photoId, playId);
  return row?.bytes instanceof Uint8Array ? row.bytes : undefined;
}

// Only a page already read can be corrected.
export function correctPage(
  database: DatabaseSync,
  { playId, photoId, page }: { playId: number; photoId: number; page: TranscribedPage },
): boolean {
  const { changes } = database
    .prepare('UPDATE photos SET page = ? WHERE id = ? AND play_id = ? AND page IS NOT NULL')
    .run(JSON.stringify(page), photoId, playId);
  return changes > 0;
}

export function retryFailedReadings(database: DatabaseSync, playId: number): void {
  database.prepare('UPDATE photos SET has_failed = 0 WHERE play_id = ?').run(playId);
}

// The photos of every play that wait to be read, oldest first.
export function photosToRead(database: DatabaseSync, count: number): PhotoToRead[] {
  return database
    .prepare(
      'SELECT id, name, bytes, content_hash AS contentHash FROM photos WHERE page IS NULL AND has_failed = 0 ORDER BY id LIMIT ?',
    )
    .all(count)
    .map(photoToReadOf);
}

// A photo replaced while it was read keeps waiting for its own page.
export function savePage(database: DatabaseSync, photo: PhotoToRead, page: TranscribedPage): void {
  database
    .prepare('UPDATE photos SET page = ? WHERE id = ? AND content_hash = ?')
    .run(JSON.stringify(page), photo.id, photo.contentHash);
}

export function saveReadingFailure(database: DatabaseSync, photo: PhotoToRead): void {
  database
    .prepare('UPDATE photos SET has_failed = 1 WHERE id = ? AND content_hash = ?')
    .run(photo.id, photo.contentHash);
}

// A reading is counted when the model is asked, since a failed reading may
// cost too. Readings that no longer count are forgotten.
export function saveReadingTime(database: DatabaseSync, time: number): void {
  database
    .prepare('DELETE FROM readings WHERE read_at <= ?')
    .run(time - READING_PERIOD_MILLISECONDS);
  database.prepare('INSERT INTO readings (read_at) VALUES (?)').run(time);
}

export function readingCountAt(database: DatabaseSync, time: number): number {
  const row = database
    .prepare('SELECT COUNT(*) AS count FROM readings WHERE read_at > ?')
    .get(time - READING_PERIOD_MILLISECONDS);
  return typeof row?.count === 'number' ? row.count : 0;
}

export function readPageOf(
  database: DatabaseSync,
  contentHash: string,
): TranscribedPage | undefined {
  const row = database
    .prepare('SELECT page FROM read_pages WHERE content_hash = ?')
    .get(contentHash);
  return typeof row?.page === 'string' ? parsePage(row.page) : undefined;
}

export function saveReadPage(
  database: DatabaseSync,
  contentHash: string,
  page: TranscribedPage,
): void {
  database
    .prepare('INSERT OR REPLACE INTO read_pages (content_hash, page) VALUES (?, ?)')
    .run(contentHash, JSON.stringify(page));
}

function storedPhotoOf({ id, name, page, hasFailed }: Record<string, SQLOutputValue>): StoredPhoto {
  if (typeof id !== 'number' || typeof name !== 'string' || typeof hasFailed !== 'number') {
    throw new Error(`The stored photo with id ${String(id)} has a column of the wrong type.`);
  }
  return {
    id,
    name,
    page: typeof page === 'string' ? parsePage(page) : undefined,
    hasFailed: hasFailed === 1,
  };
}

function photoToReadOf({
  id,
  name,
  bytes,
  contentHash,
}: Record<string, SQLOutputValue>): PhotoToRead {
  if (
    typeof id !== 'number' ||
    typeof name !== 'string' ||
    !(bytes instanceof Uint8Array) ||
    typeof contentHash !== 'string'
  ) {
    throw new Error(`The stored photo with id ${String(id)} has a column of the wrong type.`);
  }
  return { id, name, bytes, contentHash };
}
