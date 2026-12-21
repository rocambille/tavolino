// Rehearsal notes, kept with the member who wrote them. Only their author
// can share or delete them.

import type { DatabaseSync, SQLOutputValue } from 'node:sqlite';
import type { RehearsalNote } from '../core/rehearsal-notes.ts';

export function saveRehearsalNote(
  database: DatabaseSync,
  { memberId, sceneOrBlockId, text, isShared }: Omit<RehearsalNote, 'id'>,
): void {
  database
    .prepare(
      'INSERT INTO rehearsal_notes (member_id, scene_or_block_id, text, is_shared) VALUES (?, ?, ?, ?)',
    )
    .run(memberId, sceneOrBlockId, text, isShared ? 1 : 0);
}

// Returns false unless the member wrote the note.
export function shareRehearsalNote(
  database: DatabaseSync,
  { noteId, memberId, isShared }: { noteId: number; memberId: number; isShared: boolean },
): boolean {
  const { changes } = database
    .prepare('UPDATE rehearsal_notes SET is_shared = ? WHERE id = ? AND member_id = ?')
    .run(isShared ? 1 : 0, noteId, memberId);
  return changes > 0;
}

// Returns false unless the member wrote the note.
export function deleteRehearsalNote(
  database: DatabaseSync,
  { noteId, memberId }: { noteId: number; memberId: number },
): boolean {
  const { changes } = database
    .prepare('DELETE FROM rehearsal_notes WHERE id = ? AND member_id = ?')
    .run(noteId, memberId);
  return changes > 0;
}

// In the order they were written.
export function rehearsalNotesOf(database: DatabaseSync, playId: number): RehearsalNote[] {
  return database
    .prepare(
      `SELECT rehearsal_notes.id, member_id AS memberId, scene_or_block_id AS sceneOrBlockId,
         text, is_shared AS isShared
       FROM rehearsal_notes JOIN members ON members.id = rehearsal_notes.member_id
       WHERE members.play_id = ? ORDER BY rehearsal_notes.id`,
    )
    .all(playId)
    .map(rehearsalNoteOf);
}

function rehearsalNoteOf({
  id,
  memberId,
  sceneOrBlockId,
  text,
  isShared,
}: Record<string, SQLOutputValue>): RehearsalNote {
  if (
    typeof id !== 'number' ||
    typeof memberId !== 'number' ||
    typeof sceneOrBlockId !== 'number' ||
    typeof text !== 'string' ||
    typeof isShared !== 'number'
  ) {
    throw new Error(
      `The stored rehearsal note with id ${String(id)} has a value of the wrong type.`,
    );
  }
  return { id, memberId, sceneOrBlockId, text, isShared: isShared === 1 };
}
