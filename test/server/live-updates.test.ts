import assert from 'node:assert/strict';
import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { describe, it } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import { createCreationLink } from '../../src/adapters/creation-links.ts';
import { createLiveUpdates } from '../../src/server/live-updates.ts';
import type { TestApp } from './test-app.ts';
import { startApp } from './test-app.ts';

const PLAY_TEXT = '# Scène 1\n\n@Molière\nMerci, mes masques…\n';
// Long enough for a change written to the stream to arrive on this machine.
const SILENCE_MILLISECONDS = 200;

// Creates a play and returns the teacher's and the troupe's paths.
async function createPlay(app: TestApp) {
  const form = new FormData();
  form.set('title', 'Molière et ses masques');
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

// Opens the stream a play page follows, and reads it one event at a time.
async function follow(
  app: TestApp,
  path: string,
  context: { after: (cleanUp: () => void) => void },
) {
  const reply = await app.open(`${path}/changes`);
  assert.equal(reply.status, 200);
  assert.match(reply.headers.get('content-type') ?? '', /^text\/event-stream/);
  const reader = reply.body?.getReader();
  assert.ok(reader);
  context.after(() => void reader.cancel());
  const decoder = new TextDecoder();
  let received = '';
  return async function nextEvent(): Promise<string> {
    while (!received.includes('\n\n')) {
      const { value, done } = await reader.read();
      if (done) {
        return '';
      }
      received += decoder.decode(value, { stream: true });
    }
    const end = received.indexOf('\n\n');
    const event = received.slice(0, end);
    received = received.slice(end + 2);
    return event;
  };
}

describe('live updates', () => {
  it('marks the play pages with the stream they follow', async (context) => {
    const app = await startApp(context);
    const { teacherPath, troupePath } = await createPlay(app);

    const teacherPage = await (await app.open(teacherPath)).text();
    const troupePage = await (await app.open(troupePath)).text();

    assert.match(teacherPage, new RegExp(`data-changes="${teacherPath}/changes"`));
    assert.match(troupePage, new RegExp(`data-changes="${troupePath}/changes"`));
  });

  it('tells the troupe and the teacher when the teacher cuts or restores', async (context) => {
    const app = await startApp(context);
    const { teacherPath, troupePath } = await createPlay(app);
    const troupeEvent = await follow(app, troupePath, context);
    const teacherEvent = await follow(app, teacherPath, context);

    const troupeGreeting = await troupeEvent();
    await teacherEvent();
    await app.open(`${teacherPath}/cuts/2`, { method: 'POST' });
    const afterCut = await troupeEvent();
    await app.open(`${teacherPath}/cuts/2/deletion`, { method: 'POST' });
    await troupeEvent();
    const teacherHeard = [await teacherEvent(), await teacherEvent()];

    assert.match(troupeGreeting, /^retry: \d+$/);
    assert.equal(afterCut, 'data: changed');
    assert.deepEqual(teacherHeard, ['data: changed', 'data: changed']);
  });

  it('tells nothing to the pages of another play', async (context) => {
    const app = await startApp(context);
    const changedPlay = await createPlay(app);
    const otherPlay = await createPlay(app);
    const otherEvent = await follow(app, otherPlay.troupePath, context);
    await otherEvent();

    await app.open(`${changedPlay.teacherPath}/cuts/2`, { method: 'POST' });
    const heard = await Promise.race([otherEvent(), wait(SILENCE_MILLISECONDS, 'nothing')]);

    assert.equal(heard, 'nothing');
  });

  it('follows no play through an unknown link', async (context) => {
    const app = await startApp(context);

    assert.equal((await app.open('/troupe/unknown/changes')).status, 404);
    assert.equal((await app.open('/teacher/unknown/changes')).status, 404);
  });

  it('refuses a page beyond the limit of its play, and keeps the others', async (context) => {
    const app = await startApp(context, { liveUpdateLimits: { perPlay: 2, onServer: 10 } });
    const { teacherPath, troupePath } = await createPlay(app);
    const otherPlay = await createPlay(app);
    const firstEvent = await follow(app, troupePath, context);
    await follow(app, teacherPath, context);
    await firstEvent();

    const refused = await refusedStatus(app, troupePath);
    await follow(app, otherPlay.troupePath, context);
    await app.open(`${teacherPath}/cuts/2`, { method: 'POST' });

    assert.equal(refused, 503);
    assert.equal(await firstEvent(), 'data: changed');
  });

  it('refuses a page beyond the limit of the server', async (context) => {
    const app = await startApp(context, { liveUpdateLimits: { perPlay: 10, onServer: 2 } });
    const firstPlay = await createPlay(app);
    const secondPlay = await createPlay(app);
    await follow(app, firstPlay.troupePath, context);
    await follow(app, secondPlay.troupePath, context);

    assert.equal(await refusedStatus(app, firstPlay.teacherPath), 503);
  });

  it('ends the pages of a replaced troupe link, and frees their places', async (context) => {
    const app = await startApp(context, { liveUpdateLimits: { perPlay: 2, onServer: 10 } });
    const { teacherPath, troupePath } = await createPlay(app);
    const firstEvent = await follow(app, troupePath, context);
    const secondEvent = await follow(app, troupePath, context);
    await firstEvent();
    await secondEvent();

    await app.open(`${teacherPath}/troupe-link`, { method: 'POST' });

    assert.deepEqual([await firstEvent(), await secondEvent()], ['', '']);
    assert.equal(await refusedStatus(app, troupePath), 404);
    const teacherEvent = await follow(app, teacherPath, context);
    assert.match(await teacherEvent(), /^retry:/);
  });

  it('ends the teacher’s pages only, when the teacher link is replaced', async (context) => {
    const app = await startApp(context);
    const { teacherPath, troupePath } = await createPlay(app);
    const troupeEvent = await follow(app, troupePath, context);
    const teacherEvent = await follow(app, teacherPath, context);
    await troupeEvent();
    await teacherEvent();

    const replaced = await app.open(`${teacherPath}/teacher-link`, { method: 'POST' });
    const newTeacherPath = replaced.headers.get('location') ?? '';
    await app.open(`${newTeacherPath}/cuts/2`, { method: 'POST' });

    assert.equal(await teacherEvent(), '');
    assert.equal(await troupeEvent(), 'data: changed');
  });

  it('ends every page of a deleted play, once told', async (context) => {
    const app = await startApp(context);
    const { teacherPath, troupePath } = await createPlay(app);
    const troupeEvent = await follow(app, troupePath, context);
    const teacherEvent = await follow(app, teacherPath, context);
    await troupeEvent();
    await teacherEvent();

    await app.open(`${teacherPath}/deletion`, { method: 'POST' });

    assert.deepEqual([await troupeEvent(), await troupeEvent()], ['data: changed', '']);
    assert.deepEqual([await teacherEvent(), await teacherEvent()], ['data: changed', '']);
  });
});

describe('places of the pages following a play', () => {
  // A response no connection carries: the test says when its page goes.
  const pageResponse = () => new ServerResponse(new IncomingMessage(new Socket()));

  it('are freed when a page goes', () => {
    const liveUpdates = createLiveUpdates({ perPlay: 1, onServer: 10 });
    const firstPage = pageResponse();
    const refusedPage = pageResponse();
    const laterPage = pageResponse();

    liveUpdates.follow(1, 'troupeLink', firstPage);
    liveUpdates.follow(1, 'troupeLink', refusedPage);
    firstPage.emit('close');
    liveUpdates.follow(1, 'troupeLink', laterPage);

    assert.deepEqual(
      [firstPage.statusCode, refusedPage.statusCode, laterPage.statusCode],
      [200, 503, 200],
    );
  });
});

// Opens a play's stream that should be refused, and gives its status.
async function refusedStatus(app: TestApp, path: string): Promise<number> {
  const reply = await app.open(`${path}/changes`);
  await reply.body?.cancel();
  return reply.status;
}
