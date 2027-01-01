import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Casting } from '../../src/core/casting.ts';
import {
  castMemberIdOf,
  castScenesOf,
  isCastInEveryScene,
  rolesOf,
} from '../../src/core/casting.ts';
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

describe('rolesOf', () => {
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

describe('isCastInEveryScene', () => {
  it('finds a character cast for the whole play, or in each of its scenes', () => {
    const castings: Casting[] = [
      { sceneId: undefined, character: 'Molière', memberId: 1 },
      { sceneId: 1, character: 'Le baron', memberId: 2 },
      { sceneId: 4, character: 'Le baron', memberId: 1 },
    ];

    assert.equal(isCastInEveryScene(play, castings, 'Molière'), true);
    assert.equal(isCastInEveryScene(play, castings, 'Le baron'), true);
  });

  it('finds a character nobody plays in one of its scenes', () => {
    const castings: Casting[] = [{ sceneId: 1, character: 'Le baron', memberId: 2 }];

    assert.equal(isCastInEveryScene(play, castings, 'Le baron'), false);
    assert.equal(isCastInEveryScene(play, castings, 'Molière'), false);
  });
});

describe('castScenesOf', () => {
  // Scenes 1, 3 and 5.
  const threeScenes = parsePlay(`# Scène 1

@Molière
Oui.

# Scène 2

@Molière
Si.

# Scène 3

@Molière
Soit.

@Le baron
Non.
`);

  it('gives each member who plays the character the scenes they play it in', () => {
    const castings: Casting[] = [
      { sceneId: undefined, character: 'Molière', memberId: 2 },
      { sceneId: 1, character: 'Molière', memberId: 1 },
    ];

    assert.deepEqual(castScenesOf(threeScenes, castings, 'Molière'), [
      { memberId: 1, sceneIds: [1] },
      { memberId: 2, sceneIds: [3, 5] },
    ]);
  });

  it('gives the scenes where nobody plays the character yet last', () => {
    const castings: Casting[] = [{ sceneId: 3, character: 'Molière', memberId: 1 }];

    assert.deepEqual(castScenesOf(threeScenes, castings, 'Molière'), [
      { memberId: 1, sceneIds: [3] },
      { memberId: undefined, sceneIds: [1, 5] },
    ]);
    assert.deepEqual(castScenesOf(threeScenes, castings, 'Le baron'), [
      { memberId: undefined, sceneIds: [5] },
    ]);
  });
});
