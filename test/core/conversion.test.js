import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { convertPhotos } from '../../src/core/conversion.js';

const transcriptionsByPhotoName = {
  'cover.jpeg': {
    pageNumber: null,
    kind: 'frontMatter',
    startsMidParagraph: false,
    text: '# Molière et ses masques\n\nSimon Falguières',
    proofreadingNotes: [],
  },
  'p10.jpeg': {
    pageNumber: 10,
    kind: 'play',
    startsMidParagraph: false,
    text: '@Le baron\nDe quoi ?',
    proofreadingNotes: ['"quoi" could be "qui".'],
  },
  'p9.jpeg': {
    pageNumber: 9,
    kind: 'play',
    startsMidParagraph: false,
    text: '# Acte I\n\n@Molière\n(Un temps',
    proofreadingNotes: [],
  },
};

const photosOf = (transcriptions) => Object.keys(transcriptions).map((name) => ({ name }));
const fakeTranscriberOf = (transcriptions) => async (photo) => transcriptions[photo.name];
const photos = photosOf(transcriptionsByPhotoName);
const fakeTranscribePhoto = fakeTranscriberOf(transcriptionsByPhotoName);

describe('convertPhotos', () => {
  it('writes the play and the notes from the photos, in page order', async () => {
    const { play, notes } = await convertPhotos(photos, fakeTranscribePhoto);

    assert.equal(play, '# Acte I\n\n@Molière\n(Un temps\n\n@Le baron\nDe quoi ?\n');
    assert.equal(notes, '# Molière et ses masques\n\nSimon Falguières\n');
  });

  it('reports syntax errors and proofreading notes', async () => {
    const { report } = await convertPhotos(photos, fakeTranscribePhoto);

    assert.match(report, /Line 4: .*stage direction/);
    assert.match(report, /Page 10 \(p10\.jpeg\): "quoi" could be "qui"\./);
  });

  it('reports missing pages', async () => {
    const transcriptionsWithGap = {
      ...transcriptionsByPhotoName,
      'p12.jpeg': { ...transcriptionsByPhotoName['p10.jpeg'], pageNumber: 12 },
    };

    const { report } = await convertPhotos(
      photosOf(transcriptionsWithGap),
      fakeTranscriberOf(transcriptionsWithGap),
    );

    assert.match(report, /## Missing pages\n\n11\n/);
  });
});
