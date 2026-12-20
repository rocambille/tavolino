// The HTML of the web app's pages. Pure functions: everything they show comes
// in as arguments, and every text is escaped, the play's text included.

import { displayedSpeakerOf, speakerLabelOf } from '../core/imparato-lines.ts';
import type { Block, PlayStructure, Scene } from '../core/play-structure.ts';

// What a page shows of a play.
export type ShownPlay = { title: string; structure: PlayStructure; cutIds: Set<number> };
// Without a teacher path, the play is only read.
type PlayDisplay = { cutIds: Set<number>; teacherPath?: string };

export const CUT_ACTION = 'couper';
export const RESTORE_ACTION = 'retablir';
export const IMPARATO_EXPORT = 'imparato';
export const IMPARATO_EXPORT_WITH_CUTS = 'imparato-avec-coupes';
const SHOW_CUTS_ID = 'show-cuts';
const IMPARATO_TEXT_ID = 'imparato-text';

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function renderCreationPage({
  title = '',
  error,
}: {
  title?: string;
  error?: string;
}): string {
  return renderLayout(
    'Nouvelle pièce',
    `<h1>Nouvelle pièce</h1>
${error === undefined ? '' : `<p class="error" role="alert">${escapeHtml(error)}</p>`}
<form method="post" enctype="multipart/form-data">
  <label>Titre de la pièce
    <input name="title" value="${escapeHtml(title)}" required maxlength="200">
  </label>
  <label>Texte de la pièce (fichier play.md)
    <input name="play" type="file" accept=".md,text/markdown,text/plain" required>
  </label>
  <button>Créer la pièce</button>
</form>`,
  );
}

export function renderTeacherPage({
  play,
  teacherPath,
  teacherLink,
  troupeLink,
}: {
  play: ShownPlay;
  teacherPath: string;
  teacherLink: string;
  troupeLink: string;
}): string {
  return renderLayout(
    play.title,
    `<h1>${escapeHtml(play.title)}</h1>
<section class="link">
  <h2>Le lien de la troupe</h2>
  <p>À coller dans le groupe WhatsApp de la troupe. Il permet de lire la pièce.</p>
  ${renderLink(troupeLink, 'Partager le lien de la troupe')}
  <form method="post" action="${escapeHtml(teacherPath)}/remplacer-lien-troupe"
    data-confirm="L’ancien lien de la troupe cessera de fonctionner. Continuer ?">
    <button class="secondary">Remplacer le lien de la troupe</button>
  </form>
</section>
<section class="link warning">
  <h2>Votre lien de professeur</h2>
  <p><strong>Ne le partagez pas :</strong> il permet de tout faire sur la pièce.
  Envoyez-le-vous maintenant pour ne pas le perdre.</p>
  ${renderLink(teacherLink, 'M’envoyer ce lien')}
  <form method="post" action="${escapeHtml(teacherPath)}/remplacer-lien-professeur"
    data-confirm="Ce lien cessera de fonctionner, et vous devrez garder le nouveau. Continuer ?">
    <button class="secondary">Remplacer mon lien</button>
  </form>
</section>
<p>« Couper » retire une scène ou une réplique de la version adaptée. Le texte
d’origine est gardé : « Rétablir » la remet en place.</p>
${renderImparatoLinks(teacherPath)}
${renderPlay(play.structure, { cutIds: play.cutIds, teacherPath })}`,
  );
}

export function renderTroupePage({
  play,
  troupePath,
}: {
  play: ShownPlay;
  troupePath: string;
}): string {
  const cutsSwitch =
    play.cutIds.size === 0
      ? ''
      : `<input type="checkbox" id="${SHOW_CUTS_ID}">
<label for="${SHOW_CUTS_ID}">Afficher les passages coupés</label>`;
  return renderLayout(
    play.title,
    `<h1>${escapeHtml(play.title)}</h1>
${renderImparatoLinks(troupePath)}
${cutsSwitch}
${renderPlay(play.structure, { cutIds: play.cutIds })}`,
  );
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
    title,
    `<h1>${escapeHtml(title)}</h1>
<p>${escapeHtml(version)}, à coller dans l’éditeur de texte d’Imparato.</p>
<button data-copy="${IMPARATO_TEXT_ID}">Copier le texte</button>
<textarea id="${IMPARATO_TEXT_ID}" readonly rows="20">${escapeHtml(text)}</textarea>
<p><a href="${escapeHtml(playPath)}">Retour à la pièce</a></p>`,
  );
}

export function renderMessagePage(message: string): string {
  return renderLayout('Imparator', `<p class="message">${escapeHtml(message)}</p>`);
}

function renderLayout(title: string, body: string): string {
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
<main>
${body}
</main>
</body>
</html>
`;
}

function renderLink(link: string, shareLabel: string): string {
  return `<input class="link-text" value="${escapeHtml(link)}" readonly aria-label="Lien">
  <button data-share="${escapeHtml(link)}">${escapeHtml(shareLabel)}</button>`;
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

function renderImparatoLinks(path: string): string {
  return `<p class="imparato-links">Texte pour Imparato :
  <a href="${escapeHtml(path)}/${IMPARATO_EXPORT}">la version adaptée</a>
  ou <a href="${escapeHtml(path)}/${IMPARATO_EXPORT_WITH_CUTS}">avec les coupes barrées</a></p>`;
}

function renderScene(scene: Scene, heading: string, display: PlayDisplay): string {
  const isCut = display.cutIds.has(scene.id);
  const titleHtml =
    scene.title === undefined ? '' : `<${heading}>${escapeHtml(scene.title)}</${heading}>\n`;
  const cutForm = renderCutForm({ id: scene.id, isCut, display, subject: ' la scène' });
  // Inside a cut scene, the scene is what is restored, not its blocks.
  const blockDisplay = isCut ? { cutIds: display.cutIds } : display;
  const blocksHtml = scene.blocks.map((block) => renderBlock(block, blockDisplay)).join('\n');
  return `<section class="${withCutClass('scene', isCut)}" id="${anchorOf(scene.id)}">
${titleHtml}${cutForm}${blocksHtml}
</section>`;
}

function renderBlock(block: Block, display: PlayDisplay): string {
  const isCut = display.cutIds.has(block.id);
  const kindClass = block.kind === 'speech' ? 'speech' : 'direction';
  const cutForm = renderCutForm({ id: block.id, isCut, display, subject: '' });
  return `<div class="${withCutClass(kindClass, isCut)}" id="${anchorOf(block.id)}">${renderBlockText(block)}${cutForm}</div>`;
}

function renderBlockText({ kind, textLines }: Block): string {
  if (kind !== 'speech') {
    return textLines.map(renderParagraph).join('');
  }
  const [speakerLine = '', ...speechLines] = textLines;
  const { name, stageDirection } = displayedSpeakerOf(speakerLabelOf(speakerLine));
  const stageDirectionHtml = stageDirection === '' ? '' : ` ${renderTextLine(stageDirection)}`;
  const speakerHtml = `<p class="speaker">${escapeHtml(name)}${stageDirectionHtml}</p>`;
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
  const [action, label] = isCut ? [RESTORE_ACTION, 'Rétablir'] : [CUT_ACTION, 'Couper'];
  return `<form class="cut-form" method="post" action="${escapeHtml(display.teacherPath)}/${action}/${id}"><button>${label}${subject}</button></form>`;
}

function withCutClass(className: string, isCut: boolean): string {
  return isCut ? `${className} cut` : className;
}

export function anchorOf(id: number): string {
  return `p${id}`;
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

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character] ?? character);
}
