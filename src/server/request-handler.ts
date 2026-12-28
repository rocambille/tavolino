// Answers the web app's requests. The secret in a link is the only access
// check (decision 0001). GET never changes anything, because WhatsApp opens
// links to show a preview, except the day a play was last opened (decision
// 0009).

import { readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { StoredPlay } from '../adapters/play-store.ts';
import { findPlayByTeacherSecret, findPlayByTroupeSecret } from '../adapters/play-store.ts';
import { removeCuts, strikeCuts } from '../core/cuts.ts';
import { formatPlay } from '../core/play-structure.ts';
import { removeAlias, saveAliasFromForm } from './alias-routes.ts';
import { correctFromForm, showCorrectionForm } from './correction-routes.ts';
import type { LinkKind } from './html.ts';
import type { App, ChangeStream, Reply, Route } from './http.ts';
import { askForHttpsOnly, NOT_FOUND, SECURITY_HEADERS, sendReply, sendText } from './http.ts';
import { renderHomePage, renderImparatoTextPage, renderMessagePage } from './pages.ts';
import {
  ALIASES,
  CASTING,
  CHANGES,
  CREATION_PATH,
  CUTS,
  DELETED_PLAY_PARAMETER,
  DELETION,
  HOME_PATH,
  IDENTITY,
  IMAGE,
  IMPARATO_TEXT,
  IMPARATO_TEXT_WITH_CUTS,
  MEMBER_PATH,
  MEMBERS,
  NOTES,
  PAGE,
  PASSAGES,
  PERSONAL_LINK,
  PHOTOS,
  PLAYS,
  PRIVACY_PATH,
  PUBLICATION,
  READINGS,
  TEACHER_LINK,
  TEACHER_PATH,
  TROUPE_LINK,
  TROUPE_PATH,
  VOTE_CLOSING,
  VOTES,
} from './paths.ts';
import {
  addPhotosFromForm,
  correctPageFromForm,
  deletePhotosOfPlay,
  publish,
  removePhotoOfPlay,
  replacePhotoFromForm,
  retryReading,
  showPhotoImage,
  showPhotoPage,
} from './photo-routes.ts';
import { renderPrivacyPage } from './privacy-page.ts';
import {
  addMembersFromForm,
  closeVotesOfPlay,
  createPlayFromForm,
  cut,
  deleteWholePlay,
  removeMemberOfTroupe,
  reopenVotesOfPlay,
  replaceTeacherLink,
  replaceTroupeLink,
  restore,
  saveCastingFromForm,
  showCastingPage,
  showCreationForm,
  showNewPersonalLink,
  showTeacherPage,
} from './teacher-routes.ts';
import {
  deleteNote,
  openPersonalLink,
  pickFirstName,
  saveNoteFromForm,
  shareNoteFromForm,
  showNoteForm,
  showTroupePage,
  showVotesPage,
  voteFromForm,
} from './troupe-routes.ts';

export type { App } from './http.ts';

const ASSETS = new Map(
  [
    ['/app.css', 'text/css; charset=utf-8'],
    ['/app.js', 'text/javascript; charset=utf-8'],
  ].map(([path = '', contentType = '']) => [
    path,
    { contentType, content: readFileSync(new URL(`./public${path}`, import.meta.url)) },
  ]),
);

export function createRequestHandler(app: App) {
  return async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    askForHttpsOnly(app, response);
    try {
      await handleRequest(app, request, response);
    } catch (error) {
      // The message and stack never hold the URL, so no secret is logged.
      console.error(error);
      if (!response.headersSent) {
        const html = renderMessagePage('Une erreur est survenue. Réessayez plus tard.');
        sendReply(request, response, { status: 500, html });
      }
    }
  };
}

async function handleRequest(
  app: App,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const { pathname } = new URL(request.url ?? '/', 'http://localhost');
  const isRead = request.method === 'GET' || request.method === 'HEAD';
  const asset = ASSETS.get(pathname);
  if (asset !== undefined && isRead) {
    sendText(request, response, {
      status: 200,
      headers: { ...SECURITY_HEADERS, 'Content-Type': asset.contentType },
      text: asset.content,
    });
  } else {
    const answer = await replyTo(app, request, pathname, isRead ? 'GET' : request.method);
    if ('followedPlayId' in answer) {
      app.liveUpdates.follow(answer.followedPlayId, answer.linkKind, response);
    } else {
      sendReply(request, response, answer);
    }
  }
}

