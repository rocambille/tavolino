import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { saveCasting } from '../../src/adapters/casting-store.ts';
import { createCreationLink } from '../../src/adapters/creation-links.ts';
import {
  dayOf,
  eraseTroupesOfDormantPlays,
  savePlayOpening,
} from '../../src/adapters/dormant-plays.ts';
import { membersOf } from '../../src/adapters/member-store.ts';
import { addPhoto } from '../../src/adapters/photo-store.ts';
import {
  closeVotes,
  findPlayByTeacherSecret,
  saveAlias,
  saveCut,
} from '../../src/adapters/play-store.ts';
import { saveRehearsalNote } from '../../src/adapters/rehearsal-note-store.ts';
import { saveVote } from '../../src/adapters/vote-store.ts';
import type { TestApp } from './test-app.ts';
import { startApp } from './test-app.ts';

const PLAY_TEXT = '# Scène 1\n\n@Molière\nMerci, mes masques… <script>alert(1)</script>\n';

function playForm(title: string, playText: string): FormData {
  const form = new FormData();
  form.set('title', title);
  form.set('play', new File([playText], 'play.md', { type: 'text/markdown' }));
  return form;
}

// Creates a play the way a teacher does and returns the teacher's path.
async function createPlayThroughForm(app: TestApp) {
  const creationSecret = createCreationLink(app.database, 'Troupe du jeudi');
  const reply = await app.open(`/creation-links/${creationSecret}/plays`, {
    method: 'POST',
    body: playForm('Molière et ses masques', PLAY_TEXT),
  });
  assert.equal(reply.status, 303);
  return reply.headers.get('location') ?? '';
}

const HTML_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
};

