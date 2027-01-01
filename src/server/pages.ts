// The HTML of the web app's pages. Pure functions: everything they show comes
// in as arguments, and every text is escaped, the play's text included.

import type { Member } from '../adapters/member-store.ts';
import type { SceneRoles } from '../core/casting.ts';
import { charactersOfSpeech } from '../core/characters.ts';
import { displayedSpeakerOf, speakerLabelOf } from '../core/imparato-lines.ts';
import type { Block, PlayStructure, Scene } from '../core/play-structure.ts';
import { renderContents } from './contents.ts';
import {
  escapeHtml,
  hintedFieldAttributes,
  invalidFieldAttributes,
  renderFormError,
  renderLayout,
  renderLink,
  renderOpenedLinkMark,
} from './html.ts';
import type { NoteWriter, ShownNote } from './note-html.ts';
import { renderNotes } from './note-html.ts';
import {
  anchorOf,
  CHANGES,
  CUTS,
  DELETION,
  IDENTITY_ANCHOR,
  IMPARATO_TEXT,
  IMPARATO_TEXT_WITH_CUTS,
  PASSAGES,
  PHOTOS,
  PHOTOS_ANCHOR,
  PLAYS,
  TEACHER_LINK,
  TROUPE_LINK,
  VOTES,
} from './paths.ts';
import {
  renderFirstNamePicker,
  renderMembersSection,
  renderOtherDevice,
  votesLabelOf,
} from './troupe-pages.ts';

// What a page shows of a play.
export type ShownPlay = {
  id: number;
  title: string;
  structure: PlayStructure;
  cutIds: Set<number>;
};
// A teacher path adds the cut forms. The notes shown are those the reader
// may see, and a note writer may write more.
// Roles mark the reader's own speeches.
type PlayDisplay = {
  cutIds: Set<number>;
  teacherPath?: string;
  shownNotes?: ShownNote[];
  noteWriter?: NoteWriter;
  roles?: SceneRoles[];
};

// After the speaker's name, so that the mark does not rely on color alone.
const OWN_SPEECH_MARK = '· vous';
export const MAX_NOTE_LENGTH = 2000;
export const MAX_CORRECTED_TEXT_LENGTH = 20_000;
export const MAX_SCENE_TITLE_LENGTH = 200;
const IMPARATO_TEXT_ID = 'imparato-text';
// Imparato's own page on writing a text, to bring a play already typed in.
// No referrer goes with it (Referrer-Policy): the creation link stays here.
const IMPARATO_SYNTAX_URL = 'https://www.imparato.io/fr/faqs/premiers-pas-avec-l-editeur-de-texte';

export function renderCreationPage({
  creationPath,
  title = '',
  error,
}: {
  creationPath: string;
  title?: string;
  error?: string;
}): string {
  return renderLayout(
    'Nouvelle pièce',
    `<h1>Nouvelle pièce</h1>
${renderFormError(error)}
<form method="post" action="${escapeHtml(creationPath)}/${PLAYS}" enctype="multipart/form-data">
  <label>Titre de la pièce
    <input name="title" value="${escapeHtml(title)}" required maxlength="200">
  </label>
  <p>Vous enverrez ensuite les photos du livre.</p>
  <details class="text-import">
    <summary>J’ai déjà le texte de la pièce</summary>
    <label>Fichier du texte, écrit comme dans l’éditeur d’Imparato
      <input name="play" type="file" accept=".md,text/markdown,text/plain" aria-describedby="play-hint">
    </label>
    <p class="hint" id="play-hint">Un fichier texte (.md ou .txt). Un texte exporté de Tavolino garde ses coupes.
    <a href="${IMPARATO_SYNTAX_URL}" target="_blank" rel="noopener">Écrire un texte pour Imparato (nouvel onglet)</a></p>
  </details>
  <button>Créer la pièce</button>
</form>`,
  );
}

