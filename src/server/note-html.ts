// Rehearsal notes as they show under their speech or scene, with the
// actions their author can take.

import type { RehearsalNote } from '../core/rehearsal-notes.ts';
import { escapeHtml } from './html.ts';
import { DELETE_NOTE_ACTION, NOTE_ACTION, SHARE_NOTE_ACTION } from './paths.ts';

// A note with its author's first name.
export type ShownNote = RehearsalNote & { firstName: string };

// A member who can write notes, and act on their own.
export type NoteWriter = { memberId: number; troupePath: string };

export function withFirstNames(
  rehearsalNotes: RehearsalNote[],
  members: { id: number; firstName: string }[],
): ShownNote[] {
  return rehearsalNotes.map((note) => ({
    ...note,
    firstName: members.find((member) => member.id === note.memberId)?.firstName ?? '',
  }));
}

export function renderNotes(
  sceneOrBlockId: number,
  shownNotes: ShownNote[],
  noteWriter: NoteWriter | undefined,
): string {
  const items = shownNotes
    .filter((note) => note.sceneOrBlockId === sceneOrBlockId)
    .map((note) => renderNote(note, noteWriter));
  const list = items.length === 0 ? '' : `<ul class="notes">${items.join('')}</ul>`;
  const link =
    noteWriter === undefined
      ? ''
      : `<a class="note-link" href="${escapeHtml(noteWriter.troupePath)}/${NOTE_ACTION}/${sceneOrBlockId}">✎ Noter</a>`;
  return list + link;
}

function renderNote(note: ShownNote, noteWriter: NoteWriter | undefined): string {
  const isOwn = note.memberId === noteWriter?.memberId;
  const actions = isOwn && noteWriter !== undefined ? renderOwnNoteActions(note, noteWriter) : '';
  return `<li class="note"><strong>${escapeHtml(note.firstName)}</strong> <span class="visibility">${visibilityOf(note, isOwn)}</span>
<p>${escapeHtml(note.text)}</p>${actions}</li>`;
}

function visibilityOf({ isShared }: ShownNote, isOwn: boolean): string {
  if (isShared) {
    return '· partagée avec la troupe';
  }
  return isOwn
    ? '· visible par vous et le professeur'
    : '· visible par son auteur et le professeur';
}

function renderOwnNoteActions(note: ShownNote, { troupePath }: NoteWriter): string {
  const notePath = (action: string) => `${escapeHtml(troupePath)}/${action}/${note.id}`;
  const shareLabel = note.isShared ? 'Ne plus partager' : 'Partager avec la troupe';
  return `<form method="post" action="${notePath(SHARE_NOTE_ACTION)}">
<input type="hidden" name="isShared" value="${note.isShared ? '0' : '1'}">
<button class="secondary">${shareLabel}</button>
</form>
<form method="post" action="${notePath(DELETE_NOTE_ACTION)}" data-confirm="Supprimer cette note ?">
<button class="secondary">Supprimer</button>
</form>`;
}
