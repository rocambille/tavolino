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

// The scenes one member plays a character in. No member id: the scenes where
// nobody plays it yet.
export type CastScenes = { memberId: number | undefined; sceneIds: number[] };

// Each member who plays the character, in the order they first do, then the
// scenes where nobody does; each with its scenes, in the order of the play.
// Give the adapted play: nobody plays a cut scene.
export function castScenesOf(
  structure: PlayStructure,
  castings: Casting[],
  character: string,
): CastScenes[] {
  const sceneIdsByMember = new Map<number | undefined, number[]>();
  for (const scene of scenesOf(structure)) {
    if (charactersOfScene(scene).includes(character)) {
      const memberId = castMemberIdOf(castings, { sceneId: scene.id, character });
      sceneIdsByMember.set(memberId, [...(sceneIdsByMember.get(memberId) ?? []), scene.id]);
    }
  }
  const castScenes = [...sceneIdsByMember].map(([memberId, sceneIds]) => ({ memberId, sceneIds }));
  return [
    ...castScenes.filter(({ memberId }) => memberId !== undefined),
    ...castScenes.filter(({ memberId }) => memberId === undefined),
  ];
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