// The photo ids, in page order, lead to the photos the play was read from.
export function renderTeacherPage({
  play,
  members,
  shownNotes,
  photoIds,
  teacherPath,
  teacherLink,
  troupeLink,
}: {
  play: ShownPlay;
  members: Member[];
  shownNotes: ShownNote[];
  photoIds: number[];
  teacherPath: string;
  teacherLink: string;
  troupeLink: string;
}): string {
  return renderLayout(
    `Professeur · ${play.title}`,
    `${renderOpenedLinkMark({ playId: play.id, title: play.title, kind: 'teacherLink' })}
${renderChangesMark(teacherPath)}
<h1>${escapeHtml(play.title)}</h1>
<section class="link">
  <h2>Le lien de la troupe</h2>
  <p>Il permet de lire la pièce.</p>
  ${renderLink({
    kind: 'troupeLink',
    link: troupeLink,
    shareLabel: 'Partager le lien de la troupe',
    copyLabel: 'Copier le lien de la troupe',
    byMessage: 'À coller dans le groupe WhatsApp de la troupe.',
    byQrCode: 'À viser avec l’appareil photo d’un téléphone, pour y ouvrir la pièce.',
  })}
  <form method="post" action="${escapeHtml(teacherPath)}/${TROUPE_LINK}"
    data-confirm="L’ancien lien de la troupe cessera de fonctionner. Continuer ?">
    <button class="secondary">Remplacer le lien de la troupe</button>
  </form>
</section>
${renderTeacherLinkSection(teacherPath, teacherLink)}
${renderMembersSection({ members, teacherPath })}
${renderPhotosSection(teacherPath, photoIds)}
${renderPlayDeletion(teacherPath)}
<p>«&nbsp;Couper&nbsp;» retire une scène ou une réplique de la version adaptée. Le texte
d’origine est gardé : «&nbsp;Rétablir&nbsp;» la remet en place.</p>
${renderImparatoLinks(teacherPath)}
${renderPlay(play.structure, { cutIds: play.cutIds, teacherPath, shownNotes })}`,
    renderContents(play.structure, { cutIds: play.cutIds }),
  );
}

// The teacher may delete the play and everything attached to it.
export function renderPlayDeletion(teacherPath: string): string {
  const confirmation =
    'La pièce sera supprimée pour tous, avec sa troupe, ses votes, sa distribution, ses notes et ses photos. Ce n’est pas réversible. Continuer ?';
  return `<section class="deletion">
<h2>Supprimer la pièce</h2>
<p>La pièce disparaît pour tous, avec tout ce qui s’y rattache : ses liens ne
fonctionneront plus.</p>
<form method="post" action="${escapeHtml(teacherPath)}/${DELETION}" data-confirm="${confirmation}">
  <button class="secondary">Supprimer la pièce</button>
</form>
</section>`;
}

export function renderTeacherLinkSection(teacherPath: string, teacherLink: string): string {
  return `<section class="link warning">
  <h2>Votre lien de professeur</h2>
  <p><strong>Ne le partagez pas :</strong> il permet de tout faire sur la pièce.</p>
  ${renderLink({
    kind: 'teacherLink',
    link: teacherLink,
    shareLabel: 'M’envoyer ce lien',
    copyLabel: 'Copier ce lien',
    byMessage: 'Envoyez-le-vous maintenant pour ne pas le perdre.',
    byQrCode: 'À viser avec l’appareil photo de votre téléphone, pour y ouvrir la pièce.',
  })}
  <form method="post" action="${escapeHtml(teacherPath)}/${TEACHER_LINK}"
    data-confirm="Ce lien cessera de fonctionner, et vous devrez garder le nouveau. Continuer ?">
    <button class="secondary">Remplacer mon lien</button>
  </form>
</section>`;
}

// A member who picked a first name can write notes; anyone else reads the
// shared ones.
export function renderTroupePage({
  play,
  areVotesClosed,
  troupePath,
  shownNotes,
  noteWriter,
  members,
  reader,
  roles,
}: {
  play: ShownPlay;
  areVotesClosed: boolean;
  troupePath: string;
  shownNotes: ShownNote[];
  noteWriter: NoteWriter | undefined;
  members: Member[];
  reader: { firstName: string; personalLink: string } | undefined;
  roles: SceneRoles[];
}): string {
  const votesLink = `<a href="${escapeHtml(troupePath)}/${VOTES}">${votesLabelOf(areVotesClosed)}</a>`;
  const identityLine =
    reader === undefined
      ? renderFirstNamePicker(members, troupePath)
      : `<p>Vous êtes <strong>${escapeHtml(reader.firstName)}</strong>. «&nbsp;✎ Noter&nbsp;», sous une réplique
ou une scène, garde une indication du professeur à sa place.${roles.length === 0 ? '' : ` Vos répliques sont signalées par «&nbsp;${OWN_SPEECH_MARK}&nbsp;».`}</p>
${renderOtherDevice(reader.personalLink)}`;
  return renderLayout(
    play.title,
    `${renderOpenedLinkMark({ playId: play.id, title: play.title, kind: 'troupeLink' })}
${renderChangesMark(troupePath)}
<h1>${escapeHtml(play.title)}</h1>
<p>${votesLink}</p>
${identityLine}
${renderImparatoLinks(troupePath)}
${renderPlay(play.structure, { cutIds: play.cutIds, shownNotes, noteWriter, roles })}
${renderSpeechNavigation(reader?.firstName, roles, members.length > 0)}`,
    renderContents(play.structure, { cutIds: play.cutIds, hasCutsSwitch: true }),
  );
}

