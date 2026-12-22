import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Alias } from '../../src/core/aliases.ts';
import { aliasErrorOf, applyAliases } from '../../src/core/aliases.ts';
import { charactersOfPlay } from '../../src/core/characters.ts';
import { formatPlay, parsePlay } from '../../src/core/play-structure.ts';

const PLAY_TEXT = `# Scène 1

@Dupont et Dupont
Je dirais même plus.

@Attale (à part)
Personne ne me reconnaît.

@Tous:Attale+Prusias
Vive le roi !

(Attale sort.)

@Célie
Me revoilà.
`;

const play = parsePlay(PLAY_TEXT);
const ATTALE_IS_CELIE: Alias = { name: 'Attale', characters: ['Célie'] };
const DUPONTS: Alias = { name: 'Dupont et Dupont', characters: ['Dupont', 'Et Dupont'] };

describe('applyAliases', () => {
  it('gives an alias’s speeches to the characters it stands for, keeping the printed name', () => {
    const text = formatPlay(applyAliases(play, [ATTALE_IS_CELIE, DUPONTS]));

    assert.match(text, /^@Dupont et Dupont:Dupont\+Et Dupont$/m);
    assert.match(text, /^@Attale:Célie \(à part\)$/m);
    assert.match(text, /^@Tous:Célie\+Prusias$/m);
    assert.match(text, /^\(Attale sort\.\)$/m);
    assert.match(text, /^@Célie$/m);
  });

  it('makes the alias’s name no longer a character', () => {
    assert.deepEqual(charactersOfPlay(applyAliases(play, [ATTALE_IS_CELIE, DUPONTS])), [
      'Dupont',
      'Et Dupont',
      'Célie',
      'Prusias',
    ]);
  });

  it('keeps the ids, so cuts and notes stay where they were', () => {
    const ids = (structure: typeof play) =>
      structure.acts.flatMap((act) =>
        act.scenes.flatMap((scene) => [scene.id, ...scene.blocks.map((block) => block.id)]),
      );

    assert.deepEqual(ids(applyAliases(play, [ATTALE_IS_CELIE])), ids(play));
  });

  it('changes nothing without aliases', () => {
    assert.equal(applyAliases(play, []), play);
  });
});

describe('aliasErrorOf', () => {
  it('accepts a character standing for others, new ones included', () => {
    assert.equal(aliasErrorOf(play, [], DUPONTS), undefined);
    assert.equal(aliasErrorOf(play, [DUPONTS], ATTALE_IS_CELIE), undefined);
  });

  it('accepts saying an alias again, to replace it', () => {
    assert.equal(
      aliasErrorOf(play, [ATTALE_IS_CELIE], { name: 'Attale', characters: ['Prusias'] }),
      undefined,
    );
  });

  it('refuses a name that is not a character of the play', () => {
    assert.equal(aliasErrorOf(play, [], { name: 'Tintin', characters: ['Célie'] }), 'unknownName');
    assert.equal(aliasErrorOf(play, [], { name: 'Tous', characters: ['Célie'] }), 'unknownName');
  });

  it('refuses an alias that stands for no character', () => {
    assert.equal(aliasErrorOf(play, [], { name: 'Attale', characters: [] }), 'noCharacters');
  });

  it('refuses a character named after itself, empty, or breaking a speaker line', () => {
    for (const character of ['Attale', '', ' Célie', 'Célie+Prusias', 'Célie (déguisée)']) {
      assert.equal(
        aliasErrorOf(play, [], { name: 'Attale', characters: [character] }),
        'invalidCharacter',
        character,
      );
    }
  });

  it('refuses an alias that would chain with another', () => {
    assert.equal(
      aliasErrorOf(play, [ATTALE_IS_CELIE], { name: 'Célie', characters: ['Prusias'] }),
      'chained',
    );
    assert.equal(
      aliasErrorOf(play, [ATTALE_IS_CELIE], { name: 'Prusias', characters: ['Attale'] }),
      'chained',
    );
  });
});
