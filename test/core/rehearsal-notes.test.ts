import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parsePlay } from '../../src/core/play-structure.ts';
import type { RehearsalNote } from '../../src/core/rehearsal-notes.ts';
import { noteTargetOf, rehearsalNotesSeenBy } from '../../src/core/rehearsal-notes.ts';

const note = (id: number, memberId: number, isShared: boolean): RehearsalNote => ({
  id,
  memberId,
  sceneOrBlockId: 3,
  text: 'Plus fort',
  isShared,
});
const rehearsalNotes = [note(1, 1, false), note(2, 2, false), note(3, 2, true)];

describe('rehearsalNotesSeenBy', () => {
  it('shows a member their own notes and the shared ones', () => {
    assert.deepEqual(
      rehearsalNotesSeenBy(rehearsalNotes, 1).map(({ id }) => id),
      [1, 3],
    );
  });

  it('shows only shared notes to someone who has not picked a first name', () => {
    assert.deepEqual(
      rehearsalNotesSeenBy(rehearsalNotes, undefined).map(({ id }) => id),
      [3],
    );
  });
});

describe('noteTargetOf', () => {
  // Ids follow the text: scene 1, its stage direction 2 and Molière's speech 3.
  const play = parsePlay('# Scène 1\n\n(Nuit.)\n\n@Molière\nOui.\n');

  it('finds a scene or a speech', () => {
    assert.equal(noteTargetOf(play, 1)?.id, 1);
    assert.equal(noteTargetOf(play, 3)?.id, 3);
  });

  it('refuses a stage direction and an unknown id', () => {
    assert.equal(noteTargetOf(play, 2), undefined);
    assert.equal(noteTargetOf(play, 99), undefined);
  });
});
