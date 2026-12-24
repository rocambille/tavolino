// A play nobody opened for a year keeps its text, its corrections, its cuts
// and its aliases, but not its troupe: first names, and with them votes,
// casting and notes (decision 0009). A troupe may take its play up again
// years later; the people in it have nothing to keep there meanwhile.

import type { DatabaseSync } from 'node:sqlite';

// Only the day is kept: it is enough, and says less about the readers.
export function savePlayOpening(database: DatabaseSync, playId: number, day: string): void {
  database
    .prepare(
      'INSERT INTO play_openings (play_id, opened_on) VALUES (?, ?) ON CONFLICT (play_id) DO UPDATE SET opened_on = excluded.opened_on',
    )
    .run(playId, day);
}

// Days are written YYYY-MM-DD. A play never seen opened counts as opened the
// first time this runs: it was made before openings were kept. Returns how
// many members were erased.
export function eraseTroupesOfDormantPlays(database: DatabaseSync, today: string): number {
  database
    .prepare('INSERT OR IGNORE INTO play_openings (play_id, opened_on) SELECT id, ? FROM plays')
    .run(today);
  const { changes } = database
    .prepare(
      'DELETE FROM members WHERE play_id IN (SELECT play_id FROM play_openings WHERE opened_on < ?)',
    )
    .run(yearBefore(today));
  return Number(changes);
}

export function dayOf(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

function yearBefore(day: string): string {
  return `${Number(day.slice(0, 4)) - 1}${day.slice(4)}`;
}
