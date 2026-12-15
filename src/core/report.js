// The conversion report: what the teacher must check while proofreading.

export function buildReport({ orderedPages, missingPageNumbers, playErrors }) {
  return [
    '# Conversion report',
    section('Pages', pageTable(orderedPages)),
    section('Missing pages', missingPageNumbers.join(', ') || 'None.'),
    section('Syntax errors in play.md', bulletList(playErrors.map(describePlayError))),
    section('Proofreading notes', bulletList(orderedPages.flatMap(describeProofreadingNotes))),
  ].join('\n\n');
}

function pageTable(orderedPages) {
  const rows = orderedPages.map(
    (page) => `| ${page.photoName} | ${page.pageNumber ?? '–'} | ${page.kind} |`,
  );
  return ['| Photo | Page | Kind |', '|---|---|---|', ...rows].join('\n');
}

function describePlayError(playError) {
  return `Line ${playError.lineNumber}: ${playError.message}`;
}

function describeProofreadingNotes(page) {
  const pageName = `Page ${page.pageNumber ?? '–'} (${page.photoName})`;
  return page.proofreadingNotes.map((note) => `${pageName}: ${note}`);
}

function bulletList(items) {
  return items.length === 0 ? 'None.' : items.map((item) => `- ${item}`).join('\n');
}

function section(title, content) {
  return `## ${title}\n\n${content}\n`;
}
