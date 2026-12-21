// What every route shares: the request it answers, the reply it gives, and how
// both travel over HTTP.

import type { IncomingMessage, ServerResponse } from 'node:http';
import type { DatabaseSync } from 'node:sqlite';
import type { PhotoReader } from '../adapters/photo-reader.ts';
import { renderMessagePage } from './pages.ts';

export type App = { database: DatabaseSync; publicUrl: string; photoReader: PhotoReader };

// The id is the scene, block or member an action is about.
export type Route = {
  app: App;
  secret: string;
  action: string;
  id: number;
  request: IncomingMessage;
};

export type Reply = (
  | { status: number; html: string }
  | { status: 200; jpeg: Uint8Array }
  // 303 turns a POST into a GET, so reloading the page sends nothing again.
  | { status: 303; location: string }
) & { cookie?: string };

// The longest book converted so far gives a play.md of about 130 kB.
const MAX_BODY_BYTES = 2_000_000;
// Phones send photos of 3 to 8 MB. The page shrinks them before sending them
// one by one; without its script, a few go at once.
export const MAX_PHOTOS_BODY_BYTES = 60_000_000;
// Chrome keeps a cookie 400 days at most.
const MEMBER_COOKIE_SECONDS = 400 * 24 * 60 * 60;

export const NOT_FOUND: Reply = {
  status: 404,
  html: renderMessagePage(
    'Ce lien ne fonctionne pas, ou plus. Demandez le bon lien à votre professeur.',
  ),
};

// Links stay out of other sites (no referrer) and out of search engines.
export const SECURITY_HEADERS = {
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'no-store',
};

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
  const secure = app.publicUrl.startsWith('https:') ? '; Secure' : '';
  return `${memberCookieName(playId)}=${memberSecret}; Path=/; Max-Age=${MEMBER_COOKIE_SECONDS}; HttpOnly; SameSite=Lax${secure}`;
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

export function sendReply(response: ServerResponse, reply: Reply): void {
  const headers = {
    ...SECURITY_HEADERS,
    ...(reply.cookie === undefined ? {} : { 'Set-Cookie': reply.cookie }),
  };
  if ('location' in reply) {
    response.writeHead(reply.status, { ...headers, Location: reply.location });
    response.end();
  } else if ('jpeg' in reply) {
    response.writeHead(reply.status, { ...headers, 'Content-Type': 'image/jpeg' });
    response.end(reply.jpeg);
  } else {
    response.writeHead(reply.status, { ...headers, 'Content-Type': 'text/html; charset=utf-8' });
    response.end(reply.html);
  }
}

function memberCookieName(playId: number): string {
  return `membre-${playId}`;
}
