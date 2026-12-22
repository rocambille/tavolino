// An alias says that a speaker name stands for other characters, in the whole
// play: "Attale" is Célie, "Dupont et Dupont" is Dupont and Et Dupont. Like a
// cut, it is kept apart from the original text (decision 0008). Applied, the
// speeches keep the name the book prints and become those characters', in
// Imparato's syntax (imparato-markdown, rules 10 and 11): "@Attale" becomes
// "@Attale:Célie", as if the book had said so.

import { charactersOfPlay } from './characters.ts';
import { characterNamesOf, displayedSpeakerOf, speakerLabelOf } from './imparato-lines.ts';
import type { Block, PlayStructure } from './play-structure.ts';
import { mapScenes } from './play-structure.ts';

export type Alias = { name: string; characters: string[] };

// Why an alias cannot be said: its name is not a character of the play, it
// stands for no character or for one whose name breaks Imparato's syntax, or
// it would chain with another alias.
export type AliasError = 'unknownName' | 'noCharacters' | 'invalidCharacter' | 'chained';

export const MAX_CHARACTER_NAME_LENGTH = 100;
// What a character's name cannot hold: it would end the name, or the list of
// names, in a speaker line.
const SPEAKER_LINE_MARKS = /[@:+()]/;

export function applyAliases(structure: PlayStructure, aliases: Alias[]): PlayStructure {
  if (aliases.length === 0) {
    return structure;
  }
  const charactersByName = new Map(aliases.map(({ name, characters }) => [name, characters]));
  return mapScenes(structure, (scene) => ({
    ...scene,
    blocks: scene.blocks.map((block) => withAliasedSpeaker(block, charactersByName)),
  }));
}

// A shared speech keeps its label, and an alias in its list of characters
// gives way to the characters it stands for: "@Tous:Attale+Prusias" becomes
// "@Tous:Célie+Prusias".
function withAliasedSpeaker(block: Block, charactersByName: Map<string, string[]>): Block {
  const [speakerLine, ...speechLines] = block.textLines;
  if (block.kind !== 'speech' || speakerLine === undefined) {
    return block;
  }
  const speakerLabel = speakerLabelOf(speakerLine);
  const characters = characterNamesOf(speakerLabel);
  if (!characters.some((character) => charactersByName.has(character))) {
    return block;
  }
  const aliasedCharacters = new Set(
    characters.flatMap((character) => charactersByName.get(character) ?? [character]),
  );
  const { name, stageDirection } = displayedSpeakerOf(speakerLabel);
  const label = [`${name}:${[...aliasedCharacters].join('+')}`, stageDirection]
    .filter((part) => part !== '')
    .join(' ');
  return { ...block, textLines: [`@${label}`, ...speechLines] };
}

// Saying again an alias for the same name replaces it.
export function aliasErrorOf(
  originalStructure: PlayStructure,
  aliases: Alias[],
  { name, characters }: Alias,
): AliasError | undefined {
  const otherAliases = aliases.filter((alias) => alias.name !== name);
  if (!charactersOfPlay(applyAliases(originalStructure, otherAliases)).includes(name)) {
    return 'unknownName';
  }
  if (characters.length === 0) {
    return 'noCharacters';
  }
  if (!characters.every((character) => isValidCharacter(character, name))) {
    return 'invalidCharacter';
  }
  const otherNames = otherAliases.map((alias) => alias.name);
  const otherCharacters = otherAliases.flatMap((alias) => alias.characters);
  if (characters.some((character) => otherNames.includes(character))) {
    return 'chained';
  }
  return otherCharacters.includes(name) ? 'chained' : undefined;
}

function isValidCharacter(character: string, aliasName: string): boolean {
  return (
    character !== '' &&
    character === character.trim() &&
    character !== aliasName &&
    character.length <= MAX_CHARACTER_NAME_LENGTH &&
    !SPEAKER_LINE_MARKS.test(character)
  );
}
