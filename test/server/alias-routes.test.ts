import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createCreationLink } from '../../src/adapters/creation-links.ts';
import type { TestApp } from './test-app.ts';
import { startApp } from './test-app.ts';

const PLAY_TEXT = `# Scène 1

@Dupont et Dupont
Je dirais même plus.

@Attale (à part)
Personne ne me reconnaît.

@Célie
Me revoilà.
`;

// Creates a play and returns the teacher's and the troupe's paths.
async function createPlay(app: TestApp) {
  const form = new FormData();
  form.set('title', 'Les masques');
  form.set('play', new File([PLAY_TEXT], 'play.md', { type: 'text/markdown' }));
  const creationSecret = createCreationLink(app.database, 'Troupe du jeudi');
  const reply = await app.open(`/creation-links/${creationSecret}/plays`, {
    method: 'POST',
    body: form,
  });
  const teacherPath = reply.headers.get('location') ?? '';
  const teacherPage = await (await app.open(teacherPath)).text();
  const [troupePath = ''] = /\/troupe\/[\w-]+/.exec(teacherPage) ?? [];
  return { teacherPath, troupePath };
}

function aliasForm(name: string, characters: string[]): URLSearchParams {
  const form = new URLSearchParams({ name });
  for (const character of characters) {
    form.append('character', character);
  }
  return form;
}

function sayAlias(app: TestApp, teacherPath: string, name: string, characters: string[]) {
  return app.open(`${teacherPath}/aliases`, {
    method: 'POST',
    body: aliasForm(name, characters),
  });
}

// The characters the casting form offers for the whole play.
async function castCharactersAt(app: TestApp, teacherPath: string) {
  const page = await (await app.open(`${teacherPath}/casting`)).text();
  return [...page.matchAll(/type="hidden" name="character" value="([^"]*)"/g)].map(
    ([, character]) => character,
  );
}

async function imparatoTextAt(app: TestApp, path: string) {
  const page = await (await app.open(`${path}/imparato-text`)).text();
  return /<textarea[^>]*>([\s\S]*)<\/textarea>/.exec(page)?.[1] ?? '';
}

describe('aliases', () => {
  it('gives an alias’s speeches to the characters it stands for, a new one included', async (context) => {
    const app = await startApp(context);
    const { teacherPath, troupePath } = await createPlay(app);

    const attaleReply = await sayAlias(app, teacherPath, 'Attale', ['Célie']);
    const dupontsReply = await sayAlias(app, teacherPath, 'Dupont et Dupont', [
      'Dupont',
      'Et Dupont',
    ]);

    assert.equal(attaleReply.status, 303);
    assert.equal(attaleReply.headers.get('location'), `${teacherPath}/casting#aliases`);
    assert.equal(dupontsReply.status, 303);
    const text = await imparatoTextAt(app, troupePath);
    assert.match(text, /^@Dupont et Dupont:Dupont\+Et Dupont$/m);
    assert.match(text, /^@Attale:Célie \(à part\)$/m);
    const casting = await (await app.open(`${teacherPath}/casting`)).text();
    assert.match(casting, /«&nbsp;Attale&nbsp;» désigne Célie/);
    assert.match(casting, /«&nbsp;Dupont et Dupont&nbsp;» désigne Dupont et Et Dupont/);
  });

  it('casts the characters an alias stands for, not the alias', async (context) => {
    const app = await startApp(context);
    const { teacherPath } = await createPlay(app);
    await app.open(`${teacherPath}/members`, {
      method: 'POST',
      body: new URLSearchParams({ firstNames: 'Marie' }),
    });

    await sayAlias(app, teacherPath, 'Attale', ['Célie']);

    const characters = await castCharactersAt(app, teacherPath);
    assert.ok(characters.includes('Célie'));
    assert.ok(!characters.includes('Attale'));
  });

  it('keeps the book’s text for corrections, and gives the name back when undone', async (context) => {
    const app = await startApp(context);
    const { teacherPath, troupePath } = await createPlay(app);
    await sayAlias(app, teacherPath, 'Attale', ['Célie']);
    const attaleSpeechId = 3;

    const correctionForm = await (
      await app.open(`${teacherPath}/passages/${attaleSpeechId}`)
    ).text();
    await app.open(`${teacherPath}/passages/${attaleSpeechId}`, {
      method: 'POST',
      body: new URLSearchParams({ text: '@Attale (à part)\nNul ne me reconnaît.' }),
    });
    const casting = await (await app.open(`${teacherPath}/casting`)).text();
    const [, aliasId] = /aliases\/(\d+)\/deletion/.exec(casting) ?? [];
    const undoReply = await app.open(`${teacherPath}/aliases/${aliasId}/deletion`, {
      method: 'POST',
    });

    assert.match(correctionForm, />@Attale \(à part\)\n/);
    assert.equal(undoReply.status, 303);
    assert.match(await imparatoTextAt(app, troupePath), /^@Attale \(à part\)\nNul ne me/m);
  });

  it('tells the teacher what is wrong with an alias, keeps what was sent, and saves nothing', async (context) => {
    const app = await startApp(context);
    const { teacherPath, troupePath } = await createPlay(app);

    const noCharacter = await sayAlias(app, teacherPath, 'Attale', []);
    const unknownName = await sayAlias(app, teacherPath, 'Tintin', ['Célie']);
    const badName = await sayAlias(app, teacherPath, 'Attale', ['Célie', 'Un garde+un autre']);

    assert.equal(noCharacter.status, 400);
    const page = await noCharacter.text();
    assert.match(page, /<details open>/);
    assert.match(page, /role="alert">Cochez ou écrivez au moins un personnage/);
    assert.equal(unknownName.status, 400);
    assert.equal(badName.status, 400);
    const keptPage = await badName.text();
    assert.match(keptPage, /<select name="name" required aria-invalid="true"[^>]* autofocus>/);
    assert.match(keptPage, /<option value="Attale" selected>/);
    assert.match(keptPage, /value="Célie" checked>/);
    assert.match(keptPage, /value="Un garde\+un autre">/);
    assert.match(await imparatoTextAt(app, troupePath), /^@Attale \(à part\)$/m);
  });

  it('lets only the teacher say or undo an alias', async (context) => {
    const app = await startApp(context);
    const { teacherPath, troupePath } = await createPlay(app);

    const fromTroupe = await sayAlias(app, troupePath, 'Attale', ['Célie']);
    const unknownAlias = await app.open(`${teacherPath}/aliases/99/deletion`, { method: 'POST' });

    assert.equal(fromTroupe.status, 404);
    assert.equal(unknownAlias.status, 404);
  });
});
