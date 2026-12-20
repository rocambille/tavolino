// The HTML of the web app's pages. Pure functions: everything they show comes
// in as arguments, and every text is escaped, the play's text included.

import { displayedSpeakerOf, speakerLabelOf } from '../core/imparato-lines.ts';
import type { Block, PlayStructure, Scene } from '../core/play-structure.ts';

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
  title,
  structure,
  teacherLink,
  troupeLink,
}: {
  title: string;
  structure: PlayStructure;
  teacherLink: string;
  troupeLink: string;
}): string {
  return renderLayout(
    title,
    `<h1>${escapeHtml(title)}</h1>
<section class="link">
  <h2>Le lien de la troupe</h2>
  <p>À coller dans le groupe WhatsApp de la troupe. Il permet de lire la pièce.</p>
  ${renderLink(troupeLink, 'Partager le lien de la troupe')}
  <form method="post" action="${escapeHtml(teacherLink)}/remplacer-lien-troupe"
    data-confirm="L’ancien lien de la troupe cessera de fonctionner. Continuer ?">
    <button class="secondary">Remplacer le lien de la troupe</button>
  </form>
</section>
<section class="link warning">
  <h2>Votre lien de professeur</h2>
  <p><strong>Ne le partagez pas :</strong> il permet de tout faire sur la pièce.
  Envoyez-le-vous maintenant pour ne pas le perdre.</p>
  ${renderLink(teacherLink, 'M’envoyer ce lien')}
  <form method="post" action="${escapeHtml(teacherLink)}/remplacer-lien-professeur"
    data-confirm="Ce lien cessera de fonctionner, et vous devrez garder le nouveau. Continuer ?">
    <button class="secondary">Remplacer mon lien</button>
  </form>
</section>
${renderPlay(structure)}`,
  );
}

export function renderTroupePage({
  title,
  structure,
}: {
  title: string;
  structure: PlayStructure;
}): string {
  return renderLayout(title, `<h1>${escapeHtml(title)}</h1>\n${renderPlay(structure)}`);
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

export function renderPlay({ acts }: PlayStructure): string {
  const hasActs = acts.some((act) => act.title !== undefined);
  const sceneHeading = hasActs ? 'h3' : 'h2';
  return `<article class="play">
${acts
  .flatMap((act) => [
    act.title === undefined ? '' : `<h2>${escapeHtml(act.title)}</h2>`,
    ...act.scenes.map((scene) => renderScene(scene, sceneHeading)),
  ])
  .join('\n')}
</article>`;
}

function renderScene({ title, blocks }: Scene, heading: string): string {
  const titleHtml = title === undefined ? '' : `<${heading}>${escapeHtml(title)}</${heading}>\n`;
  return `<section class="scene">\n${titleHtml}${blocks.map(renderBlock).join('\n')}\n</section>`;
}

function renderBlock({ kind, textLines }: Block): string {
  if (kind !== 'speech') {
    return `<div class="direction">${textLines.map(renderParagraph).join('')}</div>`;
  }
  const [speakerLine = '', ...speechLines] = textLines;
  const { name, stageDirection } = displayedSpeakerOf(speakerLabelOf(speakerLine));
  const stageDirectionHtml = stageDirection === '' ? '' : ` ${renderTextLine(stageDirection)}`;
  const speakerHtml = `<p class="speaker">${escapeHtml(name)}${stageDirectionHtml}</p>`;
  return `<div class="speech">${speakerHtml}${speechLines.map(renderParagraph).join('')}</div>`;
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