type Method = 'GET' | 'POST';
type Endpoint = {
  method: Method;
  pattern: RegExp;
  reply: (route: Route) => Reply | ChangeStream | Promise<Reply>;
};

const TEACHER = `${TEACHER_PATH}/:secret`;
const TROUPE = `${TROUPE_PATH}/:secret`;

const ENDPOINTS: Endpoint[] = [
  endpoint('GET', HOME_PATH, ({ request }) => ({
    status: 200,
    html: renderHomePage(deletedPlayIdOf(request)),
  })),
  endpoint('GET', PRIVACY_PATH, () => ({ status: 200, html: renderPrivacyPage() })),
  endpoint('GET', `${CREATION_PATH}/:secret`, showCreationForm),
  endpoint('POST', `${CREATION_PATH}/:secret/${PLAYS}`, createPlayFromForm),
  endpoint('GET', TEACHER, showTeacherPage),
  endpoint('POST', `${TEACHER}/${TROUPE_LINK}`, replaceTroupeLink),
  endpoint('POST', `${TEACHER}/${TEACHER_LINK}`, replaceTeacherLink),
  endpoint('POST', `${TEACHER}/${DELETION}`, deleteWholePlay),
  endpoint('POST', `${TEACHER}/${CUTS}/:id`, cut),
  endpoint('POST', `${TEACHER}/${CUTS}/:id/${DELETION}`, restore),
  endpoint('GET', `${TEACHER}/${PASSAGES}/:id`, showCorrectionForm),
  endpoint('POST', `${TEACHER}/${PASSAGES}/:id`, correctFromForm),
  endpoint('POST', `${TEACHER}/${MEMBERS}`, addMembersFromForm),
  endpoint('POST', `${TEACHER}/${MEMBERS}/:id/${PERSONAL_LINK}`, showNewPersonalLink),
  endpoint('POST', `${TEACHER}/${MEMBERS}/:id/${DELETION}`, removeMemberOfTroupe),
  endpoint('GET', `${TEACHER}/${CASTING}`, showCastingPage),
  endpoint('POST', `${TEACHER}/${VOTE_CLOSING}`, closeVotesOfPlay),
  endpoint('POST', `${TEACHER}/${VOTE_CLOSING}/${DELETION}`, reopenVotesOfPlay),
  endpoint('POST', `${TEACHER}/${CASTING}`, saveCastingFromForm),
  endpoint('POST', `${TEACHER}/${ALIASES}`, saveAliasFromForm),
  endpoint('POST', `${TEACHER}/${ALIASES}/:id/${DELETION}`, removeAlias),
  endpoint('POST', `${TEACHER}/${PHOTOS}`, addPhotosFromForm),
  endpoint('POST', `${TEACHER}/${PHOTOS}/${DELETION}`, deletePhotosOfPlay),
  endpoint('GET', `${TEACHER}/${PHOTOS}/:id`, showPhotoPage),
  endpoint('POST', `${TEACHER}/${PHOTOS}/:id`, replacePhotoFromForm),
  endpoint('GET', `${TEACHER}/${PHOTOS}/:id/${IMAGE}`, showPhotoImage),
  endpoint('POST', `${TEACHER}/${PHOTOS}/:id/${PAGE}`, correctPageFromForm),
  endpoint('POST', `${TEACHER}/${PHOTOS}/:id/${DELETION}`, removePhotoOfPlay),
  endpoint('POST', `${TEACHER}/${READINGS}`, retryReading),
  endpoint('POST', `${TEACHER}/${PUBLICATION}`, publish),
  endpoint('GET', `${TEACHER}/${IMPARATO_TEXT}`, (route) =>
    showImparatoText(
      findPlayByTeacherSecret(route.app.database, route.secret),
      TEACHER_PATH,
      route,
      false,
    ),
  ),
  endpoint('GET', `${TEACHER}/${IMPARATO_TEXT_WITH_CUTS}`, (route) =>
    showImparatoText(
      findPlayByTeacherSecret(route.app.database, route.secret),
      TEACHER_PATH,
      route,
      true,
    ),
  ),
  endpoint('GET', `${TEACHER}/${CHANGES}`, ({ app, secret }) =>
    followChanges(findPlayByTeacherSecret(app.database, secret), 'teacherLink'),
  ),
  endpoint('GET', TROUPE, showTroupePage),
  endpoint('GET', `${TROUPE}/${CHANGES}`, ({ app, secret }) =>
    followChanges(findPlayByTroupeSecret(app.database, secret), 'troupeLink'),
  ),
  endpoint('GET', `${TROUPE}/${VOTES}`, showVotesPage),
  endpoint('POST', `${TROUPE}/${VOTES}`, voteFromForm),
  endpoint('POST', `${TROUPE}/${MEMBERS}/:id/${IDENTITY}`, pickFirstName),
  endpoint('GET', `${TROUPE}/${PASSAGES}/:id/${NOTES}`, showNoteForm),
  endpoint('POST', `${TROUPE}/${PASSAGES}/:id/${NOTES}`, saveNoteFromForm),
  endpoint('POST', `${TROUPE}/${NOTES}/:id`, shareNoteFromForm),
  endpoint('POST', `${TROUPE}/${NOTES}/:id/${DELETION}`, deleteNote),
  endpoint('GET', `${TROUPE}/${IMPARATO_TEXT}`, (route) =>
    showImparatoText(
      findPlayByTroupeSecret(route.app.database, route.secret),
      TROUPE_PATH,
      route,
      false,
    ),
  ),
  endpoint('GET', `${TROUPE}/${IMPARATO_TEXT_WITH_CUTS}`, (route) =>
    showImparatoText(
      findPlayByTroupeSecret(route.app.database, route.secret),
      TROUPE_PATH,
      route,
      true,
    ),
  ),
  endpoint('GET', `${MEMBER_PATH}/:secret`, openPersonalLink),
];

