// Answers the web app's requests. The secret in a link is the only access
// check (decision 0001). GET never changes anything, because WhatsApp opens
// links to show a preview.

import { readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { DatabaseSync } from 'node:sqlite';
import { isCreationSecret } from '../adapters/creation-links.ts';
import type { StoredPlay } from '../adapters/play-store.ts';
import {
  createPlay,
  deleteCut,
  findPlayByTeacherSecret,
  findPlayByTroupeSecret,
  replaceTeacherSecret,
  replaceTroupeSecret,
  saveCut,
} from '../adapters/play-store.ts';
import { hasSceneOrBlock, parseStruckCuts, removeCuts, strikeCuts } from '../core/cuts.ts';
import { formatPlay, parsePlay } from '../core/play-structure.ts';
import {
  anchorOf,
  CUT_ACTION,
  IMPARATO_EXPORT,
  IMPARATO_EXPORT_WITH_CUTS,
  RESTORE_ACTION,
  renderCreationPage,
  renderMessagePage,
  renderTeacherPage,
  renderTroupePage,
} from './pages.ts';

export type App = { database: DatabaseSync; publicUrl: string };

// The id is the scene or block a cut is about.
type Route = { app: App; secret: string; id: number; request: IncomingMessage };
type Reply =
  | { status: number; html: string }
  // 303 turns a POST into a GET, so reloading the page sends nothing again.
  | { status: 303; location: string }
  | { status: 200; fileName: string; text: string };

const CREATION_PATH = '/creer';
const TEACHER_PATH = '/professeur';
const TROUPE_PATH = '/troupe';
const ROUTE = /^(\/[a-z]+)\/([\w-]+)(\/[a-z-]+)?(?:\/(\d+))?$/;
// The longest book converted so far gives a play.md of about 130 kB.
const MAX_BODY_BYTES = 2_000_000;
const MAX_TITLE_LENGTH = 200;
const NOT_FOUND: Reply = {
  status: 404,
  html: renderMessagePage(
    'Ce lien ne fonctionne pas, ou plus. Demandez le bon lien à votre professeur.',
  ),
};

// Links stay out of other sites (no referrer) and out of search engines.
const SECURITY_HEADERS = {
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'no-store',
};

const ASSETS = new Map(
  [
    ['/app.css', 'text/css; charset=utf-8'],
    ['/app.js', 'text/javascript; charset=utf-8'],
  ].map(([path = '', contentType]) => [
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
        sendReply(response, { status: 500, html });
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
    response.writeHead(200, { ...SECURITY_HEADERS, 'Content-Type': asset.contentType });
    response.end(asset.content);
  } else {
    const [, space, secret = '', action = '', id = ''] = ROUTE.exec(pathname) ?? [];
    const route = { app, secret, id: Number(id), request };
    sendReply(
      response,
      await replyTo(`${isRead ? 'GET' : request.method} ${space}${action}`, route),
    );
  }
}

async function replyTo(routeName: string, route: Route): Promise<Reply> {
  const { app } = route;
  switch (routeName) {
    case `GET ${CREATION_PATH}`:
      return showCreationForm(route);
    case `POST ${CREATION_PATH}`:
      return createPlayFromForm(route);
    case `GET ${TEACHER_PATH}`:
      return showTeacherPage(route);
    case `POST ${TEACHER_PATH}/remplacer-lien-troupe`:
      return replaceTroupeLink(route);
    case `POST ${TEACHER_PATH}/remplacer-lien-professeur`:
      return replaceTeacherLink(route);
    case `POST ${TEACHER_PATH}/${CUT_ACTION}`:
      return cut(route);
    case `POST ${TEACHER_PATH}/${RESTORE_ACTION}`:
      return restore(route);
    case `GET ${TEACHER_PATH}/${IMPARATO_EXPORT}`:
      return exportPlay(findPlayByTeacherSecret(app.database, route.secret), formatAdaptedPlay);
    case `GET ${TEACHER_PATH}/${IMPARATO_EXPORT_WITH_CUTS}`:
      return exportPlay(findPlayByTeacherSecret(app.database, route.secret), formatStruckPlay);
    case `GET ${TROUPE_PATH}`:
      return showTroupePage(route);
    case `GET ${TROUPE_PATH}/${IMPARATO_EXPORT}`:
      return exportPlay(findPlayByTroupeSecret(app.database, route.secret), formatAdaptedPlay);
    case `GET ${TROUPE_PATH}/${IMPARATO_EXPORT_WITH_CUTS}`:
      return exportPlay(findPlayByTroupeSecret(app.database, route.secret), formatStruckPlay);
    default:
      return NOT_FOUND;
  }
}

function showCreationForm({ app, secret }: Route): Reply {
  if (!isCreationSecret(app.database, secret)) {
    return NOT_FOUND;
  }
  return { status: 200, html: renderCreationPage({}) };
}

async function createPlayFromForm({ app, secret, request }: Route): Promise<Reply> {
  if (!isCreationSecret(app.database, secret)) {
    return NOT_FOUND;
  }
  const body = await readBody(request);
  if (body === undefined) {
    return { status: 413, html: renderCreationPage({ error: 'Ce fichier est trop gros.' }) };
  }
  const form = await parseForm(body, request.headers['content-type']);
  const titleField = form?.get('title');
  const playFile = form?.get('play');
  const title = typeof titleField === 'string' ? titleField.trim() : '';
  if (title === '' || title.length > MAX_TITLE_LENGTH) {
    return formError(title, 'Donnez un titre à la pièce.');
  }
  if (!(playFile instanceof File)) {
    return formError(title, 'Choisissez le fichier play.md de la pièce.');
  }
  const { structure, cutIds } = parseStruckCuts(parsePlay(withUnixLineEnds(await playFile.text())));
  if (structure.acts.length === 0) {
    return formError(title, 'Ce fichier ne contient pas de pièce.');
  }
  const { teacherSecret } = createPlay(app.database, { title, structure, cutIds });
  return { status: 303, location: `${TEACHER_PATH}/${teacherSecret}` };
}

function showTeacherPage({ app, secret }: Route): Reply {
  const play = findPlayByTeacherSecret(app.database, secret);
  if (play === undefined) {
    return NOT_FOUND;
  }
  const html = renderTeacherPage({
    play,
    teacherPath: `${TEACHER_PATH}/${secret}`,
    teacherLink: `${app.publicUrl}${TEACHER_PATH}/${secret}`,
    troupeLink: `${app.publicUrl}${TROUPE_PATH}/${play.troupeSecret}`,
  });
  return { status: 200, html };
}

function replaceTroupeLink({ app, secret }: Route): Reply {
  const play = findPlayByTeacherSecret(app.database, secret);
  if (play === undefined) {
    return NOT_FOUND;
  }
  replaceTroupeSecret(app.database, play.id);
  return { status: 303, location: `${TEACHER_PATH}/${secret}` };
}

function replaceTeacherLink({ app, secret }: Route): Reply {
  const play = findPlayByTeacherSecret(app.database, secret);
  if (play === undefined) {
    return NOT_FOUND;
  }
  const newSecret = replaceTeacherSecret(app.database, play.id);
  return { status: 303, location: `${TEACHER_PATH}/${newSecret}` };
}

function showTroupePage({ app, secret }: Route): Reply {
  const play = findPlayByTroupeSecret(app.database, secret);
  if (play === undefined) {
    return NOT_FOUND;
  }
  return { status: 200, html: renderTroupePage({ play, troupePath: `${TROUPE_PATH}/${secret}` }) };
}

function cut({ app, secret, id }: Route): Reply {
  const play = findPlayByTeacherSecret(app.database, secret);
  if (play === undefined || !hasSceneOrBlock(play.structure, id)) {
    return NOT_FOUND;
  }
  saveCut(app.database, play.id, id);
  return backToPassage(secret, id);
}

function restore({ app, secret, id }: Route): Reply {
  const play = findPlayByTeacherSecret(app.database, secret);
  if (play === undefined || !hasSceneOrBlock(play.structure, id)) {
    return NOT_FOUND;
  }
  deleteCut(app.database, play.id, id);
  return backToPassage(secret, id);
}

// Back on the teacher's page, where the passage was.
function backToPassage(teacherSecret: string, id: number): Reply {
  return { status: 303, location: `${TEACHER_PATH}/${teacherSecret}#${anchorOf(id)}` };
}

function exportPlay(
  play: StoredPlay | undefined,
  formatPlayForImparato: (play: StoredPlay) => { fileName: string; text: string },
): Reply {
  return play === undefined ? NOT_FOUND : { status: 200, ...formatPlayForImparato(play) };
}

function formatAdaptedPlay({ title, structure, cutIds }: StoredPlay) {
  return { fileName: `${title}.md`, text: formatPlay(removeCuts(structure, cutIds)) };
}

function formatStruckPlay({ title, structure, cutIds }: StoredPlay) {
  return {
    fileName: `${title} (avec les coupes).md`,
    text: formatPlay(strikeCuts(structure, cutIds)),
  };
}

function formError(title: string, error: string): Reply {
  return { status: 400, html: renderCreationPage({ title, error }) };
}

// Returns undefined once the body is larger than any play.
async function readBody(request: IncomingMessage): Promise<Buffer | undefined> {
  const chunks: Buffer[] = [];
  let byteCount = 0;
  for await (const chunk of request) {
    if (!Buffer.isBuffer(chunk)) {
      throw new Error('A request body chunk is not a Buffer.');
    }
    byteCount += chunk.length;
    if (byteCount > MAX_BODY_BYTES) {
      return undefined;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

// Returns undefined when the body is not a form.
async function parseForm(body: Buffer, contentType = ''): Promise<FormData | undefined> {
  try {
    return await new Response(new Uint8Array(body), {
      headers: { 'Content-Type': contentType },
    }).formData();
  } catch (error) {
    if (error instanceof TypeError) {
      return undefined;
    }
    throw error;
  }
}

// A play.md written on Windows ends its lines with "\r\n".
function withUnixLineEnds(text: string): string {
  return text.replace(/\r\n?/g, '\n');
}

function sendReply(response: ServerResponse, reply: Reply): void {
  if ('location' in reply) {
    response.writeHead(reply.status, { ...SECURITY_HEADERS, Location: reply.location });
    response.end();
  } else if ('fileName' in reply) {
    response.writeHead(reply.status, {
      ...SECURITY_HEADERS,
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Disposition': `attachment; filename="play.md"; filename*=UTF-8''${encodeURIComponent(reply.fileName)}`,
    });
    response.end(reply.text);
  } else {
    const contentType = 'text/html; charset=utf-8';
    response.writeHead(reply.status, { ...SECURITY_HEADERS, 'Content-Type': contentType });
    response.end(reply.html);
  }
}
