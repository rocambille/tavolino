// What every route shares: the request it answers, the reply it gives, and how
// both travel over HTTP.

import type { IncomingMessage, ServerResponse } from 'node:http';
import type { DatabaseSync } from 'node:sqlite';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { dayOf, savePlayOpening } from '../adapters/dormant-plays.ts';
import type { PhotoReader } from '../adapters/photo-reader.ts';
import type { LinkKind } from './html.ts';
import type { LiveUpdates } from './live-updates.ts';
import { renderMessagePage, renderUnknownLinkPage } from './pages.ts';

export type App = {
  database: DatabaseSync;
  publicUrl: string;
  photoReader: PhotoReader;
  liveUpdates: LiveUpdates;
};

// The answer to a page that follows its play's changes: the stream stays open.
export type ChangeStream = { followedPlayId: number; linkKind: LinkKind };

// The id is the passage, member, photo or note an address names.
export type Route = {
  app: App;
  secret: string;
  id: number;
  request: IncomingMessage;
};

export type Reply = (
  | { status: number; html: string }
  | { status: 200; jpeg: Uint8Array }
  // 303 turns a POST into a GET, so reloading the page sends nothing again.
  | { status: 303; location: string }
) & { cookie?: string; allow?: string };

// The longest book converted so far gives a play.md of about 130 kB.
const MAX_BODY_BYTES = 2_000_000;
// Phones send photos of 3 to 8 MB. The page shrinks them before sending them
// one by one; without its script, a few go at once.
export const MAX_PHOTOS_BODY_BYTES = 60_000_000;
const MIN_COMPRESSED_BYTES = 1024;
// Quality 5 compresses a whole play in a few milliseconds, close to the
// best size; the highest quality takes a hundred times longer.
const BROTLI_QUALITY = 5;
// In order of preference.
const COMPRESSIONS = ['br', 'gzip'] as const;
// Chrome keeps a cookie 400 days at most.
export const MEMBER_COOKIE_DAYS = 400;
const MEMBER_COOKIE_SECONDS = MEMBER_COOKIE_DAYS * 24 * 60 * 60;

export const NOT_FOUND: Reply = { status: 404, html: renderUnknownLinkPage() };

// A form the page could not have sent, or sent from a page that was out of
// date, such as a casting row for a scene cut since.
export const BAD_FORM: Reply = {
  status: 400,
  html: renderMessagePage(
    'Ce formulaire n’a pas pu être enregistré. Rechargez la page, puis réessayez.',
  ),
};

// Links stay out of other sites (no referrer) and out of search engines. The
// app's own pages may use the camera, for photos of a book; nothing may use
// the microphone or the location.
export const SECURITY_HEADERS = {
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  'Permissions-Policy': 'camera=(self), microphone=(), geolocation=()',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'no-store',
};

// The pages people open a play by keep it awake: a year without them, its
// troupe is erased. Keeping the day is the one thing a GET writes; a link
// preview counts too, since sharing the link is using the play.
export function keepAwake(app: App, playId: number): void {
  savePlayOpening(app.database, playId, dayOf(Date.now()));
}

export function redirect(location: string, cookie?: string): Reply {
  return cookie === undefined ? { status: 303, location } : { status: 303, location, cookie };
}

