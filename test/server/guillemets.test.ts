import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

// French pages keep guillemets with their words: a « once ended a line on
// its own. The space between them is written &nbsp;, \u00a0 in text that
// gets escaped, or typed as a no-break space.
const NO_BREAK_SPACE = '(?:&nbsp;|\\\\u00a0|\u00a0)';
const LOOSE_GUILLEMET = new RegExp(`«(?!${NO_BREAK_SPACE})|(?<!${NO_BREAK_SPACE})»`, 'g');

const SERVER_FOLDER = new URL('../../src/server/', import.meta.url);

function looseGuillemetLines(text: string): number[] {
  return [...text.matchAll(LOOSE_GUILLEMET)].map(
    (match) => text.slice(0, match.index).split('\n').length,
  );
}

function looseGuillemetsInServer(): string[] {
  const names = readdirSync(SERVER_FOLDER, { recursive: true, encoding: 'utf8' });
  return names.flatMap((name) => {
    if (!/\.(ts|js|css)$/.test(name)) {
      return [];
    }
    const text = readFileSync(new URL(name, SERVER_FOLDER), 'utf8');
    return looseGuillemetLines(text).map((line) => `${name}:${line}`);
  });
}

describe('guillemets', () => {
  it('finds one kept apart from its word', () => {
    const text = 'Cliquez sur «&nbsp;Voter&nbsp;».\nPuis sur « Valider\u00a0».';

    assert.deepEqual(looseGuillemetLines(text), [2]);
  });

  it('stay with their words in every page the server draws', () => {
    assert.deepEqual(looseGuillemetsInServer(), []);
  });
});
