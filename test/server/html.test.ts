import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { escapeHtml, renderLayout, renderLink } from '../../src/server/html.ts';

describe('renderLayout', () => {
  it('leads back to the list of plays above the content of a page without a menu', () => {
    assert.match(
      renderLayout('Titre', '<p>Texte</p>'),
      /<body>\n<header class="page-header"><a class="home-link" href="\/" aria-label="Tavolino : vos pièces">T<\/a><\/header>\n<main/,
    );
  });

  it('leaves the way back to the header of a page that has one', () => {
    assert.doesNotMatch(
      renderLayout('Titre', '<p>Texte</p>', '<header>Scènes</header>'),
      /page-header/,
    );
  });

  it('links every page to the privacy page, after its content', () => {
    for (const page of [
      renderLayout('Titre', '<p>Texte</p>'),
      renderLayout('Titre', '<p>Texte</p>', '<header>Scènes</header>'),
    ]) {
      assert.match(
        page,
        /<\/main>\n<footer class="page-footer"><a href="\/privacy">Confidentialité<\/a><\/footer>\n<\/body>/,
      );
    }
  });
});

describe('renderLink', () => {
  it('says what the button does where there is no share menu', () => {
    assert.match(
      renderLink('https://tavolino.example/troupe/x', 'Partager le lien', 'Copier le lien'),
      /<button data-share="https:\/\/tavolino.example\/troupe\/x" data-copy-label="Copier le lien">Partager le lien<\/button>/,
    );
  });
});

describe('escapeHtml', () => {
  it('escapes what could open a tag or close an attribute', () => {
    assert.equal(
      escapeHtml(`<a href="x">L'été & co</a>`),
      '&lt;a href=&quot;x&quot;&gt;L&#39;été &amp; co&lt;/a&gt;',
    );
  });
});