// Returns undefined once the body is larger than any play, or than maxBytes.
export async function readBody(
  request: IncomingMessage,
  maxBytes = MAX_BODY_BYTES,
): Promise<Buffer | undefined> {
  const chunks: Buffer[] = [];
  let byteCount = 0;
  for await (const chunk of request) {
    if (!Buffer.isBuffer(chunk)) {
      throw new Error('A request body chunk is not a Buffer.');
    }
    byteCount += chunk.length;
    if (byteCount > maxBytes) {
      return undefined;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

// Returns undefined when the body is not a form.
export async function parseForm(body: Buffer, contentType = ''): Promise<FormData | undefined> {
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

// Returns undefined when the body is too large or not a form.
export async function readForm(request: IncomingMessage): Promise<FormData | undefined> {
  const body = await readBody(request);
  return body && parseForm(body, request.headers['content-type']);
}

export function textFieldOf(form: FormData | undefined, name: string): string | undefined {
  const value = form?.get(name);
  return typeof value === 'string' ? value : undefined;
}

// A device remembers which member it belongs to, one cookie per play, kept out
// of scripts' reach and of requests from other sites (decision 0004).
export function memberCookieOf(app: App, playId: number, memberSecret: string): string {
  const secure = isServedOverHttps(app) ? '; Secure' : '';
  return `${memberCookieName(playId)}=${memberSecret}; Path=/; Max-Age=${MEMBER_COOKIE_SECONDS}; HttpOnly; SameSite=Lax${secure}`;
}

const HTTPS_ONLY_SECONDS = 365 * 24 * 60 * 60;

// A browser that saw it opens the app only over HTTPS for a year (RFC 6797).
// Only an answer over HTTPS may say so: the app itself speaks HTTP, behind
// whatever serves PUBLIC_URL. Set before the answer, it goes with every one:
// pages, files, streams of changes and errors.
export function askForHttpsOnly(app: App, response: ServerResponse): void {
  if (isServedOverHttps(app)) {
    response.setHeader('Strict-Transport-Security', `max-age=${HTTPS_ONLY_SECONDS}`);
  }
}

function isServedOverHttps(app: App): boolean {
  return app.publicUrl.startsWith('https:');
}

export function memberSecretOf(request: IncomingMessage, playId: number): string | undefined {
  const cookies = request.headers.cookie?.split(';') ?? [];
  for (const cookie of cookies) {
    const [name = '', value] = cookie.trim().split('=');
    if (name === memberCookieName(playId)) {
      return value;
    }
  }
  return undefined;
}

export function sendReply(request: IncomingMessage, response: ServerResponse, reply: Reply): void {
  const headers = {
    ...SECURITY_HEADERS,
    ...(reply.cookie === undefined ? {} : { 'Set-Cookie': reply.cookie }),
    ...(reply.allow === undefined ? {} : { Allow: reply.allow }),
  };
  if ('location' in reply) {
    response.writeHead(reply.status, { ...headers, Location: reply.location });
    response.end();
  } else if ('jpeg' in reply) {
    // A JPEG is compressed already.
    response.writeHead(reply.status, { ...headers, 'Content-Type': 'image/jpeg' });
    response.end(reply.jpeg);
  } else {
    sendText(request, response, {
      status: reply.status,
      headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' },
      text: reply.html,
    });
  }
}

// The page of a whole play weighs a few hundred kB, mostly markup repeated
// for each speech: compressed, it weighs about ten times less. Browsers ask
// for Brotli over HTTPS only, and for gzip everywhere.
export function sendText(
  request: IncomingMessage,
  response: ServerResponse,
  {
    status,
    headers,
    text,
  }: { status: number; headers: Record<string, string>; text: string | Buffer },
): void {
  const encoding = encodingFor(request.headers['accept-encoding'], Buffer.byteLength(text));
  const compressedHeaders = { ...headers, Vary: 'Accept-Encoding' };
  if (encoding === 'br') {
    const body = brotliCompressSync(text, {
      params: { [constants.BROTLI_PARAM_QUALITY]: BROTLI_QUALITY },
    });
    response.writeHead(status, { ...compressedHeaders, 'Content-Encoding': 'br' });
    response.end(body);
  } else if (encoding === 'gzip') {
    response.writeHead(status, { ...compressedHeaders, 'Content-Encoding': 'gzip' });
    response.end(gzipSync(text));
  } else {
    response.writeHead(status, compressedHeaders);
    response.end(text);
  }
}

// Small texts are sent as they are: compressing them saves almost nothing.
function encodingFor(
  acceptEncoding: string | undefined,
  byteCount: number,
): 'br' | 'gzip' | undefined {
  if (byteCount < MIN_COMPRESSED_BYTES) {
    return undefined;
  }
  // "gzip, deflate, br", or "br;q=1.0, gzip;q=0.8": an encoding with q=0 is
  // refused.
  const accepted = (acceptEncoding ?? '')
    .split(',')
    .map((entry) => entry.trim().split(/\s*;\s*/))
    .filter(([, quality]) => quality === undefined || Number(quality.replace('q=', '')) > 0)
    .map(([encoding]) => encoding);
  return COMPRESSIONS.find((encoding) => accepted.includes(encoding));
}

function memberCookieName(playId: number): string {
  return `membre-${playId}`;
}
