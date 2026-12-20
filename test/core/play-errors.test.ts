import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import type { PlayError } from '../../src/core/play-errors.ts';
import { findExcerptErrors, findPlayErrors } from '../../src/core/play-errors.ts';

const lineNumbersOf = (errors: PlayError[]) => errors.map((error) => error.lineNumber);

describe('findExcerptErrors', () => {
  it('accepts a well-formed excerpt', () => {
    const excerpt = [
      '## Scène 8',
      '',
      '(Le prince de Conti entre.)',
      '',
      '@Le prince de Conti (troublé)',
      'Monsieur Molière… (Un temps.) Est-ce vous ?',
      '',
      '@Les deux:Molière+Madeleine',
      'Ah !',
    ].join('\n');

    assert.deepEqual(findExcerptErrors(excerpt), []);
  });

  it('rejects a heading deeper than ##', () => {
    assert.deepEqual(lineNumbersOf(findExcerptErrors('### Scène 1')), [1]);
  });

  it('rejects a heading with no title', () => {
    assert.deepEqual(lineNumbersOf(findExcerptErrors('#')), [1]);
  });

  it('rejects a speaker line with no name', () => {
    assert.deepEqual(lineNumbersOf(findExcerptErrors('@\nBonjour !')), [1]);
  });

  it('rejects a speaker line with no speech after it', () => {
    const excerpt = '@Molière\n\n@Le baron\nDe quoi ?';

    assert.deepEqual(lineNumbersOf(findExcerptErrors(excerpt)), [1]);
  });

  it('rejects a speaker line at the end of the text', () => {
    assert.deepEqual(lineNumbersOf(findExcerptErrors('@Molière\n')), [1]);
  });

  it('rejects a stage direction that is not closed on its line', () => {
    const excerpt = '@Molière\n(Un\ntemps)';

    assert.deepEqual(lineNumbersOf(findExcerptErrors(excerpt)), [2, 3]);
  });

  it('rejects a nested stage direction that is not closed', () => {
    assert.deepEqual(lineNumbersOf(findExcerptErrors('(Un temps (long)')), [1]);
  });

  it('rejects a closing parenthesis before its opening one', () => {
    assert.deepEqual(lineNumbersOf(findExcerptErrors(')Il sort.(')), [1]);
  });

  it('rejects markdown that Imparato does not support', () => {
    const excerpt = ['*Tartuffe*', '> citation', '- Molière', 'mot_clé'].join('\n');

    assert.deepEqual(lineNumbersOf(findExcerptErrors(excerpt)), [1, 2, 3, 4]);
  });

  it('rejects a character name spelled two ways', () => {
    const excerpt = [
      '@Molière',
      'Oui.',
      '',
      '@Moliere',
      'Non.',
      '',
      '@Les deux:MOLIÈRE+Madeleine',
      'Ah !',
    ].join('\n');

    assert.deepEqual(lineNumbersOf(findExcerptErrors(excerpt)), [4, 7]);
  });

  it('checks the names of characters, not the display name of an alias', () => {
    const excerpt = '@Orphée\nBonjour.\n\n@La Tête d’Orphée:Orphée\nOù est ma tête ?…';

    assert.deepEqual(findExcerptErrors(excerpt), []);
  });

  it('accepts text before the first heading', () => {
    assert.deepEqual(findExcerptErrors('@Molière\nOui.\n\n## Scène 2'), []);
  });
});

describe('findPlayErrors', () => {
  it('rejects text before the first heading', () => {
    const play = '\n@Molière\nOui.\n\n# Acte I';

    assert.deepEqual(lineNumbersOf(findPlayErrors(play)), [2]);
  });

  it('accepts a play without headings', () => {
    assert.deepEqual(findPlayErrors('@Molière\nOui.'), []);
  });

  it('also reports the errors an excerpt can have', () => {
    const play = '# Acte I\n\n@Molière\n(Un temps';

    assert.deepEqual(lineNumbersOf(findPlayErrors(play)), [4]);
  });
});

// Fixtures are copyrighted and may be absent from the repository.
const fixturesFolder = new URL('../fixtures/', import.meta.url);

describe('proofread fixtures', { skip: !existsSync(fixturesFolder) }, () => {
  const fixtureNames = readdirSync(fixturesFolder);

  for (const fixtureName of fixtureNames) {
    it(`finds no error in ${fixtureName}`, () => {
      const expectedPlay = readFileSync(
        new URL(`${fixtureName}/expected-play.md`, fixturesFolder),
        'utf8',
      );

      assert.deepEqual(findExcerptErrors(expectedPlay), []);
    });
  }
});
