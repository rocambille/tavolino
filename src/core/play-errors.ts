// Checks a text against the validation checklist of the imparato-markdown
// skill. Each error is { lineNumber, message }, with lines counted from 1.

import { isBlank, isHeading, isSpeaker, speakerLabelOf } from './imparato-lines.ts';

export type PlayError = { lineNumber: number; message: string };

const VALID_HEADING = /^#{1,2} \S/;
const UNSUPPORTED_MARKDOWN = /[*_]|^>|^- /;
const STAGE_DIRECTION_AT_END = /\s*\(.*\)\s*$/;

export function findPlayErrors(play: string): PlayError[] {
  const textLines = play.split('\n');
  return sortByLineNumber([...findTextBeforeFirstHeading(textLines), ...findExcerptErrors(play)]);
}

export function findExcerptErrors(excerpt: string): PlayError[] {
  const textLines = excerpt.split('\n');
  return sortByLineNumber([
    ...findLineErrors(textLines),
    ...findInconsistentCharacterNames(textLines),
  ]);
}

function findTextBeforeFirstHeading(textLines: string[]): PlayError[] {
  const firstHeadingIndex = textLines.findIndex(isHeading);
  const firstTextIndex = textLines.findIndex((textLine) => !isBlank(textLine));
  if (firstHeadingIndex <= firstTextIndex) {
    return [];
  }
  return [
    {
      lineNumber: firstTextIndex + 1,
      message: 'Imparato ignores text before the first heading.',
    },
  ];
}

function findLineErrors(textLines: string[]): PlayError[] {
  return textLines.flatMap((textLine, index) => {
    const messages = [
      checkHeading(textLine),
      checkSpeaker(textLine, textLines[index + 1]),
      checkParentheses(textLine),
      checkUnsupportedMarkdown(textLine),
    ].filter((message) => message !== undefined);
    return messages.map((message) => ({ lineNumber: index + 1, message }));
  });
}

function checkHeading(textLine: string) {
  if (isHeading(textLine) && !VALID_HEADING.test(textLine)) {
    return 'A heading is "# Title" or "## Title".';
  }
}

function checkSpeaker(textLine: string, nextTextLine: string | undefined) {
  if (!isSpeaker(textLine)) {
    return;
  }
  if (speakerLabelOf(textLine) === '') {
    return 'A speaker line needs a name after "@".';
  }
  if (!isSpeechText(nextTextLine)) {
    return 'A speaker line must be followed by the speech, on the next line.';
  }
}

// A stage direction opens and closes on the same line, nested ones included.
function checkParentheses(textLine: string) {
  let depth = 0;
  for (const character of textLine) {
    if (character === '(') depth += 1;
    if (character === ')') depth -= 1;
    if (depth < 0) {
      return 'A ")" closes a stage direction that was never opened.';
    }
  }
  if (depth > 0) {
    return 'A stage direction must close on the line where it opens.';
  }
}

function checkUnsupportedMarkdown(textLine: string) {
  if (UNSUPPORTED_MARKDOWN.test(textLine)) {
    return 'Imparato does not support "*", "_", ">" or "- " lists.';
  }
}

function findInconsistentCharacterNames(textLines: string[]): PlayError[] {
  const firstSpellingByKey = new Map<string, string>();
  const errors: PlayError[] = [];
  textLines.forEach((textLine, index) => {
    if (!isSpeaker(textLine)) {
      return;
    }
    for (const characterName of characterNamesOf(speakerLabelOf(textLine))) {
      const key = comparisonKeyOf(characterName);
      const firstSpelling = firstSpellingByKey.get(key) ?? characterName;
      firstSpellingByKey.set(key, firstSpelling);
      if (characterName !== firstSpelling) {
        errors.push({
          lineNumber: index + 1,
          message: `"${characterName}" is spelled "${firstSpelling}" earlier.`,
        });
      }
    }
  });
  return errors;
}

// "@Les deux:Armande+Henriette (enjouée)" names Armande and Henriette.
// "@La Tête d’Orphée:Orphée" names Orphée. "@Armande" names Armande.
function characterNamesOf(speakerLabel: string): string[] {
  const labelWithoutStageDirection = speakerLabel.replace(STAGE_DIRECTION_AT_END, '');
  const [displayName = '', characterList] = labelWithoutStageDirection.split(':');
  if (characterList === undefined) {
    return [displayName.trim()];
  }
  return characterList.split('+').map((characterName) => characterName.trim());
}

function comparisonKeyOf(characterName: string): string {
  return characterName
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/’/g, "'")
    .toLowerCase();
}

function isSpeechText(textLine: string | undefined): boolean {
  return (
    textLine !== undefined && !isBlank(textLine) && !isSpeaker(textLine) && !isHeading(textLine)
  );
}

function sortByLineNumber(errors: PlayError[]): PlayError[] {
  return errors.toSorted((first, second) => first.lineNumber - second.lineNumber);
}
