// What the teacher does: create a play, share its links, cut passages,
// list the troupe and cast the characters.

import type { IncomingMessage } from 'node:http';
import type { DatabaseSync } from 'node:sqlite';
import { castingsOf, deleteCasting, saveCasting } from '../adapters/casting-store.ts';
import { isCreationSecret } from '../adapters/creation-links.ts';
import {
  addMembers,
  membersOf,
  removeMember,
  replaceMemberSecret,
} from '../adapters/member-store.ts';
import type { StoredPlay } from '../adapters/play-store.ts';
import {
  closeVotes,
  createPlay,
  deleteCut,
  deletePlay,
  findPlayByTeacherSecret,
  reopenVotes,
  replaceTeacherSecret,
  replaceTroupeSecret,
  saveCut,
} from '../adapters/play-store.ts';
import { rehearsalNotesOf } from '../adapters/rehearsal-note-store.ts';
import { votesOf } from '../adapters/vote-store.ts';
import type { Alias } from '../core/aliases.ts';
import { charactersOfPlay, speaksIn } from '../core/characters.ts';
import { hasSceneOrBlock, parseStruckCuts, removeCuts } from '../core/cuts.ts';
import { parsePlay } from '../core/play-structure.ts';
import type { App, Reply, Route } from './http.ts';
import {
  BAD_FORM,
  keepAwake,
  NOT_FOUND,
  parseForm,
  readBody,
  readForm,
  redirect,
  textFieldOf,
} from './http.ts';
import { withFirstNames } from './note-html.ts';
import { renderCreationPage, renderTeacherPage } from './pages.ts';
import {
  anchorOf,
  CASTING,
  CREATION_PATH,
  DELETED_PLAY_PARAMETER,
  HIDE_CAST_PARAMETER,
  HOME_PATH,
  MEMBER_PATH,
  PHOTOS_ANCHOR,
  SAVED_PARAMETER,
  TEACHER_PATH,
  TROUPE_ANCHOR,
  TROUPE_PATH,
} from './paths.ts';
import { isInPreparation, photoIdsOf, renderPreparation } from './photo-routes.ts';
import { renderCastingPage, renderPersonalLinkPage } from './troupe-pages.ts';

const MAX_FIRST_NAME_LENGTH = 50;

const MAX_TITLE_LENGTH = 200;

export function showCreationForm({ app, secret }: Route): Reply {
  if (!isCreationSecret(app.database, secret)) {
    return NOT_FOUND;
  }
  return { status: 200, html: renderCreationPage({ creationPath: `${CREATION_PATH}/${secret}` }) };
}

export async function createPlayFromForm({ app, secret, request }: Route): Promise<Reply> {
  if (!isCreationSecret(app.database, secret)) {
    return NOT_FOUND;
  }
  const body = await readBody(request);
  if (body === undefined) {
    return formError(secret, '', 'Ce fichier est trop gros.', 413);
  }
  const form = await parseForm(body, request.headers['content-type']);
  const titleField = form?.get('title');
  const playFile = form?.get('play');
  const title = typeof titleField === 'string' ? titleField.trim() : '';
  if (title === '' || title.length > MAX_TITLE_LENGTH) {
    return formError(secret, title, 'Donnez un titre à la pièce.');
  }
  // Without a play.md, the play is read from photos, sent next.
  if (!(playFile instanceof File) || playFile.size === 0) {
    const { teacherSecret } = createPlay(app.database, {
      title,
      structure: { acts: [] },
      cutIds: new Set(),
    });
    return redirect(`${TEACHER_PATH}/${teacherSecret}#${PHOTOS_ANCHOR}`);
  }
  const { structure, cutIds } = parseStruckCuts(parsePlay(withUnixLineEnds(await playFile.text())));
  if (structure.acts.length === 0) {
    return formError(secret, title, 'Ce fichier ne contient pas de pièce.');
  }
  const { teacherSecret } = createPlay(app.database, { title, structure, cutIds });
  return redirect(`${TEACHER_PATH}/${teacherSecret}`);
}

// The play goes for everyone, with everything attached. Its open pages are
// told, then stop following it, and the device that deleted it forgets its
// links.
export function deleteWholePlay({ app, secret }: Route): Reply {
  const play = findPlayByTeacherSecret(app.database, secret);
  if (play === undefined) {
    return NOT_FOUND;
  }
  deletePlay(app.database, play.id);
  app.liveUpdates.notify(play.id);
  app.liveUpdates.stopFollowing(play.id, 'teacherLink');
  app.liveUpdates.stopFollowing(play.id, 'troupeLink');
  return redirect(`${HOME_PATH}?${DELETED_PLAY_PARAMETER}=${play.id}`);
}

