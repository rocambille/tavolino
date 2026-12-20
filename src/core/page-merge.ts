// Joins ordered pages into the two output texts: play.md (Imparato syntax)
// and notes.md (front matter, standard markdown). Pages of another kind,
// such as the author's other works, are left out.

import { isBlank, isHeading, isSpeaker, isStageDirectionLine } from './imparato-lines.ts';
import type { Page } from './page-transcription.ts';

const HYPHEN = '-';
const STARTS_WITH_CAPITAL = /^\p{Lu}/u;

export function mergePages(orderedPages: Page[]): { play: string; notes: string } {
  return {
    play: mergePlayPages(orderedPages.filter((page) => page.kind === 'play')),
    notes: mergeFrontMatterPages(orderedPages.filter((page) => page.kind === 'frontMatter')),
  };
}

function mergePlayPages(playPages: Page[]): string {
  let mergedLines: string[] = [];
  for (const page of playPages) {
    const pageLines = withoutSurroundingBlankLines(page.text.split('\n'));
    const lastMergedLine = mergedLines.at(-1);
    const [firstPageLine, ...otherPageLines] = pageLines;
    if (firstPageLine === undefined) {
      continue;
    }
    if (lastMergedLine === undefined) {
      mergedLines = pageLines;
    } else if (page.startsMidParagraph) {
      const paragraph = joinParagraph(lastMergedLine, firstPageLine);
      mergedLines = [...mergedLines.slice(0, -1), paragraph, ...otherPageLines];
    } else if (continuesSpeech(pageLines)) {
      mergedLines = [...mergedLines, ...pageLines];
    } else {
      mergedLines = [...mergedLines, '', ...pageLines];
    }
  }
  return asText(mergedLines);
}

function mergeFrontMatterPages(frontMatterPages: Page[]): string {
  const frontMatterTexts = frontMatterPages.map((page) => page.text.trim());
  return asText(withoutSurroundingBlankLines(frontMatterTexts.join('\n\n').split('\n')));
}

// A page continues the previous speech when its first block reaches speech
// text before any speaker or heading. Directions alone form their own block.
function continuesSpeech(pageLines: string[]): boolean {
  const firstBlockEnd = pageLines.findIndex(isBlank);
  const firstBlock = firstBlockEnd === -1 ? pageLines : pageLines.slice(0, firstBlockEnd);
  const firstNonDirection = firstBlock.find((textLine) => !isStageDirectionLine(textLine));
  return (
    firstNonDirection !== undefined &&
    !isSpeaker(firstNonDirection) &&
    !isHeading(firstNonDirection)
  );
}

// A hyphen at the end of a page usually splits a word in syllables. Before a
// capital letter it is part of a compound name (Jean-Baptiste) and stays.
function joinParagraph(paragraphStart: string, paragraphEnd: string): string {
  if (!paragraphStart.endsWith(HYPHEN)) {
    return `${paragraphStart} ${paragraphEnd}`;
  }
  if (STARTS_WITH_CAPITAL.test(paragraphEnd)) {
    return paragraphStart + paragraphEnd;
  }
  return paragraphStart.slice(0, -HYPHEN.length) + paragraphEnd;
}

function withoutSurroundingBlankLines(textLines: string[]): string[] {
  const firstTextIndex = textLines.findIndex((textLine) => !isBlank(textLine));
  if (firstTextIndex === -1) {
    return [];
  }
  const lastTextIndex = textLines.findLastIndex((textLine) => !isBlank(textLine));
  return textLines.slice(firstTextIndex, lastTextIndex + 1);
}

function asText(textLines: string[]): string {
  return textLines.length === 0 ? '' : `${textLines.join('\n')}\n`;
}
