import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createCreationLink } from '../../src/adapters/creation-links.ts';
import type { Photo } from '../../src/adapters/local-files.ts';
import { contentHashOf } from '../../src/adapters/page-cache.ts';
import { READING_LIMIT } from '../../src/adapters/photo-reader.ts';
import { addPhoto, photosOf, readPageOf, saveReadingTime } from '../../src/adapters/photo-store.ts';
import { findPlayByTeacherSecret } from '../../src/adapters/play-store.ts';
import { withoutJpegMetadata } from '../../src/core/jpeg.ts';
import type { TranscribedPage } from '../../src/core/page-transcription.ts';
import type { TestApp } from './test-app.ts';
import { startApp } from './test-app.ts';

// The smallest JPEG the app accepts, with an EXIF segment that says where it
// was taken. Its last byte tells the photos apart.
function jpegOf(pictureByte: number): Uint8Array {
  const exif = [0xff, 0xe1, 0x00, 0x07, 0x45, 0x78, 0x69, 0x66, 0x00];
  const frame = [0xff, 0xc0, 0x00, 0x03, 0x08];
  const scan = [0xff, 0xda, 0x00, 0x03, 0x01, pictureByte];
  return new Uint8Array([0xff, 0xd8, ...exif, ...frame, ...scan, 0xff, 0xd9]);
}

const EXIF_MARKER = 0xe1;

// What the fake model reads on each photo, found by its picture byte.
const PAGES_BY_PICTURE_BYTE: Record<number, TranscribedPage> = {
  1: {
    pageNumber: 9,
    kind: 'play',
    startsMidParagraph: false,
    text: '# Scène 1\n\n@Molière\nMerci, mes masques… <script>',
    proofreadingNotes: ['« masques » ou « marques » ?'],
  },
  2: {
    pageNumber: 10,
    kind: 'play',
    startsMidParagraph: false,
    text: '@Le baron\nDe qoui ?',
    proofreadingNotes: [],
  },
  3: {
    pageNumber: 12,
    kind: 'play',
    startsMidParagraph: false,
    text: '@Molière\nAdieu.',
    proofreadingNotes: [],
  },
};

async function readPhoto(photo: Photo): Promise<TranscribedPage> {
  const page = PAGES_BY_PICTURE_BYTE[photo.bytes.at(-3) ?? 0];
  assert.ok(page, `No page for ${photo.name}.`);
  assert.equal(photo.bytes.includes(EXIF_MARKER), false, 'The model gets no metadata.');
  return page;
}

async function startPlayFromPhotos(context: Parameters<typeof startApp>[0]) {
  const app = await startApp(context, { transcribePhoto: readPhoto });
  return { app, teacherPath: await createPlayFromPhotos(app) };
}

async function createPlayFromPhotos(app: TestApp): Promise<string> {
  const creationSecret = createCreationLink(app.database, 'Troupe du jeudi');
  const form = new FormData();
  form.set('title', 'Molière et ses masques');
  form.set('play', new File([], ''));
  const reply = await app.open(`/creation-links/${creationSecret}/plays`, {
    method: 'POST',
    body: form,
  });
  const [teacherPath = ''] = (reply.headers.get('location') ?? '').split('#');
  return teacherPath;
}

async function sendPhotos(app: TestApp, path: string, photos: Record<string, number>) {
  const form = new FormData();
  for (const [name, pictureByte] of Object.entries(photos)) {
    form.append('photos', new File([jpegOf(pictureByte)], name, { type: 'image/jpeg' }));
  }
  const reply = await app.open(path, { method: 'POST', body: form });
  await app.photoReader.wake();
  return reply;
}

function photoPathsIn(page: string, teacherPath: string): string[] {
  return [...page.matchAll(new RegExp(`${teacherPath}/photos/\\d+`, 'g'))].map(([path]) => path);
}

function troupePathIn(teacherPage: string): string {
  const [troupePath = ''] = /\/troupe\/[\w-]+/.exec(teacherPage) ?? [];
  return troupePath;
}

