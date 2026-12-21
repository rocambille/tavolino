// Splits the text of a play into acts, scenes and blocks, and writes it back.
// Cuts, votes, casting and rehearsal notes attach to the ids given here, so a
// play is split only once, when it is imported. Later corrections edit it in
// place.

import { isBlank, isHeading, isSpeaker, isStageDirectionLine } from './imparato-lines.ts';

// A play without acts is a single act without a title.
export type PlayStructure = { acts: Act[] };
export type Act = { title: string | undefined; scenes: Scene[] };
// What a book prints between an act heading and its first scene is a scene
// without a title.
export type Scene = { id: number; title: string | undefined; blocks: Block[] };
export type Block = { id: number; kind: BlockKind; textLines: string[] };
export const BLOCK_KINDS = ['speech', 'stageDirection', 'deadText'] as const;
export type BlockKind = (typeof BLOCK_KINDS)[number];

type Section = { heading: string | undefined; textLines: string[] };

const ACT_MARK = '# ';
const SCENE_MARK = '## ';
const HEADING_MARKS = /^#+\s*/;

export function parsePlay(play: string): PlayStructure {
  const sections = splitIntoSections(play.split('\n'));
  const hasScenesInActs = sections.some(({ heading }) => heading?.startsWith(SCENE_MARK));
  const nextId = createIdSequence();
  const acts: Act[] = [];
  let currentAct: Act | undefined;
  for (const { heading, textLines } of sections) {
    const title = heading?.replace(HEADING_MARKS, '').trim();
    const opensAct = hasScenesInActs && heading?.startsWith(ACT_MARK);
    if (opensAct || currentAct === undefined) {
      currentAct = { title: opensAct ? title : undefined, scenes: [] };
      acts.push(currentAct);
    }
    const scene = parseScene(opensAct ? undefined : title, textLines, nextId);
    if (scene.title !== undefined || scene.blocks.length > 0) {
      currentAct.scenes.push(scene);
    }
  }
  return { acts };
}

function parseScene(title: string | undefined, textLines: string[], nextId: () => number): Scene {
  const id = nextId();
  const blocks = splitIntoBlocks(textLines).map((blockLines) => ({
    id: nextId(),
    kind: blockKindOf(blockLines),
    textLines: blockLines,
  }));
  return { id, title, blocks };
}

export function formatPlay({ acts }: PlayStructure): string {
  const hasActs = acts.some((act) => act.title !== undefined);
  const sceneMark = hasActs ? SCENE_MARK : ACT_MARK;
  const paragraphs = acts.flatMap((act) => [
    ...formatHeading(ACT_MARK, act.title),
    ...act.scenes.flatMap((scene) => [
      ...formatHeading(sceneMark, scene.title),
      ...scene.blocks.map((block) => block.textLines.join('\n')),
    ]),
  ]);
  return paragraphs.length === 0 ? '' : `${paragraphs.join('\n\n')}\n`;
}

export function mapScenes(
  { acts }: PlayStructure,
  mapScene: (scene: Scene) => Scene,
): PlayStructure {
  return { acts: acts.map((act) => ({ ...act, scenes: act.scenes.map(mapScene) })) };
}

function formatHeading(mark: string, title: string | undefined): string[] {
  return title === undefined ? [] : [mark + title];
}

function splitIntoSections(textLines: string[]): Section[] {
  const beforeFirstHeading: Section = { heading: undefined, textLines: [] };
  const sections = [beforeFirstHeading];
  let currentSection = beforeFirstHeading;
  for (const textLine of textLines) {
    if (isHeading(textLine)) {
      currentSection = { heading: textLine, textLines: [] };
      sections.push(currentSection);
    } else {
      currentSection.textLines.push(textLine);
    }
  }
  return beforeFirstHeading.textLines.every(isBlank) ? sections.slice(1) : sections;
}

// A block starts with a speaker line, or after a blank line, unless it is
// plain text going on with a speech.
export function splitIntoBlocks(textLines: string[]): string[][] {
  const blocks: string[][] = [];
  let followsBlankLine = false;
  for (const textLine of textLines) {
    if (isBlank(textLine)) {
      followsBlankLine = true;
      continue;
    }
    const currentBlock = blocks.at(-1);
    const startsBlock =
      isSpeaker(textLine) || (followsBlankLine && !continuesSpeech(currentBlock, textLine));
    if (currentBlock === undefined || startsBlock) {
      blocks.push([textLine]);
    } else {
      currentBlock.push(textLine);
    }
    followsBlankLine = false;
  }
  return blocks;
}

// After a blank line, a stage direction stands on its own, but plain text
// still belongs to the character who was speaking.
function continuesSpeech(block: string[] | undefined, textLine: string): boolean {
  return block !== undefined && isSpeech(block) && !isStageDirectionLine(textLine);
}

export function blockKindOf(blockLines: string[]): BlockKind {
  if (isSpeech(blockLines)) {
    return 'speech';
  }
  return blockLines.every(isStageDirectionLine) ? 'stageDirection' : 'deadText';
}

function isSpeech([firstLine = '']: string[]): boolean {
  return isSpeaker(firstLine);
}

function createIdSequence(): () => number {
  let lastId = 0;
  return () => {
    lastId += 1;
    return lastId;
  };
}
