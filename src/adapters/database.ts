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

  -- The characters an alias stands for are kept joined by "+", which no
  -- character's name holds.
  CREATE TABLE IF NOT EXISTS aliases (
    id INTEGER PRIMARY KEY,
    play_id INTEGER NOT NULL REFERENCES plays (id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    characters TEXT NOT NULL,
    UNIQUE (play_id, name)
  ) STRICT;

  -- A play is here while its votes are closed.
  CREATE TABLE IF NOT EXISTS vote_closings (
    play_id INTEGER PRIMARY KEY REFERENCES plays (id) ON DELETE CASCADE
  ) STRICT;

  -- page is what was read from the photo, as JSON, and stays NULL until then.
  CREATE TABLE IF NOT EXISTS photos (
    id INTEGER PRIMARY KEY,
    play_id INTEGER NOT NULL REFERENCES plays (id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    bytes BLOB NOT NULL,
    content_hash TEXT NOT NULL,
    page TEXT,
    has_failed INTEGER NOT NULL DEFAULT 0
  ) STRICT;

  -- The last day a play's page was opened, as YYYY-MM-DD: a year later, its
  -- troupe is erased.
  CREATE TABLE IF NOT EXISTS play_openings (
    play_id INTEGER PRIMARY KEY REFERENCES plays (id) ON DELETE CASCADE,
    opened_on TEXT NOT NULL
  ) STRICT;

  -- How many photos a play received, replaced and deleted ones included: what
  -- the photo limit counts.
  CREATE TABLE IF NOT EXISTS received_photo_counts (
    play_id INTEGER PRIMARY KEY REFERENCES plays (id) ON DELETE CASCADE,
    count INTEGER NOT NULL
  ) STRICT;

  -- When the model was asked to read a photo, to stay within the reading
  -- limit. Kept a day.
  CREATE TABLE IF NOT EXISTS readings (
    read_at INTEGER NOT NULL
  ) STRICT;

  -- Every page the model read, found by its photo's content, whatever play
  -- it was sent for: a photo is never paid for twice.
  CREATE TABLE IF NOT EXISTS read_pages (
    content_hash TEXT PRIMARY KEY,
    page TEXT NOT NULL
  ) STRICT;
`;

export function openDatabase(path: string): DatabaseSync {
  const database = new DatabaseSync(path);
  database.exec('PRAGMA foreign_keys = ON');
  database.exec(SCHEMA);
  return database;
}
