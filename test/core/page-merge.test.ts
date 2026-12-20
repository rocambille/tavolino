import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mergePages } from '../../src/core/page-merge.ts';
import type { Page, PageKind } from '../../src/core/page-transcription.ts';

const pageOf = (kind: PageKind, text: string, startsMidParagraph = false): Page => ({
  photoName: 'photo.jpeg',
  pageNumber: null,
  kind,
  startsMidParagraph,
  text,
  proofreadingNotes: [],
});
const playPage = (text: string, startsMidParagraph = false) =>
  pageOf('play', text, startsMidParagraph);

describe('mergePages', () => {
  it('separates pages that start a new block with a blank line', () => {
    const pages = [playPage('@Molière\nOui.\n'), playPage('## Scène 2\n\n@Le baron\nDe quoi ?\n')];

    assert.equal(mergePages(pages).play, '@Molière\nOui.\n\n## Scène 2\n\n@Le baron\nDe quoi ?\n');
  });

  it('keeps stage directions that open a page as their own block', () => {
    const pages = [playPage('@Molière\nOui.'), playPage('(Silence.)\n\n@Madeleine\nFin.')];

    assert.equal(mergePages(pages).play, '@Molière\nOui.\n\n(Silence.)\n\n@Madeleine\nFin.\n');
  });

  it('continues the speech when a page opens with a new paragraph', () => {
    const pages = [playPage('@Molière\nMerci !'), playPage('(Il sort.)\nC’est bon.')];

    assert.equal(mergePages(pages).play, '@Molière\nMerci !\n(Il sort.)\nC’est bon.\n');
  });

  it('joins a paragraph cut by the page break', () => {
    const pages = [
      playPage('@Le baron\nC’est vous qui souhaitez jouer sur'),
      playPage('notre place de village ?', true),
    ];

    assert.equal(
      mergePages(pages).play,
      '@Le baron\nC’est vous qui souhaitez jouer sur notre place de village ?\n',
    );
  });

  it('rejoins a word hyphenated across the page break', () => {
    const pages = [playPage('@Molière\nEt si, malheu-'), playPage('reusement, on le sait…', true)];

    assert.equal(mergePages(pages).play, '@Molière\nEt si, malheureusement, on le sait…\n');
  });

  it('keeps the hyphen of a compound name cut by the page break', () => {
    const pages = [
      playPage('@Celui qui raconte\nEn 1622, Jean-'),
      playPage('Baptiste naît.', true),
    ];

    assert.equal(mergePages(pages).play, '@Celui qui raconte\nEn 1622, Jean-Baptiste naît.\n');
  });

  it('skips a play page with no text', () => {
    const pages = [playPage('@Molière\nOui.'), playPage('', true), playPage('@Madeleine\nNon.')];

    assert.equal(mergePages(pages).play, '@Molière\nOui.\n\n@Madeleine\nNon.\n');
  });

  it('gives empty notes when there is no front matter', () => {
    assert.equal(mergePages([playPage('# Acte I')]).notes, '');
  });

  it('puts front matter in the notes and leaves out other pages', () => {
    const pages = [
      pageOf('frontMatter', '# Titre\n\nAuteur\n'),
      pageOf('frontMatter', '## Personnages\n\n- Molière'),
      playPage('# Acte I'),
      pageOf('other', 'Du même auteur'),
    ];

    assert.deepEqual(mergePages(pages), {
      play: '# Acte I\n',
      notes: '# Titre\n\nAuteur\n\n## Personnages\n\n- Molière\n',
    });
  });
});
