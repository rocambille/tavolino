// Opens the app's SQLite database, and creates its tables the first time.

import { DatabaseSync } from 'node:sqlite';

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS creation_links (
    id INTEGER PRIMARY KEY,
    label TEXT NOT NULL,
    secret_hash TEXT NOT NULL UNIQUE
  ) STRICT;

  CREATE TABLE IF NOT EXISTS plays (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    structure TEXT NOT NULL,
    teacher_secret_hash TEXT NOT NULL UNIQUE,
    troupe_secret TEXT NOT NULL UNIQUE
  ) STRICT;

  CREATE TABLE IF NOT EXISTS cuts (
    play_id INTEGER NOT NULL REFERENCES plays (id) ON DELETE CASCADE,
    scene_or_block_id INTEGER NOT NULL,
    PRIMARY KEY (play_id, scene_or_block_id)
  ) STRICT;
`;

export function openDatabase(path: string): DatabaseSync {
  const database = new DatabaseSync(path);
  database.exec('PRAGMA foreign_keys = ON');
  database.exec(SCHEMA);
  return database;
}
