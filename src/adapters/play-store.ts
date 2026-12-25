// Keeps plays in SQLite with their cuts, their aliases and the secrets of
// their two links. The teacher's secret is kept hashed; the troupe's stays
// readable so the teacher can copy the troupe link again (decision 0001).

import type { DatabaseSync, SQLOutputValue } from 'node:sqlite';
import type { Alias } from '../core/aliases.ts';
import { applyAliases } from '../core/aliases.ts';
import type { PlayStructure } from '../core/play-structure.ts';
import { parseStructureJson } from '../core/play-structure-json.ts';
import { createSecret, hashSecret } from './secrets.ts';

export type NewPlay = { title: string; structure: PlayStructure; cutIds: Set<number> };
export type StoredAlias = Alias & { id: number };
// The structure is the play as everyone sees it, its aliases applied; the
// original structure is the text as the book prints it, which corrections
// change (decision 0008).
export type StoredPlay = NewPlay & {
  id: number;
  troupeSecret: string;
  areVotesClosed: boolean;
  originalStructure: PlayStructure;
  aliases: StoredAlias[];
};

const CHARACTER_SEPARATOR = '+';
export type PlaySecrets = { teacherSecret: string; troupeSecret: string };

const SELECT_PLAY = `SELECT id, title, structure, troupe_secret AS troupeSecret,
  EXISTS (SELECT 1 FROM vote_closings WHERE play_id = plays.id) AS areVotesClosed FROM plays`;

export function createPlay(
  database: DatabaseSync,
  { title, structure, cutIds }: NewPlay,
): PlaySecrets & { playId: number } {
  const teacherSecret = createSecret();
  const troupeSecret = createSecret();
  database.exec('BEGIN');
  try {
    const { lastInsertRowid } = database
      .prepare(
        'INSERT INTO plays (title, structure, teacher_secret_hash, troupe_secret) VALUES (?, ?, ?, ?)',
      )
      .run(title, JSON.stringify(structure), hashSecret(teacherSecret), troupeSecret);
    const playId = Number(lastInsertRowid);
    for (const id of cutIds) {
      saveCut(database, playId, id);
    }
    database.exec('COMMIT');
    return { playId, teacherSecret, troupeSecret };
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

// Everything attached to the play goes with it, through the tables'
// cascades, and so do the pages read from its photos, unless a photo of
// another play still has them: they are the book's text.
export function deletePlay(database: DatabaseSync, playId: number): void {
  database.exec('BEGIN');
  try {
    database
      .prepare(
        `DELETE FROM read_pages
         WHERE content_hash IN (SELECT content_hash FROM photos WHERE play_id = ?)
         AND content_hash NOT IN (SELECT content_hash FROM photos WHERE play_id <> ?)`,
      )
      .run(playId, playId);
    database.prepare('DELETE FROM plays WHERE id = ?').run(playId);
    database.exec('COMMIT');
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

// Cutting what is already cut changes nothing.
export function saveCut(database: DatabaseSync, playId: number, sceneOrBlockId: number): void {
  database
    .prepare('INSERT OR IGNORE INTO cuts (play_id, scene_or_block_id) VALUES (?, ?)')
    .run(playId, sceneOrBlockId);
}

export function deleteCut(database: DatabaseSync, playId: number, sceneOrBlockId: number): void {
  database
    .prepare('DELETE FROM cuts WHERE play_id = ? AND scene_or_block_id = ?')
    .run(playId, sceneOrBlockId);
}

export function findPlayByTeacherSecret(
  database: DatabaseSync,
  teacherSecret: string,
): StoredPlay | undefined {
  const row = database
    .prepare(`${SELECT_PLAY} WHERE teacher_secret_hash = ?`)
    .get(hashSecret(teacherSecret));
  return row && storedPlayOf(database, row);
}

// For a personal link, which leads to its play without the play's secrets.
export function findPlayById(database: DatabaseSync, playId: number): StoredPlay | undefined {
  const row = database.prepare(`${SELECT_PLAY} WHERE id = ?`).get(playId);
  return row && storedPlayOf(database, row);
}

export function findPlayByTroupeSecret(
  database: DatabaseSync,
  troupeSecret: string,
): StoredPlay | undefined {
  const row = database.prepare(`${SELECT_PLAY} WHERE troupe_secret = ?`).get(troupeSecret);
  return row && storedPlayOf(database, row);
}

// A play created from photos gets its text once the teacher has proofread
// them. Later corrections edit it in place, keeping its ids.
export function saveStructure(
  database: DatabaseSync,
  playId: number,
  structure: PlayStructure,
): void {
  database
    .prepare('UPDATE plays SET structure = ? WHERE id = ?')
    .run(JSON.stringify(structure), playId);
}

// An alias for a name that already has one replaces it.
export function saveAlias(
  database: DatabaseSync,
  playId: number,
  { name, characters }: Alias,
): void {
  database
    .prepare(
      `INSERT INTO aliases (play_id, name, characters) VALUES (?, ?, ?)
       ON CONFLICT (play_id, name) DO UPDATE SET characters = excluded.characters`,
    )
    .run(playId, name, characters.join(CHARACTER_SEPARATOR));
}

// Whether there was such an alias.
export function deleteAlias(database: DatabaseSync, playId: number, aliasId: number): boolean {
  const { changes } = database
    .prepare('DELETE FROM aliases WHERE play_id = ? AND id = ?')
    .run(playId, aliasId);
  return changes > 0;
}

// Closing or reopening twice changes nothing.
export function closeVotes(database: DatabaseSync, playId: number): void {
  database.prepare('INSERT OR IGNORE INTO vote_closings (play_id) VALUES (?)').run(playId);
}

export function reopenVotes(database: DatabaseSync, playId: number): void {
  database.prepare('DELETE FROM vote_closings WHERE play_id = ?').run(playId);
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

function storedPlayOf(
  database: DatabaseSync,
  { id, title, structure, troupeSecret, areVotesClosed }: Record<string, SQLOutputValue>,
): StoredPlay {
  if (
    typeof id !== 'number' ||
    typeof title !== 'string' ||
    typeof structure !== 'string' ||
    typeof troupeSecret !== 'string' ||
    typeof areVotesClosed !== 'number'
  ) {
    throw new Error(`The stored play with id ${String(id)} has a column of the wrong type.`);
  }
  const cutIds = database
    .prepare('SELECT scene_or_block_id AS id FROM cuts WHERE play_id = ?')
    .all(id)
    .map((row) => row.id);
  if (!cutIds.every((cutId) => typeof cutId === 'number')) {
    throw new Error(`A cut of the stored play with id ${id} has an id of the wrong type.`);
  }
  const originalStructure = parseStructureJson(structure);
  const aliases = aliasesOf(database, id);
  return {
    id,
    title,
    structure: applyAliases(originalStructure, aliases),
    originalStructure,
    aliases,
    cutIds: new Set(cutIds),
    troupeSecret,
    areVotesClosed: areVotesClosed === 1,
  };
}

// In the order they were said.
function aliasesOf(database: DatabaseSync, playId: number): StoredAlias[] {
  return database
    .prepare('SELECT id, name, characters FROM aliases WHERE play_id = ? ORDER BY id')
    .all(playId)
    .map(({ id, name, characters }) => {
      if (typeof id !== 'number' || typeof name !== 'string' || typeof characters !== 'string') {
        throw new Error(
          `An alias of the stored play with id ${playId} has a column of the wrong type.`,
        );
      }
      return { id, name, characters: characters.split(CHARACTER_SEPARATOR) };
    });
}
