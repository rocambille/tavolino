// Starts the web app.

import { mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname } from 'node:path';
import { openDatabase } from '../adapters/database.ts';
import { settings } from '../settings.ts';
import { createRequestHandler } from './request-handler.ts';

mkdirSync(dirname(settings.databasePath), { recursive: true });
const database = openDatabase(settings.databasePath);
const server = createServer(createRequestHandler({ database, publicUrl: settings.publicUrl }));
server.listen(settings.port, () => {
  console.log(`Imparator listens on ${settings.publicUrl}`);
});
