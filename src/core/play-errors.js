// Checks a text against the validation checklist of the imparato-markdown
// skill. Each error is { lineNumber, message }, with lines counted from 1.

const HEADING_MARK = '#';
const SPEAKER_MARK = '@';
const VALID_HEADING = /^#{1,2} \S/;
const UNSUPPORTED_MARKDOWN = /[*_]|^>|^- /;
const STAGE_DIRECTION_AT_END = /\s*\(.*\)\s*$/;

export function findPlayErrors(play) {
  const textLines = play.split('\n');
  return sortByLineNumber([
    ...findTextBeforeFirstHeading(textLines),
    ...findExcerptErrors(play),
  ]);
}

export function findExcerptErrors(excerpt) {
  const textLines = excerpt.split('\n');
  return sortByLineNumber([
    ...findLineErrors(textLines),
    ...findInconsistentCharacterNames(textLines),
  ]);
}

function findTextBeforeFirstHeading(textLines) {
  const firstHeadingIndex = textLines.findIndex(isHeading);
  const firstTextIndex = textLines.findIndex(isNotBlank);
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

function findLineErrors(textLines) {
  return textLines.flatMap((textLine, index) => {
    const messages = [
      checkHeading(textLine),
      checkSpeaker(textLine, textLines[index + 1]),
      checkParentheses(textLine),
      checkUnsupportedMarkdown(textLine),
    ].filter(Boolean);
    return messages.map((message) => ({ lineNumber: index + 1, message }));
  });
}

function checkHeading(textLine) {
  if (isHeading(textLine) && !VALID_HEADING.test(textLine)) {
    return 'A heading is "# Title" or "## Title".';
  }
}

function checkSpeaker(textLine, nextTextLine) {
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
function checkParentheses(textLine) {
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

function checkUnsupportedMarkdown(textLine) {
  if (UNSUPPORTED_MARKDOWN.test(textLine)) {
    return 'Imparato does not support "*", "_", ">" or "- " lists.';
  }
}

function findInconsistentCharacterNames(textLines) {
  const firstSpellingByKey = new Map();
  const errors = [];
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
function characterNamesOf(speakerLabel) {
  const labelWithoutStageDirection = speakerLabel.replace(STAGE_DIRECTION_AT_END, '');
  const [displayName, characterList] = labelWithoutStageDirection.split(':');
  if (characterList === undefined) {
    return [displayName.trim()];
  }
  return characterList.split('+').map((characterName) => characterName.trim());
}

function comparisonKeyOf(characterName) {
  return characterName
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/’/g, "'")
    .toLowerCase();
}

function speakerLabelOf(textLine) {
  return textLine.slice(SPEAKER_MARK.length).trim();
}

function isSpeechText(textLine) {
  return isNotBlank(textLine) && !isSpeaker(textLine) && !isHeading(textLine);
}

function isHeading(textLine) {
  return textLine.startsWith(HEADING_MARK);
}

function isSpeaker(textLine) {
  return textLine.startsWith(SPEAKER_MARK);
}

function isNotBlank(textLine) {
  return textLine !== undefined && textLine.trim() !== '';
}

function sortByLineNumber(errors) {
  return errors.toSorted((first, second) => first.lineNumber - second.lineNumber);
}
