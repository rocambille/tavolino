import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { assemblePlay, convertExcerpt, convertPlay } from '../../src/core/conversion.ts';
import type { TranscribedPage } from '../../src/core/page-transcription.ts';

type Transcriptions = Record<string, TranscribedPage>;

const p10: TranscribedPage = {
  pageNumber: 10,
  kind: 'play',
  startsMidParagraph: false,
  text: '@Le baron\nDe quoi ?',
  proofreadingNotes: ['"quoi" could be "qui".'],
};

const transcriptionsByPhotoName: Transcriptions = {
  'cover.jpeg': {
    pageNumber: null,
    kind: 'frontMatter',
    startsMidParagraph: false,
    text: '# Molière et ses masques\n\nSimon Falguières',
    proofreadingNotes: [],
  },
  'p10.jpeg': p10,
  'p9.jpeg': {
    pageNumber: 9,
    kind: 'play',
    startsMidParagraph: false,
    text: '# Acte I\n\n@Molière\n(Un temps',
    proofreadingNotes: [],
  },
};

const photosOf = (transcriptions: Transcriptions) =>
  Object.keys(transcriptions).map((name) => ({ name }));
const fakeTranscriberOf = (transcriptions: Transcriptions) => async (photo: { name: string }) => {
  const transcription = transcriptions[photo.name];
  assert.ok(transcription, `No transcription for ${photo.name}.`);
  return transcription;
};
const photos = photosOf(transcriptionsByPhotoName);
const fakeTranscribePhoto = fakeTranscriberOf(transcriptionsByPhotoName);

describe('convertPlay', () => {
  it('writes the play and the notes from the photos, in page order', async () => {
    const { play, notes } = await convertPlay(photos, fakeTranscribePhoto);

    assert.equal(play, '# Acte I\n\n@Molière\n(Un temps\n\n@Le baron\nDe quoi ?\n');
    assert.equal(notes, '# Molière et ses masques\n\nSimon Falguières\n');
  });

  it('reports syntax errors and proofreading notes', async () => {
    const { report } = await convertPlay(photos, fakeTranscribePhoto);

    assert.match(report, /Line 4: .*stage direction/);
    assert.match(report, /Page 10 \(p10\.jpeg\): "quoi" could be "qui"\./);
  });

  it('reports missing pages', async () => {
    const transcriptionsWithGap = {
      ...transcriptionsByPhotoName,
      'p12.jpeg': { ...p10, pageNumber: 12 },
    };

    const { report } = await convertPlay(
      photosOf(transcriptionsWithGap),
      fakeTranscriberOf(transcriptionsWithGap),
    );

    assert.match(report, /- Page 11: no photo\./);
  });
});

describe('convertExcerpt', () => {
  const sceneOpening: Transcriptions = {
    'p10.jpeg': {
      pageNumber: 10,
      kind: 'play',
      startsMidParagraph: false,
      text: '@Molière\nOui.\n\n## Scène 2\n\n@Le baron\nDe quoi ?',
      proofreadingNotes: [],
    },
  };

  it('keeps the heading levels and the text before the first heading as they are', async () => {
    const { play, report } = await convertExcerpt(
      photosOf(sceneOpening),
      fakeTranscriberOf(sceneOpening),
    );

    assert.equal(play, '@Molière\nOui.\n\n## Scène 2\n\n@Le baron\nDe quoi ?\n');
    assert.match(report, /## Syntax errors in play.md\n\nNone\./);
  });
});

describe('assemblePlay', () => {
  it('puts pages already read in order, and finds the missing ones', () => {
    const pages = [
      { ...p10, photoName: 'p10.jpeg', pageNumber: 12 },
      { ...p10, photoName: 'p9.jpeg', pageNumber: 9, text: '# Acte I\n\n@Molière\nOui.' },
    ];

    const { orderedPages, pageGaps, play } = assemblePlay(pages);

    assert.deepEqual(
      orderedPages.map(({ photoName }) => photoName),
      ['p9.jpeg', 'p10.jpeg'],
    );
    assert.deepEqual(pageGaps, [
      { firstPageNumber: 10, lastPageNumber: 11, unnumberedPhotoNames: [] },
    ]);
    assert.equal(play, '# Acte I\n\n@Molière\nOui.\n\n@Le baron\nDe quoi ?\n');
  });
});
