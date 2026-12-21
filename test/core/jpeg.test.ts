import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { withoutJpegMetadata } from '../../src/core/jpeg.ts';

// A segment: 0xFF, its marker, a two-byte length (which counts itself) and its
// content.
function segment(marker: number, ...content: number[]): number[] {
  const length = content.length + 2;
  return [0xff, marker, length >> 8, length & 0xff, ...content];
}

const START = [0xff, 0xd8];
const END = [0xff, 0xd9];
const JFIF = segment(0xe0, 0x4a, 0x46, 0x49, 0x46, 0x00);
const EXIF = segment(0xe1, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0x47, 0x50, 0x53);
const COMMENT = segment(0xfe, 0x50, 0x61, 0x72, 0x69, 0x73);
const QUANTIZATION = segment(0xdb, 0x00, 0x01, 0x02);
const FRAME = segment(0xc0, 0x08, 0x00, 0x10);
const SCAN = segment(0xda, 0x01, 0x01, 0x00);
// Compressed data: 0xFF 0x00 and a restart marker do not end it.
const COMPRESSED = [0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56];

function jpeg(...parts: number[][]): Uint8Array {
  return new Uint8Array(parts.flat());
}

describe('withoutJpegMetadata', () => {
  it('removes EXIF and comments, and keeps the picture byte for byte', () => {
    const photo = jpeg(START, JFIF, EXIF, COMMENT, QUANTIZATION, FRAME, SCAN, COMPRESSED, END);

    assert.deepEqual(
      withoutJpegMetadata(photo),
      jpeg(START, JFIF, QUANTIZATION, FRAME, SCAN, COMPRESSED, END),
    );
  });

  it('keeps every scan of a progressive photo', () => {
    const huffmanTable = segment(0xc4, 0x00, 0x01);
    const photo = jpeg(START, FRAME, SCAN, COMPRESSED, huffmanTable, SCAN, COMPRESSED, END);

    assert.deepEqual(withoutJpegMetadata(photo), photo);
  });

  it('drops what some phones store after the end of the picture', () => {
    const trailer = [0x53, 0x45, 0x46, 0x54];

    assert.deepEqual(
      withoutJpegMetadata(jpeg(START, FRAME, SCAN, COMPRESSED, END, trailer)),
      jpeg(START, FRAME, SCAN, COMPRESSED, END),
    );
  });

  it('refuses what is not a whole JPEG', () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

    assert.equal(withoutJpegMetadata(png), undefined);
    assert.equal(withoutJpegMetadata(jpeg(START, FRAME, SCAN, COMPRESSED)), undefined);
    assert.equal(withoutJpegMetadata(jpeg(START, [0xff, 0xdb, 0x00, 0x40, 0x01])), undefined);
  });
});
