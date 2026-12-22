// Who plays which character. A character can be cast for the whole play and
// recast in one scene: the scene's casting wins there. Only one member plays
// a character in a given scene.

import { charactersOfScene, scenesOf } from './characters.ts';
import type { PlayStructure } from './play-structure.ts';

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

// Someone plays the character in each scene it speaks in, cast for the whole
// play or scene by scene. Give the adapted play: nobody plays a cut scene.
export function isCastInEveryScene(
  structure: PlayStructure,
  castings: Casting[],
  character: string,
): boolean {
  return scenesOf(structure)
    .filter((scene) => charactersOfScene(scene).includes(character))
    .every((scene) => castMemberIdOf(castings, { sceneId: scene.id, character }) !== undefined);
}

// The roles of one member in one scene: the characters they play there.
export type SceneRoles = { sceneId: number; characters: string[] };

// In the order of the play, leaving out the scenes the member is not in.
// Give the adapted play: nobody plays a cut scene.
export function rolesOf(
  structure: PlayStructure,
  castings: Casting[],
  memberId: number,
): SceneRoles[] {
  return scenesOf(structure).flatMap((scene) => {
    const characters = charactersOfScene(scene).filter(
      (character) => castMemberIdOf(castings, { sceneId: scene.id, character }) === memberId,
    );
    return characters.length === 0 ? [] : [{ sceneId: scene.id, characters }];
  });
}
