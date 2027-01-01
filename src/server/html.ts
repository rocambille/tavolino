// The HTML every page shares, and the escaping that keeps texts from being
// read as HTML.

import { encodeQrCode } from '../core/qr-code.ts';
import { PRIVACY_PATH } from './paths.ts';

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

// Every page leads back to the list of plays from its header, without asking
// for attention: a "T", which screen readers name in full.
export const HOME_LINK = '<a class="home-link" href="/" aria-label="Tavolino : vos pièces">T</a>';

// A page with a header of its own, such as the one holding the list of
// scenes, puts it before its main content, with a link to skip it that shows
// on keyboard focus. Other pages get a header with the way back only. Every
// page ends with a link to what is kept about people.
export function renderLayout(title: string, body: string, header = ''): string {
  const headerHtml =
    header === ''
      ? `<header class="page-header">${HOME_LINK}</header>
`
      : `<a class="skip-link" href="#main">Aller au contenu</a>
${header}
`;
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${escapeHtml(title)}</title>
<link rel="stylesheet" href="/app.css">
<script src="/app.js" defer></script>
</head>
<body>
${headerHtml}<main id="main">
${body}
</main>
<footer class="page-footer"><a href="${PRIVACY_PATH}">Confidentialité</a></footer>
</body>
</html>
`;
}

// Which link opened a play page, for the home page's list of plays (kept by
// the page's script on the device, never sent to the server).
export type LinkKind = 'teacherLink' | 'troupeLink';

export type OpenedLink = { playId: number; title: string; kind: LinkKind };

export function renderOpenedLinkMark({ playId, title, kind }: OpenedLink): string {
  return `<span hidden data-opened-link="${kind}" data-play-id="${playId}" data-title="${escapeHtml(title)}"></span>`;
}

// A link to give, and what to do with it, by message or by QR code. Its kind
// tells its tabs apart from another link's on the same page.
export type ShareableLink = {
  kind: LinkKind | 'personalLink';
  link: string;
  shareLabel: string;
  copyLabel: string;
  byMessage: string;
  byQrCode: string;
};

// Two tabs, made of radio buttons so that they work without the page's
// script (decision 0011). By message first: the QR code opens the link on a
// phone from another screen, and is shown only when asked for, out of sight
// of a shoulder or a photo of the screen. The share button opens the phone's
// share menu; where there is none, the page's script gives it the copy label,
// which says what it does there.
export function renderLink({
  kind,
  link,
  shareLabel,
  copyLabel,
  byMessage,
  byQrCode,
}: ShareableLink): string {
  const byMessageText = byMessage === '' ? '' : `<p>${escapeHtml(byMessage)}</p>\n        `;
  return `<fieldset class="link-ways">
    <legend class="visually-hidden">Donner le lien</legend>
    <div class="link-tabs">
      <input class="visually-hidden" type="radio" name="way-${kind}" id="way-${kind}-message" value="message" checked><label for="way-${kind}-message">Par message</label>
      <input class="visually-hidden" type="radio" name="way-${kind}" id="way-${kind}-qr-code" value="qr-code"><label for="way-${kind}-qr-code">Par QR code</label>
      <div class="link-way by-message">
        ${byMessageText}<input class="link-text" value="${escapeHtml(link)}" readonly aria-label="Lien">
        <button data-share="${escapeHtml(link)}" data-copy-label="${escapeHtml(copyLabel)}">${escapeHtml(shareLabel)}</button>
      </div>
      <div class="link-way by-qr-code">
        <p>${escapeHtml(byQrCode)}</p>
        ${renderQrCode(link)}
      </div>
    </div>
  </fieldset>`;
}

// Scanners need a light margin of 4 modules around the code. Black on white
// whatever the page's colors: many scanners read nothing else.
const QR_CODE_MARGIN = 4;

export function renderQrCode(text: string): string {
  const code = encodeQrCode(text);
  const size = code.length + 2 * QR_CODE_MARGIN;
  const darkRuns = code.flatMap((row, rowIndex) => darkRunsOf(row, rowIndex + QR_CODE_MARGIN));
  return `<svg class="qr-code-image" viewBox="0 0 ${size} ${size}" role="img" aria-label="QR code du lien" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path fill="#000" d="${darkRuns.join('')}"/></svg>`;
}

// Each run of dark modules in a row, as a rectangle one module high.
function darkRunsOf(row: boolean[], y: number): string[] {
  const runs: string[] = [];
  let start = -1;
  row.forEach((dark, column) => {
    if (dark && start === -1) {
      start = column;
    }
    if (start !== -1 && (!dark || column === row.length - 1)) {
      const end = dark ? column + 1 : column;
      runs.push(`M${start + QR_CODE_MARGIN} ${y}h${end - start}v1h-${end - start}z`);
      start = -1;
    }
  });
  return runs;
}

const FORM_ERROR_ID = 'form-error';

// The message is tied to the field it is about.
export function renderFormError(error: string | undefined): string {
  return error === undefined
    ? ''
    : `<p class="error" id="${FORM_ERROR_ID}" role="alert">${escapeHtml(error)}</p>`;
}

export function invalidFieldAttributes(error: string | undefined): string {
  return error === undefined ? '' : ` aria-invalid="true" aria-describedby="${FORM_ERROR_ID}"`;
}

// A field with a hint of its own: screen readers hear the error first, then
// the hint.
export function hintedFieldAttributes(error: string | undefined, hintId: string): string {
  return error === undefined
    ? ` aria-describedby="${hintId}"`
    : ` aria-invalid="true" aria-describedby="${FORM_ERROR_ID} ${hintId}"`;
}

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character] ?? character);
}
