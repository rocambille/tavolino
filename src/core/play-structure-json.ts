// Reads back a play structure saved as JSON. Stored data is checked like any
// data from outside: a play saved by an older version must fail loudly.

import type { Act, Block, BlockKind, PlayStructure, Scene } from './play-structure.ts';
import { BLOCK_KINDS } from './play-structure.ts';

type Fields = Record<string, unknown>;

export function parseStructureJson(json: string): PlayStructure {
  const structure = fieldsOf(JSON.parse(json));
  return { acts: listOf(structure.acts).map(actOf) };
}

function actOf(value: unknown): Act {
  const act = fieldsOf(value);
  return { title: optionalTitleOf(act.title), scenes: listOf(act.scenes).map(sceneOf) };
}

function sceneOf(value: unknown): Scene {
  const scene = fieldsOf(value);
  return {
    id: idOf(scene.id),
    title: optionalTitleOf(scene.title),
    blocks: listOf(scene.blocks).map(blockOf),
  };
}

function blockOf(value: unknown): Block {
  const block = fieldsOf(value);
  return { id: idOf(block.id), kind: kindOf(block.kind), textLines: textLinesOf(block.textLines) };
}

function fieldsOf(value: unknown): Fields {
  if (!isFields(value)) {
    throw invalidStructure('an object', value);
  }
  return value;
}

function listOf(value: unknown): unknown[] {
  if (!Array.isArray(value)) {
    throw invalidStructure('a list', value);
  }
  return value;
}

// JSON leaves out a missing title.
function optionalTitleOf(value: unknown): string | undefined {
  if (value !== undefined && typeof value !== 'string') {
    throw invalidStructure('a title', value);
  }
  return value;
}

function idOf(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw invalidStructure('an id', value);
  }
  return value;
}

function kindOf(value: unknown): BlockKind {
  const kind = BLOCK_KINDS.find((blockKind) => blockKind === value);
  if (kind === undefined) {
    throw invalidStructure(`one of ${BLOCK_KINDS.join(', ')}`, value);
  }
  return kind;
}

function textLinesOf(value: unknown): string[] {
  const textLines = listOf(value);
  if (!textLines.every((textLine) => typeof textLine === 'string')) {
    throw invalidStructure('text lines', value);
  }
  return textLines;
}

function isFields(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function invalidStructure(expected: string, value: unknown): Error {
  return new Error(
    `A stored play structure has ${JSON.stringify(value)} where ${expected} was expected.`,
  );
}
