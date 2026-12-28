// What the troupe does: read the play, pick a first name once per device, and
// vote. A device proves who it belongs to with its cookie (decision 0004).

import type { IncomingMessage } from 'node:http';
import { castingsOf } from '../adapters/casting-store.ts';
import {
  findMemberBySecret,
  findPlayIdOfMemberSecret,
  membersOf,
  pickMember,
} from '../adapters/member-store.ts';
import type { StoredPlay } from '../adapters/play-store.ts';
import { findPlayById, findPlayByTroupeSecret } from '../adapters/play-store.ts';
import {
  deleteRehearsalNote,
  rehearsalNotesOf,
  saveRehearsalNote,
  shareRehearsalNote,
} from '../adapters/rehearsal-note-store.ts';
import { deleteVote, saveVote, votesOf } from '../adapters/vote-store.ts';
import { rolesOf } from '../core/casting.ts';
import { scenesOf, speaksIn } from '../core/characters.ts';
import { removeCuts } from '../core/cuts.ts';
import { noteTargetOf, rehearsalNotesSeenBy } from '../core/rehearsal-notes.ts';
import type { VoteSubject } from '../core/votes.ts';
import { isVoteLevel } from '../core/votes.ts';
import type { App, Reply, Route } from './http.ts';
import {
  BAD_FORM,
  keepAwake,
  memberCookieOf,
  memberSecretOf,
  NOT_FOUND,
  readForm,
  redirect,
  textFieldOf,
} from './http.ts';
import { withFirstNames } from './note-html.ts';
import {
  MAX_NOTE_LENGTH,
  renderMessagePage,
  renderNoteFormPage,
  renderTroupePage,
} from './pages.ts';
import { anchorOf, MEMBER_PATH, TROUPE_PATH, VOTES, WHOLE_PLAY_ANCHOR } from './paths.ts';
import { isInPreparation } from './photo-routes.ts';
import type { Identity } from './troupe-pages.ts';
import { renderTakenFirstNamePage, renderVotesPage } from './troupe-pages.ts';

// Reading the play renews the device's cookie, like the votes page does.
const NOT_IDENTIFIED: Reply = {
  status: 403,
  html: renderMessagePage('Choisissez d’abord votre prénom, sur la pièce.'),
};

export function showTroupePage({ app, secret, request }: Route): Reply {
  const play = findPlayByTroupeSecret(app.database, secret);
  if (play === undefined) {
    return NOT_FOUND;
  }
  keepAwake(app, play.id);
  if (isInPreparation(play.structure)) {
    const message = 'La pièce n’est pas encore prête : votre professeur relit son texte.';
    return { status: 200, html: renderMessagePage(message) };
  }
  const troupePath = `${TROUPE_PATH}/${secret}`;
  const identity = identityOf(app, play, request);
  const members = membersOf(app.database, play.id);
  const rehearsalNotes = rehearsalNotesOf(app.database, play.id);
  const html = renderTroupePage({
    play,
    areVotesClosed: play.areVotesClosed,
    troupePath,
    shownNotes: withFirstNames(rehearsalNotesSeenBy(rehearsalNotes, identity?.member.id), members),
    noteWriter: identity && { memberId: identity.member.id, troupePath },
    members,
    reader: identity && {
      firstName: identity.member.firstName,
      personalLink: identity.personalLink,
    },
    roles:
      identity === undefined
        ? []
        : rolesOf(
            removeCuts(play.structure, play.cutIds),
            castingsOf(app.database, play.id),
            identity.member.id,
          ),
  });
  if (identity === undefined) {
    return { status: 200, html };
  }
  return { status: 200, html, cookie: memberCookieOf(app, play.id, identity.memberSecret) };
}

