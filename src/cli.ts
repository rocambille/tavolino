// Usage: npm run convert -- <output-folder> <photo folder or photo>...
// Writes play.md, notes.md and report.md to the output folder. Pages already
// read are taken from output/page-cache/ instead of being paid for again.

import Anthropic from '@anthropic-ai/sdk';
import { transcribePhoto } from './adapters/claude-transcriber.ts';
import type { Photo } from './adapters/local-files.ts';
import { listPhotoPaths, readPhoto, readSkill, writeTextFiles } from './adapters/local-files.ts';
import { withPageCache } from './adapters/page-cache.ts';
import { convertPlay } from './core/conversion.ts';
import { buildSystemPrompt } from './core/page-transcription.ts';

const PAGE_CACHE_FOLDER = 'output/page-cache';

const [outputFolder, ...photoSources] = process.argv.slice(2);
if (outputFolder === undefined || photoSources.length === 0) {
  console.error('Usage: npm run convert -- <output-folder> <photo folder or photo>...');
  process.exit(1);
}

const client = new Anthropic();
const systemPrompt = buildSystemPrompt({
  syntaxSkill: await readSkill('imparato-markdown'),
  transcriptionSkill: await readSkill('transcribe-play'),
});
const photos = await Promise.all((await listPhotoPaths(photoSources)).map(readPhoto));

const transcribeUncachedPhoto = async (photo: Photo) => {
  const page = await transcribePhoto(client, systemPrompt, photo);
  console.log(`Read ${photo.name} with Claude: page ${page.pageNumber ?? '–'} (${page.kind})`);
  return page;
};
const { play, notes, report } = await convertPlay(
  photos,
  withPageCache(transcribeUncachedPhoto, PAGE_CACHE_FOLDER),
);

await writeTextFiles(outputFolder, { 'play.md': play, 'notes.md': notes, 'report.md': report });
console.log(`Wrote play.md, notes.md and report.md to ${outputFolder}`);
