// Corrects a reading error where it is (decision 0003): the passage keeps its
// id, so its cuts, notes, votes and casting stay attached to it.

import { scenesOf } from './characters.ts';
import { isHeading } from './imparato-lines.ts';
import type { Block, PlayStructure, Scene } from './play-structure.ts';
import { blockKindOf, mapScenes, splitIntoBlocks } from './play-structure.ts';

// What the teacher can correct: any block, and a scene's title.
export function correctionTargetOf(
  structure: PlayStructure,
  id: number,
): Scene | Block | undefined {
  for (const scene of scenesOf(structure)) {
    const block = scene.blocks.find((block) => block.id === id);
    if (block !== undefined) {
      return block;
    }
    if (scene.id === id && scene.title !== undefined) {
      return scene;
    }
  }
  return undefined;
}

// The corrected text may hold several blocks, such as a speech whose speaker
// was missed: the first keeps the block's id, the others get new ones.
// Returns undefined when there is no such block, or when the text is empty
// or holds a heading, which would change the play's scenes.
export function correctBlock(
  structure: PlayStructure,
  blockId: number,
  text: string,
): PlayStructure | undefined {
  const textLines = text.split('\n').map((textLine) => textLine.trimEnd());
  const blocksLines = splitIntoBlocks(textLines);
  if (blocksLines.length === 0 || textLines.some(isHeading) || !hasBlock(structure, blockId)) {
    return undefined;
  }
  let lastId = lastIdOf(structure);
  const correctedBlocks: Block[] = blocksLines.map((blockLines, index) => ({
    id: index === 0 ? blockId : ++lastId,
    kind: blockKindOf(blockLines),
    textLines: blockLines,
  }));
  return mapScenes(structure, (scene) => ({
    ...scene,
    blocks: scene.blocks.flatMap((block) => (block.id === blockId ? correctedBlocks : [block])),
  }));
}

// Only a scene that has a title: the text before an act's first scene has
// none.
export function correctSceneTitle(
  structure: PlayStructure,
  sceneId: number,
  title: string,
): PlayStructure | undefined {
  const correctedTitle = title.trim();
  const scene = scenesOf(structure).find((scene) => scene.id === sceneId);
  if (scene?.title === undefined || correctedTitle === '' || correctedTitle.includes('\n')) {
    return undefined;
  }
  return mapScenes(structure, (scene) =>
    scene.id === sceneId ? { ...scene, title: correctedTitle } : scene,
  );
}

function hasBlock(structure: PlayStructure, blockId: number): boolean {
  return scenesOf(structure).some((scene) => scene.blocks.some((block) => block.id === blockId));
}

// Ids are never taken away, so new ones go after the last.
function lastIdOf(structure: PlayStructure): number {
  return Math.max(
    0,
    ...scenesOf(structure).flatMap((scene) => [scene.id, ...scene.blocks.map(({ id }) => id)]),
  );
}
