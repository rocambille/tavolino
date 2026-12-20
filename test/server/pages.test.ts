import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parsePlay } from '../../src/core/play-structure.ts';
import { escapeHtml, renderPlay, renderTextLine } from '../../src/server/pages.ts';

describe('escapeHtml', () => {
  it('escapes what could open a tag or close an attribute', () => {
    assert.equal(
      escapeHtml(`<a href="x">L'été & co</a>`),
      '&lt;a href=&quot;x&quot;&gt;L&#39;été &amp; co&lt;/a&gt;',
    );
  });
});

describe('renderTextLine', () => {
  it('puts stage directions in italics', () => {
    assert.equal(renderTextLine('Merci ! (Il sort.) Adieu.'), 'Merci ! <i>(Il sort.)</i> Adieu.');
  });

  it('keeps nested stage directions in one italic run', () => {
    assert.equal(renderTextLine('(Il sort (vite).)'), '<i>(Il sort (vite).)</i>');
  });

  it('escapes the text inside and outside stage directions', () => {
    assert.equal(renderTextLine('<b> (<i>)'), '&lt;b&gt; <i>(&lt;i&gt;)</i>');
  });
});

describe('renderPlay', () => {
  it('shows acts, scenes, speakers and their speeches', () => {
    const html = renderPlay(
      parsePlay('# Acte I\n\n## Scène 1\n\n@Les deux:Molière+Madeleine (bas)\nAh !\n'),
    );

    assert.match(html, /<h2>Acte I<\/h2>/);
    assert.match(html, /<h3>Scène 1<\/h3>/);
    assert.match(html, /<p class="speaker">Les deux <i>\(bas\)<\/i><\/p><p>Ah !<\/p>/);
  });

  it('shows a speaker without a stage direction alone', () => {
    assert.match(
      renderPlay(parsePlay('# Scène 1\n\n@Molière\nOui.\n')),
      /<p class="speaker">Molière<\/p>/,
    );
  });

  it('makes scenes the top headings of a play without acts', () => {
    assert.match(renderPlay(parsePlay('# Scène 1\n\n(Nuit.)\n')), /<h2>Scène 1<\/h2>/);
  });
});
