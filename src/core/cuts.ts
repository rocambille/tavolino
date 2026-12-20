// A cut hides a scene or a block from the adapted play without changing the
// original text (decision 0003). Cuts are kept as the ids of what is cut.
// In an exported text, a cut is struck through between parentheses, which
// Imparato shows but doesn't read aloud (imparato-markdown, rules 24 to 26).

import type { Block, PlayStructure, Scene } from './play-structure.ts';
import { blockKindOf } from './play-structure.ts';

const STRUCK_TEXT_LINE = /^\(~~(.*)~~\)$/;
const STRUCK_TITLE = /^~~(.*)~~$/;

export function removeCuts(structure: PlayStructure, cutIds: Set<number>): PlayStructure {
  const withoutCutBlocks = mapScenes(structure, (scene) => ({
    ...scene,
    blocks: scene.blocks.filter((block) => !cutIds.has(block.id)),
  }));
  return {
    acts: withoutCutBlocks.acts.map((act) => ({
      ...act,
      scenes: act.scenes.filter((scene) => !cutIds.has(scene.id)),
    })),
  };
}

export function strikeCuts(structure: PlayStructure, cutIds: Set<number>): PlayStructure {
  return mapScenes(structure, (scene) => {
    if (cutIds.has(scene.id)) {
      return { ...scene, title: strikeTitle(scene.title), blocks: scene.blocks.map(strikeBlock) };
    }
    const blocks = scene.blocks.map((block) => (cutIds.has(block.id) ? strikeBlock(block) : block));
    return { ...scene, blocks };
  });
}

// The reverse of strikeCuts, for a text imported with its cuts. A struck part
// of a speech is not a cut the app knows: it stays in the text as it is.
export function parseStruckCuts(struckStructure: PlayStructure): {
  structure: PlayStructure;
  cutIds: Set<number>;
} {
  const scenes = struckStructure.acts.flatMap((act) => act.scenes);
  const cutIds = scenes.flatMap((scene) =>
    unstruckTitleOf(scene.title) === undefined
      ? scene.blocks.filter((block) => unstruckBlockOf(block) !== undefined).map(({ id }) => id)
      : [scene.id],
  );
  const structure = mapScenes(struckStructure, (scene) => ({
    ...scene,
    title: unstruckTitleOf(scene.title) ?? scene.title,
    blocks: scene.blocks.map((block) => unstruckBlockOf(block) ?? block),
  }));
  return { structure, cutIds: new Set(cutIds) };
}

export function hasSceneOrBlock({ acts }: PlayStructure, id: number): boolean {
  return acts.some((act) =>
    act.scenes.some((scene) => scene.id === id || scene.blocks.some((block) => block.id === id)),
  );
}

function mapScenes({ acts }: PlayStructure, mapScene: (scene: Scene) => Scene): PlayStructure {
  return { acts: acts.map((act) => ({ ...act, scenes: act.scenes.map(mapScene) })) };
}

function strikeTitle(title: string | undefined): string | undefined {
  return title === undefined ? undefined : `~~${title}~~`;
}

function strikeBlock(block: Block): Block {
  return { ...block, textLines: block.textLines.map((textLine) => `(~~${textLine}~~)`) };
}

function unstruckTitleOf(title: string | undefined): string | undefined {
  return title === undefined ? undefined : STRUCK_TITLE.exec(title)?.[1];
}

// Returns undefined unless every line of the block is struck.
function unstruckBlockOf(block: Block): Block | undefined {
  const textLines = block.textLines.map((textLine) => STRUCK_TEXT_LINE.exec(textLine)?.[1]);
  if (!textLines.every((textLine) => textLine !== undefined)) {
    return undefined;
  }
  return { ...block, kind: blockKindOf(textLines), textLines };
}
