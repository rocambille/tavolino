import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { castingsOf, deleteCasting, saveCasting } from '../../src/adapters/casting-store.ts';
import { openDatabase } from '../../src/adapters/database.ts';
import {
  addMembers,
  findMemberBySecret,
  findPlayIdOfMemberSecret,
  membersOf,
  pickMember,
  removeMember,
  replaceMemberSecret,
} from '../../src/adapters/member-store.ts';
import { createPlay } from '../../src/adapters/play-store.ts';
import {
  deleteRehearsalNote,
  rehearsalNotesOf,
  saveRehearsalNote,
  shareRehearsalNote,
} from '../../src/adapters/rehearsal-note-store.ts';
import { deleteVote, saveVote, votesOf } from '../../src/adapters/vote-store.ts';
import { parsePlay } from '../../src/core/play-structure.ts';

function startPlay() {
  const database = openDatabase(':memory:');
  const structure = parsePlay('# Scène 1\n\n@Molière\nOui.\n');
  const { playId } = createPlay(database, { title: 'Titre', structure, cutIds: new Set() });
  addMembers(database, playId, ['Marie', 'Paul']);
  const [marie, paul] = membersOf(database, playId);
  if (marie === undefined || paul === undefined) {
    throw new Error('The members were not added.');
  }
  return { database, playId, marie, paul };
}

describe('member store', () => {
  it('lists first names in the order given, once each', () => {
    const { database, playId } = startPlay();

    addMembers(database, playId, ['Léa', 'Marie']);

    assert.deepEqual(
      membersOf(database, playId).map((member) => member.firstName),
      ['Marie', 'Paul', 'Léa'],
    );
  });

  it('gives a first name to the first device that picks it, and only to it', () => {
    const { database, playId, marie } = startPlay();

    const secret = pickMember(database, playId, marie.id);

    assert.equal(pickMember(database, playId, marie.id), undefined);
    assert.equal(secret && findMemberBySecret(database, playId, secret)?.firstName, 'Marie');
    assert.equal(membersOf(database, playId)[0]?.hasPicked, true);
  });

  it('finds the play of a personal link', () => {
    const { database, playId, marie } = startPlay();

    const secret = pickMember(database, playId, marie.id) ?? '';

    assert.equal(findPlayIdOfMemberSecret(database, secret), playId);
    assert.equal(findPlayIdOfMemberSecret(database, 'unknown'), undefined);
  });

  it('stops recognizing a device once the member has a new personal link', () => {
    const { database, playId, marie } = startPlay();
    const oldSecret = pickMember(database, playId, marie.id) ?? '';

    const newSecret = replaceMemberSecret(database, playId, marie.id) ?? '';

    assert.equal(findMemberBySecret(database, playId, oldSecret), undefined);
    assert.equal(findMemberBySecret(database, playId, newSecret)?.id, marie.id);
  });

  it('removes a member with their votes and casting', () => {
    const { database, playId, marie } = startPlay();
    saveVote(database, {
      memberId: marie.id,
      sceneId: undefined,
      character: 'Molière',
      level: 'love',
    });
    saveCasting(database, playId, { sceneId: undefined, character: 'Molière', memberId: marie.id });

    removeMember(database, playId, marie.id);

    assert.deepEqual(votesOf(database, playId), []);
    assert.deepEqual(castingsOf(database, playId), []);
  });
});

describe('vote store', () => {
  it('keeps one vote per member and subject, the last one', () => {
    const { database, playId, marie, paul } = startPlay();

    saveVote(database, { memberId: marie.id, sceneId: 2, character: undefined, level: 'love' });
    saveVote(database, { memberId: marie.id, sceneId: 2, character: undefined, level: 'no' });
    saveVote(database, {
      memberId: paul.id,
      sceneId: undefined,
      character: 'Molière',
      level: 'like',
    });

    assert.deepEqual(votesOf(database, playId), [
      { memberId: marie.id, sceneId: 2, character: undefined, level: 'no' },
      { memberId: paul.id, sceneId: undefined, character: 'Molière', level: 'like' },
    ]);
  });

  it('deletes a vote', () => {
    const { database, playId, marie } = startPlay();
    const subject = { sceneId: undefined, character: 'Molière' };
    saveVote(database, { memberId: marie.id, ...subject, level: 'love' });

    deleteVote(database, marie.id, subject);

    assert.deepEqual(votesOf(database, playId), []);
  });
});

describe('casting store', () => {
  it('keeps one member per character and scene, the last one', () => {
    const { database, playId, marie, paul } = startPlay();

    saveCasting(database, playId, { sceneId: undefined, character: 'Molière', memberId: marie.id });
    saveCasting(database, playId, { sceneId: undefined, character: 'Molière', memberId: paul.id });
    saveCasting(database, playId, { sceneId: 1, character: 'Molière', memberId: marie.id });

    assert.deepEqual(castingsOf(database, playId), [
      { sceneId: undefined, character: 'Molière', memberId: paul.id },
      { sceneId: 1, character: 'Molière', memberId: marie.id },
    ]);
  });

  it('deletes a casting', () => {
    const { database, playId, marie } = startPlay();
    saveCasting(database, playId, { sceneId: 1, character: 'Molière', memberId: marie.id });

    deleteCasting(database, playId, { sceneId: 1, character: 'Molière' });

    assert.deepEqual(castingsOf(database, playId), []);
  });
});

describe('rehearsal note store', () => {
  it('keeps notes private until their author shares them', () => {
    const { database, playId, marie } = startPlay();
    saveRehearsalNote(database, {
      memberId: marie.id,
      sceneOrBlockId: 2,
      text: 'Plus fort',
      isShared: false,
    });
    const [note] = rehearsalNotesOf(database, playId);

    const isShared = shareRehearsalNote(database, {
      noteId: note?.id ?? 0,
      memberId: marie.id,
      isShared: true,
    });

    assert.equal(note?.isShared, false);
    assert.equal(isShared, true);
    assert.equal(rehearsalNotesOf(database, playId)[0]?.isShared, true);
  });

  it('lets only the author share or delete a note', () => {
    const { database, playId, marie, paul } = startPlay();
    saveRehearsalNote(database, {
      memberId: marie.id,
      sceneOrBlockId: 2,
      text: 'Plus fort',
      isShared: false,
    });
    const noteId = rehearsalNotesOf(database, playId)[0]?.id ?? 0;

    assert.equal(
      shareRehearsalNote(database, { noteId, memberId: paul.id, isShared: true }),
      false,
    );
    assert.equal(deleteRehearsalNote(database, { noteId, memberId: paul.id }), false);
    assert.equal(deleteRehearsalNote(database, { noteId, memberId: marie.id }), true);
    assert.deepEqual(rehearsalNotesOf(database, playId), []);
  });

  it('removes the notes of a removed member', () => {
    const { database, playId, marie } = startPlay();
    saveRehearsalNote(database, {
      memberId: marie.id,
      sceneOrBlockId: 2,
      text: 'Plus fort',
      isShared: true,
    });

    removeMember(database, playId, marie.id);

    assert.deepEqual(rehearsalNotesOf(database, playId), []);
  });
});