// In a path, ":secret" stands for a link's secret and ":id" for a number.
function endpoint(method: Method, path: string, reply: Endpoint['reply']): Endpoint {
  const pattern = path.replace(':secret', '(?<secret>[\\w-]+)').replace(':id', '(?<id>\\d+)');
  return { method, pattern: new RegExp(`^${pattern}$`), reply };
}

async function replyTo(
  app: App,
  request: IncomingMessage,
  pathname: string,
  method: string | undefined,
): Promise<Reply | ChangeStream> {
  const matches = ENDPOINTS.flatMap((candidate) => {
    const result = candidate.pattern.exec(pathname);
    return result === null ? [] : [{ candidate, groups: result.groups ?? {} }];
  });
  const match = matches.find(({ candidate }) => candidate.method === method);
  if (match === undefined) {
    return matches.length === 0
      ? NOT_FOUND
      : methodNotAllowed(matches.map(({ candidate }) => candidate.method));
  }
  const { secret = '', id = '' } = match.groups;
  return match.candidate.reply({ app, secret, id: Number(id), request });
}

// A form sent to a page that only shows, or a page asked for at an address
// that only takes forms.
function methodNotAllowed(methods: Method[]): Reply {
  const allowed = methods.includes('GET') ? [...methods, 'HEAD'] : methods;
  return {
    status: 405,
    html: renderMessagePage('Cette adresse ne s’ouvre pas ainsi. Revenez à la page précédente.'),
    allow: allowed.join(', '),
  };
}

// Returns undefined unless the address names a deleted play by its id.
function deletedPlayIdOf(request: IncomingMessage): number | undefined {
  const { searchParams } = new URL(request.url ?? '/', 'http://localhost');
  const id = Number(searchParams.get(DELETED_PLAY_PARAMETER) ?? '');
  return Number.isInteger(id) && id > 0 ? id : undefined;
}

function followChanges(play: StoredPlay | undefined, linkKind: LinkKind): Reply | ChangeStream {
  return play === undefined ? NOT_FOUND : { followedPlayId: play.id, linkKind };
}

function showImparatoText(
  play: StoredPlay | undefined,
  space: string,
  route: Route,
  withCuts: boolean,
): Reply {
  if (play === undefined) {
    return NOT_FOUND;
  }
  const html = renderImparatoTextPage({
    title: play.title,
    version: withCuts ? 'La pièce avec les coupes barrées' : 'La version adaptée',
    text: formatPlay((withCuts ? strikeCuts : removeCuts)(play.structure, play.cutIds)),
    playPath: `${space}/${route.secret}`,
  });
  return { status: 200, html };
}
