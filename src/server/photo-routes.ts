// What the teacher does with the photos of the book: send them, follow their
// reading, proofread each page next to its photo, then publish the play.
// Until it is published, a play has no text and the troupe cannot read it.

import type { IncomingMessage } from 'node:http';
import { isReadingLimitReached, READING_LIMIT } from '../adapters/photo-reader.ts';
import {
  addPhoto,
  correctPage,
  deletePhotos,
  photoBytesOf,
  photosOf,
  receivedPhotoCountOf,
  removePhoto,
  replacePhoto,
  retryFailedReadings,
} from '../adapters/photo-store.ts';
import type { StoredPlay } from '../adapters/play-store.ts';
import { findPlayByTeacherSecret, saveStructure } from '../adapters/play-store.ts';
import { assemblePlay } from '../core/conversion.ts';
import { withoutJpegMetadata } from '../core/jpeg.ts';
import { findPageGaps, orderPhotosByPage } from '../core/page-order.ts';
import type { TranscribedPage } from '../core/page-transcription.ts';
import { isPageKind } from '../core/page-transcription.ts';
import { orderPhotos } from '../core/photo-order.ts';
import type { PlayStructure } from '../core/play-structure.ts';
import { parsePlay } from '../core/play-structure.ts';
import type { App, Reply, Route } from './http.ts';
import {
  BAD_FORM,
  MAX_PHOTOS_BODY_BYTES,
  NOT_FOUND,
  parseForm,
  readBody,
  readForm,
  redirect,
  textFieldOf,
} from './http.ts';
import { renderMessagePage } from './pages.ts';
import { PHOTOS, PHOTOS_ANCHOR, SAVED_PARAMETER, TEACHER_PATH } from './paths.ts';
import {
  MAX_PAGE_TEXT_LENGTH,
  readingLimitMessage,
  renderPhotoPage,
  renderPreparationPage,
} from './photo-pages.ts';

// The model takes images up to 5 MB, encoded in base64.
const MAX_PHOTO_BYTES = 3_750_000;
const MAX_PHOTO_NAME_LENGTH = 200;
// Each photo received may cost a reading, replacements included, and
// deleting photos makes no room. The first book converted had 69.
const MAX_PHOTOS_PER_PLAY = 150;
const PHOTO_LIMIT_REACHED = messageReply(
  409,
  `Une pièce reçoit au plus ${MAX_PHOTOS_PER_PLAY} photos, remplacements compris, et celle-ci les a reçues. Corrigez plutôt à la main les pages mal lues.`,
);
const PUBLISHED = messageReply(409, 'La pièce est publiée : ses photos ne changent plus.');

type SentPhoto = { name: string; bytes: Uint8Array };

export function isInPreparation(structure: PlayStructure): boolean {
  return structure.acts.length === 0;
}

export function renderPreparation(app: App, play: StoredPlay, teacherSecret: string): string {
  const photos = orderPhotosByPage(photosOf(app.database, play.id));
  const readPages = photos.flatMap(({ name, page }) =>
    page === undefined ? [] : [{ ...page, photoName: name }],
  );
  const isAllRead = readPages.length === photos.length;
  return renderPreparationPage({
    reachedReadingLimit: isReadingLimitReached(app.database, Date.now())
      ? READING_LIMIT
      : undefined,
    playId: play.id,
    title: play.title,
    photos,
    pageGaps: isAllRead ? findPageGaps(readPages) : [],
    teacherPath: `${TEACHER_PATH}/${teacherSecret}`,
    teacherLink: `${app.publicUrl}${TEACHER_PATH}/${teacherSecret}`,
  });
}

// The ids of the photos in page order, for the teacher's page.
export function photoIdsOf(app: App, play: StoredPlay): number[] {
  return orderPhotosByPage(photosOf(app.database, play.id)).map(({ id }) => id);
}

export async function addPhotosFromForm({ app, secret, request }: Route): Promise<Reply> {
  const play = playInPreparation(app, secret);
  if ('status' in play) {
    return play;
  }
  const sentPhotos = await readSentPhotos(request);
  if (!Array.isArray(sentPhotos)) {
    return sentPhotos;
  }
  if (receivedPhotoCountOf(app.database, play.id) + sentPhotos.length > MAX_PHOTOS_PER_PLAY) {
    return PHOTO_LIMIT_REACHED;
  }
  for (const sentPhoto of sentPhotos) {
    addPhoto(app.database, play.id, sentPhoto);
  }
  void app.photoReader.wake();
  return redirect(`${TEACHER_PATH}/${secret}#${PHOTOS_ANCHOR}`);
}

