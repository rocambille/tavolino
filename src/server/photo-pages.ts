// The teacher's pages for a play read from photos: sending the photos,
// following their reading, and proofreading each page next to its photo.
// Pure functions, like the other pages.

import type { StoredPhoto } from '../adapters/photo-store.ts';
import type { PageGap } from '../core/page-order.ts';
import type { PageKind } from '../core/page-transcription.ts';
import { escapeHtml, renderLayout, renderOpenedLinkMark } from './html.ts';
import { renderPlayDeletion, renderTeacherLinkSection } from './pages.ts';
import { DELETION, IMAGE, PAGE, PHOTOS, PHOTOS_ANCHOR, PUBLICATION, READINGS } from './paths.ts';

export const MAX_PAGE_TEXT_LENGTH = 20_000;

const PAGE_KIND_LABELS: Record<PageKind, string> = {
  play: 'Texte de la pièce',
  frontMatter: 'Pages liminaires (titre, personnages, note de l’auteur)',
  other: 'Autre chose (page ignorée)',
};

// The play has no text yet: the teacher sends the photos, then proofreads
// them. Photos come in page order.
export function renderPreparationPage({
  reachedReadingLimit,
  playId,
  title,
  photos,
  pageGaps,
  teacherPath,
  teacherLink,
}: {
  // The reading limit, while it is reached.
  reachedReadingLimit: number | undefined;
  playId: number;
  title: string;
  photos: StoredPhoto[];
  pageGaps: PageGap[];
  teacherPath: string;
  teacherLink: string;
}): string {
  const path = escapeHtml(teacherPath);
  return renderLayout(
    `Photos · ${title}`,
    `${renderOpenedLinkMark({ playId, title, kind: 'teacherLink' })}
<h1>${escapeHtml(title)}</h1>
${renderTeacherLinkSection(teacherPath, teacherLink)}
<section id="${PHOTOS_ANCHOR}">
<h2>Les photos du livre</h2>
<p>Envoyez les photos de toutes les pages, de la couverture à la dernière page.
Chaque photo est lue en une minute environ : vous pouvez fermer cette page et
revenir plus tard.</p>
${renderPhotoForm({ action: `${path}/${PHOTOS}`, isMultiple: true, label: 'Envoyer les photos' })}
${renderReadingProgress(photos, teacherPath, reachedReadingLimit)}
${renderPageGaps(pageGaps)}
${renderPhotoList(photos, teacherPath)}
${renderPublishing(photos, teacherPath)}
</section>
${renderPlayDeletion(teacherPath)}`,
  );
}

// One photo and the page read from it. Until the play is published, the
// teacher corrects the page, replaces the photo or removes it.
export function renderPhotoPage({
  title,
  photos,
  photoId,
  teacherPath,
  canProofread,
  message,
}: {
  title: string;
  photos: StoredPhoto[];
  photoId: number;
  teacherPath: string;
  canProofread: boolean;
  message?: string;
}): string {
  const position = photos.findIndex((photo) => photo.id === photoId);
  const photo = photos[position];
  if (photo === undefined) {
    throw new Error(`The photo ${photoId} is not one of the photos shown.`);
  }
  const path = escapeHtml(teacherPath);
  const navigation = (label: string) => renderPhotoNavigation(photos, position, teacherPath, label);
  return renderLayout(
    `${pageLabelOf(photo)} · ${title}`,
    `<p><a href="${path}#${PHOTOS_ANCHOR}">← Toutes les photos</a></p>
<h1>${escapeHtml(pageLabelOf(photo))}</h1>
<p>Photo ${position + 1} sur ${photos.length} · ${escapeHtml(photo.name)}</p>
${navigation('Photos voisines')}
${message === undefined ? '' : `<p class="message" role="status">${escapeHtml(message)}</p>`}
<img class="photo" src="${path}/${PHOTOS}/${photo.id}/${IMAGE}" alt="La photo de cette page">
${renderReadPage(photo, teacherPath, canProofread)}
${canProofread ? renderPhotoChanges(photo, teacherPath) : ''}
${navigation('Photos voisines, bas de page')}`,
  );
}

// With the page's script, photos are made smaller and sent one at a time;
// the status line follows the sending.
function renderPhotoForm({
  action,
  isMultiple,
  label,
}: {
  action: string;
  isMultiple: boolean;
  label: string;
}): string {
  return `<form method="post" action="${action}" enctype="multipart/form-data" data-photos>
  <label>${isMultiple ? 'Photos' : 'Nouvelle photo'}
    <input name="photos" type="file" accept="image/*"${isMultiple ? ' multiple' : ''} required>
  </label>
  <button>${label}</button>
  <p class="upload-status" role="status"></p>
</form>`;
}

