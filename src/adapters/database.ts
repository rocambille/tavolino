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

  CREATE TABLE IF NOT EXISTS members (
    id INTEGER PRIMARY KEY,
    play_id INTEGER NOT NULL REFERENCES plays (id) ON DELETE CASCADE,
    first_name TEXT NOT NULL,
    secret_hash TEXT UNIQUE,
    UNIQUE (play_id, first_name)
  ) STRICT;

  -- scene_id 0 stands for the whole play, character '' for the scene itself.
  CREATE TABLE IF NOT EXISTS votes (
    member_id INTEGER NOT NULL REFERENCES members (id) ON DELETE CASCADE,
    scene_id INTEGER NOT NULL,
    character TEXT NOT NULL,
    level TEXT NOT NULL,
    PRIMARY KEY (member_id, scene_id, character)
  ) STRICT;

  -- scene_id 0 stands for the whole play.
  CREATE TABLE IF NOT EXISTS castings (
    play_id INTEGER NOT NULL REFERENCES plays (id) ON DELETE CASCADE,
    scene_id INTEGER NOT NULL,
    character TEXT NOT NULL,
    member_id INTEGER NOT NULL REFERENCES members (id) ON DELETE CASCADE,
    PRIMARY KEY (play_id, scene_id, character)
  ) STRICT;

  CREATE TABLE IF NOT EXISTS rehearsal_notes (
    id INTEGER PRIMARY KEY,
    member_id INTEGER NOT NULL REFERENCES members (id) ON DELETE CASCADE,
    scene_or_block_id INTEGER NOT NULL,
    text TEXT NOT NULL,
    is_shared INTEGER NOT NULL DEFAULT 0
  ) STRICT;
`;

export function openDatabase(path: string): DatabaseSync {
  const database = new DatabaseSync(path);
  database.exec('PRAGMA foreign_keys = ON');
  database.exec(SCHEMA);
  return database;
}
