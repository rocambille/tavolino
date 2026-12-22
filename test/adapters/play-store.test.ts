import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { openDatabase } from '../../src/adapters/database.ts';
import {
  closeVotes,
  createPlay,
  deleteAlias,
  deleteCut,
  findPlayByTeacherSecret,
  findPlayByTroupeSecret,
  reopenVotes,
  replaceTeacherSecret,
  replaceTroupeSecret,
  saveAlias,
  saveCut,
} from '../../src/adapters/play-store.ts';
import { parsePlay } from '../../src/core/play-structure.ts';

const newPlay = {
  title: 'Molière et ses masques',
  structure: parsePlay('# Acte I\n\n## Scène 1\n\n@Molière\nOui.\n'),
  cutIds: new Set([3]),
};

describe('play store', () => {
  it('finds a new play with either secret', () => {
    const database = openDatabase(':memory:');
    const { playId, teacherSecret, troupeSecret } = createPlay(database, newPlay);

    const expectedPlay = {
      id: playId,
      troupeSecret,
      areVotesClosed: false,
      ...newPlay,
      originalStructure: newPlay.structure,
      aliases: [],
    };
    assert.deepEqual(findPlayByTeacherSecret(database, teacherSecret), expectedPlay);
    assert.deepEqual(findPlayByTroupeSecret(database, troupeSecret), expectedPlay);
  });

  it('does not take one secret for the other', () => {
    const database = openDatabase(':memory:');
    const { teacherSecret, troupeSecret } = createPlay(database, newPlay);

    assert.equal(findPlayByTeacherSecret(database, troupeSecret), undefined);
    assert.equal(findPlayByTroupeSecret(database, teacherSecret), undefined);
  });

  it('never keeps the teacher secret readable', () => {
    const database = openDatabase(':memory:');
    const { teacherSecret } = createPlay(database, newPlay);

    const storedText = JSON.stringify(database.prepare('SELECT * FROM plays').all());
    assert.equal(storedText.includes(teacherSecret), false);
  });

  it('gives each play its own secrets', () => {
    const database = openDatabase(':memory:');
    const first = createPlay(database, newPlay);
    const second = createPlay(database, newPlay);

    assert.notEqual(first.teacherSecret, second.teacherSecret);
    assert.notEqual(first.troupeSecret, second.troupeSecret);
  });

  it('stops accepting a replaced teacher secret', () => {
    const database = openDatabase(':memory:');
    const { playId, teacherSecret } = createPlay(database, newPlay);

    const newSecret = replaceTeacherSecret(database, playId);

    assert.equal(findPlayByTeacherSecret(database, teacherSecret), undefined);
    assert.equal(findPlayByTeacherSecret(database, newSecret)?.id, playId);
  });

  it('stops accepting a replaced troupe secret', () => {
    const database = openDatabase(':memory:');
    const { playId, troupeSecret } = createPlay(database, newPlay);

    const newSecret = replaceTroupeSecret(database, playId);

    assert.equal(findPlayByTroupeSecret(database, troupeSecret), undefined);
    assert.equal(findPlayByTroupeSecret(database, newSecret)?.id, playId);
  });

  it('refuses to replace a secret of a play that does not exist', () => {
    const database = openDatabase(':memory:');

    assert.throws(() => replaceTroupeSecret(database, 42), /no play with id 42/);
  });

  it('keeps cuts until they are deleted', () => {
    const database = openDatabase(':memory:');
    const { playId, troupeSecret } = createPlay(database, newPlay);

    saveCut(database, playId, 2);
    saveCut(database, playId, 2);
    deleteCut(database, playId, 3);

    assert.deepEqual(findPlayByTroupeSecret(database, troupeSecret)?.cutIds, new Set([2]));
  });

  it('closes and reopens the votes of one play, twice harmlessly', () => {
    const database = openDatabase(':memory:');
    const first = createPlay(database, newPlay);
    const second = createPlay(database, newPlay);
    const areVotesClosed = () =>
      [first, second].map(
        ({ troupeSecret }) => findPlayByTroupeSecret(database, troupeSecret)?.areVotesClosed,
      );

    closeVotes(database, first.playId);
    closeVotes(database, first.playId);
    const whenClosed = areVotesClosed();
    reopenVotes(database, first.playId);
    reopenVotes(database, first.playId);

    assert.deepEqual(whenClosed, [true, false]);
    assert.deepEqual(areVotesClosed(), [false, false]);
  });

  it('applies a play’s aliases to its text, keeping the original apart', () => {
    const database = openDatabase(':memory:');
    const { playId, teacherSecret } = createPlay(database, newPlay);

    saveAlias(database, playId, { name: 'Molière', characters: ['Jean-Baptiste'] });
    const play = findPlayByTeacherSecret(database, teacherSecret);

    assert.deepEqual(play?.aliases, [{ id: 1, name: 'Molière', characters: ['Jean-Baptiste'] }]);
    assert.equal(
      play?.structure.acts[0]?.scenes[0]?.blocks[0]?.textLines[0],
      '@Molière:Jean-Baptiste',
    );
    assert.deepEqual(play?.originalStructure, newPlay.structure);
  });

  it('replaces an alias said again for the same name, and deletes it', () => {
    const database = openDatabase(':memory:');
    const { playId, teacherSecret } = createPlay(database, newPlay);
    const otherPlay = createPlay(database, newPlay);
    saveAlias(database, playId, { name: 'Molière', characters: ['Jean-Baptiste'] });
    saveAlias(database, playId, { name: 'Molière', characters: ['Poquelin', 'Jean-Baptiste'] });

    const replaced = findPlayByTeacherSecret(database, teacherSecret)?.aliases;
    const isDeletedElsewhere = deleteAlias(database, otherPlay.playId, 1);
    const isDeleted = deleteAlias(database, playId, 1);

    assert.deepEqual(replaced, [
      { id: 1, name: 'Molière', characters: ['Poquelin', 'Jean-Baptiste'] },
    ]);
    assert.equal(isDeletedElsewhere, false);
    assert.equal(isDeleted, true);
    assert.deepEqual(findPlayByTeacherSecret(database, teacherSecret)?.aliases, []);
  });

  it('keeps the cuts of each play apart', () => {
    const database = openDatabase(':memory:');
    const first = createPlay(database, newPlay);
    const second = createPlay(database, { ...newPlay, cutIds: new Set() });

    assert.deepEqual(findPlayByTroupeSecret(database, first.troupeSecret)?.cutIds, new Set([3]));
    assert.deepEqual(findPlayByTroupeSecret(database, second.troupeSecret)?.cutIds, new Set());
  });

  it('refuses a cut for a play that does not exist', () => {
    const database = openDatabase(':memory:');

    assert.throws(() => saveCut(database, 42, 1), /FOREIGN KEY/);
  });
});
