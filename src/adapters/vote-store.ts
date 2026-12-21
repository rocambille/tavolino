// Votes of a play's members. In the table, scene id 0 stands for the whole
// play and an empty character for the scene itself.

import type { DatabaseSync, SQLOutputValue } from 'node:sqlite';
import type { Vote, VoteSubject } from '../core/votes.ts';
import { isVoteLevel } from '../core/votes.ts';

const WHOLE_PLAY = 0;
const THE_SCENE = '';

// A new vote replaces the member's vote for the same subject.
export function saveVote(
  database: DatabaseSync,
  { memberId, sceneId, character, level }: Vote,
): void {
  database
    .prepare(
      'INSERT OR REPLACE INTO votes (member_id, scene_id, character, level) VALUES (?, ?, ?, ?)',
    )
    .run(memberId, sceneId ?? WHOLE_PLAY, character ?? THE_SCENE, level);
}

export function deleteVote(
  database: DatabaseSync,
  memberId: number,
  { sceneId, character }: VoteSubject,
): void {
  database
    .prepare('DELETE FROM votes WHERE member_id = ? AND scene_id = ? AND character = ?')
    .run(memberId, sceneId ?? WHOLE_PLAY, character ?? THE_SCENE);
}

export function votesOf(database: DatabaseSync, playId: number): Vote[] {
  return database
    .prepare(
      `SELECT member_id AS memberId, scene_id AS sceneId, character, level
       FROM votes JOIN members ON members.id = votes.member_id
       WHERE members.play_id = ? ORDER BY members.id`,
    )
    .all(playId)
    .map(voteOf);
}

function voteOf({ memberId, sceneId, character, level }: Record<string, SQLOutputValue>): Vote {
  if (
    typeof memberId !== 'number' ||
    typeof sceneId !== 'number' ||
    typeof character !== 'string' ||
    !isVoteLevel(level)
  ) {
    throw new Error(`A stored vote of member ${String(memberId)} has a value of the wrong type.`);
  }
  return {
    memberId,
    sceneId: sceneId === WHOLE_PLAY ? undefined : sceneId,
    character: character === THE_SCENE ? undefined : character,
    level,
  };
}
