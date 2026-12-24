import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { castingsOf, saveCasting } from '../../src/adapters/casting-store.ts';
import { openDatabase } from '../../src/adapters/database.ts';
import { eraseTroupesOfDormantPlays, savePlayOpening } from '../../src/adapters/dormant-plays.ts';
import { addMembers, membersOf } from '../../src/adapters/member-store.ts';
import { createPlay, findPlayByTeacherSecret, saveCut } from '../../src/adapters/play-store.ts';
import { rehearsalNotesOf, saveRehearsalNote } from '../../src/adapters/rehearsal-note-store.ts';
import { saveVote, votesOf } from '../../src/adapters/vote-store.ts';
import { parsePlay } from '../../src/core/play-structure.ts';

const STRUCTURE = parsePlay('# Scène 1\n\n@Molière\nOui.\n');

// A play with a troupe of one: a vote, a role and a note.
function playWithTroupe(database: ReturnType<typeof openDatabase>) {
  const { playId, teacherSecret } = createPlay(database, {
    title: 'Titre',
    structure: STRUCTURE,
    cutIds: new Set(),
  });
  saveCut(database, playId, 1);
  addMembers(database, playId, ['Marie']);
  const [member] = membersOf(database, playId);
  assert.ok(member);
  saveVote(database, { memberId: member.id, sceneId: 1, character: undefined, level: 'love' });
  saveCasting(database, playId, { sceneId: undefined, character: 'Molière', memberId: member.id });
  saveRehearsalNote(database, {
    memberId: member.id,
    sceneOrBlockId: 2,
    text: 'Plus fort.',
    isShared: true,
  });
  return { playId, teacherSecret };
}

function troupeOf(database: ReturnType<typeof openDatabase>, playId: number) {
  return {
    members: membersOf(database, playId).length,
    votes: votesOf(database, playId).length,
    castings: castingsOf(database, playId).length,
    notes: rehearsalNotesOf(database, playId).length,
  };
}

const WHOLE_TROUPE = { members: 1, votes: 1, castings: 1, notes: 1 };
const NO_TROUPE = { members: 0, votes: 0, castings: 0, notes: 0 };

describe('dormant plays', () => {
  it('erases the troupe of a play nobody opened for a year, and keeps the play', () => {
    const database = openDatabase(':memory:');
    const dormant = playWithTroupe(database);
    const openedAYearAgo = playWithTroupe(database);
    savePlayOpening(database, dormant.playId, '2025-12-23');
    savePlayOpening(database, openedAYearAgo.playId, '2025-12-24');

    eraseTroupesOfDormantPlays(database, '2026-12-24');

    assert.deepEqual(troupeOf(database, dormant.playId), NO_TROUPE);
    assert.deepEqual(troupeOf(database, openedAYearAgo.playId), WHOLE_TROUPE);
    const play = findPlayByTeacherSecret(database, dormant.teacherSecret);
    assert.deepEqual(play?.structure, STRUCTURE);
    assert.deepEqual([...(play?.cutIds ?? [])], [1]);
  });

  it('counts a play opened again from its new opening', () => {
    const database = openDatabase(':memory:');
    const { playId } = playWithTroupe(database);
    savePlayOpening(database, playId, '2024-03-01');
    savePlayOpening(database, playId, '2026-03-01');

    eraseTroupesOfDormantPlays(database, '2026-12-24');

    assert.deepEqual(troupeOf(database, playId), WHOLE_TROUPE);
  });

  it('counts a play never seen opened as opened on the first day it is looked at', () => {
    const database = openDatabase(':memory:');
    const { playId } = playWithTroupe(database);

    eraseTroupesOfDormantPlays(database, '2026-12-24');
    eraseTroupesOfDormantPlays(database, '2027-12-24');
    assert.deepEqual(troupeOf(database, playId), WHOLE_TROUPE);
    eraseTroupesOfDormantPlays(database, '2027-12-25');

    assert.deepEqual(troupeOf(database, playId), NO_TROUPE);
  });
});
