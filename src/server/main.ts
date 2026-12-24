// Starts the web app, and goes on reading the photos left waiting when it
// stopped.

import { mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname } from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { transcribePhoto } from '../adapters/claude-transcriber.ts';
import { openDatabase } from '../adapters/database.ts';
import { dayOf, eraseTroupesOfDormantPlays } from '../adapters/dormant-plays.ts';
import { readSkill } from '../adapters/local-files.ts';
import { createPhotoReader } from '../adapters/photo-reader.ts';
import { buildSystemPrompt } from '../core/page-transcription.ts';
import { settings } from '../settings.ts';
import { createLiveUpdates } from './live-updates.ts';
import { createRequestHandler } from './request-handler.ts';

for (const warning of settings.warnings) {
  console.warn(warning);
}
mkdirSync(dirname(settings.databasePath), { recursive: true });
const database = openDatabase(settings.databasePath);
// Credentials come from `ant auth login` or ANTHROPIC_API_KEY. Without them,
// the app still runs: reading a photo fails, and can be started again.
const client = new Anthropic();
const systemPrompt = buildSystemPrompt({
  syntaxSkill: await readSkill('imparato-markdown'),
  transcriptionSkill: await readSkill('transcribe-play'),
});
const photoReader = createPhotoReader(database, (photo) =>
  transcribePhoto(client, systemPrompt, photo),
);
const server = createServer(
  createRequestHandler({
    database,
    publicUrl: settings.publicUrl,
    photoReader,
    liveUpdates: createLiveUpdates(),
  }),
);
server.listen(settings.port, () => {
  console.log(`Tavolino listens on ${settings.publicUrl}`);
});
void photoReader.wake();

// Erasing is due once a day: when the server starts, then every 24 hours.
const DAY_MILLISECONDS = 24 * 60 * 60 * 1000;
const eraseDormantTroupes = () => {
  const erasedCount = eraseTroupesOfDormantPlays(database, dayOf(Date.now()));
  if (erasedCount > 0) {
    console.log(`Erased ${erasedCount} members of plays nobody opened for a year.`);
  }
};
eraseDormantTroupes();
setInterval(eraseDormantTroupes, DAY_MILLISECONDS);
