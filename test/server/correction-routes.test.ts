import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createCreationLink } from '../../src/adapters/creation-links.ts';
import type { TestApp } from './test-app.ts';
import { startApp } from './test-app.ts';

// Ids: Scène l is 1, its speeches 2 and 3.
const PLAY_TEXT = '# Scène l\n\n@Molière\nMerci, mes rnasques.\n\n@Le baron\nDe quoi ?\n';

async function createPlay(app: TestApp): Promise<string> {
  const form = new FormData();
  form.set('title', 'Molière et ses masques');
  form.set('play', new File([PLAY_TEXT], 'play.md'));
  const creationSecret = createCreationLink(app.database, 'Troupe du jeudi');
  const reply = await app.open(`/creation-links/${creationSecret}/plays`, {
    method: 'POST',
    body: form,
  });
  return reply.headers.get('location') ?? '';
}

function correct(app: TestApp, path: string, fields: Record<string, string>) {
  return app.open(path, { method: 'POST', body: new URLSearchParams(fields) });
}

// The text to paste into Imparato, struck cuts included, as the page shows it.
async function textWithCutsOf(app: TestApp, teacherPath: string): Promise<string> {
  const page = await (await app.open(`${teacherPath}/imparato-text-with-cuts`)).text();
  const [, text = ''] = /<textarea[^>]*>([\s\S]*)<\/textarea>/.exec(page) ?? [];
  return text.replaceAll('&gt;', '>').replaceAll('&lt;', '<');
}

describe('correcting the published play', () => {
  it('corrects a speech in place, and its cut stays on it', async (context) => {
    const app = await startApp(context);
    const teacherPath = await createPlay(app);
    await app.open(`${teacherPath}/cuts/2`, { method: 'POST' });

    const formPage = await (await app.open(`${teacherPath}/passages/2`)).text();
    const reply = await correct(app, `${teacherPath}/passages/2`, {
      text: '@Molière\r\nMerci, mes masques.',
    });

    assert.match(formPage, /<textarea[^>]*>@Molière\nMerci, mes rnasques\.<\/textarea>/);
    assert.equal(reply.status, 303);
    assert.equal(reply.headers.get('location'), `${teacherPath}#p2`);
    assert.equal(
      await textWithCutsOf(app, teacherPath),
      '# Scène l\n\n(~~@Molière~~)\n(~~Merci, mes masques.~~)\n\n@Le baron\nDe quoi ?\n',
    );
  });

  it('starts a new speech where the reading missed its speaker, and corrects a scene title', async (context) => {
    const app = await startApp(context);
    const teacherPath = await createPlay(app);

    await correct(app, `${teacherPath}/passages/3`, {
      text: '@Le baron\nDe quoi ?\n@Molière\nDe rien.',
    });
    await correct(app, `${teacherPath}/passages/1`, { title: 'Scène 1' });
    const teacherPage = await (await app.open(teacherPath)).text();

    assert.equal(
      await textWithCutsOf(app, teacherPath),
      '# Scène 1\n\n@Molière\nMerci, mes rnasques.\n\n@Le baron\nDe quoi ?\n\n@Molière\nDe rien.\n',
    );
    assert.match(teacherPage, /id="p4">[\s\S]*De rien\./);
  });

  it('asks again for a text that is empty or opens a scene, keeping what was typed', async (context) => {
    const app = await startApp(context);
    const teacherPath = await createPlay(app);

    const emptyReply = await correct(app, `${teacherPath}/passages/2`, { text: ' ' });
    const headingReply = await correct(app, `${teacherPath}/passages/2`, {
      text: '@Molière\nOui.\n\n# Scène 2 <b>',
    });

    assert.equal(emptyReply.status, 400);
    assert.equal(headingReply.status, 400);
    assert.match(await headingReply.text(), /# Scène 2 &lt;b&gt;<\/textarea>/);
    assert.equal(await textWithCutsOf(app, teacherPath), PLAY_TEXT);
  });

  it('lets only the teacher correct', async (context) => {
    const app = await startApp(context);
    const teacherPath = await createPlay(app);
    const teacherPage = await (await app.open(teacherPath)).text();
    const [troupePath = ''] = /\/troupe\/[\w-]+/.exec(teacherPage) ?? [];
    const troupePage = await (await app.open(troupePath)).text();

    const troupeReply = await correct(app, `${troupePath}/passages/2`, { text: '@Molière\nNon.' });

    assert.match(teacherPage, /passages\/2">✎ Corriger/);
    assert.equal(troupePage.includes('Corriger'), false);
    assert.equal(troupeReply.status, 404);
    assert.equal((await app.open(`${teacherPath}/passages/99`)).status, 404);
  });
});
