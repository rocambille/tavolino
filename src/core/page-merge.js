// Joins ordered pages into the two output texts: play.md (Imparato syntax)
// and notes.md (front matter, standard markdown). Pages of another kind,
// such as the author's other works, are left out.

import { isBlank, isHeading, isSpeaker, isStageDirectionLine } from './imparato-lines.js';

const HYPHEN = '-';
const STARTS_WITH_CAPITAL = /^\p{Lu}/u;

export function mergePages(orderedPages) {
  return {
    play: mergePlayPages(orderedPages.filter((page) => page.kind === 'play')),
    notes: mergeFrontMatterPages(orderedPages.filter((page) => page.kind === 'frontMatter')),
  };
}

function mergePlayPages(playPages) {
  let mergedLines = [];
  for (const page of playPages) {
    const pageLines = withoutSurroundingBlankLines(page.text.split('\n'));
    if (mergedLines.length === 0) {
      mergedLines = pageLines;
    } else if (page.startsMidParagraph) {
      const [paragraphEnd, ...otherPageLines] = pageLines;
      const paragraph = joinParagraph(mergedLines.at(-1), paragraphEnd);
      mergedLines = [...mergedLines.slice(0, -1), paragraph, ...otherPageLines];
    } else if (continuesSpeech(pageLines)) {
      mergedLines = [...mergedLines, ...pageLines];
    } else {
      mergedLines = [...mergedLines, '', ...pageLines];
    }
  }
  return asText(mergedLines);
}

function mergeFrontMatterPages(frontMatterPages) {
  const frontMatterTexts = frontMatterPages.map((page) => page.text.trim());
  return asText(withoutSurroundingBlankLines(frontMatterTexts.join('\n\n').split('\n')));
}

// A page continues the previous speech when its first block reaches speech
// text before any speaker or heading. Directions alone form their own block.
function continuesSpeech(pageLines) {
  const firstBlockEnd = pageLines.findIndex(isBlank);
  const firstBlock = firstBlockEnd === -1 ? pageLines : pageLines.slice(0, firstBlockEnd);
  const firstNonDirection = firstBlock.find((textLine) => !isStageDirectionLine(textLine));
  return (
    firstNonDirection !== undefined && !isSpeaker(firstNonDirection) && !isHeading(firstNonDirection)
  );
}

// A hyphen at the end of a page usually splits a word in syllables. Before a
// capital letter it is part of a compound name (Jean-Baptiste) and stays.
function joinParagraph(paragraphStart, paragraphEnd) {
  if (!paragraphStart.endsWith(HYPHEN)) {
    return `${paragraphStart} ${paragraphEnd}`;
  }
  if (STARTS_WITH_CAPITAL.test(paragraphEnd)) {
    return paragraphStart + paragraphEnd;
  }
  return paragraphStart.slice(0, -HYPHEN.length) + paragraphEnd;
}

function withoutSurroundingBlankLines(textLines) {
  const firstTextIndex = textLines.findIndex((textLine) => !isBlank(textLine));
  if (firstTextIndex === -1) {
    return [];
  }
  const lastTextIndex = textLines.findLastIndex((textLine) => !isBlank(textLine));
  return textLines.slice(firstTextIndex, lastTextIndex + 1);
}

function asText(textLines) {
  return textLines.length === 0 ? '' : `${textLines.join('\n')}\n`;
}
