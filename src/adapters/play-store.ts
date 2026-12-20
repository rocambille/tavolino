// Keeps plays in SQLite with the secrets of their two links. The teacher's
// secret is kept hashed; the troupe's stays readable so the teacher can copy
// the troupe link again (decision 0001).

import type { SQLOutputValue } from 'node:sqlite';
import { DatabaseSync } from 'node:sqlite';
import type { PlayStructure } from '../core/play-structure.ts';
import { parseStructureJson } from '../core/play-structure-json.ts';
import { createSecret, hashSecret } from './secrets.ts';

export type NewPlay = { title: string; structure: PlayStructure };
export type StoredPlay = NewPlay & { id: number; troupeSecret: string };
export type PlaySecrets = { teacherSecret: string; troupeSecret: string };

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS plays (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    structure TEXT NOT NULL,
    teacher_secret_hash TEXT NOT NULL UNIQUE,
    troupe_secret TEXT NOT NULL UNIQUE
  ) STRICT
`;
const SELECT_PLAY = 'SELECT id, title, structure, troupe_secret AS troupeSecret FROM plays';

export function openDatabase(path: string): DatabaseSync {
  const database = new DatabaseSync(path);
  database.exec(SCHEMA);
  return database;
}

export function createPlay(
  database: DatabaseSync,
  { title, structure }: NewPlay,
): PlaySecrets & { playId: number } {
  const teacherSecret = createSecret();
  const troupeSecret = createSecret();
  const { lastInsertRowid } = database
    .prepare(
      'INSERT INTO plays (title, structure, teacher_secret_hash, troupe_secret) VALUES (?, ?, ?, ?)',
    )
    .run(title, JSON.stringify(structure), hashSecret(teacherSecret), troupeSecret);
  return { playId: Number(lastInsertRowid), teacherSecret, troupeSecret };
}

export function findPlayByTeacherSecret(
  database: DatabaseSync,
  teacherSecret: string,
): StoredPlay | undefined {
  const row = database
    .prepare(`${SELECT_PLAY} WHERE teacher_secret_hash = ?`)
    .get(hashSecret(teacherSecret));
  return row && storedPlayOf(row);
}

export function findPlayByTroupeSecret(
  database: DatabaseSync,
  troupeSecret: string,
): StoredPlay | undefined {
  const row = database.prepare(`${SELECT_PLAY} WHERE troupe_secret = ?`).get(troupeSecret);
  return row && storedPlayOf(row);
}

// The old link stops working at once.
export function replaceTeacherSecret(database: DatabaseSync, playId: number): string {
  const teacherSecret = createSecret();
  updatePlay(database, playId, 'teacher_secret_hash', hashSecret(teacherSecret));
  return teacherSecret;
}

// The old link stops working at once.
export function replaceTroupeSecret(database: DatabaseSync, playId: number): string {
  const troupeSecret = createSecret();
  updatePlay(database, playId, 'troupe_secret', troupeSecret);
  return troupeSecret;
}

function updatePlay(
  database: DatabaseSync,
  playId: number,
  column: 'teacher_secret_hash' | 'troupe_secret',
  value: string,
): void {
  const { changes } = database
    .prepare(`UPDATE plays SET ${column} = ? WHERE id = ?`)
    .run(value, playId);
  if (changes === 0) {
    throw new Error(`There is no play with id ${playId}.`);
  }
}

function storedPlayOf({
  id,
  title,
  structure,
  troupeSecret,
}: Record<string, SQLOutputValue>): StoredPlay {
  if (
    typeof id !== 'number' ||
    typeof title !== 'string' ||
    typeof structure !== 'string' ||
    typeof troupeSecret !== 'string'
  ) {
    throw new Error(`The stored play with id ${String(id)} has a column of the wrong type.`);
  }
  return { id, title, structure: parseStructureJson(structure), troupeSecret };
}
