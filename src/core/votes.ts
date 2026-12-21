// A member votes for a scene, or for a character in the whole play or in one
// scene. For a character, the vote given for a scene wins in that scene.

export const VOTE_LEVELS = ['love', 'like', 'unsure', 'no'] as const;

export type VoteLevel = (typeof VOTE_LEVELS)[number];

// No scene id: the whole play. No character: the scene itself.
export type VoteSubject = { sceneId: number | undefined; character: string | undefined };
export type Vote = VoteSubject & { memberId: number; level: VoteLevel };

export function isVoteLevel(value: unknown): value is VoteLevel {
  return VOTE_LEVELS.some((level) => level === value);
}

// One vote per member who has one: for a character in a scene, the vote for
// the scene, or else the vote for the whole play.
export function votesFor(votes: Vote[], { sceneId, character }: VoteSubject): Vote[] {
  const isFor = (vote: Vote, voteSceneId: number | undefined) =>
    vote.sceneId === voteSceneId && vote.character === character;
  const sceneVotes = votes.filter((vote) => isFor(vote, sceneId));
  if (sceneId === undefined || character === undefined) {
    return sceneVotes;
  }
  const membersWithSceneVote = new Set(sceneVotes.map((vote) => vote.memberId));
  const playVotes = votes.filter(
    (vote) => isFor(vote, undefined) && !membersWithSceneVote.has(vote.memberId),
  );
  return [...sceneVotes, ...playVotes];
}

export function membersWithoutVote<Member extends { id: number }>(
  members: Member[],
  votes: Vote[],
): Member[] {
  const voterIds = new Set(votes.map((vote) => vote.memberId));
  return members.filter((member) => !voterIds.has(member.id));
}