export function readingLimitMessage(readingLimit: number): string {
  return `Tavolino a lu ${readingLimit} photos ces dernières 24\u00a0heures, pour toutes les pièces : c’est sa limite. Relancez la lecture demain.`;
}

function renderReadingProgress(
  photos: StoredPhoto[],
  teacherPath: string,
  reachedReadingLimit: number | undefined,
): string {
  if (photos.length === 0) {
    return '';
  }
  const path = escapeHtml(teacherPath);
  const readCount = photos.filter((photo) => photo.page !== undefined).length;
  const failedCount = photos.filter((photo) => photo.page === undefined && photo.hasFailed).length;
  const waitingCount = photos.length - readCount - failedCount;
  const counts = [
    `${countOf(photos.length, 'photo')} : ${countOf(readCount, 'lue', 'lues')}`,
    waitingCount > 0 ? `${waitingCount} en attente` : '',
    failedCount > 0 ? `${failedCount} en échec` : '',
  ].filter((count) => count !== '');
  const refresh =
    waitingCount > 0
      ? ` <a href="${path}#${PHOTOS_ANCHOR}">Actualiser</a> pour suivre la lecture.`
      : '';
  const retry = renderRetry(path, failedCount, reachedReadingLimit);
  return `<p class="progress">${counts.join(', ')}.${refresh}</p>\n${retry}`;
}

// Past the reading limit, starting the readings again would fail them at
// once: the page says when to come back instead.
function renderRetry(
  escapedTeacherPath: string,
  failedCount: number,
  reachedReadingLimit: number | undefined,
): string {
  if (failedCount === 0) {
    return '';
  }
  if (reachedReadingLimit !== undefined) {
    return `<p class="hint">${escapeHtml(readingLimitMessage(reachedReadingLimit))}</p>`;
  }
  return `<form method="post" action="${escapedTeacherPath}/${READINGS}">
  <button class="secondary">Relancer la lecture des photos en échec</button>
</form>`;
}

// Gaps are shown once every photo is read: before, they are only photos
// still waiting.
function renderPageGaps(pageGaps: PageGap[]): string {
  if (pageGaps.length === 0) {
    return '';
  }
  return `<ul class="warnings">${pageGaps.map((gap) => `<li>${escapeHtml(describePageGap(gap))}</li>`).join('')}</ul>`;
}

function describePageGap({
  firstPageNumber,
  lastPageNumber,
  unnumberedPhotoNames,
}: PageGap): string {
  const pages =
    firstPageNumber === lastPageNumber
      ? `Page ${firstPageNumber} : `
      : `Pages ${firstPageNumber} à ${lastPageNumber} : `;
  const photoCount = unnumberedPhotoNames.length;
  if (photoCount === 0) {
    return `${pages}aucune photo. Si elles ne sont pas blanches, envoyez leur photo.`;
  }
  return `${pages}${countOf(photoCount, 'photo')} sans numéro de page. Vérifiez qu’il n’en manque pas.`;
}

function renderPhotoList(photos: StoredPhoto[], teacherPath: string): string {
  if (photos.length === 0) {
    return '';
  }
  const items = photos.map(
    (photo) =>
      `<li><a href="${escapeHtml(teacherPath)}/${PHOTOS}/${photo.id}">${escapeHtml(pageLabelOf(photo))}</a> ${escapeHtml(photoStateOf(photo))}</li>`,
  );
  return `<ol class="photos">\n${items.join('\n')}\n</ol>`;
}

function renderPublishing(photos: StoredPhoto[], teacherPath: string): string {
  if (photos.length === 0) {
    return '';
  }
  if (photos.some((photo) => photo.page === undefined)) {
    return '<p>Quand toutes les photos seront lues, relisez chaque page à côté de sa photo, puis publiez la pièce.</p>';
  }
  return `<p>Relisez chaque page à côté de sa photo, et corrigez ce qui a été mal lu.
La troupe pourra lire la pièce une fois publiée.</p>
<form method="post" action="${escapeHtml(teacherPath)}/${PUBLICATION}"
  data-confirm="Une fois la pièce publiée, les photos ne pourront plus être remplacées ni les pages corrigées une à une. Publier la pièce ?">
  <button>Le texte est relu : publier la pièce</button>
</form>`;
}

