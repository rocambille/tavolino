// Creating a play takes a creation link, given to teachers by whoever runs
// the app, so that no one else spends the Claude credit. The label says who
// the link was given to, so that it can be found and withdrawn.

import type { DatabaseSync } from 'node:sqlite';
import { createSecret, hashSecret } from './secrets.ts';

// Returns the secret of the new link. Only its hash is kept.
export function createCreationLink(database: DatabaseSync, label: string): string {
  const secret = createSecret();
  database
    .prepare('INSERT INTO creation_links (label, secret_hash) VALUES (?, ?)')
    .run(label, hashSecret(secret));
  return secret;
}

export function isCreationSecret(database: DatabaseSync, secret: string): boolean {
  const row = database
    .prepare('SELECT 1 FROM creation_links WHERE secret_hash = ?')
    .get(hashSecret(secret));
  return row !== undefined;
}