// At the bottom of the screen, under the thumb during a rehearsal: the
// reader's speech before or after what is at the top of the screen. After
// the play, so that the play drawn again draws it too. Short enough for one
// line on a phone; a screen reader hears where each button goes. Without a
// first name, it leads to where it is chosen, if there are any to choose.
function renderSpeechNavigation(
  firstName: string | undefined,
  roles: SceneRoles[],
  canChooseFirstName: boolean,
): string {
  if (firstName === undefined) {
    return canChooseFirstName
      ? `<nav class="speech-navigation" aria-label="Mes répliques">
<p><a href="#${IDENTITY_ANCHOR}">Choisissez votre prénom</a> pour aller d’une de vos répliques à l’autre.</p>
</nav>`
      : '';
  }
  if (roles.length === 0) {
    return '';
  }
  return `<nav class="speech-navigation" aria-label="Mes répliques">
<p class="speech-navigation-status" role="status"></p>
<button type="button" data-speech-step="previous" aria-label="Ma réplique d’avant">↑ Ma réplique</button>
<button type="button" data-speech-step="next" aria-label="Ma réplique suivante">Ma réplique ↓</button>
</nav>`;
}

// Members paste the text into Imparato's editor.
export function renderImparatoTextPage({
  title,
  version,
  text,
  playPath,
}: {
  title: string;
  version: string;
  text: string;
  playPath: string;
}): string {
  return renderLayout(
    `Texte pour Imparato · ${title}`,
    `<h1>${escapeHtml(title)}</h1>
<p>${escapeHtml(version)}, à coller dans l’éditeur de texte d’Imparato.</p>
<button data-copy="${IMPARATO_TEXT_ID}">Copier le texte</button>
<textarea id="${IMPARATO_TEXT_ID}" readonly rows="20" aria-label="Le texte pour Imparato">${escapeHtml(text)}</textarea>
<p><a href="${escapeHtml(playPath)}">Retour à la pièce</a></p>`,
  );
}

// Under the note field: who will see the note, and that it is no place for
// anything private about anyone, such as their health (a special category of
// personal data, GDPR article 9), which it doesn't name: that would single out
// a member who is ill.
const NOTE_HINT_ID = 'note-hint';

// The screen says clearly who will see the note.
export function renderNoteFormPage({
  title,
  target,
  troupePath,
  error,
}: {
  title: string;
  target: Scene | Block;
  troupePath: string;
  error?: string;
}): string {
  const targetHtml =
    'blocks' in target
      ? `<p><strong>${escapeHtml(target.title ?? 'Début de la scène')}</strong></p>`
      : renderBlockText(target);
  return renderLayout(
    `Noter · ${title}`,
    `<h1>Noter</h1>
<div class="note-target">${targetHtml}</div>
${renderFormError(error)}
<form method="post">
  <label>Votre note
    <textarea name="text" rows="5" maxlength="${MAX_NOTE_LENGTH}" required${hintedFieldAttributes(error, NOTE_HINT_ID)}></textarea>
  </label>
  <p id="${NOTE_HINT_ID}">Votre note n’est visible que par vous et par le professeur, sauf si vous
  la partagez avec toute la troupe. N’y écrivez rien de privé sur
  personne : elle est gardée sur le serveur.</p>
  <label class="checkbox"><input type="checkbox" name="isShared" value="1">
    Partager avec toute la troupe</label>
  <button>Enregistrer la note</button>
</form>
<p><a href="${escapeHtml(troupePath)}#${anchorOf(target.id)}">Retour à la pièce</a></p>`,
  );
}

// Correcting is making the text faithful to the book. Changing the play is
// cutting, which the page says too.
export function renderCorrectionPage({
  title,
  target,
  teacherPath,
  text = correctedTextOf(target),
  error,
}: {
  title: string;
  target: Scene | Block;
  teacherPath: string;
  text?: string;
  error?: string;
}): string {
  const field =
    'blocks' in target
      ? `<label>Titre de la scène
    <input name="title" value="${escapeHtml(text)}" required maxlength="${MAX_SCENE_TITLE_LENGTH}"${invalidFieldAttributes(error)}>
  </label>`
      : `<label>Texte
    <textarea name="text" rows="10" required maxlength="${MAX_CORRECTED_TEXT_LENGTH}"${invalidFieldAttributes(error)}>${escapeHtml(text)}</textarea>
  </label>
  <p class="hint">Le nom du personnage, précédé de «&nbsp;@&nbsp;», est seul sur sa ligne
  avant sa réplique : une nouvelle ligne «&nbsp;@…&nbsp;» commence une autre réplique. Les
  didascalies sont entre parenthèses.</p>`;
  return renderLayout(
    `Corriger · ${title}`,
    `<h1>Corriger</h1>
<p>Corrigez ce qui a été mal lu, pour que le texte soit celui du livre. Pour
retirer ce passage de la version adaptée, coupez-le plutôt.</p>
${renderFormError(error)}
<form method="post">
  ${field}
  <button>Enregistrer la correction</button>
</form>
<p><a href="${escapeHtml(teacherPath)}#${anchorOf(target.id)}">Retour à la pièce</a></p>`,
  );
}

