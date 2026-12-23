import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parsePlay } from '../../src/core/play-structure.ts';
import { renderContents } from '../../src/server/contents.ts';

const play = parsePlay(
  '# Acte I\n\n@Molière\nOui.\n\n## Scène 1\n\n## Scène 2\n\n# Acte II\n\n## Scène 1\n',
);

describe('renderContents', () => {
  it('links to every scene, under its act', () => {
    const html = renderContents(play);

    assert.match(
      html,
      /<li>Acte I<ol><li><a href="#p1" data-place="Acte I · Début">Début<\/a><\/li><li><a href="#p3" data-place="Acte I · Scène 1">Scène 1<\/a>/,
    );
    assert.match(
      html,
      /<li>Acte II<ol><li><a href="#p6" data-place="Acte II · Scène 1">Scène 1<\/a><\/li><\/ol><\/li>/,
    );
  });

  it('is the page header: the way back to the list of plays, then the scenes in a navigation landmark', () => {
    assert.match(
      renderContents(play),
      /^<header class="contents">\n<a class="home-link" href="\/"[^>]*>T<\/a>\n<nav aria-label="Scènes">\n<details>[\s\S]*<\/nav>\n<\/header>$/,
    );
  });

  it('puts its switches in the header, after the scenes: they are settings, not links', () => {
    const switches = {
      hasCutsSwitch: true,
      castSwitch: { castAnchors: new Set<string>(), hidesCast: false },
    };

    assert.match(
      renderContents(play, switches),
      /<\/details>\n<\/nav>\n<label class="checkbox cuts-switch">[\s\S]*hide-cast[\s\S]*<\/label>\n<\/header>$/,
    );
  });

  it('has no switch for cut passages unless asked', () => {
    assert.doesNotMatch(renderContents(play), /show-cuts/);
  });

  it('marks cut scenes', () => {
    assert.match(renderContents(play, { cutIds: new Set([3]) }), /<li class="cut"><a href="#p3"/);
  });

  it('names a scene without an act by its title alone', () => {
    assert.match(
      renderContents(parsePlay('# Scène 1\n\n@Molière\nOui.\n')),
      /<a href="#p1" data-place="Scène 1">Scène 1<\/a>/,
    );
  });

  it('starts with the top of the page, then other entries, then the scenes', () => {
    const html = renderContents(play, {
      entries: [{ anchor: 'personnages', title: 'Personnages' }],
    });

    assert.match(
      html,
      /<ol><li><a href="#top">↑ Haut de la page<\/a><\/li>\n<li><a href="#personnages" data-place="Personnages">Personnages<\/a><\/li>\n<li>Acte I/,
    );
  });
});
