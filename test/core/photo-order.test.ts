import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { orderPhotoNames, orderPhotos } from '../../src/core/photo-order.ts';

describe('orderPhotoNames', () => {
  it('orders WhatsApp photos by time, then by copy number', () => {
    const photoNames = [
      'WhatsApp Image 2026-12-10 at 20.17.39 (10).jpeg',
      'WhatsApp Image 2026-12-10 at 20.17.39 (2).jpeg',
      'WhatsApp Image 2026-12-10 at 20.17.39.jpeg',
      'WhatsApp Image 2026-12-10 at 20.17.36 (1).jpeg',
      'WhatsApp Image 2026-12-10 at 20.17.36.jpeg',
    ];

    assert.deepEqual(orderPhotoNames(photoNames), [
      'WhatsApp Image 2026-12-10 at 20.17.36.jpeg',
      'WhatsApp Image 2026-12-10 at 20.17.36 (1).jpeg',
      'WhatsApp Image 2026-12-10 at 20.17.39.jpeg',
      'WhatsApp Image 2026-12-10 at 20.17.39 (2).jpeg',
      'WhatsApp Image 2026-12-10 at 20.17.39 (10).jpeg',
    ]);
  });

  it('orders other photos by name, numbers included', () => {
    const photoNames = ['page-10.jpeg', 'page-9.jpeg', 'page-01.jpeg'];

    assert.deepEqual(orderPhotoNames(photoNames), ['page-01.jpeg', 'page-9.jpeg', 'page-10.jpeg']);
  });
});

describe('orderPhotos', () => {
  it('keeps photos with the same name in the order they came in', () => {
    const photos = [
      { name: 'image.jpg', id: 1 },
      { name: 'IMG_0002.jpg', id: 2 },
      { name: 'image.jpg', id: 3 },
      { name: 'IMG_0001.jpg', id: 4 },
    ];

    assert.deepEqual(
      orderPhotos(photos).map(({ id }) => id),
      [1, 3, 4, 2],
    );
  });
});
