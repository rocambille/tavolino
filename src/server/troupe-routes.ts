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
import { deleteVote, saveVote, votesOf } from '../adapters/vote-store.ts';
import { scenesOf, speaksIn } from '../core/characters.ts';
import { removeCuts } from '../core/cuts.ts';
import type { VoteSubject } from '../core/votes.ts';
import { isVoteLevel } from '../core/votes.ts';
import type { App, Reply, Route } from './http.ts';
import {
  memberCookieOf,
  memberSecretOf,
  NOT_FOUND,
  readForm,
  redirect,
  textFieldOf,
} from './http.ts';
import { renderMessagePage, renderTroupePage } from './pages.ts';
import { anchorOf, MEMBER_PATH, TROUPE_PATH, VOTES_ACTION, WHOLE_PLAY_ANCHOR } from './paths.ts';
import type { Identity } from './troupe-pages.ts';
import { renderVotesPage } from './troupe-pages.ts';

export function showTroupePage({ app, secret }: Route): Reply {
  const play = findPlayByTroupeSecret(app.database, secret);
  if (play === undefined) {
    return NOT_FOUND;
  }
  return { status: 200, html: renderTroupePage({ play, troupePath: `${TROUPE_PATH}/${secret}` }) };
}

// Seeing the votes renews the device's cookie, so that it doesn't expire
// while the member keeps coming.
export function showVotesPage({ app, secret, request }: Route): Reply {
  const play = findPlayByTroupeSecret(app.database, secret);
  if (play === undefined) {
    return NOT_FOUND;
  }
  const identity = identityOf(app, play, request);
  const html = renderVotesPage({
    title: play.title,
    adaptedPlay: removeCuts(play.structure, play.cutIds),
    members: membersOf(app.database, play.id),
    votes: votesOf(app.database, play.id),
    castings: castingsOf(app.database, play.id),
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
    const message =
      'Ce prénom est déjà pris. Si c’est le vôtre, demandez votre lien personnel à votre professeur.';
    return { status: 409, html: renderMessagePage(message) };
  }
  return redirect(votesPathOf(play), memberCookieOf(app, play.id, memberSecret));
}

// The form names a scene (empty for the whole play), a character (empty for
// the scene itself) and a level (empty to take the vote back).
export async function voteFromForm({ app, secret, request }: Route): Promise<Reply> {
  const play = findPlayByTroupeSecret(app.database, secret);
  const member = play && identityOf(app, play, request)?.member;
  if (play === undefined || member === undefined) {
    return {
      status: 403,
      html: renderMessagePage('Choisissez d’abord votre prénom, sur la page des votes.'),
    };
  }
  const form = await readForm(request);
  const subject = voteSubjectOf(play, textFieldOf(form, 'scene'), textFieldOf(form, 'character'));
  const level = textFieldOf(form, 'level');
  if (subject === undefined || (level !== '' && !isVoteLevel(level))) {
    return NOT_FOUND;
  }
  if (isVoteLevel(level)) {
    saveVote(app.database, { memberId: member.id, ...subject, level });
  } else {
    deleteVote(app.database, member.id, subject);
  }
  const anchor = subject.sceneId === undefined ? WHOLE_PLAY_ANCHOR : anchorOf(subject.sceneId);
  return redirect(`${votesPathOf(play)}#${anchor}`);
}

// A member's personal link makes a new device theirs.
export function openPersonalLink({ app, secret }: Route): Reply {
  const playId = findPlayIdOfMemberSecret(app.database, secret);
  const play = playId === undefined ? undefined : findPlayById(app.database, playId);
  if (play === undefined) {
    return NOT_FOUND;
  }
  return redirect(votesPathOf(play), memberCookieOf(app, play.id, secret));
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

function votesPathOf(play: StoredPlay): string {
  return `${TROUPE_PATH}/${play.troupeSecret}/${VOTES_ACTION}`;
}
