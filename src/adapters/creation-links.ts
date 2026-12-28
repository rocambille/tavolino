// Creating a play takes a creation link, given to teachers by whoever runs
// the app, so that no one else spends the Claude credit. The label says who
// the link was given to, so that it can be found and withdrawn.

import type { DatabaseSync, SQLOutputValue } from 'node:sqlite';
import { createSecret, hashSecret } from './secrets.ts';

// What is kept of a link once given: its secret is never readable again.
export type CreationLink = { id: number; label: string };

const SELECT_CREATION_LINK = 'SELECT id, label FROM creation_links';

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

export function listCreationLinks(database: DatabaseSync): CreationLink[] {
  return database.prepare(`${SELECT_CREATION_LINK} ORDER BY id`).all().map(creationLinkOf);
}

// The link stops creating plays, and who it was for is forgotten. The plays
// it created stay: nothing records which link created them.
export function withdrawCreationLink(database: DatabaseSync, id: number): CreationLink | undefined {
  const row = database
    .prepare('DELETE FROM creation_links WHERE id = ? RETURNING id, label')
    .get(id);
  return row && creationLinkOf(row);
}

function creationLinkOf({ id, label }: Record<string, SQLOutputValue>): CreationLink {
  if (typeof id !== 'number' || typeof label !== 'string') {
    throw new Error(
      `The stored creation link with id ${String(id)} has a column of the wrong type.`,
    );
  }
  return { id, label };
}
