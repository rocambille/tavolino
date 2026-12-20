// The random part of a link, and the form it is kept in when the server must
// not be able to give it back.

import { createHash, randomBytes } from 'node:crypto';

// 128 random bits can't be guessed, and keep links short enough to paste.
const SECRET_BYTE_COUNT = 16;

export function createSecret(): string {
  return randomBytes(SECRET_BYTE_COUNT).toString('base64url');
}

// A secret is random, unlike a password, so a fast hash is enough.
export function hashSecret(secret: string): string {
  return createHash('sha256').update(secret).digest('base64url');
}
