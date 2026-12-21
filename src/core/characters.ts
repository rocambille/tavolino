// The characters of a play come from its speaker lines: nobody types them.

import { characterNamesOf, speakerLabelOf } from './imparato-lines.ts';
import type { PlayStructure, Scene } from './play-structure.ts';

// A sound effect is a speech of this character (imparato-markdown, rule 23).
const SOUND_EFFECTS = 'Bruitage';

// In the order they first speak.
export function charactersOfScene({ blocks }: Scene): string[] {
  const characters = blocks
    .filter((block) => block.kind === 'speech')
    .flatMap(({ textLines: [speakerLine = ''] }) => characterNamesOf(speakerLabelOf(speakerLine)));
  return unique(characters).filter((character) => character !== SOUND_EFFECTS);
}

// In the order they first speak.
export function charactersOfPlay({ acts }: PlayStructure): string[] {
  return unique(acts.flatMap((act) => act.scenes.flatMap(charactersOfScene)));
}

function unique(characters: string[]): string[] {
  return [...new Set(characters)];
}

// Whether the character speaks in the scene, or anywhere in the play when no
// scene id is given.
export function speaksIn(
  structure: PlayStructure,
  sceneId: number | undefined,
  character: string,
): boolean {
  if (sceneId === undefined) {
    return charactersOfPlay(structure).includes(character);
  }
  const scene = scenesOf(structure).find(({ id }) => id === sceneId);
  return scene !== undefined && charactersOfScene(scene).includes(character);
}

export function scenesOf({ acts }: PlayStructure): Scene[] {
  return acts.flatMap((act) => act.scenes);
}
