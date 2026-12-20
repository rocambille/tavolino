import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { hasSceneOrBlock, parseStruckCuts, removeCuts, strikeCuts } from '../../src/core/cuts.ts';
import { findPlayErrors } from '../../src/core/play-errors.ts';
import type { PlayStructure } from '../../src/core/play-structure.ts';
import { formatPlay, parsePlay } from '../../src/core/play-structure.ts';

const PLAY_TEXT = `# Scène 1

@Molière
Merci, mes masques… Merci !
(Il s’approche de Madeleine.)
C’est bon.

(Le baron entre.)

@Le baron
C’est vous ?

# Scène 2

@Molière
Oui.
`;

const play = parsePlay(PLAY_TEXT);
const [firstScene, secondScene] = play.acts.flatMap((act) => act.scenes);
const [molieresSpeech, baronsEntrance] = firstScene?.blocks ?? [];

function idOf(part: { id: number } | undefined): number {
  if (part === undefined) {
    throw new Error('The test play lacks a scene or block.');
  }
  return part.id;
}

describe('removeCuts', () => {
  it('leaves out cut blocks and scenes', () => {
    const cutIds = new Set([idOf(molieresSpeech), idOf(secondScene)]);

    assert.equal(
      formatPlay(removeCuts(play, cutIds)),
      '# Scène 1\n\n(Le baron entre.)\n\n@Le baron\nC’est vous ?\n',
    );
  });

  it('changes nothing without cuts', () => {
    assert.equal(formatPlay(removeCuts(play, new Set())), PLAY_TEXT);
  });
});

describe('strikeCuts', () => {
  it('strikes every line of a cut speech, its speaker included', () => {
    const struckText = formatPlay(strikeCuts(play, new Set([idOf(molieresSpeech)])));

    assert.match(
      struckText,
      /\(~~@Molière~~\)\n\(~~Merci, mes masques… Merci !~~\)\n\(~~\(Il s’approche de Madeleine\.\)~~\)\n\(~~C’est bon\.~~\)\n\n\(Le baron entre\.\)/,
    );
  });

  it('strikes the heading of a cut scene without parentheses', () => {
    const struckText = formatPlay(strikeCuts(play, new Set([idOf(secondScene)])));

    assert.match(struckText, /# ~~Scène 2~~\n\n\(~~@Molière~~\)\n\(~~Oui\.~~\)\n$/);
  });
});

describe('parseStruckCuts', () => {
  it('finds back the cuts of a struck text, and its original text', () => {
    const cutIds = new Set([idOf(baronsEntrance), idOf(secondScene)]);
    const struckText = formatPlay(strikeCuts(play, cutIds));

    const imported = parseStruckCuts(parsePlay(struckText));

    assert.deepEqual(imported, { structure: play, cutIds });
  });

  it('keeps a struck part of a speech as text', () => {
    const imported = parseStruckCuts(parsePlay('# Scène 1\n\n@Molière\nOui. (~~Non.~~)\n'));

    assert.deepEqual(imported.cutIds, new Set());
    assert.equal(formatPlay(imported.structure), '# Scène 1\n\n@Molière\nOui. (~~Non.~~)\n');
  });
});

describe('hasSceneOrBlock', () => {
  it('knows the ids of the play, and only those', () => {
    assert.equal(hasSceneOrBlock(play, idOf(secondScene)), true);
    assert.equal(hasSceneOrBlock(play, idOf(baronsEntrance)), true);
    assert.equal(hasSceneOrBlock(play, 999), false);
  });
});

const BOOK = new URL('../../output/moliere-et-ses-masques/play.md', import.meta.url);

describe('cuts in the converted book', { skip: !existsSync(BOOK) }, () => {
  it('exports every third block and scene struck, as valid Imparato text, and finds them back', () => {
    const book: PlayStructure = parsePlay(readFileSync(BOOK, 'utf8'));
    const scenes = book.acts.flatMap((act) => act.scenes);
    const cutScenes = scenes.filter((_, index) => index % 3 === 0);
    const cutBlocks = scenes
      .filter((scene) => !cutScenes.includes(scene))
      .flatMap((scene) => scene.blocks)
      .filter((_, index) => index % 3 === 0);
    const cutIds = new Set([...cutScenes, ...cutBlocks].map(({ id }) => id));

    const struckText = formatPlay(strikeCuts(book, cutIds));
    const imported = parseStruckCuts(parsePlay(struckText));

    assert.deepEqual(findPlayErrors(struckText), []);
    assert.deepEqual(imported, { structure: book, cutIds });
  });
});
