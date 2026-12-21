// Who plays which character. In the table, scene id 0 stands for the whole
// play.

import type { DatabaseSync, SQLOutputValue } from 'node:sqlite';
import type { Casting, CastingSubject } from '../core/casting.ts';

const WHOLE_PLAY = 0;

// A new casting replaces the one for the same character and scene.
export function saveCasting(
  database: DatabaseSync,
  playId: number,
  { sceneId, character, memberId }: Casting,
): void {
  database
    .prepare(
      'INSERT OR REPLACE INTO castings (play_id, scene_id, character, member_id) VALUES (?, ?, ?, ?)',
    )
    .run(playId, sceneId ?? WHOLE_PLAY, character, memberId);
}

export function deleteCasting(
  database: DatabaseSync,
  playId: number,
  { sceneId, character }: CastingSubject,
): void {
  database
    .prepare('DELETE FROM castings WHERE play_id = ? AND scene_id = ? AND character = ?')
    .run(playId, sceneId ?? WHOLE_PLAY, character);
}

export function castingsOf(database: DatabaseSync, playId: number): Casting[] {
  return database
    .prepare(
      'SELECT scene_id AS sceneId, character, member_id AS memberId FROM castings WHERE play_id = ?',
    )
    .all(playId)
    .map(castingOf);
}

function castingOf({ sceneId, character, memberId }: Record<string, SQLOutputValue>): Casting {
  if (
    typeof sceneId !== 'number' ||
    typeof character !== 'string' ||
    typeof memberId !== 'number'
  ) {
    throw new Error(`A stored casting of "${String(character)}" has a value of the wrong type.`);
  }
  return { sceneId: sceneId === WHOLE_PLAY ? undefined : sceneId, character, memberId };
}