describe('a play read from photos', () => {
  it('waits for its photos, and the troupe waits for its text', async (context) => {
    const { app, teacherPath } = await startPlayFromPhotos(context);

    const teacherPage = await (await app.open(teacherPath)).text();

    assert.match(teacherPage, /Envoyer les photos/);
    assert.equal(troupePathIn(teacherPage), '', 'No troupe link before the text is proofread.');
  });

  it('reads the photos sent, in page order, and shows the missing pages', async (context) => {
    const { app, teacherPath } = await startPlayFromPhotos(context);

    const reply = await sendPhotos(app, `${teacherPath}/photos`, {
      'b.jpg': 3,
      'a.jpg': 1,
      'c.jpg': 2,
    });
    const teacherPage = await (await app.open(teacherPath)).text();

    assert.equal(reply.status, 303);
    assert.match(teacherPage, /3 photos : 3 lues\./);
    assert.match(teacherPage, /Page 9<\/a> · ⚠ 1 point à vérifier[\s\S]*Page 10<[\s\S]*Page 12</);
    assert.match(teacherPage, /Page 11 : aucune photo\./);
    assert.match(teacherPage, /publier la pièce/);
  });

  it('shows each photo without its metadata, to the teacher only', async (context) => {
    const { app, teacherPath } = await startPlayFromPhotos(context);
    await sendPhotos(app, `${teacherPath}/photos`, { 'a.jpg': 1 });
    const teacherPage = await (await app.open(teacherPath)).text();
    const [photoPath = ''] = photoPathsIn(teacherPage, teacherPath);

    const photoPage = await (await app.open(photoPath)).text();
    const imageReply = await app.open(`${photoPath}/image`);
    const image = new Uint8Array(await imageReply.arrayBuffer());

    assert.match(photoPage, /« masques » ou « marques » \?/);
    assert.match(photoPage, /Merci, mes masques… &lt;script&gt;/);
    assert.equal(imageReply.headers.get('content-type'), 'image/jpeg');
    assert.equal(image.includes(EXIF_MARKER), false);
    assert.equal((await app.open(photoPath.replace(/teacher\/[\w-]+/, 'teacher/x'))).status, 404);
  });

  it('refuses what is not a JPEG photo', async (context) => {
    const { app, teacherPath } = await startPlayFromPhotos(context);
    const form = new FormData();
    form.append('photos', new File(['%PDF-1.7'], 'livre.pdf'));

    const reply = await app.open(`${teacherPath}/photos`, { method: 'POST', body: form });

    assert.equal(reply.status, 415);
  });

  it('publishes the proofread pages for the troupe, then keeps the photos as they are', async (context) => {
    const { app, teacherPath } = await startPlayFromPhotos(context);
    await sendPhotos(app, `${teacherPath}/photos`, { 'a.jpg': 1, 'b.jpg': 2 });
    const photoPaths = photoPathsIn(await (await app.open(teacherPath)).text(), teacherPath);
    const secondPhotoPath = photoPaths[1] ?? '';
    const correction = new URLSearchParams({
      pageNumber: '10',
      kind: 'play',
      text: '@Le baron\nDe quoi ?',
    });

    const earlyDeletionReply = await app.open(`${teacherPath}/photos/deletion`, {
      method: 'POST',
    });
    const correctionReply = await app.open(`${secondPhotoPath}/page`, {
      method: 'POST',
      body: correction,
    });
    const publishReply = await app.open(`${teacherPath}/publication`, { method: 'POST' });
    const teacherPage = await (await app.open(teacherPath)).text();
    const troupePage = await (await app.open(troupePathIn(teacherPage))).text();

    assert.equal(earlyDeletionReply.status, 409);
    assert.equal(correctionReply.status, 303);
    assert.equal(publishReply.status, 303);
    assert.match(troupePage, /De quoi \?/);
    assert.match(teacherPage, /Revoir les 2 photos/);
    const replaceReply = await sendPhotos(app, secondPhotoPath, { 'b.jpg': 2 });
    const secondPublishReply = await app.open(`${teacherPath}/publication`, { method: 'POST' });
    assert.equal(replaceReply.status, 409);
    assert.equal(secondPublishReply.status, 303);
    assert.equal(
      (await app.open(`${teacherPath}/photos/deletion`, { method: 'POST' })).status,
      303,
    );
    assert.equal((await app.open(secondPhotoPath)).status, 404);
    assert.match(await (await app.open(troupePathIn(teacherPage))).text(), /De quoi \?/);
  });

  it('publishes only once every photo is read', async (context) => {
    const app = await startApp(context, {
      transcribePhoto: async () => {
        throw new Error('Claude stopped.');
      },
    });
    const creationSecret = createCreationLink(app.database, 'Troupe du jeudi');
    const form = new FormData();
    form.set('title', 'Molière et ses masques');
    const created = await app.open(`/creation-links/${creationSecret}/plays`, {
      method: 'POST',
      body: form,
    });
    const [teacherPath = ''] = (created.headers.get('location') ?? '').split('#');
    const logError = console.error;
    console.error = () => {};
    try {
      await sendPhotos(app, `${teacherPath}/photos`, { 'a.jpg': 1 });
    } finally {
      console.error = logError;
    }

    const teacherPage = await (await app.open(teacherPath)).text();
    const publishReply = await app.open(`${teacherPath}/publication`, { method: 'POST' });

    assert.match(teacherPage, /1 photo : 0 lue, 1 en échec\./);
    assert.match(teacherPage, /Relancer la lecture/);
    assert.equal(publishReply.status, 409);
  });

  it('forgets the pages read for a deleted play, unless another play has the same photo', async (context) => {
    const { app, teacherPath } = await startPlayFromPhotos(context);
    const otherTeacherPath = await createPlayFromPhotos(app);
    await sendPhotos(app, `${teacherPath}/photos`, { 'a.jpg': 1, 'b.jpg': 2 });
    await sendPhotos(app, `${otherTeacherPath}/photos`, { 'a.jpg': 1 });
    const hashOf = (pictureByte: number) =>
      contentHashOf(withoutJpegMetadata(jpegOf(pictureByte)) ?? new Uint8Array());

    await app.open(`${teacherPath}/deletion`, { method: 'POST' });

    assert.equal(readPageOf(app.database, hashOf(2)), undefined);
    assert.equal(readPageOf(app.database, hashOf(1))?.pageNumber, 9);
    await app.open(`${otherTeacherPath}/deletion`, { method: 'POST' });
    assert.equal(readPageOf(app.database, hashOf(1)), undefined);
  });

  it('refuses a photo past the most a play can hold', async (context) => {
    const { app, teacherPath } = await startPlayFromPhotos(context);
    const play = findPlayByTeacherSecret(app.database, teacherPath.split('/').at(-1) ?? '');
    const storedPhoto = withoutJpegMetadata(jpegOf(1));
    assert.ok(play && storedPhoto);
    for (let count = 0; count < 150; count++) {
      addPhoto(app.database, play.id, { name: `${count}.jpg`, bytes: storedPhoto });
    }

    const form = new FormData();
    form.append('photos', new File([jpegOf(1)], 'one-more.jpg', { type: 'image/jpeg' }));
    const reply = await app.open(`${teacherPath}/photos`, { method: 'POST', body: form });

    assert.equal(reply.status, 409);
    assert.match(await reply.text(), /au plus 150 photos/);
  });

  it('counts the photos replaced and deleted, so deleting makes no room', async (context) => {
    const { app, teacherPath } = await startPlayFromPhotos(context);
    const play = findPlayByTeacherSecret(app.database, teacherPath.split('/').at(-1) ?? '');
    const storedPhoto = withoutJpegMetadata(jpegOf(1));
    assert.ok(play && storedPhoto);
    for (let count = 0; count < 148; count++) {
      addPhoto(app.database, play.id, { name: `${count}.jpg`, bytes: storedPhoto });
    }
    const [first, second] = photosOf(app.database, play.id);
    assert.ok(first && second);
    const send = (path: string) => {
      const form = new FormData();
      form.append('photos', new File([jpegOf(1)], 'new.jpg', { type: 'image/jpeg' }));
      return app.open(path, { method: 'POST', body: form });
    };

    const replaced = await send(`${teacherPath}/photos/${first.id}`);
    const deleted = await app.open(`${teacherPath}/photos/${second.id}/deletion`, {
      method: 'POST',
    });
    const added = await send(`${teacherPath}/photos`);
    const addedPastTheLimit = await send(`${teacherPath}/photos`);
    const replacedPastTheLimit = await send(`${teacherPath}/photos/${first.id}`);

    assert.deepEqual(
      [replaced, deleted, added, addedPastTheLimit, replacedPastTheLimit].map(
        ({ status }) => status,
      ),
      [303, 303, 303, 409, 409],
    );
    assert.match(await addedPastTheLimit.text(), /remplacements compris/);
  });

  it('says when the reading limit is reached, instead of offering to start the readings again', async (context) => {
    const { app, teacherPath } = await startPlayFromPhotos(context);
    for (let count = 0; count < READING_LIMIT; count++) {
      saveReadingTime(app.database, Date.now());
    }

    await sendPhotos(app, `${teacherPath}/photos`, { 'a.jpg': 1 });
    const teacherPage = await (await app.open(teacherPath)).text();
    const retryReply = await app.open(`${teacherPath}/readings`, { method: 'POST' });

    assert.match(teacherPage, /1 photo : 0 lue, 1 en échec\./);
    assert.match(
      teacherPage,
      new RegExp(`a lu ${READING_LIMIT} photos ces dernières 24\u00a0heures`),
    );
    assert.doesNotMatch(teacherPage, /Relancer la lecture/);
    assert.equal(retryReply.status, 429);
    assert.match(await retryReply.text(), /Relancez la lecture demain/);
  });
});
