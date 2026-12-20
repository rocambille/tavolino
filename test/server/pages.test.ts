import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parsePlay } from '../../src/core/play-structure.ts';
import {
  escapeHtml,
  renderPlay,
  renderTextLine,
  renderTroupePage,
} from '../../src/server/pages.ts';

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

// Ids follow the text: scene 1, its stage direction 2 and Molière's speech 3.
const play = parsePlay('# Scène 1\n\n(Nuit.)\n\n@Molière\nOui.\n');

describe('renderPlay', () => {
  it('shows acts, scenes, speakers and their speeches', () => {
    const html = renderPlay(
      parsePlay('# Acte I\n\n## Scène 1\n\n@Les deux:Molière+Madeleine (bas)\nAh !\n'),
      { cutIds: new Set() },
    );

    assert.match(html, /<h2>Acte I<\/h2>/);
    assert.match(html, /<h3>Scène 1<\/h3>/);
    assert.match(html, /<p class="speaker">Les deux <i>\(bas\)<\/i><\/p><p>Ah !<\/p>/);
  });

  it('shows a speaker without a stage direction alone', () => {
    assert.match(
      renderPlay(parsePlay('# Scène 1\n\n@Molière\nOui.\n'), { cutIds: new Set() }),
      /<p class="speaker">Molière<\/p>/,
    );
  });

  it('makes scenes the top headings of a play without acts', () => {
    assert.match(
      renderPlay(parsePlay('# Scène 1\n\n(Nuit.)\n'), { cutIds: new Set() }),
      /<h2>Scène 1<\/h2>/,
    );
  });

  it('marks cut scenes and blocks, with no cut form for the troupe', () => {
    const html = renderPlay(play, { cutIds: new Set([1, 3]) });

    assert.match(html, /<section class="scene cut" id="p1">/);
    assert.match(html, /<div class="speech cut" id="p3">/);
    assert.doesNotMatch(html, /<form/);
  });

  it('offers the teacher to cut or restore each scene and block', () => {
    const html = renderPlay(play, { cutIds: new Set([2]), teacherPath: '/professeur/s' });

    assert.match(html, /action="\/professeur\/s\/couper\/1"><button>Couper la scène/);
    assert.match(html, /action="\/professeur\/s\/retablir\/2"><button>Rétablir</);
    assert.match(html, /action="\/professeur\/s\/couper\/3"><button>Couper</);
  });

  it('offers no form for the blocks of a cut scene', () => {
    const html = renderPlay(play, { cutIds: new Set([1]), teacherPath: '/professeur/s' });

    assert.match(html, /retablir\/1/);
    assert.doesNotMatch(html, /couper\/[23]/);
  });
});

describe('renderTroupePage', () => {
  it('lets the troupe show cut passages only when there are some', () => {
    const shownPlay = { title: 'Titre', structure: play, cutIds: new Set<number>() };

    assert.doesNotMatch(
      renderTroupePage({ play: shownPlay, troupePath: '/troupe/s' }),
      /show-cuts/,
    );
    assert.match(
      renderTroupePage({ play: { ...shownPlay, cutIds: new Set([2]) }, troupePath: '/troupe/s' }),
      /Afficher les passages coupés/,
    );
  });
});
