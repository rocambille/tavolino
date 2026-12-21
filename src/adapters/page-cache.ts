// Keeps every page read from a photo, so a photo is never sent to the model
// twice: a rerun after a failure, or a copy of the same photo, costs nothing.
// Pages are found by the photo's content, whatever its file name.
// Delete the cache folder to read the photos again (after changing the skills).

import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { TranscribedPage } from '../core/page-transcription.ts';
import { parsePage } from '../core/page-transcription.ts';
import type { Photo } from './local-files.ts';

export function withPageCache(
  transcribePhoto: (photo: Photo) => Promise<TranscribedPage>,
  cacheFolder: string,
): (photo: Photo) => Promise<TranscribedPage> {
  return async (photo) => {
    const cachedPagePath = join(cacheFolder, `${contentHashOf(photo.bytes)}.json`);
    const cachedPageJson = await readFile(cachedPagePath, 'utf8').catch(() => null);
    if (cachedPageJson !== null) {
      return parsePage(cachedPageJson);
    }
    const page = await transcribePhoto(photo);
    await mkdir(cacheFolder, { recursive: true });
    await writeFile(cachedPagePath, JSON.stringify(page, null, 2));
    return page;
  };
}

export function contentHashOf(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}
