// Who plays which character. A character can be cast for the whole play and
// recast in one scene: the scene's casting wins there. Only one member plays
// a character in a given scene.

// No scene id: the whole play.
export type CastingSubject = { sceneId: number | undefined; character: string };
export type Casting = CastingSubject & { memberId: number };

export function castMemberIdOf(
  castings: Casting[],
  { sceneId, character }: CastingSubject,
): number | undefined {
  const castingIn = (castingSceneId: number | undefined) =>
    castings.find(
      (casting) => casting.sceneId === castingSceneId && casting.character === character,
    );
  return (castingIn(sceneId) ?? castingIn(undefined))?.memberId;
}