function correctedTextOf(target: Scene | Block): string {
  return 'blocks' in target ? (target.title ?? '') : target.textLines.join('\n');
}

// The plays opened on this device, listed by the page's script from what it
// kept. The server knows nothing of them, except the play just deleted.
export function renderHomePage(deletedPlayId?: number): string {
  const deletion =
    deletedPlayId === undefined
      ? ''
      : `<p class="message" role="status" data-deleted-play="${deletedPlayId}">La pièce est supprimée, avec sa troupe, ses votes, sa distribution, ses notes et ses photos.</p>\n`;
  return renderLayout(
    'Tavolino',
    `<h1>Tavolino</h1>
${deletion}<h2>Vos pièces</h2>
<ul class="opened-links" data-opened-links></ul>
<p class="no-opened-link">Les pièces que vous ouvrez sur cet appareil apparaîtront
ici. Pour ouvrir une pièce, touchez le lien reçu sur WhatsApp.</p>
<p class="hint">Cette liste reste sur cet appareil, dans ce navigateur. Sur un
appareil que d’autres utilisent, retirez-en le lien du professeur.</p>`,
  );
}

// The page's script forgets a link that leads nowhere, from the device's
// list of plays: deleted, or replaced.
export function renderUnknownLinkPage(): string {
  return renderLayout(
    'Tavolino',
    `<h1>Tavolino</h1>
<p class="message" data-unknown-link>Ce lien ne fonctionne pas, ou plus. Demandez le bon lien à votre professeur.</p>`,
  );
}

export function renderMessagePage(message: string): string {
  return renderLayout(
    'Tavolino',
    `<h1>Tavolino</h1>
<p class="message">${escapeHtml(message)}</p>`,
  );
}

export function renderPlay({ acts }: PlayStructure, display: PlayDisplay): string {
  const hasActs = acts.some((act) => act.title !== undefined);
  const sceneHeading = hasActs ? 'h3' : 'h2';
  return `<article class="play">
${acts
  .flatMap((act) => [
    act.title === undefined ? '' : `<h2>${escapeHtml(act.title)}</h2>`,
    ...act.scenes.map((scene) => renderScene(scene, sceneHeading, display)),
  ])
  .join('\n')}
</article>`;
}

function renderPhotosSection(teacherPath: string, photoIds: number[]): string {
  const [firstPhotoId] = photoIds;
  if (firstPhotoId === undefined) {
    return '';
  }
  const path = escapeHtml(teacherPath);
  return `<section id="${PHOTOS_ANCHOR}">
<h2>Les photos du livre</h2>
<p><a href="${path}/${PHOTOS}/${firstPhotoId}">Revoir les ${photoIds.length} photos</a>.
Vous seul les voyez.</p>
<form method="post" action="${path}/${PHOTOS}/${DELETION}"
  data-confirm="Les photos seront supprimées. Le texte de la pièce reste. Continuer ?">
  <button class="secondary">Supprimer les photos</button>
</form>
</section>`;
}

// Where the page's script learns that the play changed, to draw it again.
function renderChangesMark(playPath: string): string {
  return `<span hidden data-changes="${escapeHtml(playPath)}/${CHANGES}"></span>`;
}

function renderImparatoLinks(path: string): string {
  return `<p class="imparato-links">Texte pour Imparato :
  <a href="${escapeHtml(path)}/${IMPARATO_TEXT}">la version adaptée</a>
  ou <a href="${escapeHtml(path)}/${IMPARATO_TEXT_WITH_CUTS}">avec les coupes barrées</a></p>`;
}