function renderPhotoNavigation(
  photos: StoredPhoto[],
  position: number,
  teacherPath: string,
  label: string,
): string {
  const linkTo = (photo: StoredPhoto | undefined, label: string) =>
    photo === undefined
      ? `<span>${label}</span>`
      : `<a href="${escapeHtml(teacherPath)}/${PHOTOS}/${photo.id}">${label}</a>`;
  return `<nav class="photo-navigation" aria-label="${label}">${linkTo(photos[position - 1], '← Précédente')}${linkTo(photos[position + 1], 'Suivante →')}</nav>`;
}

function renderReadPage(photo: StoredPhoto, teacherPath: string, canProofread: boolean): string {
  const { page } = photo;
  if (page === undefined) {
    return photo.hasFailed
      ? '<p class="error">La lecture de cette photo a échoué. Remplacez-la, ou relancez la lecture depuis la liste des photos.</p>'
      : `<p>Cette photo n’est pas encore lue. <a href="${escapeHtml(teacherPath)}/${PHOTOS}/${photo.id}">Actualiser</a></p>`;
  }
  const notes =
    page.proofreadingNotes.length === 0
      ? ''
      : `<h2>À vérifier</h2>
<ul class="warnings">${page.proofreadingNotes.map((note) => `<li>${escapeHtml(note)}</li>`).join('')}</ul>`;
  if (!canProofread) {
    return `${notes}
<h2>Le texte lu</h2>
<textarea readonly rows="20" aria-label="Le texte lu">${escapeHtml(page.text)}</textarea>`;
  }
  const kindOptions = Object.entries(PAGE_KIND_LABELS).map(
    ([kind, label]) =>
      `<option value="${kind}"${kind === page.kind ? ' selected' : ''}>${escapeHtml(label)}</option>`,
  );
  return `${notes}
<h2>Le texte lu</h2>
<form method="post" action="${escapeHtml(teacherPath)}/${PHOTOS}/${photo.id}/${PAGE}">
  <label>Numéro imprimé sur la page (vide s’il n’y en a pas)
    <input name="pageNumber" inputmode="numeric" pattern="[0-9]*" value="${page.pageNumber ?? ''}">
  </label>
  <label>Contenu
    <select name="kind">${kindOptions.join('')}</select>
  </label>
  <label>Texte
    <textarea name="text" rows="20" maxlength="${MAX_PAGE_TEXT_LENGTH}">${escapeHtml(page.text)}</textarea>
  </label>
  <p class="hint">Un acte commence par «&nbsp;#&nbsp;», une scène par «&nbsp;##&nbsp;». Le nom du
  personnage, précédé de «&nbsp;@&nbsp;», est seul sur sa ligne avant sa réplique. Les
  didascalies sont entre parenthèses.</p>
  <button>Enregistrer la page</button>
</form>`;
}

function renderPhotoChanges(photo: StoredPhoto, teacherPath: string): string {
  const path = escapeHtml(teacherPath);
  return `<h2>Une mauvaise photo ?</h2>
${renderPhotoForm({ action: `${path}/${PHOTOS}/${photo.id}`, isMultiple: false, label: 'Remplacer la photo' })}
<form method="post" action="${path}/${PHOTOS}/${photo.id}/${DELETION}"
  data-confirm="La photo et le texte lu seront retirés. Continuer ?">
  <button class="secondary">Retirer cette photo</button>
</form>`;
}

function pageLabelOf({ page }: StoredPhoto): string {
  if (page === undefined) {
    return 'Page pas encore lue';
  }
  if (page.kind === 'other') {
    return page.pageNumber === null ? 'Page ignorée' : `Page ${page.pageNumber} (ignorée)`;
  }
  if (page.pageNumber === null) {
    return page.kind === 'frontMatter' ? 'Page liminaire' : 'Page sans numéro';
  }
  return `Page ${page.pageNumber}`;
}

function photoStateOf({ page, hasFailed }: StoredPhoto): string {
  if (page === undefined) {
    return hasFailed ? '· ⚠ lecture échouée' : '· en attente de lecture';
  }
  const noteCount = page.proofreadingNotes.length;
  return noteCount === 0 ? '' : `· ⚠ ${countOf(noteCount, 'point', 'points')} à vérifier`;
}

function countOf(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count > 1 ? plural : singular}`;
}
