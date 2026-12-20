// The conversion report: what the teacher must check while proofreading.

import type { PageGap } from './page-order.ts';
import type { Page } from './page-transcription.ts';
import type { PlayError } from './play-errors.ts';

export function buildReport({
  orderedPages,
  pageGaps,
  playErrors,
}: {
  orderedPages: Page[];
  pageGaps: PageGap[];
  playErrors: PlayError[];
}): string {
  return [
    '# Conversion report',
    section('Pages', pageTable(orderedPages)),
    section('Gaps in page numbers', bulletList(pageGaps.map(describePageGap))),
    section('Syntax errors in play.md', bulletList(playErrors.map(describePlayError))),
    section('Proofreading notes', bulletList(orderedPages.flatMap(describeProofreadingNotes))),
  ].join('\n\n');
}

function pageTable(orderedPages: Page[]): string {
  const rows = orderedPages.map(
    (page) => `| ${page.photoName} | ${page.pageNumber ?? '–'} | ${page.kind} |`,
  );
  return ['| Photo | Page | Kind |', '|---|---|---|', ...rows].join('\n');
}

function describePageGap({
  firstPageNumber,
  lastPageNumber,
  unnumberedPhotoNames,
}: PageGap): string {
  const pageRange =
    firstPageNumber === lastPageNumber
      ? `Page ${firstPageNumber}`
      : `Pages ${firstPageNumber}–${lastPageNumber}`;
  const pageCount = lastPageNumber - firstPageNumber + 1;
  const photoCount = unnumberedPhotoNames.length;
  if (photoCount === 0) {
    return `${pageRange}: no photo.`;
  }
  const photos = `${countOf(photoCount, 'photo')} without a printed number in between (${unnumberedPhotoNames.join(', ')})`;
  if (photoCount >= pageCount) {
    return `${pageRange}: ${photos}.`;
  }
  const otherPageCount = pageCount - photoCount;
  const otherPages =
    otherPageCount > 1 ? `the ${otherPageCount} other pages are` : 'the other page is';
  return `${pageRange}: ${photos}. Check that ${otherPages} blank.`;
}

function describePlayError(playError: PlayError): string {
  return `Line ${playError.lineNumber}: ${playError.message}`;
}

function describeProofreadingNotes(page: Page): string[] {
  const pageName = `Page ${page.pageNumber ?? '–'} (${page.photoName})`;
  return page.proofreadingNotes.map((note) => `${pageName}: ${note}`);
}

function countOf(count: number, noun: string): string {
  return `${count} ${noun}${count > 1 ? 's' : ''}`;
}

function bulletList(items: string[]): string {
  return items.length === 0 ? 'None.' : items.map((item) => `- ${item}`).join('\n');
}

function section(title: string, content: string): string {
  return `## ${title}\n\n${content}\n`;
}
