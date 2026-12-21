// Members of a troupe, as the teacher lists their first names. A member who
// picks a first name gets a secret, kept by the device and only hashed here
// (decision 0004). Its personal link carries the same secret.

import type { DatabaseSync, SQLOutputValue } from 'node:sqlite';
import { createSecret, hashSecret } from './secrets.ts';

export type Member = { id: number; firstName: string; hasPicked: boolean };

const SELECT_MEMBER =
  'SELECT id, first_name AS firstName, secret_hash IS NOT NULL AS hasPicked FROM members';

// A first name already listed is not added twice.
export function addMembers(database: DatabaseSync, playId: number, firstNames: string[]): void {
  const insert = database.prepare(
    'INSERT OR IGNORE INTO members (play_id, first_name) VALUES (?, ?)',
  );
  for (const firstName of firstNames) {
    insert.run(playId, firstName);
  }
}

// Their votes and casting go with them.
export function removeMember(database: DatabaseSync, playId: number, memberId: number): void {
  database.prepare('DELETE FROM members WHERE play_id = ? AND id = ?').run(playId, memberId);
}

// In the order the teacher listed them.
export function membersOf(database: DatabaseSync, playId: number): Member[] {
  return database
    .prepare(`${SELECT_MEMBER} WHERE play_id = ? ORDER BY id`)
    .all(playId)
    .map(memberOf);
}

export function findMemberBySecret(
  database: DatabaseSync,
  playId: number,
  secret: string,
): Member | undefined {
  const row = database
    .prepare(`${SELECT_MEMBER} WHERE play_id = ? AND secret_hash = ?`)
    .get(playId, hashSecret(secret));
  return row && memberOf(row);
}

// For a personal link, opened without knowing the play.
export function findPlayIdOfMemberSecret(
  database: DatabaseSync,
  secret: string,
): number | undefined {
  const row = database
    .prepare('SELECT play_id AS playId FROM members WHERE secret_hash = ?')
    .get(hashSecret(secret));
  return typeof row?.playId === 'number' ? row.playId : undefined;
}

// Returns the member's secret, or undefined when the first name is taken.
export function pickMember(
  database: DatabaseSync,
  playId: number,
  memberId: number,
): string | undefined {
  const secret = createSecret();
  const { changes } = database
    .prepare(
      'UPDATE members SET secret_hash = ? WHERE play_id = ? AND id = ? AND secret_hash IS NULL',
    )
    .run(hashSecret(secret), playId, memberId);
  return changes === 0 ? undefined : secret;
}

// For a new personal link: the member's other devices lose their identity.
export function replaceMemberSecret(
  database: DatabaseSync,
  playId: number,
  memberId: number,
): string | undefined {
  const secret = createSecret();
  const { changes } = database
    .prepare('UPDATE members SET secret_hash = ? WHERE play_id = ? AND id = ?')
    .run(hashSecret(secret), playId, memberId);
  return changes === 0 ? undefined : secret;
}

function memberOf({ id, firstName, hasPicked }: Record<string, SQLOutputValue>): Member {
  if (typeof id !== 'number' || typeof firstName !== 'string' || typeof hasPicked !== 'number') {
    throw new Error(`The stored member with id ${String(id)} has a column of the wrong type.`);
  }
  return { id, firstName, hasPicked: hasPicked === 1 };
}
