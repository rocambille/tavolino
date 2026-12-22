import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Casting } from '../../src/core/casting.ts';
import { castMemberIdOf, rolesOf } from '../../src/core/casting.ts';
import { parsePlay } from '../../src/core/play-structure.ts';

const castings: Casting[] = [
  { sceneId: undefined, character: 'Molière', memberId: 1 },
  { sceneId: 7, character: 'Molière', memberId: 2 },
];

describe('castMemberIdOf', () => {
  it('casts a character for the whole play', () => {
    assert.equal(castMemberIdOf(castings, { sceneId: 3, character: 'Molière' }), 1);
  });

  it('lets the casting of a scene win in that scene', () => {
    assert.equal(castMemberIdOf(castings, { sceneId: 7, character: 'Molière' }), 2);
  });

  it('casts no one for a character nobody plays yet', () => {
    assert.equal(castMemberIdOf(castings, { sceneId: 7, character: 'Le baron' }), undefined);
  });
});

describe('rolesOf', () => {
  // Scenes 1 and 4; speeches 2, 3, 5 and 6.
  const play = parsePlay(`# Scène 1

@Molière
Oui.

@Le baron
Non.

# Scène 2

@Molière
Si.

@Le baron
Soit.
`);

  it('lists the scenes a member plays in, with their characters', () => {
    const marieAndPaul: Casting[] = [
      { sceneId: undefined, character: 'Molière', memberId: 1 },
      { sceneId: 4, character: 'Molière', memberId: 2 },
      { sceneId: 4, character: 'Le baron', memberId: 1 },
    ];

    assert.deepEqual(rolesOf(play, marieAndPaul, 1), [
      { sceneId: 1, characters: ['Molière'] },
      { sceneId: 4, characters: ['Le baron'] },
    ]);
    assert.deepEqual(rolesOf(play, marieAndPaul, 2), [{ sceneId: 4, characters: ['Molière'] }]);
    assert.deepEqual(rolesOf(play, marieAndPaul, 3), []);
  });
});
