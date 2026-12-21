import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Casting } from '../../src/core/casting.ts';
import { castMemberIdOf } from '../../src/core/casting.ts';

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
