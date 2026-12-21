// Answers the web app's requests. The secret in a link is the only access
// check (decision 0001). GET never changes anything, because WhatsApp opens
// links to show a preview.

import { readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { StoredPlay } from '../adapters/play-store.ts';
import { findPlayByTeacherSecret, findPlayByTroupeSecret } from '../adapters/play-store.ts';
import { removeCuts, strikeCuts } from '../core/cuts.ts';
import { formatPlay } from '../core/play-structure.ts';
import { correctFromForm, showCorrectionForm } from './correction-routes.ts';
import type { App, Reply, Route } from './http.ts';
import { NOT_FOUND, SECURITY_HEADERS, sendReply, sendText } from './http.ts';
import { renderHomePage, renderImparatoTextPage, renderMessagePage } from './pages.ts';
import {
  CASTING_ACTION,
  CORRECT_ACTION,
  CORRECT_PAGE_ACTION,
  CREATION_PATH,
  CUT_ACTION,
  DELETE_NOTE_ACTION,
  DELETE_PHOTOS_ACTION,
  HOME_PATH,
  IMAGE_ACTION,
  IMPARATO_EXPORT,
  IMPARATO_EXPORT_WITH_CUTS,
  MEMBER_PATH,
  MEMBERS_ACTION,
  NOTE_ACTION,
  PERSONAL_LINK_ACTION,
  PHOTO_ACTION,
  PHOTOS_ACTION,
  PICK_ACTION,
  PUBLISH_ACTION,
  REMOVE_MEMBER_ACTION,
  REMOVE_PHOTO_ACTION,
  REPLACE_PHOTO_ACTION,
  REPLACE_TEACHER_LINK_ACTION,
  REPLACE_TROUPE_LINK_ACTION,
  RESTORE_ACTION,
  RETRY_READING_ACTION,
  SHARE_NOTE_ACTION,
  TEACHER_PATH,
  TROUPE_PATH,
  VOTE_ACTION,
  VOTES_ACTION,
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
import {
  addMembersFromForm,
  createPlayFromForm,
  cut,
  removeMemberOfTroupe,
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

// A space, a secret, maybe an action and an id: /professeur/<secret>/couper/12.
const ROUTE = /^(\/[a-z]+)\/([\w-]+)(\/[a-z-]+)?(?:\/(\d+))?$/;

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
    // A path without a secret, such as the home page, is a space of its own.
    const [, space = pathname, secret = '', action = '', id = ''] = ROUTE.exec(pathname) ?? [];
    const route = { app, secret, action, id: Number(id), request };
    sendReply(
      request,
      response,
      await replyTo(`${isRead ? 'GET' : request.method} ${space}${action}`, route),
    );
  }
}

async function replyTo(routeName: string, route: Route): Promise<Reply> {
  const { app } = route;
  switch (routeName) {
    case `GET ${HOME_PATH}`:
      return { status: 200, html: renderHomePage() };
    case `GET ${CREATION_PATH}`:
      return showCreationForm(route);
    case `POST ${CREATION_PATH}`:
      return createPlayFromForm(route);
    case `GET ${TEACHER_PATH}`:
      return showTeacherPage(route);
    case `POST ${TEACHER_PATH}/${REPLACE_TROUPE_LINK_ACTION}`:
      return replaceTroupeLink(route);
    case `POST ${TEACHER_PATH}/${REPLACE_TEACHER_LINK_ACTION}`:
      return replaceTeacherLink(route);
    case `POST ${TEACHER_PATH}/${CUT_ACTION}`:
      return cut(route);
    case `POST ${TEACHER_PATH}/${RESTORE_ACTION}`:
      return restore(route);
    case `POST ${TEACHER_PATH}/${MEMBERS_ACTION}`:
      return addMembersFromForm(route);
    case `POST ${TEACHER_PATH}/${PERSONAL_LINK_ACTION}`:
      return showNewPersonalLink(route);
    case `POST ${TEACHER_PATH}/${REMOVE_MEMBER_ACTION}`:
      return removeMemberOfTroupe(route);
    case `GET ${TEACHER_PATH}/${CASTING_ACTION}`:
      return showCastingPage(route);
    case `POST ${TEACHER_PATH}/${CASTING_ACTION}`:
      return saveCastingFromForm(route);
    case `GET ${TEACHER_PATH}/${CORRECT_ACTION}`:
      return showCorrectionForm(route);
    case `POST ${TEACHER_PATH}/${CORRECT_ACTION}`:
      return correctFromForm(route);
    case `POST ${TEACHER_PATH}/${PHOTOS_ACTION}`:
      return addPhotosFromForm(route);
    case `GET ${TEACHER_PATH}/${PHOTO_ACTION}`:
      return showPhotoPage(route);
    case `GET ${TEACHER_PATH}/${IMAGE_ACTION}`:
      return showPhotoImage(route);
    case `POST ${TEACHER_PATH}/${CORRECT_PAGE_ACTION}`:
      return correctPageFromForm(route);
    case `POST ${TEACHER_PATH}/${REPLACE_PHOTO_ACTION}`:
      return replacePhotoFromForm(route);
    case `POST ${TEACHER_PATH}/${REMOVE_PHOTO_ACTION}`:
      return removePhotoOfPlay(route);
    case `POST ${TEACHER_PATH}/${RETRY_READING_ACTION}`:
      return retryReading(route);
    case `POST ${TEACHER_PATH}/${PUBLISH_ACTION}`:
      return publish(route);
    case `POST ${TEACHER_PATH}/${DELETE_PHOTOS_ACTION}`:
      return deletePhotosOfPlay(route);
    case `GET ${TEACHER_PATH}/${IMPARATO_EXPORT}`:
    case `GET ${TEACHER_PATH}/${IMPARATO_EXPORT_WITH_CUTS}`:
      return showImparatoText(
        findPlayByTeacherSecret(app.database, route.secret),
        TEACHER_PATH,
        route,
      );
    case `GET ${TROUPE_PATH}`:
      return showTroupePage(route);
    case `GET ${TROUPE_PATH}/${VOTES_ACTION}`:
      return showVotesPage(route);
    case `POST ${TROUPE_PATH}/${PICK_ACTION}`:
      return pickFirstName(route);
    case `POST ${TROUPE_PATH}/${VOTE_ACTION}`:
      return voteFromForm(route);
    case `GET ${TROUPE_PATH}/${NOTE_ACTION}`:
      return showNoteForm(route);
    case `POST ${TROUPE_PATH}/${NOTE_ACTION}`:
      return saveNoteFromForm(route);
    case `POST ${TROUPE_PATH}/${SHARE_NOTE_ACTION}`:
      return shareNoteFromForm(route);
    case `POST ${TROUPE_PATH}/${DELETE_NOTE_ACTION}`:
      return deleteNote(route);
    case `GET ${TROUPE_PATH}/${IMPARATO_EXPORT}`:
    case `GET ${TROUPE_PATH}/${IMPARATO_EXPORT_WITH_CUTS}`:
      return showImparatoText(
        findPlayByTroupeSecret(app.database, route.secret),
        TROUPE_PATH,
        route,
      );
    case `GET ${MEMBER_PATH}`:
      return openPersonalLink(route);
    default:
      return NOT_FOUND;
  }
}

function showImparatoText(play: StoredPlay | undefined, space: string, route: Route): Reply {
  if (play === undefined) {
    return NOT_FOUND;
  }
  const withCuts = route.action === `/${IMPARATO_EXPORT_WITH_CUTS}`;
  const html = renderImparatoTextPage({
    title: play.title,
    version: withCuts ? 'La pièce avec les coupes barrées' : 'La version adaptée',
    text: formatPlay((withCuts ? strikeCuts : removeCuts)(play.structure, play.cutIds)),
    playPath: `${space}/${route.secret}`,
  });
  return { status: 200, html };
}