export function showPhotoPage({ app, secret, id, request }: Route): Reply {
  const play = findPlayByTeacherSecret(app.database, secret);
  const photos = play && orderPhotosByPage(photosOf(app.database, play.id));
  if (play === undefined || photos === undefined || !photos.some((photo) => photo.id === id)) {
    return NOT_FOUND;
  }
  const html = renderPhotoPage({
    title: play.title,
    photos,
    photoId: id,
    teacherPath: `${TEACHER_PATH}/${secret}`,
    canProofread: isInPreparation(play.structure),
    ...(isAfterSaving(request) ? { message: 'La page est enregistrée.' } : {}),
  });
  return { status: 200, html };
}

export function showPhotoImage({ app, secret, id }: Route): Reply {
  const play = findPlayByTeacherSecret(app.database, secret);
  const jpeg = play && photoBytesOf(app.database, play.id, id);
  return jpeg === undefined ? NOT_FOUND : { status: 200, jpeg };
}

// The page keeps what the teacher cannot see in the form: whether it starts
// mid-paragraph, and the notes of the reading.
export async function correctPageFromForm({ app, secret, id, request }: Route): Promise<Reply> {
  const play = playInPreparation(app, secret);
  if ('status' in play) {
    return play;
  }
  const readPage = photosOf(app.database, play.id).find((photo) => photo.id === id)?.page;
  if (readPage === undefined) {
    return NOT_FOUND;
  }
  const form = await readForm(request);
  const correctedPage = form && correctedPageOf(readPage, form);
  if (correctedPage === undefined) {
    return BAD_FORM;
  }
  correctPage(app.database, { playId: play.id, photoId: id, page: correctedPage });
  return redirect(`${photoPathOf(secret, id)}?${SAVED_PARAMETER}`);
}

export async function replacePhotoFromForm({ app, secret, id, request }: Route): Promise<Reply> {
  const play = playInPreparation(app, secret);
  if ('status' in play) {
    return play;
  }
  const sentPhotos = await readSentPhotos(request);
  if (!Array.isArray(sentPhotos)) {
    return sentPhotos;
  }
  if (receivedPhotoCountOf(app.database, play.id) >= MAX_PHOTOS_PER_PLAY) {
    return PHOTO_LIMIT_REACHED;
  }
  const [sentPhoto] = sentPhotos;
  if (
    sentPhoto === undefined ||
    !replacePhoto(app.database, { playId: play.id, photoId: id, bytes: sentPhoto.bytes })
  ) {
    return NOT_FOUND;
  }
  void app.photoReader.wake();
  return redirect(photoPathOf(secret, id));
}

export function removePhotoOfPlay({ app, secret, id }: Route): Reply {
  const play = playInPreparation(app, secret);
  if ('status' in play) {
    return play;
  }
  if (!removePhoto(app.database, play.id, id)) {
    return NOT_FOUND;
  }
  return redirect(`${TEACHER_PATH}/${secret}#${PHOTOS_ANCHOR}`);
}

export function retryReading({ app, secret }: Route): Reply {
  const play = playInPreparation(app, secret);
  if ('status' in play) {
    return play;
  }
  if (isReadingLimitReached(app.database, Date.now())) {
    return messageReply(429, readingLimitMessage(READING_LIMIT));
  }
  retryFailedReadings(app.database, play.id);
  void app.photoReader.wake();
  return redirect(`${TEACHER_PATH}/${secret}#${PHOTOS_ANCHOR}`);
}