// The text to paste into Imparato, as the page shows it to copy.
async function imparatoTextAt(app: TestApp, path: string) {
  const page = await (await app.open(path)).text();
  const [, escapedText = ''] = /<textarea[^>]*>([\s\S]*)<\/textarea>/.exec(page) ?? [];
  return escapedText.replace(/&[a-z#0-9]+;/g, (entity) => HTML_ENTITIES[entity] ?? entity);
}

function troupePathIn(teacherPage: string): string {
  const [troupePath = ''] = /\/troupe\/[\w-]+/.exec(teacherPage) ?? [];
  return troupePath;
}

describe('web app', () => {
  it('shows the creation form only with a creation link', async (context) => {
    const app = await startApp(context);
    const creationSecret = createCreationLink(app.database, 'Troupe du jeudi');

    assert.equal((await app.open(`/creation-links/${creationSecret}`)).status, 200);
    assert.equal((await app.open('/creation-links/unknown-secret')).status, 404);
  });

  it('refuses to create a play without a creation link', async (context) => {
    const app = await startApp(context);

    const reply = await app.open('/creation-links/unknown-secret/plays', {
      method: 'POST',
      body: playForm('Titre', PLAY_TEXT),
    });

    assert.equal(reply.status, 404);
  });

  it('creates a play and shows its two links to the teacher', async (context) => {
    const app = await startApp(context);
    const teacherPath = await createPlayThroughForm(app);

    const teacherPage = await (await app.open(teacherPath)).text();

    assert.match(teacherPath, /^\/teacher\/[\w-]{22}$/);
    assert.ok(teacherPage.includes(`https://tavolino.example${teacherPath}`));
    assert.match(teacherPage, /https:\/\/tavolino\.example\/troupe\/[\w-]{22}/);
  });

  it('lets the troupe read the play, its text escaped', async (context) => {
    const app = await startApp(context);
    const teacherPage = await (await app.open(await createPlayThroughForm(app))).text();

    const troupeReply = await app.open(troupePathIn(teacherPage));
    const troupePage = await troupeReply.text();

    assert.equal(troupeReply.status, 200);
    assert.match(troupePage, /Merci, mes masques… &lt;script&gt;/);
    assert.equal(troupePage.includes('/teacher/'), false);
  });

  it('asks again for a title when it is missing', async (context) => {
    const app = await startApp(context);
    const creationSecret = createCreationLink(app.database, 'Troupe du jeudi');

    const reply = await app.open(`/creation-links/${creationSecret}/plays`, {
      method: 'POST',
      body: playForm('  ', PLAY_TEXT),
    });

    assert.equal(reply.status, 400);
    assert.match(await reply.text(), /Donnez un titre à la pièce/);
  });

  it('refuses a file with no play in it', async (context) => {
    const app = await startApp(context);
    const creationSecret = createCreationLink(app.database, 'Troupe du jeudi');

    const reply = await app.open(`/creation-links/${creationSecret}/plays`, {
      method: 'POST',
      body: playForm('Titre', '\n\n'),
    });

    assert.equal(reply.status, 400);
  });

  it('reads a play.md written with Windows line ends', async (context) => {
    const app = await startApp(context);
    const creationSecret = createCreationLink(app.database, 'Troupe du jeudi');
    const reply = await app.open(`/creation-links/${creationSecret}/plays`, {
      method: 'POST',
      body: playForm('Titre', '# Scène 1\r\n\r\n@Molière\r\nOui.\r\n'),
    });

    const teacherPage = await (await app.open(reply.headers.get('location') ?? '')).text();

    assert.match(teacherPage, /<p>Oui\.<\/p>/);
  });

  it('replaces the troupe link, and the old one stops working', async (context) => {
    const app = await startApp(context);
    const teacherPath = await createPlayThroughForm(app);
    const oldTroupePath = troupePathIn(await (await app.open(teacherPath)).text());

    const reply = await app.open(`${teacherPath}/troupe-link`, { method: 'POST' });
    const newTroupePath = troupePathIn(await (await app.open(teacherPath)).text());

    assert.equal(reply.status, 303);
    assert.equal((await app.open(oldTroupePath)).status, 404);
    assert.equal((await app.open(newTroupePath)).status, 200);
  });

  it('replaces the teacher link, and the old one stops working', async (context) => {
    const app = await startApp(context);
    const teacherPath = await createPlayThroughForm(app);

    const reply = await app.open(`${teacherPath}/teacher-link`, { method: 'POST' });
    const newTeacherPath = reply.headers.get('location') ?? '';

    assert.equal((await app.open(teacherPath)).status, 404);
    assert.equal((await app.open(newTeacherPath)).status, 200);
  });

  it('never replaces a link when a link is only opened', async (context) => {
    const app = await startApp(context);
    const teacherPath = await createPlayThroughForm(app);

    const openReply = await app.open(`${teacherPath}/teacher-link`);
    const postReply = await app.open(teacherPath, { method: 'POST' });

    assert.equal(openReply.status, 405);
    assert.equal(openReply.headers.get('allow'), 'POST');
    assert.equal(postReply.status, 405);
    assert.equal(postReply.headers.get('allow'), 'GET, HEAD');
    assert.equal((await app.open(teacherPath)).status, 200);
  });

  it('keeps links away from other sites and search engines', async (context) => {
    const app = await startApp(context);

    const reply = await app.open(await createPlayThroughForm(app));

    assert.equal(reply.headers.get('referrer-policy'), 'no-referrer');
    assert.equal(reply.headers.get('x-robots-tag'), 'noindex, nofollow');
    assert.match(reply.headers.get('content-security-policy') ?? '', /default-src 'none'/);
  });

  it('keeps the microphone and location from every page, and the camera from other sites', async (context) => {
    const app = await startApp(context);

    const reply = await app.open(await createPlayThroughForm(app));

    assert.equal(
      reply.headers.get('permissions-policy'),
      'camera=(self), microphone=(), geolocation=()',
    );
  });

  it('tells browsers to keep to HTTPS for a year, on every answer', async (context) => {
    const app = await startApp(context);
    const teacherPath = await createPlayThroughForm(app);
    const changes = await app.open(`${teacherPath}/changes`);
    await changes.body?.cancel();

    const replies = [
      await app.open(teacherPath),
      await app.open('/app.css'),
      await app.open('/teacher/unknown-secret'),
      changes,
    ];

    for (const reply of replies) {
      assert.equal(reply.headers.get('strict-transport-security'), 'max-age=31536000');
    }
  });

  it('never asks for HTTPS when the app is not served over it', async (context) => {
    const app = await startApp(context, { publicUrl: 'http://localhost:3000' });

    const reply = await app.open(await createPlayThroughForm(app));

    assert.equal(reply.headers.get('strict-transport-security'), null);
  });

  it('compresses pages in the best way the browser takes', async (context) => {
    const app = await startApp(context);
    const teacherPath = await createPlayThroughForm(app);
    const pageWith = (acceptEncoding: string) =>
      app.open(teacherPath, { headers: { 'Accept-Encoding': acceptEncoding } });

    const brotliReply = await pageWith('gzip, deflate, br');
    const gzipReply = await pageWith('gzip, deflate');
    const plainReply = await pageWith('br;q=0, identity');
    const brotliPage = await brotliReply.text();

    assert.equal(brotliReply.headers.get('content-encoding'), 'br');
    assert.equal(gzipReply.headers.get('content-encoding'), 'gzip');
    assert.equal(plainReply.headers.get('content-encoding'), null);
    assert.equal(brotliReply.headers.get('vary'), 'Accept-Encoding');
    assert.equal(brotliPage, await gzipReply.text());
    assert.equal(brotliPage, await plainReply.text());
  });

  it('has a home page, and marks play pages for its list of plays', async (context) => {
    const app = await startApp(context);
    const teacherPath = await createPlayThroughForm(app);
    const teacherPage = await (await app.open(teacherPath)).text();
    const troupePage = await (await app.open(troupePathIn(teacherPage))).text();

    const homeReply = await app.open('/');

    assert.equal(homeReply.status, 200);
    assert.match(await homeReply.text(), /data-opened-links/);
    assert.match(
      teacherPage,
      /data-opened-link="teacherLink" data-play-id="1" data-title="Molière et ses masques"/,
    );
    assert.match(troupePage, /data-opened-link="troupeLink" data-play-id="1"/);
    assert.equal((await app.open('/troupe')).status, 404);
  });

  it('tells people what is kept about them, why, how long, and whom to ask', async (context) => {
    const app = await startApp(context);

    const reply = await app.open('/privacy');
    const page = await reply.text();

    assert.equal(reply.status, 200);
    assert.match(page, /<h1>Confidentialité<\/h1>/);
    assert.match(page, /intérêt légitime/);
    assert.match(page, /un an/);
    assert.match(page, /adressez-vous à votre\s+professeur/);
    assert.match(page, /href="https:\/\/www\.cnil\.fr\/fr\/plaintes"/);
  });

  it('keeps a member 400 days, counted again when they open the play or the votes', async (context) => {
    const app = await startApp(context);
    const { troupePath, cookie } = await createPlayWithMarie(app);
    const fourHundredDays = 'Max-Age=34560000;';

    const playReply = await app.open(troupePath, { headers: { cookie } });
    const votesReply = await app.open(`${troupePath}/votes`, { headers: { cookie } });
    const textReply = await app.open(`${troupePath}/imparato-text`, { headers: { cookie } });

    assert.match(playReply.headers.get('set-cookie') ?? '', new RegExp(fourHundredDays));
    assert.match(votesReply.headers.get('set-cookie') ?? '', new RegExp(fourHundredDays));
    assert.equal(textReply.headers.get('set-cookie'), null);
  });

  it('serves its script and style sheet', async (context) => {
    const app = await startApp(context);

    assert.equal((await app.open('/app.js')).status, 200);
    assert.equal((await app.open('/app.css')).status, 200);
  });

  it('cuts and restores a speech, keeping its text', async (context) => {
    const app = await startApp(context);
    const teacherPath = await createPlayThroughForm(app);
    const speechId = 2;

    const cutReply = await app.open(`${teacherPath}/cuts/${speechId}`, { method: 'POST' });
    const adaptedText = await imparatoTextAt(app, `${teacherPath}/imparato-text`);
    await app.open(`${teacherPath}/cuts/${speechId}/deletion`, { method: 'POST' });
    const restoredText = await imparatoTextAt(app, `${teacherPath}/imparato-text`);

    assert.equal(cutReply.headers.get('location'), `${teacherPath}#p${speechId}`);
    assert.equal(adaptedText, '# Scène 1\n');
    assert.equal(restoredText, PLAY_TEXT);
  });

  it('refuses to cut what the play does not have', async (context) => {
    const app = await startApp(context);
    const teacherPath = await createPlayThroughForm(app);

    assert.equal((await app.open(`${teacherPath}/cuts/999`, { method: 'POST' })).status, 404);
  });

  it('lets only the teacher cut', async (context) => {
    const app = await startApp(context);
    const troupePath = troupePathIn(
      await (await app.open(await createPlayThroughForm(app))).text(),
    );

    assert.equal((await app.open(`${troupePath}/cuts/2`, { method: 'POST' })).status, 404);
  });

  it('gives the troupe the play to paste into Imparato, cuts struck', async (context) => {
    const app = await startApp(context);
    const teacherPath = await createPlayThroughForm(app);
    const troupePath = troupePathIn(await (await app.open(teacherPath)).text());
    await app.open(`${teacherPath}/cuts/2`, { method: 'POST' });

    const struckText = await imparatoTextAt(app, `${troupePath}/imparato-text-with-cuts`);

    assert.match(struckText, /^# Scène 1\n\n\(~~@Molière~~\)\n\(~~Merci/);
    assert.match(struckText, /<script>/);
  });

  it('finds back the cuts of an imported play', async (context) => {
    const app = await startApp(context);
    const creationSecret = createCreationLink(app.database, 'Troupe du jeudi');
    const struckText = '# Scène 1\n\n(~~@Molière~~)\n(~~Oui.~~)\n\n@Le baron\nNon.\n';
    const reply = await app.open(`/creation-links/${creationSecret}/plays`, {
      method: 'POST',
      body: playForm('Titre', struckText),
    });
    const teacherPath = reply.headers.get('location') ?? '';

    const adaptedText = await imparatoTextAt(app, `${teacherPath}/imparato-text`);
    const struckExport = await imparatoTextAt(app, `${teacherPath}/imparato-text-with-cuts`);

    assert.equal(adaptedText, '# Scène 1\n\n@Le baron\nNon.\n');
    assert.equal(struckExport, struckText);
  });

  it('lets a member pick a first name once, says how to use it on another device, then votes', async (context) => {
    const app = await startApp(context);
    const { teacherPath, troupePath } = await createPlayWithMembers(app, 'Marie\nPaul\n');
    const playPage = await (await app.open(troupePath)).text();
    const [, marieId = ''] = /members\/(\d+)\/identity"><button>Marie/.exec(playPage) ?? [];

    const pickReply = await app.open(`${troupePath}/members/${marieId}/identity`, {
      method: 'POST',
    });
    const cookie = cookieOf(pickReply);
    const secondPick = await app.open(`${troupePath}/members/${marieId}/identity`, {
      method: 'POST',
    });
    const otherDevicePage = await (await app.open(troupePath)).text();
    const unknownPick = await app.open(`${troupePath}/members/999/identity`, { method: 'POST' });
    const voteReply = await app.open(`${troupePath}/votes`, {
      method: 'POST',
      headers: { cookie },
      body: new URLSearchParams({ scene: '', character: 'Molière', level: 'love' }),
    });
    const castingPage = await (await app.open(`${teacherPath}/casting`)).text();

    assert.match(cookie, /^membre-\d+=[\w-]{22}$/);
    assert.equal(pickReply.headers.get('location'), troupePath);
    assert.match(pickReply.headers.get('set-cookie') ?? '', /HttpOnly; SameSite=Lax; Secure/);
    assert.equal(secondPick.status, 409);
    assert.match(
      await secondPick.text(),
      /<strong>Marie<\/strong> est déjà choisi sur un autre appareil.<\/p>\n<p>Si c’est vous, sur cet appareil-là, ouvrez la pièce, puis\n«&nbsp;Utiliser un autre appareil&nbsp;» et «&nbsp;M’envoyer mon lien personnel&nbsp;»\n\(ou «&nbsp;Copier mon lien personnel&nbsp;»\)./,
    );
    assert.match(
      otherDevicePage,
      /identity"><button>Marie <span class="status">· déjà choisi<\/span><\/button>/,
    );
    assert.match(otherDevicePage, /identity"><button>Paul<\/button>/);
    assert.equal(unknownPick.status, 404);
    assert.equal(voteReply.status, 303);
    assert.match(castingPage, /<span role="img" aria-label="J’adorerais :">❤️<\/span> Marie/);
    assert.match(castingPage, /Pas encore voté : Paul/);
  });

  it('refuses a vote from a device without a first name', async (context) => {
    const app = await startApp(context);
    const { troupePath } = await createPlayWithMembers(app, 'Marie\n');

    const reply = await app.open(`${troupePath}/votes`, {
      method: 'POST',
      body: new URLSearchParams({ scene: '', character: 'Molière', level: 'love' }),
    });

    assert.equal(reply.status, 403);
  });

  it('says a vote’s link does not work when it leads to no play', async (context) => {
    const app = await startApp(context);
    const { cookie } = await createPlayWithMarie(app);

    const reply = await app.open('/troupe/unknown-secret/votes', {
      method: 'POST',
      headers: { cookie },
      body: new URLSearchParams({ scene: '', character: 'Molière', level: 'love' }),
    });

    assert.equal(reply.status, 404);
    assert.match(await reply.text(), /Ce lien ne fonctionne pas/);
  });

  it('refuses a vote for a character the play does not have', async (context) => {
    const app = await startApp(context);
    const { troupePath, cookie } = await createPlayWithMarie(app);

    const reply = await app.open(`${troupePath}/votes`, {
      method: 'POST',
      headers: { cookie },
      body: new URLSearchParams({ scene: '', character: 'Tartuffe', level: 'love' }),
    });

    assert.equal(reply.status, 400);
  });

  it('gives a member a new personal link that makes another device theirs', async (context) => {
    const app = await startApp(context);
    const { teacherPath, troupePath, cookie, marieId } = await createPlayWithMarie(app);

    const linkPage = await (
      await app.open(`${teacherPath}/members/${marieId}/personal-link`, { method: 'POST' })
    ).text();
    const [personalPath = ''] = /\/member\/[\w-]{22}/.exec(linkPage) ?? [];
    const openReply = await app.open(personalPath);
    const oldDevicePage = await (await app.open(troupePath, { headers: { cookie } })).text();
    const newDevicePage = await (
      await app.open(`${troupePath}/votes`, { headers: { cookie: cookieOf(openReply) } })
    ).text();
    const newDevicePlay = await (
      await app.open(troupePath, { headers: { cookie: cookieOf(openReply) } })
    ).text();

    assert.equal(openReply.headers.get('location'), troupePath);
    assert.match(oldDevicePage, /Qui êtes-vous/);
    assert.match(newDevicePage, /Vous êtes <strong>Marie<\/strong>/);
    assert.doesNotMatch(newDevicePage, /Utiliser un autre appareil/);
    assert.match(
      newDevicePlay,
      new RegExp(
        `<summary>Utiliser un autre appareil<\\/summary>[\\s\\S]*data-share="[^"]*${personalPath}" data-copy-label="Copier mon lien personnel">M’envoyer mon lien personnel`,
      ),
    );
  });

  it('casts a character for the whole play and recasts it in a scene, in one save', async (context) => {
    const app = await startApp(context);
    const { teacherPath, troupePath } = await createPlayWithMembers(app, 'Marie\nPaul\n');
    const castingPage = await (await app.open(`${teacherPath}/casting`)).text();
    const [, marieId = ''] = /<option value="(\d+)">Marie/.exec(castingPage) ?? [];
    const [, paulId = ''] = /<option value="(\d+)">Paul/.exec(castingPage) ?? [];

    const reply = await app.open(`${teacherPath}/casting`, {
      method: 'POST',
      body: new URLSearchParams([
        ['scene', ''],
        ['character', 'Molière'],
        ['member', marieId],
        ['scene', '1'],
        ['character', 'Molière'],
        ['member', paulId],
      ]),
    });
    const savedPage = await (await app.open(reply.headers.get('location') ?? '')).text();
    const votesPage = await (await app.open(`${troupePath}/votes`)).text();

    assert.match(savedPage, /La distribution est enregistrée/);
    assert.equal((castingPage.match(/<button class="save">/g) ?? []).length, 1);
    assert.match(votesPage, /id="characters">[\s\S]*Molière<\/strong> — joué par Marie/);
    assert.match(votesPage, /id="p1">[\s\S]*Molière<\/strong> — joué par Paul/);
  });

  it('tells the troupe, for the whole play, who plays a character in which scenes', async (context) => {
    const app = await startApp(context);
    const creationSecret = createCreationLink(app.database, 'Troupe du jeudi');
    // Act I: scene 2 and its speeches 3 and 4, scene 5 and its speech 6.
    // Act II: scene 8 and its speeches 9 and 10.
    const created = await app.open(`/creation-links/${creationSecret}/plays`, {
      method: 'POST',
      body: playForm(
        'Deux actes',
        '# Acte I : Le début\n\n## Scène 1\n\n@Molière\nOui.\n\n@Le baron\nNon.\n\n## Scène 2\n\n@Molière\nSi.\n\n# Acte II\n\n## Scène 1\n\n@Molière\nSoit.\n\n@Le baron\nBien.\n',
      ),
    });
    const teacherPath = created.headers.get('location') ?? '';
    await app.open(`${teacherPath}/members`, {
      method: 'POST',
      body: new URLSearchParams({ firstNames: 'Marie\nPaul\n' }),
    });
    const castingPage = await (await app.open(`${teacherPath}/casting`)).text();
    const troupePath = troupePathIn(await (await app.open(teacherPath)).text());
    const [, marieId = ''] = /<option value="(\d+)">Marie/.exec(castingPage) ?? [];
    const [, paulId = ''] = /<option value="(\d+)">Paul/.exec(castingPage) ?? [];
    await app.open(`${teacherPath}/casting`, {
      method: 'POST',
      body: new URLSearchParams([
        ['scene', ''],
        ['character', 'Molière'],
        ['member', marieId],
        ['scene', '5'],
        ['character', 'Molière'],
        ['member', paulId],
        ['scene', '2'],
        ['character', 'Le baron'],
        ['member', paulId],
      ]),
    });
    await app.open(`${teacherPath}/vote-closing`, { method: 'POST' });

    const votesPage = await (await app.open(`${troupePath}/votes`)).text();

    assert.match(
      votesPage,
      /<p><strong>Molière<\/strong> — joué par Marie et Paul :<\/p>\n<ul>\n<li>Marie : Acte I, <a href="#p2">Scène 1<\/a> ; Acte II, <a href="#p8">Scène 1<\/a><\/li>\n<li>Paul : Acte I, <a href="#p5">Scène 2<\/a><\/li>\n<\/ul>/,
    );
    assert.match(
      votesPage,
      /<p><strong>Le baron<\/strong> — joué par Paul :<\/p>\n<ul>\n<li>Paul : Acte I, <a href="#p2">Scène 1<\/a><\/li>\n<li>pas encore distribué : Acte II, <a href="#p8">Scène 1<\/a><\/li>\n<\/ul>/,
    );
    assert.match(votesPage, /id="p5">[\s\S]*Molière<\/strong> — joué par Paul/);
  });

  it('marks what is cast, for the switch that hides it, and keeps hiding after a save', async (context) => {
    const app = await startApp(context);
    const creationSecret = createCreationLink(app.database, 'Troupe du jeudi');
    // Scene 1 and its speeches 2 and 3, scene 4 and its speech 5.
    const created = await app.open(`/creation-links/${creationSecret}/plays`, {
      method: 'POST',
      body: playForm(
        'Deux scènes',
        '# Scène 1\n\n@Molière\nOui.\n\n@Le baron\nNon.\n\n# Scène 2\n\n@Molière\nSi.\n',
      ),
    });
    const teacherPath = created.headers.get('location') ?? '';
    await app.open(`${teacherPath}/members`, {
      method: 'POST',
      body: new URLSearchParams({ firstNames: 'Marie\nPaul\n' }),
    });
    const castingPage = await (await app.open(`${teacherPath}/casting`)).text();
    const [, marieId = ''] = /<option value="(\d+)">Marie/.exec(castingPage) ?? [];
    const save = (rows: [string, string][]) =>
      app.open(`${teacherPath}/casting`, { method: 'POST', body: new URLSearchParams(rows) });
    const rowOf = (page: string, scene: string, character: string) =>
      new RegExp(
        `<div class="([^"]*)">\\n<input type="hidden" name="scene" value="${scene}">\\n<input type="hidden" name="character" value="${character}">`,
      ).exec(page)?.[1];

    const hiding = await save([
      ['scene', ''],
      ['character', 'Molière'],
      ['member', marieId],
      ['hide-cast', 'on'],
    ]);
    const hidingPage = await (await app.open(hiding.headers.get('location') ?? '')).text();
    const shownPage = await (await app.open(`${teacherPath}/casting`)).text();
    await save([
      ['scene', '1'],
      ['character', 'Le baron'],
      ['member', marieId],
    ]);
    const allCastPage = await (await app.open(`${teacherPath}/casting`)).text();

    assert.match(castingPage, /id="hide-cast" name="hide-cast" form="casting">/);
    assert.match(hiding.headers.get('location') ?? '', /\?saved&hide-cast$/);
    assert.match(hidingPage, /id="hide-cast" name="hide-cast" form="casting" checked>/);
    assert.match(shownPage, /id="hide-cast" name="hide-cast" form="casting">/);
    assert.equal(rowOf(hidingPage, '', 'Molière'), 'vote-row cast');
    assert.equal(rowOf(hidingPage, '', 'Le baron'), 'vote-row');
    assert.equal(rowOf(hidingPage, '1', 'Molière'), 'vote-row cast');
    assert.equal(rowOf(hidingPage, '1', 'Le baron'), 'vote-row');
    assert.match(hidingPage, /<section class="vote-section cast" id="p4">/);
    assert.match(hidingPage, /<section class="vote-section" id="p1">/);
    assert.match(hidingPage, /<li class="cast"><a href="#p4"/);
    assert.match(hidingPage, /<li><a href="#p1"/);
    assert.doesNotMatch(hidingPage, /all-cast/);
    assert.equal(rowOf(allCastPage, '', 'Le baron'), 'vote-row cast');
    assert.match(allCastPage, /<p class="all-cast">Tous les rôles sont distribués.<\/p>/);
  });

  it('shows members what they play, scene by scene, marks their speeches, and goes from one to the next', async (context) => {
    const app = await startApp(context);
    const creationSecret = createCreationLink(app.database, 'Troupe du jeudi');
    // Scene 1 and its speech 2, scene 3 and its speech 4.
    const created = await app.open(`/creation-links/${creationSecret}/plays`, {
      method: 'POST',
      body: playForm('Deux scènes', '# Scène 1\n\n@Molière\nOui.\n\n# Scène 2\n\n@Molière\nSi.\n'),
    });
    const teacherPath = created.headers.get('location') ?? '';
    await app.open(`${teacherPath}/members`, {
      method: 'POST',
      body: new URLSearchParams({ firstNames: 'Marie\nPaul\n' }),
    });
    const troupePath = troupePathIn(await (await app.open(teacherPath)).text());
    const marie = await pickFirstNameOn(app, troupePath, 'Marie');
    const votesBefore = await (
      await app.open(`${troupePath}/votes`, { headers: { cookie: marie } })
    ).text();
    const playBefore = await (await app.open(troupePath, { headers: { cookie: marie } })).text();
    const castingPage = await (await app.open(`${teacherPath}/casting`)).text();
    const [, marieId = ''] = /<option value="(\d+)">Marie/.exec(castingPage) ?? [];
    const [, paulId = ''] = /<option value="(\d+)">Paul/.exec(castingPage) ?? [];

    await app.open(`${teacherPath}/casting`, {
      method: 'POST',
      body: new URLSearchParams([
        ['scene', ''],
        ['character', 'Molière'],
        ['member', marieId],
        ['scene', '3'],
        ['character', 'Molière'],
        ['member', paulId],
      ]),
    });
    const votesAfter = await (
      await app.open(`${troupePath}/votes`, { headers: { cookie: marie } })
    ).text();
    const playPage = await (await app.open(troupePath, { headers: { cookie: marie } })).text();
    const anonymousPage = await (await app.open(troupePath)).text();

    assert.match(votesBefore, /Aucun rôle ne vous est encore distribué/);
    assert.match(
      votesAfter,
      /Vous jouez :<\/p>\n<ul class="roles">\n<li><a href="\/troupe\/[\w-]+#p1">Scène 1<\/a> : Molière<\/li>\n<\/ul>/,
    );
    assert.match(playPage, /Vos répliques sont signalées par «&nbsp;· vous&nbsp;»/);
    assert.match(playPage, /<div class="speech own" id="p2">/);
    assert.match(playPage, /<div class="speech" id="p4">/);
    assert.doesNotMatch(anonymousPage, /speech own/);
    assert.doesNotMatch(playBefore, /speech-navigation/);
    assert.match(
      playPage,
      /<nav class="speech-navigation" aria-label="Mes répliques">\n<p class="speech-navigation-status" role="status"><\/p>\n<button type="button" data-speech-step="previous" aria-label="Ma réplique d’avant">↑ Ma réplique<\/button>\n<button type="button" data-speech-step="next" aria-label="Ma réplique suivante">Ma réplique ↓<\/button>\n<\/nav>\n<\/main>/,
    );
    assert.match(
      anonymousPage,
      /<nav class="speech-navigation" aria-label="Mes répliques">\n<p><a href="#identity">Choisissez votre prénom<\/a> pour aller d’une de vos répliques à l’autre.<\/p>/,
    );
    assert.match(
      anonymousPage,
      /<section class="identity" id="identity">\n<h2>Qui êtes-vous \?<\/h2>/,
    );
    assert.match(
      await (await app.open(`${troupePath}/votes`)).text(),
      /choisissez d’abord votre prénom sur <a href="\/troupe\/[\w-]+#identity">la pièce<\/a>/,
    );
  });

  it('closes the votes, then shows the troupe only the casting, until they reopen', async (context) => {
    const app = await startApp(context);
    const { teacherPath, troupePath, cookie } = await createPlayWithMarie(app);
    const vote = () =>
      app.open(`${troupePath}/votes`, {
        method: 'POST',
        headers: { cookie },
        body: new URLSearchParams({ scene: '', character: 'Molière', level: 'love' }),
      });
    await vote();

    const closeReply = await app.open(`${teacherPath}/vote-closing`, { method: 'POST' });
    await app.open(`${teacherPath}/vote-closing`, { method: 'POST' });
    const closedVotesPage = await (
      await app.open(`${troupePath}/votes`, { headers: { cookie } })
    ).text();
    const closedPlayPage = await (await app.open(troupePath)).text();
    const castingPage = await (await app.open(`${teacherPath}/casting`)).text();
    const lateVoteReply = await vote();
    await app.open(`${teacherPath}/vote-closing/deletion`, { method: 'POST' });
    const reopenedVotesPage = await (
      await app.open(`${troupePath}/votes`, { headers: { cookie } })
    ).text();

    assert.equal(closeReply.status, 303);
    assert.equal(closeReply.headers.get('location'), `${teacherPath}/casting`);
    assert.match(closedVotesPage, /Les votes sont clos : voici la distribution/);
    assert.match(closedVotesPage, /Molière<\/strong> — pas encore distribué/);
    assert.doesNotMatch(closedVotesPage, /vote-form|class="votes"|❤️/);
    assert.match(closedPlayPage, /votes">Distribution<\/a>/);
    assert.match(castingPage, /Rouvrir les votes/);
    assert.match(castingPage, /❤️/);
    assert.equal(lateVoteReply.status, 409);
    assert.match(reopenedVotesPage, /vote-form/);
  });

  it('saves no casting when a row names a character the scene does not have', async (context) => {
    const app = await startApp(context);
    const { teacherPath } = await createPlayWithMembers(app, 'Marie\n');
    const castingPage = await (await app.open(`${teacherPath}/casting`)).text();
    const [, marieId = ''] = /<option value="(\d+)">Marie/.exec(castingPage) ?? [];

    const reply = await app.open(`${teacherPath}/casting`, {
      method: 'POST',
      body: new URLSearchParams([
        ['scene', ''],
        ['character', 'Molière'],
        ['member', marieId],
        ['scene', '1'],
        ['character', 'Tartuffe'],
        ['member', marieId],
      ]),
    });
    const pageAfter = await (await app.open(`${teacherPath}/casting`)).text();

    assert.equal(reply.status, 400);
    assert.doesNotMatch(pageAfter, /<option value="\d+" selected>/);
  });

  it('removes a member, and the first name with them', async (context) => {
    const app = await startApp(context);
    const { teacherPath, troupePath, marieId } = await createPlayWithMarie(app);

    await app.open(`${teacherPath}/members/${marieId}/deletion`, { method: 'POST' });

    assert.doesNotMatch(await (await app.open(troupePath)).text(), /Marie/);
  });

  it('keeps a note between its author and the teacher until it is shared', async (context) => {
    const app = await startApp(context);
    const { teacherPath, troupePath } = await createPlayWithMembers(app, 'Marie\nPaul\n');
    const marie = await pickFirstNameOn(app, troupePath, 'Marie');
    const paul = await pickFirstNameOn(app, troupePath, 'Paul');
    const formPage = await app.open(`${troupePath}/passages/2/notes`, {
      headers: { cookie: marie },
    });

    const saveReply = await app.open(`${troupePath}/passages/2/notes`, {
      method: 'POST',
      headers: { cookie: marie },
      body: new URLSearchParams({ text: 'Plus fort <b>ici</b>' }),
    });
    const pageFor = async (cookie: string) =>
      (await app.open(troupePath, { headers: { cookie } })).text();
    const [, noteId = ''] = /notes\/(\d+)/.exec(await pageFor(marie)) ?? [];

    assert.match(await formPage.text(), /visible que par vous et par le professeur/);
    assert.equal(saveReply.headers.get('location'), `${troupePath}#p2`);
    assert.match(await pageFor(marie), /Plus fort &lt;b&gt;ici&lt;\/b&gt;/);
    assert.match(
      await (await app.open(teacherPath)).text(),
      /<strong>Marie<\/strong> <span class="visibility">[^<]*<\/span>\n<p>Plus fort/,
    );
    assert.doesNotMatch(await pageFor(paul), /Plus fort/);
    assert.doesNotMatch(await pageFor(''), /Plus fort/);

    await app.open(`${troupePath}/notes/${noteId}`, {
      method: 'POST',
      headers: { cookie: marie },
      body: new URLSearchParams({ isShared: '1' }),
    });

    assert.match(
      await pageFor(paul),
      /Plus fort[\s\S]*partagée avec la troupe|partagée avec la troupe[\s\S]*Plus fort/,
    );
    assert.match(await pageFor(''), /Plus fort/);
  });

  it('lets only its author delete a note', async (context) => {
    const app = await startApp(context);
    const { troupePath } = await createPlayWithMembers(app, 'Marie\nPaul\n');
    const marie = await pickFirstNameOn(app, troupePath, 'Marie');
    const paul = await pickFirstNameOn(app, troupePath, 'Paul');
    await app.open(`${troupePath}/passages/1/notes`, {
      method: 'POST',
      headers: { cookie: marie },
      body: new URLSearchParams({ text: 'Entrer côté jardin', isShared: '1' }),
    });
    const [, noteId = ''] =
      /notes\/(\d+)/.exec(
        await (await app.open(troupePath, { headers: { cookie: marie } })).text(),
      ) ?? [];

    const paulsReply = await app.open(`${troupePath}/notes/${noteId}/deletion`, {
      method: 'POST',
      headers: { cookie: paul },
    });
    const anonymousReply = await app.open(`${troupePath}/notes/${noteId}/deletion`, {
      method: 'POST',
    });
    await app.open(`${troupePath}/notes/${noteId}/deletion`, {
      method: 'POST',
      headers: { cookie: marie },
    });

    assert.equal(paulsReply.status, 404);
    assert.equal(anonymousReply.status, 403);
    assert.doesNotMatch(await (await app.open(troupePath)).text(), /côté jardin/);
  });

  it('asks for a first name before a note, and a note before saving', async (context) => {
    const app = await startApp(context);
    const { troupePath } = await createPlayWithMembers(app, 'Marie\n');
    const marie = await pickFirstNameOn(app, troupePath, 'Marie');

    const withoutFirstName = await app.open(`${troupePath}/passages/2/notes`);
    const emptyNote = await app.open(`${troupePath}/passages/2/notes`, {
      method: 'POST',
      headers: { cookie: marie },
      body: new URLSearchParams({ text: '  ' }),
    });

    assert.equal(withoutFirstName.status, 403);
    assert.equal(emptyNote.status, 400);
  });

  it('takes notes on scenes and speeches only', async (context) => {
    const app = await startApp(context);
    const creationSecret = createCreationLink(app.database, 'Troupe du jeudi');
    const reply = await app.open(`/creation-links/${creationSecret}/plays`, {
      method: 'POST',
      body: playForm('Titre', '# Scène 1\n\n(Nuit.)\n\n@Molière\nOui.\n'),
    });
    const teacherPath = reply.headers.get('location') ?? '';
    await app.open(`${teacherPath}/members`, {
      method: 'POST',
      body: new URLSearchParams({ firstNames: 'Marie' }),
    });
    const troupePath = troupePathIn(await (await app.open(teacherPath)).text());
    const marie = await pickFirstNameOn(app, troupePath, 'Marie');

    const onStageDirection = await app.open(`${troupePath}/passages/2/notes`, {
      headers: { cookie: marie },
    });

    assert.equal(onStageDirection.status, 404);
  });
});

async function createPlayWithMembers(app: TestApp, firstNames: string) {
  const teacherPath = await createPlayThroughForm(app);
  await app.open(`${teacherPath}/members`, {
    method: 'POST',
    body: new URLSearchParams({ firstNames }),
  });
  const troupePath = troupePathIn(await (await app.open(teacherPath)).text());
  return { teacherPath, troupePath };
}

// Marie picks her first name on a device, whose cookie is returned.
async function createPlayWithMarie(app: TestApp) {
  const paths = await createPlayWithMembers(app, 'Marie\n');
  const playPage = await (await app.open(paths.troupePath)).text();
  const [, marieId = ''] = /members\/(\d+)\/identity"><button>Marie/.exec(playPage) ?? [];
  const pickReply = await app.open(`${paths.troupePath}/members/${marieId}/identity`, {
    method: 'POST',
  });
  return { ...paths, marieId, cookie: cookieOf(pickReply) };
}

// The cookie a reply sets, as a browser sends it back.
function cookieOf(reply: Response): string {
  const [cookie = ''] = (reply.headers.get('set-cookie') ?? '').split(';');
  return cookie;
}

// A device picks a first name; returns its cookie.
async function pickFirstNameOn(app: TestApp, troupePath: string, firstName: string) {
  const playPage = await (await app.open(troupePath)).text();
  const [, memberId = ''] =
    new RegExp(`members/(\\d+)/identity"><button>${firstName}<`).exec(playPage) ?? [];
  return cookieOf(await app.open(`${troupePath}/members/${memberId}/identity`, { method: 'POST' }));
}

describe('dormant plays', () => {
  it('keeps the troupe of a play whose pages are opened, and tells the teacher', async (context) => {
    const app = await startApp(context);
    const { teacherPath, troupePath } = await createPlayWithMembers(app, 'Marie\n');
    const play = findPlayByTeacherSecret(app.database, teacherPath.split('/').at(-1) ?? '');
    assert.ok(play);
    const today = dayOf(Date.now());
    const pages = [teacherPath, `${teacherPath}/casting`, troupePath, `${troupePath}/votes`];

    const membersAfterOpening = [];
    for (const page of pages) {
      savePlayOpening(app.database, play.id, '2000-01-01');
      await app.open(page);
      eraseTroupesOfDormantPlays(app.database, today);
      membersAfterOpening.push(membersOf(app.database, play.id).length);
    }
    const teacherPage = await (await app.open(teacherPath)).text();
    savePlayOpening(app.database, play.id, '2000-01-01');
    eraseTroupesOfDormantPlays(app.database, today);

    assert.deepEqual(membersAfterOpening, [1, 1, 1, 1]);
    assert.equal(membersOf(app.database, play.id).length, 0);
    assert.match(teacherPage, /Si personne n’ouvre la pièce pendant un an, Tavolino efface/);
  });
});

// The tables that hold something of a play, with its own rows.
const PLAY_TABLES = [
  'plays',
  'cuts',
  'members',
  'votes',
  'castings',
  'rehearsal_notes',
  'aliases',
  'vote_closings',
  'photos',
  'received_photo_counts',
  'play_openings',
];

function rowCountsOf(app: TestApp): Record<string, unknown> {
  return Object.fromEntries(
    PLAY_TABLES.map((table) => [
      table,
      app.database.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get()?.count,
    ]),
  );
}

describe('play deletion', () => {
  it('deletes the play with everything attached, and its links stop working', async (context) => {
    const app = await startApp(context);
    const { teacherPath, troupePath } = await createPlayWithMarie(app);
    const play = findPlayByTeacherSecret(app.database, teacherPath.split('/').at(-1) ?? '');
    const [marie] = play ? membersOf(app.database, play.id) : [];
    assert.ok(play && marie);
    saveCut(app.database, play.id, 1);
    saveVote(app.database, { memberId: marie.id, sceneId: 1, character: undefined, level: 'love' });
    saveCasting(app.database, play.id, {
      sceneId: undefined,
      character: 'Molière',
      memberId: marie.id,
    });
    saveRehearsalNote(app.database, {
      memberId: marie.id,
      sceneOrBlockId: 2,
      text: 'Plus fort.',
      isShared: false,
    });
    saveAlias(app.database, play.id, { name: 'Le comédien', characters: ['Molière'] });
    closeVotes(app.database, play.id);
    addPhoto(app.database, play.id, { name: 'a.jpg', bytes: new Uint8Array([0xff, 0xd8]) });
    const filledTables = Object.entries(rowCountsOf(app)).filter(([, count]) => count === 0);

    const teacherPage = await (await app.open(teacherPath)).text();
    const fromTroupe = await app.open(`${troupePath}/deletion`, { method: 'POST' });
    const reply = await app.open(`${teacherPath}/deletion`, { method: 'POST' });
    const homePage = await (await app.open(reply.headers.get('location') ?? '')).text();
    const statuses = await Promise.all(
      [teacherPath, troupePath].map(async (path) => (await app.open(path)).status),
    );
    const again = await app.open(`${teacherPath}/deletion`, { method: 'POST' });

    assert.deepEqual(filledTables, [], 'Each table holds something of the play before.');
    assert.match(teacherPage, /<h2>Supprimer la pièce<\/h2>/);
    assert.equal(fromTroupe.status, 404);
    assert.equal(reply.status, 303);
    assert.equal(reply.headers.get('location'), `/?deleted-play=${play.id}`);
    assert.match(homePage, new RegExp(`data-deleted-play="${play.id}"`));
    assert.match(homePage, /La pièce est supprimée/);
    assert.deepEqual(statuses, [404, 404]);
    assert.deepEqual(
      Object.values(rowCountsOf(app)),
      PLAY_TABLES.map(() => 0),
    );
    assert.equal(again.status, 404);
  });

  it('marks a link that leads nowhere, for the device to forget it', async (context) => {
    const app = await startApp(context);

    const page = await (await app.open('/troupe/unknown-secret')).text();

    assert.match(page, /data-unknown-link/);
  });
});