function renderScene(scene: Scene, heading: string, display: PlayDisplay): string {
  const isCut = display.cutIds.has(scene.id);
  const titleHtml =
    scene.title === undefined ? '' : `<${heading}>${escapeHtml(scene.title)}</${heading}>\n`;
  const cutForm = renderCutForm({ id: scene.id, isCut, display, subject: ' la scène' });
  const correctLink = scene.title === undefined ? '' : renderCorrectLink(scene.id, display);
  const notesHtml = renderNotes(scene.id, display.shownNotes ?? [], display.noteWriter);
  // Inside a cut scene, the scene is what is restored, not its blocks.
  const blockDisplay = isCut ? withoutCutForms(display) : display;
  const ownCharacters = display.roles?.find(({ sceneId }) => sceneId === scene.id)?.characters;
  const blocksHtml = scene.blocks
    .map((block) => renderBlock(block, blockDisplay, ownCharacters ?? []))
    .join('\n');
  return `<section class="${withCutClass('scene', isCut)}" id="${anchorOf(scene.id)}">
${renderCutLabel(isCut)}${titleHtml}${correctLink}${cutForm}${notesHtml}${blocksHtml}
</section>`;
}

function renderBlock(block: Block, display: PlayDisplay, ownCharacters: string[]): string {
  const isCut = display.cutIds.has(block.id);
  const isOwn = charactersOfSpeech(block).some((character) => ownCharacters.includes(character));
  const kindClass = block.kind === 'speech' ? `speech${isOwn ? ' own' : ''}` : 'direction';
  const cutForm = renderCutForm({ id: block.id, isCut, display, subject: '' });
  // Notes are on speeches, not on stage directions.
  const notesHtml =
    block.kind === 'speech'
      ? renderNotes(block.id, display.shownNotes ?? [], display.noteWriter)
      : '';
  const correctLink = renderCorrectLink(block.id, display);
  return `<div class="${withCutClass(kindClass, isCut)}" id="${anchorOf(block.id)}">${renderCutLabel(isCut)}${renderBlockText(block, isOwn)}${notesHtml}${correctLink}${cutForm}</div>`;
}

function renderBlockText({ kind, textLines }: Block, isOwn = false): string {
  if (kind !== 'speech') {
    return textLines.map(renderParagraph).join('');
  }
  const [speakerLine = '', ...speechLines] = textLines;
  const { name, stageDirection } = displayedSpeakerOf(speakerLabelOf(speakerLine));
  const stageDirectionHtml = stageDirection === '' ? '' : ` ${renderTextLine(stageDirection)}`;
  const ownMarkHtml = isOwn ? ` <span class="own-mark">${OWN_SPEECH_MARK}</span>` : '';
  const speakerHtml = `<p class="speaker">${escapeHtml(name)}${ownMarkHtml}${stageDirectionHtml}</p>`;
  return speakerHtml + speechLines.map(renderParagraph).join('');
}

// Only the teacher's page has cut forms.
function renderCutForm({
  id,
  isCut,
  display,
  subject,
}: {
  id: number;
  isCut: boolean;
  display: PlayDisplay;
  subject: string;
}): string {
  if (display.teacherPath === undefined) {
    return '';
  }
  const [deletion, label] = isCut ? [`/${DELETION}`, 'Rétablir'] : ['', 'Couper'];
  return `<form class="cut-form" method="post" action="${escapeHtml(display.teacherPath)}/${CUTS}/${id}${deletion}"><button>${label}${subject}</button></form>`;
}

// Only the teacher's page has correction links.
function renderCorrectLink(id: number, display: PlayDisplay): string {
  return display.teacherPath === undefined
    ? ''
    : `<a class="correct-link" href="${escapeHtml(display.teacherPath)}/${PASSAGES}/${id}">✎ Corriger</a>`;
}

function withoutCutForms({ teacherPath: _, ...display }: PlayDisplay): PlayDisplay {
  return display;
}

function withCutClass(className: string, isCut: boolean): string {
  return isCut ? `${className} cut` : className;
}

// Struck text says nothing to a screen reader: the words say it.
function renderCutLabel(isCut: boolean): string {
  return isCut ? '<span class="visually-hidden">Passage coupé.</span>' : '';
}

function renderParagraph(textLine: string): string {
  return `<p>${renderTextLine(textLine)}</p>`;
}

// Stage directions, between parentheses, are shown in italics. They can be
// nested: only the outermost ones open and close the italics.
export function renderTextLine(textLine: string): string {
  let html = '';
  let depth = 0;
  for (const character of textLine) {
    if (character === '(') {
      html += depth === 0 ? '<i>(' : '(';
      depth += 1;
    } else if (character === ')' && depth > 0) {
      depth -= 1;
      html += depth === 0 ? ')</i>' : ')';
    } else {
      html += escapeHtml(character);
    }
  }
  return depth > 0 ? `${html}</i>` : html;
}