export function showTeacherPage({ app, secret }: Route): Reply {
  const play = findPlayByTeacherSecret(app.database, secret);
  if (play === undefined) {
    return NOT_FOUND;
  }
  keepAwake(app, play.id);
  if (isInPreparation(play.structure)) {
    return { status: 200, html: renderPreparation(app, play, secret) };
  }
  const members = membersOf(app.database, play.id);
  const html = renderTeacherPage({
    play,
    members,
    // The teacher sees every note, shared or not.
    shownNotes: withFirstNames(rehearsalNotesOf(app.database, play.id), members),
    photoIds: photoIdsOf(app, play),
    teacherPath: `${TEACHER_PATH}/${secret}`,
    teacherLink: `${app.publicUrl}${TEACHER_PATH}/${secret}`,
    troupeLink: `${app.publicUrl}${TROUPE_PATH}/${play.troupeSecret}`,
  });
  return { status: 200, html };
}

export function replaceTroupeLink({ app, secret }: Route): Reply {
  const play = findPlayByTeacherSecret(app.database, secret);
  if (play === undefined) {
    return NOT_FOUND;
  }
  replaceTroupeSecret(app.database, play.id);
  app.liveUpdates.stopFollowing(play.id, 'troupeLink');
  return redirect(`${TEACHER_PATH}/${secret}`);
}

export function replaceTeacherLink({ app, secret }: Route): Reply {
  const play = findPlayByTeacherSecret(app.database, secret);
  if (play === undefined) {
    return NOT_FOUND;
  }
  const newSecret = replaceTeacherSecret(app.database, play.id);
  app.liveUpdates.stopFollowing(play.id, 'teacherLink');
  return redirect(`${TEACHER_PATH}/${newSecret}`);
}

export function cut({ app, secret, id }: Route): Reply {
  const play = findPlayByTeacherSecret(app.database, secret);
  if (play === undefined || !hasSceneOrBlock(play.structure, id)) {
    return NOT_FOUND;
  }
  saveCut(app.database, play.id, id);
  app.liveUpdates.notify(play.id);
  return backToPassage(secret, id);
}

export function restore({ app, secret, id }: Route): Reply {
  const play = findPlayByTeacherSecret(app.database, secret);
  if (play === undefined || !hasSceneOrBlock(play.structure, id)) {
    return NOT_FOUND;
  }
  deleteCut(app.database, play.id, id);
  app.liveUpdates.notify(play.id);
  return backToPassage(secret, id);
}

// Back on the teacher's page, where the passage was.
function backToPassage(teacherSecret: string, id: number): Reply {
  return redirect(`${TEACHER_PATH}/${teacherSecret}#${anchorOf(id)}`);
}

function formError(secret: string, title: string, error: string, status = 400): Reply {
  const creationPath = `${CREATION_PATH}/${secret}`;
  return { status, html: renderCreationPage({ creationPath, title, error }) };
}

// A play.md written on Windows ends its lines with "\r\n".
function withUnixLineEnds(text: string): string {
  return text.replace(/\r\n?/g, '\n');
}

// One first name per line.
export async function addMembersFromForm({ app, secret, request }: Route): Promise<Reply> {
  const play = findPlayByTeacherSecret(app.database, secret);
  if (play === undefined) {
    return NOT_FOUND;
  }
  const firstNames = (textFieldOf(await readForm(request), 'firstNames') ?? '')
    .split('\n')
    .map((firstName) => firstName.trim().slice(0, MAX_FIRST_NAME_LENGTH))
    .filter((firstName) => firstName !== '');
  addMembers(app.database, play.id, firstNames);
  return redirect(`${TEACHER_PATH}/${secret}#${TROUPE_ANCHOR}`);
}

// The link is shown once: only its hash is kept.
export function showNewPersonalLink({ app, secret, id }: Route): Reply {
  const play = findPlayByTeacherSecret(app.database, secret);
  const member = play && membersOf(app.database, play.id).find((member) => member.id === id);
  const memberSecret = member && play && replaceMemberSecret(app.database, play.id, member.id);
  if (memberSecret === undefined || member === undefined) {
    return NOT_FOUND;
  }
  const html = renderPersonalLinkPage({
    firstName: member.firstName,
    personalLink: `${app.publicUrl}${MEMBER_PATH}/${memberSecret}`,
    teacherPath: `${TEACHER_PATH}/${secret}`,
  });
  return { status: 200, html };
}

