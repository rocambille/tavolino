// What the teacher says about names that stand for other characters
// (decision 0008), from the casting page.

import { deleteAlias, findPlayByTeacherSecret, saveAlias } from '../adapters/play-store.ts';
import type { AliasError } from '../core/aliases.ts';
import { aliasErrorOf, MAX_CHARACTER_NAME_LENGTH } from '../core/aliases.ts';
import type { Reply, Route } from './http.ts';
import { BAD_FORM, NOT_FOUND, readForm, redirect, textFieldOf } from './http.ts';
import { ALIASES_ANCHOR, CASTING, TEACHER_PATH } from './paths.ts';
import { renderCastingPageOf } from './teacher-routes.ts';

const ALIAS_ERRORS: Record<AliasError, string> = {
  unknownName: 'Choisissez un nom de personnage de la pièce.',
  noCharacters: 'Cochez ou écrivez au moins un personnage.',
  invalidCharacter: `Un personnage ne peut porter ni le nom choisi, ni plus de ${MAX_CHARACTER_NAME_LENGTH} caractères, ni les signes @ : + ( ).`,
  chained:
    'Un nom ne peut ni désigner un autre nom, ni être désigné par un autre nom : annulez d’abord l’autre.',
};

// The ticked characters, then the one typed, each once. Saying again an alias
// for the same name replaces it.
export async function saveAliasFromForm({ app, secret, request }: Route): Promise<Reply> {
  const form = await readForm(request);
  const play = findPlayByTeacherSecret(app.database, secret);
  if (play === undefined) {
    return NOT_FOUND;
  }
  if (form === undefined) {
    return BAD_FORM;
  }
  const characters = form
    .getAll('character')
    .flatMap((value) => (typeof value === 'string' && value.trim() !== '' ? [value.trim()] : []));
  const alias = { name: textFieldOf(form, 'name') ?? '', characters: [...new Set(characters)] };
  const error = aliasErrorOf(play.originalStructure, play.aliases, alias);
  if (error !== undefined) {
    const html = renderCastingPageOf(app, play, secret, {
      aliasError: ALIAS_ERRORS[error],
      sentAlias: alias,
    });
    return { status: 400, html };
  }
  saveAlias(app.database, play.id, alias);
  app.liveUpdates.notify(play.id);
  return backToAliases(secret);
}

// The speeches go back to the name the book prints.
export function removeAlias({ app, secret, id }: Route): Reply {
  const play = findPlayByTeacherSecret(app.database, secret);
  if (play === undefined || !deleteAlias(app.database, play.id, id)) {
    return NOT_FOUND;
  }
  app.liveUpdates.notify(play.id);
  return backToAliases(secret);
}

function backToAliases(secret: string): Reply {
  return redirect(`${TEACHER_PATH}/${secret}/${CASTING}#${ALIASES_ANCHOR}`);
}
