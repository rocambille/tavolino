import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  charactersOfPlay,
  charactersOfScene,
  charactersOfSpeech,
} from '../../src/core/characters.ts';
import { parsePlay } from '../../src/core/play-structure.ts';

const play = parsePlay(`# Scène 1

(Molière entre.)

@Molière (troublé)
Oui.

@Les deux:Molière+Madeleine
Ah !

@Bruitage
dingdong

# Scène 2

@La Tête d’Orphée:Orphée
Non.

@Madeleine
Si.
`);
const [firstScene, secondScene] = play.acts.flatMap((act) => act.scenes);

describe('charactersOfScene', () => {
  it('lists who speaks, shared speeches and aliases included, once each', () => {
    assert.deepEqual(firstScene && charactersOfScene(firstScene), ['Molière', 'Madeleine']);
    assert.deepEqual(secondScene && charactersOfScene(secondScene), ['Orphée', 'Madeleine']);
  });
});

describe('charactersOfPlay', () => {
  it('lists every character in the order they first speak, without sound effects', () => {
    assert.deepEqual(charactersOfPlay(play), ['Molière', 'Madeleine', 'Orphée']);
  });
});

describe('charactersOfSpeech', () => {
  it('names who says a speech, and no one for a stage direction or a sound effect', () => {
    const [direction, speech, sharedSpeech, soundEffect] = firstScene?.blocks ?? [];
    assert.deepEqual(direction && charactersOfSpeech(direction), []);
    assert.deepEqual(speech && charactersOfSpeech(speech), ['Molière']);
    assert.deepEqual(sharedSpeech && charactersOfSpeech(sharedSpeech), ['Molière', 'Madeleine']);
    assert.deepEqual(soundEffect && charactersOfSpeech(soundEffect), []);
  });
});
