// The teacher corrects a reading error in the published play: a block's text,
// or a scene's title. The passage keeps its id, and so its cuts, notes,
// votes and casting.

import { findPlayByTeacherSecret, saveStructure } from '../adapters/play-store.ts';
import { correctBlock, correctionTargetOf, correctSceneTitle } from '../core/corrections.ts';
import type { Reply, Route } from './http.ts';
import { BAD_FORM, NOT_FOUND, readForm, redirect, textFieldOf } from './http.ts';
import {
  MAX_CORRECTED_TEXT_LENGTH,
  MAX_SCENE_TITLE_LENGTH,
  renderCorrectionPage,
} from './pages.ts';
import { anchorOf, TEACHER_PATH } from './paths.ts';

export function showCorrectionForm({ app, secret, id }: Route): Reply {
  const play = findPlayByTeacherSecret(app.database, secret);
  const target = play && correctionTargetOf(play.originalStructure, id);
  if (play === undefined || target === undefined) {
    return NOT_FOUND;
  }
  const teacherPath = `${TEACHER_PATH}/${secret}`;
  return { status: 200, html: renderCorrectionPage({ title: play.title, target, teacherPath }) };
}

// The form is read first: the play is then read and saved with nothing in
// between, so two corrections never undo each other. A correction changes the
// text as the book prints it, never the teacher's aliases.
export async function correctFromForm({ app, secret, id, request }: Route): Promise<Reply> {
  const form = await readForm(request);
  const play = findPlayByTeacherSecret(app.database, secret);
  const target = play && correctionTargetOf(play.originalStructure, id);
  if (play === undefined || target === undefined) {
    return NOT_FOUND;
  }
  if (form === undefined) {
    return BAD_FORM;
  }
  const isScene = 'blocks' in target;
  const text = (textFieldOf(form, isScene ? 'title' : 'text') ?? '').replace(/\r\n?/g, '\n');
  const maxLength = isScene ? MAX_SCENE_TITLE_LENGTH : MAX_CORRECTED_TEXT_LENGTH;
  const corrected =
    text.length > maxLength
      ? undefined
      : isScene
        ? correctSceneTitle(play.originalStructure, id, text)
        : correctBlock(play.originalStructure, id, text);
  if (corrected === undefined) {
    const error = isScene
      ? 'Donnez un titre à la scène, sur une seule ligne.'
      : 'Le texte ne peut être ni vide, ni commencer un acte ou une scène (une ligne «\u00a0#\u00a0»).';
    const teacherPath = `${TEACHER_PATH}/${secret}`;
    const html = renderCorrectionPage({ title: play.title, target, teacherPath, text, error });
    return { status: 400, html };
  }
  saveStructure(app.database, play.id, corrected);
  app.liveUpdates.notify(play.id);
  return redirect(`${TEACHER_PATH}/${secret}#${anchorOf(id)}`);
}
