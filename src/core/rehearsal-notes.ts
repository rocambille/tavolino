// A member's note on a speech or a scene, such as a direction the teacher
// gave aloud. Its author and the teacher see it; the whole troupe sees it
// once its author shares it.

import type { Block, PlayStructure, Scene } from './play-structure.ts';

export type RehearsalNote = {
  id: number;
  memberId: number;
  sceneOrBlockId: number;
  text: string;
  isShared: boolean;
};

// Without a member id, only shared notes: someone with the troupe link who
// hasn't picked a first name.
export function rehearsalNotesSeenBy(
  rehearsalNotes: RehearsalNote[],
  memberId: number | undefined,
): RehearsalNote[] {
  return rehearsalNotes.filter((note) => note.isShared || note.memberId === memberId);
}

// A note is on a scene or a speech: returns undefined for any other id.
export function noteTargetOf({ acts }: PlayStructure, id: number): Scene | Block | undefined {
  for (const scene of acts.flatMap((act) => act.scenes)) {
    const speech = scene.blocks.find((block) => block.id === id && block.kind === 'speech');
    if (scene.id === id || speech !== undefined) {
      return speech ?? scene;
    }
  }
  return undefined;
}
