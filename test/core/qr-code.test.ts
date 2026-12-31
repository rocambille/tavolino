import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encodeQrCode } from '../../src/core/qr-code.ts';
import { QR_CODE_REFERENCES } from './qr-code-references.ts';

function drawn(rows: boolean[][]): string[] {
  return rows.map((row) => row.map((dark) => (dark ? '#' : '.')).join(''));
}

for (const [text, expected] of Object.entries(QR_CODE_REFERENCES)) {
  test(`draws the same QR code as the reference encoder: ${text.slice(0, 50)}`, () => {
    assert.deepEqual(drawn(encodeQrCode(text)), expected);
  });
}

test('refuses a text too long for the largest QR code it draws', () => {
  assert.throws(() => encodeQrCode('x'.repeat(214)), /too long/);
});
