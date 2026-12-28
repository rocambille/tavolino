// The HTML every page shares, and the escaping that keeps texts from being
// read as HTML.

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

// The button opens the phone's share menu; where there is none, the page's
// script gives it the copy label, which says what it does there.
export function renderLink(link: string, shareLabel: string, copyLabel: string): string {
  return `<input class="link-text" value="${escapeHtml(link)}" readonly aria-label="Lien">
  <button data-share="${escapeHtml(link)}" data-copy-label="${escapeHtml(copyLabel)}">${escapeHtml(shareLabel)}</button>`;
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

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character] ?? character);
}