export function removeMemberOfTroupe({ app, secret, id }: Route): Reply {
  const play = findPlayByTeacherSecret(app.database, secret);
  if (play === undefined) {
    return NOT_FOUND;
  }
  removeMember(app.database, play.id, id);
  app.liveUpdates.notify(play.id);
  return redirect(`${TEACHER_PATH}/${secret}#${TROUPE_ANCHOR}`);
}

// Once the casting is done, the troupe sees it instead of the votes.
export function closeVotesOfPlay({ app, secret }: Route): Reply {
  return changeVoteClosing(app, secret, closeVotes);
}

export function reopenVotesOfPlay({ app, secret }: Route): Reply {
  return changeVoteClosing(app, secret, reopenVotes);
}

function changeVoteClosing(
  app: App,
  secret: string,
  change: (database: DatabaseSync, playId: number) => void,
): Reply {
  const play = findPlayByTeacherSecret(app.database, secret);
  if (play === undefined) {
    return NOT_FOUND;
  }
  change(app.database, play.id);
  app.liveUpdates.notify(play.id);
  return redirect(`${TEACHER_PATH}/${secret}/${CASTING}`);
}

export function showCastingPage({ app, secret, request }: Route): Reply {
  const play = findPlayByTeacherSecret(app.database, secret);
  if (play === undefined) {
    return NOT_FOUND;
  }
  keepAwake(app, play.id);
  const html = renderCastingPageOf(app, play, secret, {
    ...(isAfterSaving(request) ? { message: 'La distribution est enregistrée.' } : {}),
    hidesCast: searchParamsOf(request).has(HIDE_CAST_PARAMETER),
  });
  return { status: 200, html };
}

// The casting page, with a message once the casting is saved, or what was
// wrong with an alias the teacher sent.
export function renderCastingPageOf(
  app: App,
  play: StoredPlay,
  secret: string,
  {
    message,
    aliasError,
    sentAlias,
    hidesCast = false,
  }: { message?: string; aliasError?: string; sentAlias?: Alias; hidesCast?: boolean },
): string {
  return renderCastingPage({
    title: play.title,
    adaptedPlay: removeCuts(play.structure, play.cutIds),
    members: membersOf(app.database, play.id),
    votes: votesOf(app.database, play.id),
    castings: castingsOf(app.database, play.id),
    areVotesClosed: play.areVotesClosed,
    teacherPath: `${TEACHER_PATH}/${secret}`,
    ...(message === undefined ? {} : { message }),
    hidesCast,
    aliasBoard: {
      aliases: play.aliases,
      characters: charactersOfPlay(play.structure),
      ...(aliasError === undefined ? {} : { error: aliasError }),
      ...(sentAlias === undefined ? {} : { sent: sentAlias }),
    },
  });
}

function isAfterSaving(request: IncomingMessage): boolean {
  return searchParamsOf(request).has(SAVED_PARAMETER);
}

function searchParamsOf(request: IncomingMessage): URLSearchParams {
  return new URL(request.url ?? '/', 'http://localhost').searchParams;
}

// Each row of the form names a scene (empty for the whole play), a character
// and a member: "scene", "character" and "member" fields come in threes. An
// empty member removes the casting. Nothing is saved unless every row is
// about a character of the adapted play.
export async function saveCastingFromForm({ app, secret, request }: Route): Promise<Reply> {
  const play = findPlayByTeacherSecret(app.database, secret);
  if (play === undefined) {
    return NOT_FOUND;
  }
  const form = await readForm(request);
  if (form === undefined) {
    return BAD_FORM;
  }
  const adaptedPlay = removeCuts(play.structure, play.cutIds);
  const sceneFields = form.getAll('scene');
  const memberFields = form.getAll('member');
  const rows = form.getAll('character').map((character, index) => ({
    sceneId: sceneFields[index] === '' ? undefined : Number(sceneFields[index]),
    character: typeof character === 'string' ? character : '',
    memberField: memberFields[index],
  }));
  if (!rows.every(({ sceneId, character }) => speaksIn(adaptedPlay, sceneId, character))) {
    return BAD_FORM;
  }
  const memberIds = new Set(membersOf(app.database, play.id).map((member) => member.id));
  for (const { sceneId, character, memberField } of rows) {
    const memberId = Number(memberField);
    if (memberField === '') {
      deleteCasting(app.database, play.id, { sceneId, character });
    } else if (memberIds.has(memberId)) {
      saveCasting(app.database, play.id, { sceneId, character, memberId });
    }
  }
  app.liveUpdates.notify(play.id);
  const hiding = form.has(HIDE_CAST_PARAMETER) ? `&${HIDE_CAST_PARAMETER}` : '';
  return redirect(`${TEACHER_PATH}/${secret}/${CASTING}?${SAVED_PARAMETER}${hiding}`);
}
