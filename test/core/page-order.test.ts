import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { findPageGaps, orderPages, orderPhotosByPage } from '../../src/core/page-order.ts';
import type { Page } from '../../src/core/page-transcription.ts';

const pageNumbered = (pageNumber: number | null, text = `page ${pageNumber}`): Page => ({
  photoName: `${text}.jpeg`,
  pageNumber,
  kind: 'play',
  startsMidParagraph: false,
  text,
  proofreadingNotes: [],
});
const unnumberedPhoto = (photoName: string): Page => ({ ...pageNumbered(null), photoName });
const textsOf = (pages: Page[]) => pages.map((page) => page.text);

describe('orderPages', () => {
  it('sorts pages by their printed number', () => {
    const pages = [pageNumbered(10), pageNumbered(9), pageNumbered(11)];

    assert.deepEqual(textsOf(orderPages(pages)), ['page 9', 'page 10', 'page 11']);
  });

  it('moves a misplaced photo to its page number', () => {
    const pages = [
      pageNumbered(57),
      pageNumbered(null, 'act III title'),
      pageNumbered(71),
      pageNumbered(58),
      pageNumbered(70),
      pageNumbered(72),
    ];

    assert.deepEqual(textsOf(orderPages(pages)), [
      'page 57',
      'act III title',
      'page 58',
      'page 70',
      'page 71',
      'page 72',
    ]);
  });

  it('keeps unnumbered pages after the numbered page before them', () => {
    const pages = [
      pageNumbered(56),
      pageNumbered(null, 'end of act II'),
      pageNumbered(null, 'act III title'),
      pageNumbered(55),
    ];

    assert.deepEqual(textsOf(orderPages(pages)), [
      'page 55',
      'page 56',
      'end of act II',
      'act III title',
    ]);
  });

  it('keeps leading unnumbered pages first', () => {
    const pages = [pageNumbered(null, 'title page'), pageNumbered(10), pageNumbered(9)];

    assert.deepEqual(textsOf(orderPages(pages)), ['title page', 'page 9', 'page 10']);
  });
});

describe('findPageGaps', () => {
  it('finds gaps between printed page numbers, with the unnumbered photos in them', () => {
    const pages = [
      pageNumbered(26),
      unnumberedPhoto('end of act I.jpeg'),
      unnumberedPhoto('act II title.jpeg'),
      pageNumbered(31),
      pageNumbered(33),
    ];

    assert.deepEqual(findPageGaps(pages), [
      {
        firstPageNumber: 27,
        lastPageNumber: 30,
        unnumberedPhotoNames: ['end of act I.jpeg', 'act II title.jpeg'],
      },
      { firstPageNumber: 32, lastPageNumber: 32, unnumberedPhotoNames: [] },
    ]);
  });

  it('ignores unnumbered pages before the first numbered one', () => {
    const pages = [unnumberedPhoto('cover.jpeg'), pageNumbered(9), pageNumbered(10)];

    assert.deepEqual(findPageGaps(pages), []);
  });
});

describe('orderPhotosByPage', () => {
  it('orders photos by page number, and by name those not read yet', () => {
    const photos = [
      { name: 'IMG_3.jpg', page: { pageNumber: 9 } },
      { name: 'IMG_4.jpg', page: undefined },
      { name: 'IMG_1.jpg', page: { pageNumber: 11 } },
      { name: 'IMG_2.jpg', page: { pageNumber: 10 } },
    ];

    assert.deepEqual(
      orderPhotosByPage(photos).map(({ name }) => name),
      ['IMG_3.jpg', 'IMG_4.jpg', 'IMG_2.jpg', 'IMG_1.jpg'],
    );
  });
});
