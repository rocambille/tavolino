import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { escapeHtml, renderLayout, renderLink, renderQrCode } from '../../src/server/html.ts';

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
  const troupeLink = {
    kind: 'troupeLink',
    link: 'https://tavolino.example/troupe/x',
    shareLabel: 'Partager le lien',
    copyLabel: 'Copier le lien',
    byMessage: 'À coller dans le groupe <WhatsApp>.',
    byQrCode: 'À viser avec un téléphone.',
  } as const;

  it('says what the button does where there is no share menu', () => {
    assert.match(
      renderLink(troupeLink),
      /<button data-share="https:\/\/tavolino.example\/troupe\/x" data-copy-label="Copier le lien">Partager le lien<\/button>/,
    );
  });

  it('gives the link by message first, and by QR code in the other tab', () => {
    const html = renderLink(troupeLink);
    assert.match(
      html,
      /<legend class="visually-hidden">Donner le lien<\/legend>[\s\S]*id="way-troupeLink-message" value="message" checked><label for="way-troupeLink-message">Par message<\/label>[\s\S]*id="way-troupeLink-qr-code" value="qr-code"><label for="way-troupeLink-qr-code">Par QR code<\/label>/,
    );
    assert.match(
      html,
      /<div class="link-way by-message">\s*<p>À coller dans le groupe &lt;WhatsApp&gt;.<\/p>\s*<input class="link-text"/,
    );
    assert.match(
      html,
      /<div class="link-way by-qr-code">\s*<p>À viser avec un téléphone.<\/p>\s*<svg [^>]*role="img" aria-label="QR code du lien"/,
    );
  });

  it('says nothing more by message when there is nothing to add', () => {
    assert.match(
      renderLink({ ...troupeLink, byMessage: '' }),
      /<div class="link-way by-message">\s*<input class="link-text"/,
    );
  });
});

describe('renderQrCode', () => {
  it('draws each dark module, inside a light margin of 4 modules', () => {
    const svg = renderQrCode('Tavolino');
    assert.match(svg, /viewBox="0 0 29 29"/);
    assert.match(svg, /<rect width="29" height="29" fill="#fff"\/>/);
    // The top row of version 1 starts with a finder, 7 dark modules wide.
    assert.match(svg, /<path fill="#000" d="M4 4h7v1h-7z/);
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
