import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { withPageCache } from '../../src/adapters/page-cache.ts';
import type { TranscribedPage } from '../../src/core/page-transcription.ts';

const page: TranscribedPage = {
  pageNumber: 9,
  kind: 'play',
  startsMidParagraph: false,
  text: '## Scène 1',
  proofreadingNotes: [],
};

describe('withPageCache', () => {
  it('reads each photo once, then serves it from the cache', async (context) => {
    const cacheFolder = await mkdtemp(join(tmpdir(), 'page-cache-'));
    context.after(() => rm(cacheFolder, { recursive: true }));
    let transcriptionCount = 0;
    const transcribePhoto = withPageCache(async () => {
      transcriptionCount += 1;
      return page;
    }, cacheFolder);
    const photo = {
      name: 'p9.jpeg',
      mediaType: 'image/jpeg',
      bytes: Buffer.from('photo bytes'),
    } as const;

    assert.deepEqual(await transcribePhoto(photo), page);
    assert.deepEqual(await transcribePhoto({ ...photo, name: 'copy of p9.jpeg' }), page);
    assert.equal(transcriptionCount, 1);
  });
});
