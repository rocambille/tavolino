import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { setHeadingLevels } from '../../src/core/heading-levels.ts';
import type { PlayStructure } from '../../src/core/play-structure.ts';
import { formatPlay, parsePlay } from '../../src/core/play-structure.ts';

const scenesOf = (play: PlayStructure) => play.acts.flatMap((act) => act.scenes);
const blocksOf = (play: PlayStructure) => scenesOf(play).flatMap((scene) => scene.blocks);

describe('parsePlay', () => {
  it('puts scenes in their acts', () => {
    const play = parsePlay('# Acte I\n\n## Scène 1\n\n## Scène 2\n\n# Acte II\n\n## Scène 1\n');

    assert.deepEqual(
      play.acts.map((act) => [act.title, act.scenes.map((scene) => scene.title)]),
      [
        ['Acte I', ['Scène 1', 'Scène 2']],
        ['Acte II', ['Scène 1']],
      ],
    );
  });

  it('reads top-level headings as scenes when the play has no acts', () => {
    const play = parsePlay('# Scène 1\n\n# Scène 2\n');

    assert.deepEqual(
      play.acts.map((act) => [act.title, act.scenes.map((scene) => scene.title)]),
      [[undefined, ['Scène 1', 'Scène 2']]],
    );
  });

  it('puts what precedes the first scene of an act in a scene without a title', () => {
    const play = parsePlay('# Acte I\n\n@Molière\nOui.\n\n## Scène 1\n');

    assert.deepEqual(
      scenesOf(play).map((scene) => scene.title),
      [undefined, 'Scène 1'],
    );
  });

  it('tells speeches, stage directions and dead text apart', () => {
    const play = parsePlay('# Scène 1\n\nUn tréteau.\n\n(Il entre.)\n\n@Molière\nOui.\n');

    assert.deepEqual(
      blocksOf(play).map((block) => block.kind),
      ['deadText', 'stageDirection', 'speech'],
    );
  });

  it('keeps a stage direction inside the speech it interrupts', () => {
    const play = parsePlay('# Scène 1\n\n@Molière\nMerci !\n(Il sort.)\nC’est bon.\n');

    assert.deepEqual(
      blocksOf(play).map((block) => block.textLines),
      [['@Molière', 'Merci !', '(Il sort.)', 'C’est bon.']],
    );
  });

  it('separates speeches written without a blank line between them', () => {
    const play = parsePlay('# Scène 1\n@Molière\nOui.\n@Le baron\nNon.\n');

    assert.deepEqual(
      blocksOf(play).map((block) => block.textLines),
      [
        ['@Molière', 'Oui.'],
        ['@Le baron', 'Non.'],
      ],
    );
  });

  it('keeps text after a blank line in the speech it continues', () => {
    const play = parsePlay('# Scène 1\n\n@Molière\nOui.\n\nEncore oui.\n');

    assert.deepEqual(
      blocksOf(play).map((block) => block.textLines),
      [['@Molière', 'Oui.', 'Encore oui.']],
    );
  });

  it('gives every scene and block its own id', () => {
    const play = parsePlay('# Scène 1\n\n@Molière\nOui.\n\n# Scène 2\n\n@Molière\nOui.\n');

    const ids = [...scenesOf(play), ...blocksOf(play)].map(({ id }) => id);
    assert.equal(new Set(ids).size, 4);
  });

  it('finds no act in an empty text', () => {
    assert.deepEqual(parsePlay('\n'), { acts: [] });
  });
});

describe('formatPlay', () => {
  it('writes back a play with acts', () => {
    const text = '# Acte I\n\n(Nuit.)\n\n## Scène 1\n\n@Molière\nOui.\n\n# Acte II\n\n## Scène 1\n';

    assert.equal(formatPlay(parsePlay(text)), text);
  });

  it('writes back a play without acts', () => {
    const text = '# Scène 1\n\n@Molière\nOui.\n\n# Scène 2\n\n(Il sort.)\n';

    assert.equal(formatPlay(parsePlay(text)), text);
  });

  it('writes nothing for a play with no text', () => {
    assert.equal(formatPlay({ acts: [] }), '');
  });
});

const fixturesFolder = new URL('../fixtures/', import.meta.url);

describe('proofread fixtures as structures', { skip: !existsSync(fixturesFolder) }, () => {
  const playUrls = readdirSync(fixturesFolder)
    .map((fixtureName) => new URL(`${fixtureName}/expected-play.md`, fixturesFolder))
    .filter((playUrl) => existsSync(playUrl));
  for (const playUrl of playUrls) {
    it(`writes back ${playUrl.pathname.split('/').at(-2)} unchanged`, () => {
      const text = setHeadingLevels(readFileSync(playUrl, 'utf8'));

      assert.equal(formatPlay(parsePlay(text)), text);
    });
  }
});