// Seeing the votes renews the device's cookie, so that it doesn't expire
// while the member keeps coming.
export function showVotesPage({ app, secret, request }: Route): Reply {
  const play = findPlayByTroupeSecret(app.database, secret);
  if (play === undefined) {
    return NOT_FOUND;
  }
  keepAwake(app, play.id);
  const identity = identityOf(app, play, request);
  const html = renderVotesPage({
    title: play.title,
    adaptedPlay: removeCuts(play.structure, play.cutIds),
    members: membersOf(app.database, play.id),
    votes: votesOf(app.database, play.id),
    castings: castingsOf(app.database, play.id),
    areVotesClosed: play.areVotesClosed,
    troupePath: `${TROUPE_PATH}/${secret}`,
    identity,
  });
  if (identity === undefined) {
    return { status: 200, html };
  }
  return { status: 200, html, cookie: memberCookieOf(app, play.id, identity.memberSecret) };
}

// The first device to pick a first name gets it.
export function pickFirstName({ app, secret, id }: Route): Reply {
  const play = findPlayByTroupeSecret(app.database, secret);
  if (play === undefined) {
    return NOT_FOUND;
  }
  const memberSecret = pickMember(app.database, play.id, id);
  if (memberSecret === undefined) {
    const member = membersOf(app.database, play.id).find((candidate) => candidate.id === id);
    if (member === undefined) {
      return NOT_FOUND;
    }
    const html = renderTakenFirstNamePage({
      title: play.title,
      firstName: member.firstName,
      playPath: troupePathOf(play),
    });
    return { status: 409, html };
  }
  return redirect(troupePathOf(play), memberCookieOf(app, play.id, memberSecret));
}

// The form names a scene (empty for the whole play), a character (empty for
// the scene itself) and a level (empty to take the vote back).
export async function voteFromForm({ app, secret, request }: Route): Promise<Reply> {
  const play = findPlayByTroupeSecret(app.database, secret);
  if (play === undefined) {
    return NOT_FOUND;
  }
  const member = identityOf(app, play, request)?.member;
  if (member === undefined) {
    return NOT_IDENTIFIED;
  }
  if (play.areVotesClosed) {
    const message = 'Les votes sont clos. Votre professeur peut les rouvrir.';
    return { status: 409, html: renderMessagePage(message) };
  }
  const form = await readForm(request);
  const subject = voteSubjectOf(play, textFieldOf(form, 'scene'), textFieldOf(form, 'character'));
  const level = textFieldOf(form, 'level');
  if (subject === undefined || (level !== '' && !isVoteLevel(level))) {
    return BAD_FORM;
  }
  if (isVoteLevel(level)) {
    saveVote(app.database, { memberId: member.id, ...subject, level });
  } else {
    deleteVote(app.database, member.id, subject);
  }
  const anchor = subject.sceneId === undefined ? WHOLE_PLAY_ANCHOR : anchorOf(subject.sceneId);
  return redirect(`${votesPathOf(play)}#${anchor}`);
}

// A member's personal link makes a new device theirs, and opens the play.
export function openPersonalLink({ app, secret }: Route): Reply {
  const playId = findPlayIdOfMemberSecret(app.database, secret);
  const play = playId === undefined ? undefined : findPlayById(app.database, playId);
  if (play === undefined) {
    return NOT_FOUND;
  }
  return redirect(troupePathOf(play), memberCookieOf(app, play.id, secret));
}

// Who the device belongs to, from its cookie.
function identityOf(app: App, play: StoredPlay, request: IncomingMessage): Identity | undefined {
  const memberSecret = memberSecretOf(request, play.id);
  const member =
    memberSecret === undefined
      ? undefined
      : findMemberBySecret(app.database, play.id, memberSecret);
  if (member === undefined || memberSecret === undefined) {
    return undefined;
  }
  return { member, memberSecret, personalLink: `${app.publicUrl}${MEMBER_PATH}/${memberSecret}` };
}

