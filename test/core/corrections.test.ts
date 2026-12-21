import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { correctBlock, correctSceneTitle } from '../../src/core/corrections.ts';
import { formatPlay, parsePlay } from '../../src/core/play-structure.ts';

// Ids: Scène 1 is 1, its speeches 2 and 3; Scène 2 is 4, its speech 5.
const PLAY = parsePlay(
  '# Scène l\n\n@Molière\nMerci, mes rnasques.\n\n@Le baron\nDe quoi ?\n\n# Scène 2\n\n@Molière\nAdieu.\n',
);

describe('correctBlock', () => {
  it('corrects a speech in place, keeping its id', () => {
    const corrected = correctBlock(PLAY, 2, '@Molière\nMerci, mes masques.');

    assert.ok(corrected);
    assert.deepEqual(corrected.acts[0]?.scenes[0]?.blocks[0], {
      id: 2,
      kind: 'speech',
      textLines: ['@Molière', 'Merci, mes masques.'],
    });
    assert.equal(
      formatPlay(corrected),
      '# Scène l\n\n@Molière\nMerci, mes masques.\n\n@Le baron\nDe quoi ?\n\n# Scène 2\n\n@Molière\nAdieu.\n',
    );
  });

  it('gives new ids to the speeches a correction adds', () => {
    const corrected = correctBlock(PLAY, 3, '@Le baron\nDe quoi ?\n@Molière\n(Il sort.)');

    assert.deepEqual(
      corrected?.acts[0]?.scenes[0]?.blocks.map(({ id, kind }) => ({ id, kind })),
      [
        { id: 2, kind: 'speech' },
        { id: 3, kind: 'speech' },
        { id: 6, kind: 'speech' },
      ],
    );
  });

  it('turns a speech into the kind of block its text is', () => {
    const corrected = correctBlock(PLAY, 5, '(Il sort.)');

    assert.equal(corrected?.acts[0]?.scenes[1]?.blocks[0]?.kind, 'stageDirection');
  });

  it('refuses an empty text, a heading, and a block the play does not have', () => {
    assert.equal(correctBlock(PLAY, 2, ' \n'), undefined);
    assert.equal(correctBlock(PLAY, 2, '@Molière\nOui.\n\n# Scène 3'), undefined);
    assert.equal(correctBlock(PLAY, 1, '@Molière\nOui.'), undefined);
    assert.equal(correctBlock(PLAY, 99, '@Molière\nOui.'), undefined);
  });
});

describe('correctSceneTitle', () => {
  it('corrects the title of a scene', () => {
    const corrected = correctSceneTitle(PLAY, 1, ' Scène 1 ');

    assert.equal(corrected?.acts[0]?.scenes[0]?.title, 'Scène 1');
  });

  it('refuses an empty title, and a scene without a title', () => {
    const withUntitledScene = parsePlay('# Acte I\n\nLa nuit.\n\n## Scène 1\n\n@Molière\nOui.\n');

    assert.equal(correctSceneTitle(PLAY, 1, ' '), undefined);
    assert.equal(correctSceneTitle(withUntitledScene, 1, 'Prologue'), undefined);
    assert.equal(correctSceneTitle(PLAY, 2, 'Scène 1'), undefined);
  });
});
