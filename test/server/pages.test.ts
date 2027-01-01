import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parsePlay } from '../../src/core/play-structure.ts';
import {
  renderCreationPage,
  renderMessagePage,
  renderNoteFormPage,
  renderPlay,
  renderTextLine,
  renderTroupePage,
} from '../../src/server/pages.ts';

describe('renderCreationPage', () => {
  it('says what the text file holds, and where its syntax is explained', () => {
    const page = renderCreationPage({ creationPath: '/creation-links/secret' });

    assert.match(
      page,
      /<label>Fichier du texte, écrit comme dans l’éditeur d’Imparato\s+<input name="play" type="file"[^>]* aria-describedby="play-hint">/,
    );
    assert.match(
      page,
      /<p class="hint" id="play-hint">Un fichier texte \(\.md ou \.txt\)\. Un texte exporté de Tavolino garde ses coupes\./,
    );
    assert.match(
      page,
      /<a href="https:\/\/www\.imparato\.io\/fr\/faqs\/premiers-pas-avec-l-editeur-de-texte" target="_blank" rel="noopener">Écrire un texte pour Imparato \(nouvel onglet\)<\/a>/,
    );
    assert.doesNotMatch(page, /play\.md/);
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

  it('marks the speeches of a character the reader plays in that scene', () => {
    const shared = parsePlay(
      '# Scène 1\n\n@Les deux:Molière+Madeleine (bas)\nAh !\n\n@Le baron\nNon.\n\n# Scène 4\n\n@Molière\nSi.\n',
    );
    const html = renderPlay(shared, {
      cutIds: new Set(),
      roles: [{ sceneId: 1, characters: ['Madeleine'] }],
    });

    assert.match(
      html,
      /<div class="speech own" id="p2"><p class="speaker">Les deux <span class="own-mark">· vous<\/span> <i>\(bas\)<\/i>/,
    );
    assert.match(html, /<div class="speech" id="p3"><p class="speaker">Le baron<\/p>/);
    assert.match(html, /<div class="speech" id="p5"><p class="speaker">Molière<\/p>/);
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
    const html = renderPlay(play, { cutIds: new Set([2]), teacherPath: '/teacher/s' });

    assert.match(html, /action="\/teacher\/s\/cuts\/1"><button>Couper la scène/);
    assert.match(html, /action="\/teacher\/s\/cuts\/2\/deletion"><button>Rétablir</);
    assert.match(html, /action="\/teacher\/s\/cuts\/3"><button>Couper</);
  });

  it('offers no form for the blocks of a cut scene', () => {
    const html = renderPlay(play, { cutIds: new Set([1]), teacherPath: '/teacher/s' });

    assert.match(html, /cuts\/1\/deletion/);
    assert.doesNotMatch(html, /cuts\/[23]"/);
  });
});

// Someone with the troupe link who hasn't picked a first name.
const reader = {
  troupePath: '/troupe/s',
  shownNotes: [],
  noteWriter: undefined,
  members: [],
  reader: undefined,
  roles: [],
  areVotesClosed: false,
};

describe('renderTroupePage', () => {
  it('lets the troupe show cut passages from the bar of the scene menu', () => {
    const shownPlay = { id: 1, title: 'Titre', structure: play, cutIds: new Set<number>() };

    assert.match(
      renderTroupePage({ ...reader, play: shownPlay }),
      /<\/details>\n<\/nav>\n<label class="checkbox cuts-switch"><input type="checkbox" id="show-cuts">\n {2}Afficher les passages coupés<\/label>\n<\/header>/,
    );
  });
});

describe('accessibility', () => {
  it('says in words that a passage is cut, for screen readers', () => {
    const html = renderPlay(play, { cutIds: new Set([3]) });

    assert.match(
      html,
      /<div class="speech cut" id="p3"><span class="visually-hidden">Passage coupé.<\/span>/,
    );
    assert.doesNotMatch(html, /id="p2"><span class="visually-hidden">/);
  });

  it('puts the scene menu before the main content, with a link to skip it', () => {
    const shownPlay = { id: 1, title: 'Titre', structure: play, cutIds: new Set<number>() };

    assert.match(
      renderTroupePage({ ...reader, play: shownPlay }),
      /<body>\n<a class="skip-link" href="#main">Aller au contenu<\/a>\n<header class="contents">[\s\S]*<\/header>\n<main id="main">/,
    );
    assert.doesNotMatch(renderMessagePage('Non.'), /skip-link/);
  });

  it('gives every message page a heading', () => {
    assert.match(renderMessagePage('Ce lien ne fonctionne pas.'), /<h1>Tavolino<\/h1>/);
  });

  it('ties a form error to its field', () => {
    const [speech] = play.acts[0]?.scenes[0]?.blocks.slice(1) ?? [];
    const html =
      speech &&
      renderNoteFormPage({
        title: 'Titre',
        target: speech,
        troupePath: '/troupe/s',
        error: 'Non.',
      });

    assert.match(html ?? '', /<p class="error" id="form-error" role="alert">Non.<\/p>/);
    assert.match(
      html ?? '',
      /<textarea name="text"[^>]* aria-invalid="true" aria-describedby="form-error note-hint">/,
    );
  });

  it('asks, next to the note field, for nothing private about anyone', () => {
    const [speech] = play.acts[0]?.scenes[0]?.blocks.slice(1) ?? [];
    const html =
      speech && renderNoteFormPage({ title: 'Titre', target: speech, troupePath: '/troupe/s' });

    assert.match(html ?? '', /<textarea name="text"[^>]* aria-describedby="note-hint">/);
    assert.match(
      html ?? '',
      /<p id="note-hint">[^<]*sauf si vous\s+la partagez avec toute la troupe. N’y écrivez rien de privé sur\s+personne : elle est gardée sur le serveur.<\/p>/,
    );
  });
});
