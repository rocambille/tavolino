// Answers the web app's requests. The secret in a link is the only access
// check (decision 0001). GET never changes anything, because WhatsApp opens
// links to show a preview.

import { readFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { DatabaseSync } from 'node:sqlite';
import { isCreationSecret } from '../adapters/creation-links.ts';
import {
  createPlay,
  findPlayByTeacherSecret,
  findPlayByTroupeSecret,
  replaceTeacherSecret,
  replaceTroupeSecret,
} from '../adapters/play-store.ts';
import { parsePlay } from '../core/play-structure.ts';
import {
  renderCreationPage,
  renderMessagePage,
  renderTeacherPage,
  renderTroupePage,
} from './pages.ts';

export type App = { database: DatabaseSync; publicUrl: string };

type Route = { app: App; secret: string; request: IncomingMessage };
// 303 turns a POST into a GET, so reloading the page sends nothing again.
type Reply = { status: number; html: string } | { status: 303; location: string };

const CREATION_PATH = '/creer';
const TEACHER_PATH = '/professeur';
const TROUPE_PATH = '/troupe';
const ROUTE = /^(\/[a-z]+)\/([\w-]+)(\/[a-z-]+)?$/;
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
    const [, space, secret = '', action = ''] = ROUTE.exec(pathname) ?? [];
    const route = { app, secret, request };
    sendReply(
      response,
      await replyTo(`${isRead ? 'GET' : request.method} ${space}${action}`, route),
    );
  }
}

async function replyTo(routeName: string, route: Route): Promise<Reply> {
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
    case `GET ${TROUPE_PATH}`:
      return showTroupePage(route);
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
  const structure = parsePlay(withUnixLineEnds(await playFile.text()));
  if (structure.acts.length === 0) {
    return formError(title, 'Ce fichier ne contient pas de pièce.');
  }
  const { teacherSecret } = createPlay(app.database, { title, structure });
  return { status: 303, location: `${TEACHER_PATH}/${teacherSecret}` };
}

function showTeacherPage({ app, secret }: Route): Reply {
  const play = findPlayByTeacherSecret(app.database, secret);
  if (play === undefined) {
    return NOT_FOUND;
  }
  const html = renderTeacherPage({
    title: play.title,
    structure: play.structure,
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
  return { status: 200, html: renderTroupePage(play) };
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
  } else {
    const contentType = 'text/html; charset=utf-8';
    response.writeHead(reply.status, { ...SECURITY_HEADERS, 'Content-Type': contentType });
    response.end(reply.html);
  }
}
