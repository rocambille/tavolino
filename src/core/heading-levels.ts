// Transcription always writes acts as "#" and scenes as "##", because a single
// page does not show whether the play has acts. Once the whole play is merged,
// a play without acts gets its scenes as "#", as Imparato expects.

const ACT_HEADING = /^# /m;
const SCENE_HEADING = /^## /gm;

export function setHeadingLevels(play: string): string {
  if (ACT_HEADING.test(play)) {
    return play;
  }
  return play.replace(SCENE_HEADING, '# ');
}
