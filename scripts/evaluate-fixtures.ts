// Usage: npm run evaluate
// Converts the photos of every proofread fixture with Claude (this costs
// money) and compares the result with the fixture's expected files. Actual
// outputs are written to output/evaluation/<fixture>/ for diffing.

import { readdir, readFile } from 'node:fs/promises';
import Anthropic from '@anthropic-ai/sdk';
import { transcribePhoto } from '../src/adapters/claude-transcriber.ts';
import {
  listPhotoPaths,
  readPhoto,
  readSkill,
  writeTextFiles,
} from '../src/adapters/local-files.ts';
import { convertExcerpt } from '../src/core/conversion.ts';
import { buildSystemPrompt } from '../src/core/page-transcription.ts';

const FIXTURES_FOLDER = 'test/fixtures';
const EVALUATION_FOLDER = 'output/evaluation';

const client = new Anthropic();
const systemPrompt = buildSystemPrompt({
  syntaxSkill: await readSkill('imparato-markdown'),
  transcriptionSkill: await readSkill('transcribe-play'),
});

let mismatchCount = 0;
for (const fixtureName of await readdir(FIXTURES_FOLDER)) {
  const fixtureFolder = `${FIXTURES_FOLDER}/${fixtureName}`;
  const photos = await Promise.all((await listPhotoPaths([fixtureFolder])).map(readPhoto));
  const actual = await convertExcerpt(photos, (photo) =>
    transcribePhoto(client, systemPrompt, photo),
  );
  const expected = {
    play: await readFile(`${fixtureFolder}/expected-play.md`, 'utf8'),
    notes: await readFile(`${fixtureFolder}/expected-notes.md`, 'utf8').catch(() => ''),
  };
  await writeTextFiles(`${EVALUATION_FOLDER}/${fixtureName}`, {
    'play.md': actual.play,
    'notes.md': actual.notes,
    'report.md': actual.report,
  });
  for (const output of ['play', 'notes'] as const) {
    const isMatch = actual[output] === expected[output];
    if (!isMatch) mismatchCount += 1;
    console.log(`${isMatch ? '✔' : '✖'} ${fixtureName}: ${output}.md`);
  }
}
console.log(`${mismatchCount} mismatch(es). Actual outputs are in ${EVALUATION_FOLDER}/.`);
process.exitCode = mismatchCount === 0 ? 0 : 1;
