import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import { createCreationLink } from '../../src/adapters/creation-links.ts';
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
});