// The pages are put together once, as the teacher proofread them: from then
// on, the play's text is what cuts, votes and notes attach to.
// Publishing twice, as a double tap does, shows the published play.
export function publish({ app, secret }: Route): Reply {
  const play = findPlayByTeacherSecret(app.database, secret);
  if (play === undefined) {
    return NOT_FOUND;
  }
  if (!isInPreparation(play.structure)) {
    return redirect(`${TEACHER_PATH}/${secret}`);
  }
  const photos = orderPhotos(photosOf(app.database, play.id));
  const pages = photos.flatMap(({ name, page }) =>
    page === undefined ? [] : [{ ...page, photoName: name }],
  );
  if (photos.length === 0 || pages.length < photos.length) {
    return messageReply(409, 'Toutes les photos ne sont pas encore lues.');
  }
  const structure = parsePlay(assemblePlay(pages).play);
  if (isInPreparation(structure)) {
    return messageReply(400, 'Aucune page ne contient le texte de la pièce.');
  }
  saveStructure(app.database, play.id, structure);
  return redirect(`${TEACHER_PATH}/${secret}`);
}

// Once the play is published. Its text stays.
export function deletePhotosOfPlay({ app, secret }: Route): Reply {
  const play = findPlayByTeacherSecret(app.database, secret);
  if (play === undefined) {
    return NOT_FOUND;
  }
  if (isInPreparation(play.structure)) {
    return messageReply(409, 'Publiez d’abord la pièce : ses photos servent encore.');
  }
  deletePhotos(app.database, play.id);
  return redirect(`${TEACHER_PATH}/${secret}`);
}

// Photos change only while the play is in preparation.
function playInPreparation(app: App, teacherSecret: string): StoredPlay | Reply {
  const play = findPlayByTeacherSecret(app.database, teacherSecret);
  if (play === undefined) {
    return NOT_FOUND;
  }
  return isInPreparation(play.structure) ? play : PUBLISHED;
}

// Photos come as "photos" fields. Their metadata (where and when they were
// taken) is removed here, whatever the page's script did. Nothing is kept
// unless every photo is a JPEG small enough for the model.
async function readSentPhotos(request: IncomingMessage): Promise<SentPhoto[] | Reply> {
  const body = await readBody(request, MAX_PHOTOS_BODY_BYTES);
  if (body === undefined) {
    return messageReply(
      413,
      'Ces photos sont trop lourdes pour partir ensemble. Envoyez-en moins à la fois.',
    );
  }
  const form = await parseForm(body, request.headers['content-type']);
  const files = (form?.getAll('photos') ?? []).filter(
    (field): field is File => field instanceof File && field.size > 0,
  );
  const sentPhotos: SentPhoto[] = [];
  for (const file of files) {
    const bytes = withoutJpegMetadata(new Uint8Array(await file.arrayBuffer()));
    if (bytes === undefined) {
      return messageReply(415, `«\u00a0${file.name}\u00a0» n’est pas une photo au format JPEG.`);
    }
    if (bytes.length > MAX_PHOTO_BYTES) {
      return messageReply(413, `«\u00a0${file.name}\u00a0» est trop lourde.`);
    }
    sentPhotos.push({ name: file.name.slice(0, MAX_PHOTO_NAME_LENGTH), bytes });
  }
  return sentPhotos.length === 0 ? messageReply(400, 'Choisissez au moins une photo.') : sentPhotos;
}

function correctedPageOf(readPage: TranscribedPage, form: FormData): TranscribedPage | undefined {
  const pageNumberField = textFieldOf(form, 'pageNumber')?.trim();
  const kind = textFieldOf(form, 'kind');
  const text = textFieldOf(form, 'text')?.replace(/\r\n?/g, '\n');
  const pageNumber = pageNumberField === '' ? null : Number(pageNumberField);
  if (
    (pageNumber !== null && !(Number.isSafeInteger(pageNumber) && pageNumber >= 0)) ||
    !isPageKind(kind) ||
    text === undefined ||
    text.length > MAX_PAGE_TEXT_LENGTH
  ) {
    return undefined;
  }
  return { ...readPage, pageNumber, kind, text };
}

function isAfterSaving(request: IncomingMessage): boolean {
  return new URL(request.url ?? '/', 'http://localhost').searchParams.has(SAVED_PARAMETER);
}

function photoPathOf(teacherSecret: string, photoId: number): string {
  return `${TEACHER_PATH}/${teacherSecret}/${PHOTOS}/${photoId}`;
}

function messageReply(status: number, message: string): Reply {
  return { status, html: renderMessagePage(message) };
}