// Returns undefined unless the subject is in the adapted play: a scene, or a
// character of a scene or of the whole play.
function voteSubjectOf(
  play: StoredPlay,
  sceneField = '',
  characterField = '',
): VoteSubject | undefined {
  const adaptedPlay = removeCuts(play.structure, play.cutIds);
  const sceneId = sceneField === '' ? undefined : Number(sceneField);
  const character = characterField === '' ? undefined : characterField;
  if (character !== undefined) {
    return speaksIn(adaptedPlay, sceneId, character) ? { sceneId, character } : undefined;
  }
  const isScene = scenesOf(adaptedPlay).some((scene) => scene.id === sceneId);
  return isScene ? { sceneId, character } : undefined;
}

function troupePathOf(play: StoredPlay): string {
  return `${TROUPE_PATH}/${play.troupeSecret}`;
}

function votesPathOf(play: StoredPlay): string {
  return `${troupePathOf(play)}/${VOTES}`;
}

export function showNoteForm({ app, secret, id, request }: Route): Reply {
  const play = findPlayByTroupeSecret(app.database, secret);
  const target = play && noteTargetOf(play.structure, id);
  if (play === undefined || target === undefined) {
    return NOT_FOUND;
  }
  if (identityOf(app, play, request) === undefined) {
    return NOT_IDENTIFIED;
  }
  const html = renderNoteFormPage({
    title: play.title,
    target,
    troupePath: `${TROUPE_PATH}/${secret}`,
  });
  return { status: 200, html };
}

// The form gives the note's text, and "isShared" when its author shares it
// from the start.
export async function saveNoteFromForm({ app, secret, id, request }: Route): Promise<Reply> {
  const play = findPlayByTroupeSecret(app.database, secret);
  const target = play && noteTargetOf(play.structure, id);
  if (play === undefined || target === undefined) {
    return NOT_FOUND;
  }
  const member = identityOf(app, play, request)?.member;
  if (member === undefined) {
    return NOT_IDENTIFIED;
  }
  const form = await readForm(request);
  const text = textFieldOf(form, 'text')?.trim() ?? '';
  const troupePath = `${TROUPE_PATH}/${secret}`;
  if (text === '' || text.length > MAX_NOTE_LENGTH) {
    const error = 'Écrivez une note, en 2000 caractères au plus.';
    return {
      status: 400,
      html: renderNoteFormPage({ title: play.title, target, troupePath, error }),
    };
  }
  const isShared = textFieldOf(form, 'isShared') === '1';
  saveRehearsalNote(app.database, { memberId: member.id, sceneOrBlockId: id, text, isShared });
  app.liveUpdates.notify(play.id);
  return redirect(`${troupePath}#${anchorOf(id)}`);
}

// The form's "isShared" is "1" to share the note, "0" to stop sharing it.
export async function shareNoteFromForm(route: Route): Promise<Reply> {
  const isShared = textFieldOf(await readForm(route.request), 'isShared') === '1';
  return changeOwnNote(route, (noteId, memberId) =>
    shareRehearsalNote(route.app.database, { noteId, memberId, isShared }),
  );
}

export function deleteNote(route: Route): Reply {
  return changeOwnNote(route, (noteId, memberId) =>
    deleteRehearsalNote(route.app.database, { noteId, memberId }),
  );
}

// Only its author changes a note. Back to where the note was.
function changeOwnNote(
  { app, secret, id, request }: Route,
  change: (noteId: number, memberId: number) => boolean,
): Reply {
  const play = findPlayByTroupeSecret(app.database, secret);
  if (play === undefined) {
    return NOT_FOUND;
  }
  const member = identityOf(app, play, request)?.member;
  if (member === undefined) {
    return NOT_IDENTIFIED;
  }
  const note = rehearsalNotesOf(app.database, play.id).find((note) => note.id === id);
  if (note === undefined || !change(note.id, member.id)) {
    return NOT_FOUND;
  }
  app.liveUpdates.notify(play.id);
  return redirect(`${TROUPE_PATH}/${secret}#${anchorOf(note.sceneOrBlockId)}`);
}
