import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { findMissingPageNumbers, orderPages } from '../../src/core/page-order.js';

const pageNumbered = (pageNumber, text = `page ${pageNumber}`) => ({ pageNumber, text });
const textsOf = (pages) => pages.map((page) => page.text);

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

describe('findMissingPageNumbers', () => {
  it('lists the page numbers missing between the first and the last', () => {
    const pages = [pageNumbered(9), pageNumbered(null), pageNumbered(12), pageNumbered(10)];

    assert.deepEqual(findMissingPageNumbers(pages), [11]);
  });

  it('finds nothing when no page is numbered', () => {
    assert.deepEqual(findMissingPageNumbers([pageNumbered(null)]), []);
  });
});
