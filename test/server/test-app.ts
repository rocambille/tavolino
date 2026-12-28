// Starts the web app on a free port, with an empty database in memory. Photos
// are read by a fake transcriber: tests never call the model.

import { createServer } from 'node:http';
import { openDatabase } from '../../src/adapters/database.ts';
import type { Photo } from '../../src/adapters/local-files.ts';
import { createPhotoReader } from '../../src/adapters/photo-reader.ts';
import type { TranscribedPage } from '../../src/core/page-transcription.ts';
import type { FollowerLimits } from '../../src/server/live-updates.ts';
import { createLiveUpdates, FOLLOWER_LIMITS } from '../../src/server/live-updates.ts';
import { createRequestHandler } from '../../src/server/request-handler.ts';

export type TestApp = Awaited<ReturnType<typeof startApp>>;

type AppOptions = {
  transcribePhoto?: (photo: Photo) => Promise<TranscribedPage>;
  publicUrl?: string;
  liveUpdateLimits?: FollowerLimits;
};

export async function startApp(
  context: { after: (cleanUp: () => void) => void },
  {
    transcribePhoto = async () => {
      throw new Error('This test reads no photo.');
    },
    publicUrl = 'https://tavolino.example',
    liveUpdateLimits = FOLLOWER_LIMITS,
  }: AppOptions = {},
) {
  const database = openDatabase(':memory:');
  const photoReader = createPhotoReader(database, transcribePhoto);
  const server = createServer(
    createRequestHandler({
      database,
      publicUrl,
      photoReader,
      liveUpdates: createLiveUpdates(liveUpdateLimits),
    }),
  );
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  // Pages following the play's changes keep their connection open.
  context.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('The test server has no port.');
  }
  const origin = `http://127.0.0.1:${address.port}`;
  const open = (path: string, init: RequestInit = {}) =>
    fetch(origin + path, { redirect: 'manual', ...init });
  return { database, open, photoReader };
}
