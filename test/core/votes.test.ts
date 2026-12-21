import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Vote } from '../../src/core/votes.ts';
import { isVoteLevel, membersWithoutVote, votesFor } from '../../src/core/votes.ts';

const votes: Vote[] = [
  { memberId: 1, sceneId: undefined, character: 'Molière', level: 'love' },
  { memberId: 2, sceneId: undefined, character: 'Molière', level: 'like' },
  { memberId: 2, sceneId: 7, character: 'Molière', level: 'no' },
  { memberId: 3, sceneId: 7, character: undefined, level: 'unsure' },
];

describe('votesFor', () => {
  it('gives the votes for the whole play', () => {
    const levels = votesFor(votes, { sceneId: undefined, character: 'Molière' }).map((vote) => [
      vote.memberId,
      vote.level,
    ]);

    assert.deepEqual(levels, [
      [1, 'love'],
      [2, 'like'],
    ]);
  });

  it('lets a vote for a scene win over the vote for the whole play', () => {
    const levels = votesFor(votes, { sceneId: 7, character: 'Molière' }).map((vote) => [
      vote.memberId,
      vote.level,
    ]);

    assert.deepEqual(levels, [
      [2, 'no'],
      [1, 'love'],
    ]);
  });

  it('keeps the votes for a scene apart from those for its characters', () => {
    const memberIds = votesFor(votes, { sceneId: 7, character: undefined }).map(
      (vote) => vote.memberId,
    );

    assert.deepEqual(memberIds, [3]);
  });
});

describe('membersWithoutVote', () => {
  it('finds the members who have not voted at all', () => {
    const members = [1, 2, 3, 4].map((id) => ({ id }));

    assert.deepEqual(membersWithoutVote(members, votes), [{ id: 4 }]);
  });
});

describe('isVoteLevel', () => {
  it('knows the four levels, and only those', () => {
    assert.equal(isVoteLevel('love'), true);
    assert.equal(isVoteLevel('hate'), false);
  });
});
